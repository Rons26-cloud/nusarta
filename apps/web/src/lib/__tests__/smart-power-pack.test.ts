import { describe, expect, it } from "vitest";
import { parseIndonesianReceiptOcr, parseQrisPayload } from "../receipt-ocr";
import { computeUpcomingDueAlerts, shouldTriggerDailyReminder } from "../reminder-engine";
import { generateBotReply, type BotWorkspaceSnapshot } from "../chatbot-engine";
import type { Category } from "../finance-types";
import type { DebtRecord, RecurringBillRecord } from "../smart-features";

const CATS: Category[] = [
  {
    id: "cat-food",
    user_id: "u1",
    name: "Makanan & Minuman",
    kind: "expense",
    icon: "utensils",
    color: "#075C43",
    is_default: true,
    is_archived: false,
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "cat-shop",
    user_id: "u1",
    name: "Belanja",
    kind: "expense",
    icon: "shopping-bag",
    color: "#D4AF37",
    is_default: true,
    is_archived: false,
    created_at: "2026-01-01T00:00:00Z",
  },
];

describe("receipt-ocr & QRIS parser", () => {
  it("extracts merchant, grand total, and date from Indonesian minimarket receipt OCR", () => {
    const sample = [
      "PT. INDOMARCO PRISMATAMA",
      "INDOMARET SUDIRMAN 12",
      "TGL 20/12/2026 14:22",
      "AQUA 600ML         4.500",
      "ROTI COKLAT       15.000",
      "KOPI BOTOL        12.500",
      "TOTAL BELANJA     32.000",
      "TUNAI             50.000",
      "KEMBALIAN         18.000",
    ].join("\n");
    const parsed = parseIndonesianReceiptOcr(sample, CATS);
    expect(parsed).not.toBeNull();
    expect(parsed?.merchant).toBe("Indomaret");
    expect(parsed?.amount).toBe(32000);
    expect(parsed?.dateIso).toBe("2026-12-20");
    expect(parsed?.confidence).toBe("high");
  });

  it("parses EMVCo QRIS payload tags (59 merchant, 60 city, 54 amount)", () => {
    const payload = "0002015913KOPI KENANGAN6007JAKARTA5405450006304ABCD";
    const parsed = parseQrisPayload(payload, CATS);
    expect(parsed).not.toBeNull();
    expect(parsed?.merchant).toBe("QRIS KOPI KENANGAN (JAKARTA)");
    expect(parsed?.amount).toBe(45000);
    expect(parsed?.source).toBe("qris");
  });
});

describe("reminder-engine (daily & H-1 due bills)", () => {
  it("detects overdue, H-0 today, and H-1 tomorrow recurring bills and debts", () => {
    const now = new Date(2026, 11, 20, 10, 0, 0); // 2026-12-20
    const recurring: RecurringBillRecord[] = [
      {
        id: "r1",
        accountId: "a1",
        categoryId: null,
        kind: "expense",
        title: "Wi-Fi Indihome",
        amount: 350_000,
        frequency: "monthly",
        nextDueDate: "2026-12-20",
        isActive: true,
        note: "",
      },
      {
        id: "r2",
        accountId: "a1",
        categoryId: null,
        kind: "expense",
        title: "Bayar Kos",
        amount: 1_500_000,
        frequency: "monthly",
        nextDueDate: "2026-12-21",
        isActive: true,
        note: "",
      },
      {
        id: "r3",
        accountId: "a1",
        categoryId: null,
        kind: "expense",
        title: "Jauh Hari",
        amount: 100_000,
        frequency: "monthly",
        nextDueDate: "2026-12-28",
        isActive: true,
        note: "",
      },
    ];
    const debts: DebtRecord[] = [
      {
        id: "d1",
        kind: "payable",
        personName: "Budi",
        amount: 500_000,
        paidAmount: 100_000,
        dueDate: "2026-12-19",
        status: "open",
        note: "",
        createdAt: "2026-01-01T00:00:00Z",
      },
    ];
    const alerts = computeUpcomingDueAlerts(recurring, debts, now);
    expect(alerts).toHaveLength(3);
    expect(alerts[0].urgencyLabel).toContain("Terlewat 1 hari");
    expect(alerts[1].urgencyLabel).toBe("Jatuh tempo HARI INI");
    expect(alerts[2].urgencyLabel).toBe("Besok (H-1)");
  });

  it("triggers daily reminder only after configured time when no tx recorded today", () => {
    const prefs = {
      dailyEnabled: true,
      dailyTime: "20:00",
      billAlertsEnabled: true,
      lastDailyNotifiedDate: null,
    };
    expect(shouldTriggerDailyReminder(prefs, 0, new Date(2026, 11, 20, 19, 30))).toBe(false);
    expect(shouldTriggerDailyReminder(prefs, 0, new Date(2026, 11, 20, 20, 5))).toBe(true);
    expect(shouldTriggerDailyReminder(prefs, 2, new Date(2026, 11, 20, 20, 5))).toBe(false);
    expect(
      shouldTriggerDailyReminder(
        { ...prefs, lastDailyNotifiedDate: "2026-12-20" },
        0,
        new Date(2026, 11, 20, 20, 5),
      ),
    ).toBe(false);
  });
});

