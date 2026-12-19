import { describe, expect, it } from "vitest";
import {
  calculateCompoundInvestment,
  calculateDiscountAndTax,
  calculateRetirementPlan,
  calculateSalaryNet,
  convertUnit,
  evaluateMathExpression,
} from "../calculator-engine";
import {
  formatCurrencyRate,
  formatExpressionDisplay,
  formatMoneyInput,
  numberToMoneyInput,
  parseMoneyInput,
} from "../currency-input";

describe("calculator-engine", () => {
  it("evaluates arithmetic, precedence, parentheses, and percentages safely", () => {
    expect(evaluateMathExpression("2 + 3 × 4").value).toBe(14);
    expect(evaluateMathExpression("(2 + 3) × 4").value).toBe(20);
    expect(evaluateMathExpression("100000 × 15%").value).toBe(15000);
    expect(evaluateMathExpression("2(3 + 4)").value).toBe(14);
    expect(evaluateMathExpression("10 ÷ 0").error).toBe("Tidak bisa dibagi 0");
  });

  it("evaluates scientific functions in DEG and RAD modes", () => {
    expect(evaluateMathExpression("sin(30)", "DEG").value).toBeCloseTo(0.5, 6);
    expect(evaluateMathExpression("cos(60)", "DEG").value).toBeCloseTo(0.5, 6);
    expect(evaluateMathExpression("sin(pi/2)", "RAD").value).toBeCloseTo(1, 6);
    expect(evaluateMathExpression("√(81) + 2^3").value).toBe(17);
    expect(evaluateMathExpression("log(1000) + 5!").value).toBe(123);
  });

  it("calculates compound investment growth and yearly breakdown", () => {
    const res = calculateCompoundInvestment({
      initialDeposit: 10_000_000,
      monthlyContribution: 1_000_000,
      annualReturnPct: 12,
      years: 5,
    });
    expect(res.totalContributed).toBe(70_000_000);
    expect(res.finalBalance).toBeGreaterThan(95_000_000);
    expect(res.totalProfit).toBe(res.finalBalance - res.totalContributed);
    expect(res.yearlyBreakdown).toHaveLength(5);
  });

  it("calculates stacked discounts and PPN accurately", () => {
    const res = calculateDiscountAndTax({
      unitPrice: 500_000,
      quantity: 2,
      discountPct: 20,
      extraDiscountPct: 10,
      taxPct: 11,
    });
    expect(res.subtotal).toBe(1_000_000);
    expect(res.priceAfterDiscount).toBe(720_000);
    expect(res.discountAmount).toBe(280_000);
    expect(res.taxAmount).toBe(79_200);
    expect(res.finalTotal).toBe(799_200);
  });

  it("calculates take-home pay with BPJS and PPh 21 estimate", () => {
    const res = calculateSalaryNet({
      baseSalary: 10_000_000,
      fixedAllowance: 2_000_000,
      ptkpStatus: "TK/0",
      includeBpjs: true,
    });
    expect(res.grossMonthly).toBe(12_000_000);
    expect(res.bpjsKesehatan).toBe(120_000);
    expect(res.bpjsKetenagakerjaan).toBeGreaterThan(300_000);
    expect(res.estimatedPph21Monthly).toBeGreaterThan(0);
    expect(res.netMonthly).toBeLessThan(res.grossMonthly);
  });

  it("calculates inflation-adjusted retirement corpus and monthly investment", () => {
    const res = calculateRetirementPlan({
      currentAge: 30,
      retirementAge: 55,
      currentMonthlyExpense: 5_000_000,
      inflationPct: 4,
      expectedReturnPct: 10,
      currentSavings: 50_000_000,
    });
    expect(res.yearsToRetire).toBe(25);
    expect(res.futureMonthlyExpense).toBeGreaterThan(13_000_000);
    expect(res.requiredCorpus).toBe(res.futureMonthlyExpense * 12 * 25);
    expect(res.monthlyInvestmentNeeded).toBeGreaterThan(0);
  });

  it("converts length, weight, temperature, area, and data units", () => {
    expect(convertUnit(1.5, "length", "km", "m")).toBe(1500);
    expect(convertUnit(2, "weight", "kg", "ons")).toBe(20);
    expect(convertUnit(100, "temperature", "c", "f")).toBe(212);
    expect(convertUnit(0, "temperature", "c", "k")).toBe(273.15);
    expect(convertUnit(1, "area", "ha", "m2")).toBe(10000);
    expect(convertUnit(2, "data", "gb", "mb")).toBe(2048);
  });

  it("formats and parses Indonesian Rupiah & foreign currencies cleanly", () => {
    expect(formatMoneyInput("10000000", "IDR")).toBe("10.000.000");
    expect(parseMoneyInput("10.000.000", "IDR")).toBe(10_000_000);
    expect(formatMoneyInput("1250,75", "USD")).toBe("1.250,75");
    expect(parseMoneyInput("1.250,75", "USD")).toBe(1250.75);
    expect(numberToMoneyInput(18420, "IDR")).toBe("18.420");
    expect(formatCurrencyRate(18420, "IDR")).toBe("18.420");
    expect(formatExpressionDisplay("1500000+250000×2")).toBe("1.500.000 + 250.000 × 2");
  });
});
