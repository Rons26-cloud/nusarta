import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_SUPABASE_URL,
  getSupabaseUrl,
  isSupabaseConfigured,
} from "../supabase";
import {
  exportTransactionsCsv,
  formatCompactIdr,
  formatIdr,
  resolveProfileAvatarUrl,
  resolveProfileUsername,
  sanitizeUsername,
} from "../finance-api";
import type { User } from "@supabase/supabase-js";
import type { Account, Category, Profile, Transaction } from "../finance-types";

afterEach(() => vi.unstubAllEnvs());

describe("supabase client config", () => {
  it("defaults to the declared NUSARTA Supabase URL", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    expect(getSupabaseUrl()).toBe(DEFAULT_SUPABASE_URL);
    expect(isSupabaseConfigured()).toBe(false);
  });

  it("reports configured when anon key is provided", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://ogdccbbwfktrvhnkorvt.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test");
    expect(isSupabaseConfigured()).toBe(true);
  });
});

describe("finance formatting and CSV export", () => {
  it("formats IDR amounts cleanly", () => {
    expect(formatIdr(150000)).toContain("150.000");
    expect(formatCompactIdr(2_500_000)).toBe("Rp 2,5jt");
    expect(formatCompactIdr(50_000)).toBe("Rp 50rb");
  });

  it("exports transactions with proper CSV escaping", () => {
    const accounts: Account[] = [
      {
        id: "acc-1",
        user_id: "u-1",
        name: "BCA Utama",
        type: "bank",
        balance: 500000,
        opening_balance: 500000,
        currency_code: "IDR",
        is_archived: false,
        institution_id: null,
        masked_account_number: null,
        last_four: null,
        display_name: null,
        is_primary: true,
        connection_type: "manual",
        connection_status: "manual",
        created_at: "2026-09-01T00:00:00Z",
        updated_at: "2026-09-01T00:00:00Z",
      },
    ];
    const categories: Category[] = [
      {
        id: "cat-1",
        user_id: "u-1",
        name: "Makanan & Minuman",
        kind: "expense",
        icon: null,
        color: "#C0392B",
        is_default: true,
        is_archived: false,
        created_at: "2026-09-01T00:00:00Z",
      },
    ];
    const tx: Transaction[] = [
      {
        id: "tx-1",
        user_id: "u-1",
        account_id: "acc-1",
        category_id: "cat-1",
        kind: "expense",
        source: "manual",
        amount: 45000,
        title: 'Kopi "Spesial"',
        note: "Pagi hari",
        status: "completed",
        occurred_at: "2026-09-12T08:00:00Z",
        created_at: "2026-09-12T08:00:00Z",
        updated_at: "2026-09-12T08:00:00Z",
      },
    ];

    const csv = exportTransactionsCsv(tx, accounts, categories);
    expect(csv).toContain("Tanggal,Jenis,Judul,Kategori,Akun,Jumlah (IDR),Catatan");
    expect(csv).toContain('"Kopi ""Spesial"""');
    expect(csv).toContain('"Makanan & Minuman"');
    expect(csv).toContain("45000");
  });
});

describe("profile avatar and @username helpers", () => {
  const baseProfile: Profile = {
    id: "u-1",
    email: "rony.saputra@nusarta.id",
    display_name: "Rony Saputra",
    currency_code: "IDR",
    country_code: "ID",
    language_code: "id",
    created_at: "2026-09-01T00:00:00Z",
    updated_at: "2026-09-01T00:00:00Z",
  };

  const makeUser = (
    email: string,
    userMetadata: Record<string, unknown> = {},
  ): User =>
    ({
      id: "u-1",
      email,
      user_metadata: userMetadata,
    }) as unknown as User;

  it("sanitizes usernames into lowercase handle characters with max length 30", () => {
    expect(sanitizeUsername("@Rony Saputra!! 99")).toBe("ronysaputra99");
    expect(sanitizeUsername("Rony_Saputra.ID")).toBe("rony_saputra.id");
    expect(sanitizeUsername("a".repeat(40))).toHaveLength(30);
  });

  it("resolves avatar URL with profile > auth metadata > google picture priority", () => {
    expect(
      resolveProfileAvatarUrl(
        null,
        { ...baseProfile, avatar_url: "https://cdn.example.com/avatar.webp" },
        makeUser("rony@nusarta.id", {
          avatar_url: "https://meta.example.com/old.jpg",
          picture: "https://google.com/p.jpg",
        }),
      ),
    ).toBe("https://cdn.example.com/avatar.webp");

    expect(
      resolveProfileAvatarUrl(
        null,
        baseProfile,
        makeUser("rony@nusarta.id", {
          avatar_url: "data:image/webp;base64,AAAA",
          picture: "https://google.com/p.jpg",
        }),
      ),
    ).toBe("data:image/webp;base64,AAAA");

    expect(
      resolveProfileAvatarUrl(
        null,
        baseProfile,
        makeUser("rony@nusarta.id", {
          picture: "https://lh3.googleusercontent.com/photo.jpg",
        }),
      ),
    ).toBe("https://lh3.googleusercontent.com/photo.jpg");

    expect(resolveProfileAvatarUrl(null, baseProfile, null)).toBeNull();
  });

  it("resolves username from profile, auth metadata, or email fallback", () => {
    expect(
      resolveProfileUsername(
        { ...baseProfile, username: "Rony_Boss" },
        makeUser("x@example.com"),
      ),
    ).toBe("rony_boss");

    expect(
      resolveProfileUsername(
        baseProfile,
        makeUser("x@example.com", { username: "@Rony.ID" }),
      ),
    ).toBe("rony.id");

    expect(
      resolveProfileUsername(baseProfile, makeUser("Rony.Saputra@gmail.com")),
    ).toBe("rony.saputra");
  });
});