describe("chatbot deep personal finance analytics", () => {
  const WS: BotWorkspaceSnapshot = {
    displayName: "Rony Saputra",
    currency: "IDR",
    totalBalance: 15_000_000,
    accountCount: 3,
    topAccounts: [{ name: "BCA", balance: 15_000_000, currency: "IDR" }],
    monthIncome: 12_000_000,
    monthExpense: 4_500_000,
    topCategoryName: "Makanan",
    topCategoryAmount: 1_500_000,
    healthScore: 90,
    healthGrade: "Sangat Sehat",
    savingsRate: 63,
    projectedEndBalance: 12_000_000,
    isDeficitRisk: false,
    budgetAlertCount: 0,
    topBudgetAlertText: null,
    duplicateCount: 0,
    pinConfigured: true,
    todayExpense: 85_000,
    todayTxCount: 2,
    weekExpense: 630_000,
    lastMonthExpense: 5_500_000,
    expenseDeltaPercent: -18,
    goalsSummary: [
      { name: "DP Rumah", current: 10_000_000, target: 20_000_000, remaining: 10_000_000 },
    ],
    upcomingBills: [
      { title: "Wi-Fi Indihome", amount: 350_000, urgencyLabel: "Jatuh tempo HARI INI" },
    ],
  };

  it("answers today/week spending, MoM comparison, goal ETA simulator, and upcoming due bills", () => {
    const tw = generateBotReply("Hari ini habis berapa?", { inWorkspace: true, workspace: WS });
    expect(tw.topicId).toBe("ws-today-week");
    expect(tw.bullets?.some((b) => b.includes("85.000"))).toBe(true);

    const mom = generateBotReply("Bandingkan bulan ini vs bulan lalu", {
      inWorkspace: true,
      workspace: WS,
    });
    expect(mom.topicId).toBe("ws-mom");
    expect(mom.bullets?.some((b) => b.includes("lebih hemat"))).toBe(true);

    const eta = generateBotReply("Kalau nabung 2 juta per bulan kapan target tercapai?", {
      inWorkspace: true,
      workspace: WS,
    });
    expect(eta.topicId).toBe("ws-goals-eta");
    expect(eta.bullets?.some((b) => b.includes("5 bulan lagi"))).toBe(true);

    const bills = generateBotReply("Tagihan saya yang jatuh tempo?", {
      inWorkspace: true,
      workspace: WS,
    });
    expect(bills.topicId).toBe("ws-upcoming-bills");
    expect(bills.bullets?.some((b) => b.includes("Wi-Fi Indihome"))).toBe(true);
  });
});
