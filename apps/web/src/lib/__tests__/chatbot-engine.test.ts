import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  generateBotReply,
  getKnowledgeCatalog,
  getKnowledgeCatalogCount,
  normalizeQuery,
  searchKnowledgeQuestions,
  type BotWorkspaceSnapshot,
} from "../chatbot-engine";
import { KNOWLEDGE_TOPICS, OFFICIAL_TUTORIAL_GALLERY } from "../chatbot-knowledge";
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

describe("chatbot-engine (2,000+ Q&A + visual tutorials)", () => {
  it("indexes more than 2,000 unique Indonesian & bilingual questions", () => {
    const count = getKnowledgeCatalogCount();
    expect(count).toBeGreaterThanOrEqual(2000);
    const catalog = getKnowledgeCatalog();
    expect(catalog.length).toBe(count);
    // Verify deduplication
    const uniqueNorms = new Set(catalog.map((e) => e.normalized));
    expect(uniqueNorms.size).toBe(count);
  });

  it("ensures every attached tutorial image file actually exists in public/", () => {
    const publicDir = path.resolve(process.cwd(), "public");
    const checked = new Set<string>();

    for (const topic of KNOWLEDGE_TOPICS) {
      expect(topic.images.length).toBeGreaterThan(0);
      for (const img of topic.images) {
        const cleanRel = img.src.split("?")[0].replace(/^\/+/, "");
        if (checked.has(cleanRel)) continue;
        checked.add(cleanRel);
        expect(fs.existsSync(path.join(publicDir, cleanRel))).toBe(true);
      }
    }

    for (const card of OFFICIAL_TUTORIAL_GALLERY) {
      const cleanRel = card.src.split("?")[0].replace(/^\/+/, "");
      expect(fs.existsSync(path.join(publicDir, cleanRel))).toBe(true);
    }
  });

  it("normalizes Indonesian slang and typos accurately", () => {
    expect(normalizeQuery("Gmn cara pasang di ipon?")).toContain("bagaimana");
    expect(normalizeQuery("Gmn cara pasang di ipon?")).toContain("iphone");
    expect(normalizeQuery("Gabisa login lpa pw")).toContain("tidak bisa");
    expect(normalizeQuery("Gabisa login lpa pw")).toContain("kata sandi");
    expect(normalizeQuery("ajarin turoial versi lama kucnci")).toContain("ajari");
    expect(normalizeQuery("ajarin turoial versi lama kucnci")).toContain("dikunci");
  });

  it("answers live inline FX conversion queries directly", () => {
    const res = generateBotReply("100 USD ke IDR", { fxTable: TEST_FX });
    expect(res.topicId).toBe("live-fx");
    expect(res.text).toContain("1.842.000");
    expect(res.images?.length).toBeGreaterThan(0);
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

  it("teaches every core feature in detail and attaches official tutorial images", () => {
    const cases: Array<[string, string, number]> = [
      ["gmn pasang di ipon biar ga zoom", "iphone-pwa", 1],
      ["ajari pasang apk auto notif play protek untuk BCA", "android-apk-playprotect", 6],
      ["lupa pin 6 digit dan biometrik wajah", "pin-security", 1],
      ["ajari fungsi budget 50/30/20 dan tantangan menabung", "budget-goals-challenges", 1],
      ["tidak bisa login jwt issued at future", "auth-login-register", 2],
      ["ajari fungsi scan foto struk belanja", "scan-receipt-import", 1],
      ["ajari fungsi kalkulator kpr dan kurs grafik google", "calculators-fx", 1],
      ["ajari fungsi split bill patungan dan jadwal rutin", "recurring-debts-splitbill", 1],
      ["ajari fungsi kartu rekap bulanan dan pelacak langganan", "reports-recap-subscriptions", 1],
      ["ajari cara tambah akun SeaBank dan kantong tabungan", "accounts-pockets", 1],
      ["kenapa versi lama apk dikunci developer", "releases-legacy-locked", 1],
      ["mau lapor keluhan ke cs admin", "complaint-support", 1],
    ];

    for (const [prompt, expectedTopic, minImages] of cases) {
      const reply = generateBotReply(prompt);
      expect(reply.topicId).toBe(expectedTopic);
      expect(reply.bullets?.length ?? 0).toBeGreaterThanOrEqual(3);
      expect(reply.images?.length ?? 0).toBeGreaterThanOrEqual(minImages);
    }

    // Bank personalization check
    const bcaAuto = generateBotReply("ajari pasang auto notif BCA");
    expect(bcaAuto.text).toContain("BCA");
    expect(bcaAuto.images?.length).toBe(6);
  });

  it("provides fast live autocomplete results across the 2,000+ question catalog", () => {
    const bcaHits = searchKnowledgeQuestions("BCA", 5);
    expect(bcaHits.length).toBeGreaterThan(0);
    expect(bcaHits.some((h) => h.question.includes("BCA"))).toBe(true);

    const budgetHits = searchKnowledgeQuestions("budget 50/30/20", 5);
    expect(budgetHits.length).toBeGreaterThan(0);
    expect(budgetHits[0].topicId).toBe("budget-goals-challenges");
  });

  it("answers everyday casual pings, about, pricing, and money tips naturally", () => {
    expect(generateBotReply("p").topicId).toBe("casual-thanks-ping");
    expect(generateBotReply("tes").topicId).toBe("casual-thanks-ping");
    expect(generateBotReply("makasih banyak").topicId).toBe("casual-thanks-ping");
    expect(generateBotReply("Apa itu NUSARTA?").topicId).toBe("about-nusarta");
    expect(generateBotReply("Apakah NUSARTA gratis atau berbayar?").topicId).toBe("pricing-free");
    expect(generateBotReply("tips atur gaji biar tidak boros").topicId).toBe("money-tips-saving");
  });

  it("returns a helpful fallback with preview image for unrelated queries", () => {
    const res = generateBotReply("cuaca mars hari ini bagaimana");
    expect(res.topicId).toBe("fallback");
    expect(res.suggestions?.length).toBeGreaterThan(0);
    expect(res.images?.length).toBeGreaterThan(0);
  });
});
