import { describe, expect, it } from "vitest";
import {
  generateBotReply,
  normalizeQuery,
  type BotWorkspaceSnapshot,
} from "../chatbot-engine";
import { BASELINE_USD_RATES, type FxRateTable } from "../fx-rates";

const TEST_FX: FxRateTable = {
  base: "USD",
  updatedAt: "2026-12-20T00:00:00Z",
  source: "live",
  rates: { ...BASELINE_USD_RATES, IDR: 18420 },
};

const TEST_WS: BotWorkspaceSnapshot = {
  displayName: "Rony Saputra",
  currency: "IDR",
  totalBalance: 12_500_000,
  accountCount: 3,
  topAccounts: [
    { name: "BCA", balance: 10_000_000, currency: "IDR" },
    { name: "GoPay", balance: 2_500_000, currency: "IDR" },
  ],
  monthIncome: 15_000_000,
  monthExpense: 6_200_000,
  topCategoryName: "Makanan",
  topCategoryAmount: 2_100_000,
  healthScore: 88,
  healthGrade: "Sangat Sehat",
  savingsRate: 59,
  projectedEndBalance: 9_800_000,
  isDeficitRisk: false,
  budgetAlertCount: 1,
  topBudgetAlertText: "Makanan sudah 85% dari batas",
  duplicateCount: 2,
  pinConfigured: true,
};

describe("chatbot-engine", () => {
  it("normalizes Indonesian slang and typos accurately", () => {
    expect(normalizeQuery("Gmn cara pasang di ipon?")).toContain("bagaimana");
    expect(normalizeQuery("Gmn cara pasang di ipon?")).toContain("iphone");
    expect(normalizeQuery("Gabisa login lpa pw")).toContain("tidak bisa");
    expect(normalizeQuery("Gabisa login lpa pw")).toContain("kata sandi");
  });

  it("answers live inline FX conversion queries directly", () => {
    const res = generateBotReply("100 USD ke IDR", { fxTable: TEST_FX });
    expect(res.topicId).toBe("live-fx");
    expect(res.text).toContain("1.842.000");
  });

  it("evaluates inline arithmetic safely in chat", () => {
    const res = generateBotReply("hitung 150000 * 4");
    expect(res.topicId).toBe("inline-math");
    expect(res.text).toContain("600.000");
  });

  it("answers live workspace personal finance queries privately inside /app", () => {
    const bal = generateBotReply("Cek saldo saya", { inWorkspace: true, workspace: TEST_WS });
    expect(bal.topicId).toBe("ws-balance");
    expect(bal.text).toContain("Rony Saputra");
    expect(bal.text).toContain("3 akun aktif");

    const cf = generateBotReply("Pengeluaran bulan ini berapa?", {
      inWorkspace: true,
      workspace: TEST_WS,
    });
    expect(cf.topicId).toBe("ws-cashflow");
    expect(cf.bullets?.some((b) => b.includes("Makanan"))).toBe(true);

    const hlth = generateBotReply("Skor kesehatan keuangan saya?", {
      inWorkspace: true,
      workspace: TEST_WS,
    });
    expect(hlth.topicId).toBe("ws-health");
    expect(hlth.text).toContain("88/100");

    const dup = generateBotReply("Ada transaksi dobel?", {
      inWorkspace: true,
      workspace: TEST_WS,
    });
    expect(dup.topicId).toBe("ws-alerts");
    expect(dup.bullets?.some((b) => b.includes("2 kemungkinan transaksi ganda"))).toBe(true);
  });

  it("routes product guidance and troubleshooting complaints accurately", () => {
    expect(generateBotReply("gmn pasang di ipon biar ga zoom").topicId).toBe("iphone-pwa");
    expect(generateBotReply("apk diblokir play protek").topicId).toBe("android-apk-playprotect");
    expect(generateBotReply("lupa pin 6 digit").topicId).toBe("pin-security");
    expect(generateBotReply("cara buat budget 50/30/20 dan tantangan menabung").topicId).toBe(
      "budget-goals-challenges",
    );
    expect(generateBotReply("tidak bisa login jwt issued at future").topicId).toBe(
      "auth-login-register",
    );
    expect(generateBotReply("cara scan foto struk belanja").topicId).toBe("scan-receipt-import");
    expect(generateBotReply("mau lapor keluhan ke cs admin").topicId).toBe("complaint-support");
  });

  it("returns a helpful fallback for unrelated queries", () => {
    const res = generateBotReply("cuaca mars hari ini bagaimana");
    expect(res.topicId).toBe("fallback");
    expect(res.suggestions?.length).toBeGreaterThan(0);
  });
});
