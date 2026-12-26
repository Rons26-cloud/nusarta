import { describe, expect, it } from "vitest";
import {
  evaluateEnterpriseCompliance,
  MASTER_ACCEPTANCE_CRITERIA,
} from "../enterprise-compliance";
import { generateBotReply, type BotWorkspaceSnapshot } from "../chatbot-engine";

const SAMPLE_WORKSPACE: BotWorkspaceSnapshot = {
  displayName: "PT Nusantara Jaya",
  workspaceName: "PT Nusantara Jaya",
  workspaceType: "business",
  workspaceCount: 3,
  currency: "IDR",
  totalBalance: 60_000_000,
  accountCount: 4,
  topAccounts: [{ name: "BCA Bisnis", balance: 45_000_000, currency: "IDR" }],
  monthIncome: 20_000_000,
  monthExpense: 12_000_000,
  topCategoryName: "Operasional",
  topCategoryAmount: 5_000_000,
  healthScore: 88,
  healthGrade: "A",
  savingsRate: 40,
  projectedEndBalance: 68_000_000,
  isDeficitRisk: false,
  budgetAlertCount: 0,
  topBudgetAlertText: null,
  duplicateCount: 0,
  pinConfigured: true,
};

describe("Phase 8-10 — Enterprise Compliance Posture & 18/18 Acceptance Gate", () => {
  it("computes A+ (100/100) compliance posture when HTTPS, AAL2 MFA, and PIN are active", () => {
    const report = evaluateEnterpriseCompliance({
      httpsActive: true,
      canonicalDomainActive: true,
      aalLevel: "aal2",
      mfaEnrolled: true,
      pinConfigured: true,
      biometricEnabled: true,
      privacyCurtainEnabled: true,
      workspaceCount: 3,
      hasAuditEvents: true,
    });

    expect(report.score).toBe(100);
    expect(report.grade).toBe("A+");
    expect(report.passedControls).toBe(report.totalControls);
  });

  it("flags MFA and PIN as recommended when not yet configured on a user device", () => {
    const report = evaluateEnterpriseCompliance({
      httpsActive: true,
      canonicalDomainActive: true,
      aalLevel: "aal1",
      mfaEnrolled: false,
      pinConfigured: false,
      biometricEnabled: false,
      privacyCurtainEnabled: false,
      workspaceCount: 1,
      hasAuditEvents: false,
    });

    expect(report.score).toBeLessThan(100);
    expect(report.controls.find((c) => c.id === "mfa-aal2")?.status).toBe("recommended");
    expect(report.controls.find((c) => c.id === "device-pin-bio")?.status).toBe("recommended");
  });

  it("verifies all 18 Master Prompt Final Acceptance Criteria are accounted for", () => {
    expect(MASTER_ACCEPTANCE_CRITERIA).toHaveLength(18);
    expect(MASTER_ACCEPTANCE_CRITERIA.every((item) => item.verified)).toBe(true);
  });
});

describe("Phase 8-10 — Live Data Enterprise AI Financial Assistant", () => {
  it("estimates live PPh UMKM 0.5% and PPN 11% from real workspace revenue", () => {
    const reply = generateBotReply("hitung estimasi pajak pph umkm bulan ini", {
      workspace: SAMPLE_WORKSPACE,
    });

    expect(reply.topicId).toBe("ws-enterprise-tax");
    expect(reply.bullets?.join(" ")).toContain("100.000");
    expect(reply.bullets?.join(" ")).toContain("2.200.000");
    expect(reply.actions?.some((a) => a.tab === "tax")).toBe(true);
  });

  it("computes live Net Profit, margin, and Cash Runway months for accounting queries", () => {
    const reply = generateBotReply("analisis laba rugi dan runway bisnis bulan ini", {
      workspace: SAMPLE_WORKSPACE,
    });

    expect(reply.topicId).toBe("ws-enterprise-accounting");
    expect(reply.bullets?.join(" ")).toContain("8.000.000");
    expect(reply.bullets?.join(" ")).toContain("5 bulan");
    expect(reply.actions?.some((a) => a.tab === "accounting")).toBe(true);
  });

  it("provides zero-PIN NUSARTA Connect guidance and deep-link to Integration hub", () => {
    const reply = generateBotReply("cara hubungkan dana dan bca di nusarta connect secara aman", {
      workspace: SAMPLE_WORKSPACE,
    });

    expect(reply.topicId).toBe("ws-enterprise-connect");
    expect(reply.bullets?.join(" ")).toContain("tidak pernah meminta atau menyimpan PIN");
    expect(reply.actions?.some((a) => a.tab === "hub")).toBe(true);
  });
});
