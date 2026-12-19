/**
 * Complete calculator & financial math engine for NUSARTA.
 * Uses a safe recursive-descent math parser (no eval / new Function).
 */

export type AngleMode = "DEG" | "RAD";

type Token =
  | { type: "num"; value: number }
  | { type: "op"; value: string }
  | { type: "fn"; value: string }
  | { type: "lparen" }
  | { type: "rparen" };

function tokenize(raw: string): Token[] {
  const s = raw
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/√/g, "sqrt")
    .replace(/π/g, "pi")
    .replace(/,/g, ".")
    .replace(/\s+/g, "");

  const tokens: Token[] = [];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];

    // Number literal
    if (/[0-9.]/.test(ch)) {
      let numStr = "";
      let dotCount = 0;
      while (i < s.length && /[0-9.]/.test(s[i])) {
        if (s[i] === ".") {
          dotCount += 1;
          if (dotCount > 1) throw new Error("Format angka tidak valid");
        }
        numStr += s[i];
        i += 1;
      }
      const val = Number(numStr);
      if (!Number.isFinite(val)) throw new Error("Angka tidak valid");
      tokens.push({ type: "num", value: val });
      continue;
    }

    // Identifiers: functions & constants
    if (/[a-zA-Z]/.test(ch)) {
      let id = "";
      while (i < s.length && /[a-zA-Z]/.test(s[i])) {
        id += s[i].toLowerCase();
        i += 1;
      }
      if (id === "pi") {
        tokens.push({ type: "num", value: Math.PI });
      } else if (id === "e") {
        tokens.push({ type: "num", value: Math.E });
      } else if (["sin", "cos", "tan", "sqrt", "log", "ln", "abs"].includes(id)) {
        tokens.push({ type: "fn", value: id });
      } else {
        throw new Error(`Fungsi tidak dikenal: ${id}`);
      }
      continue;
    }

    if (ch === "(") {
      tokens.push({ type: "lparen" });
      i += 1;
      continue;
    }
    if (ch === ")") {
      tokens.push({ type: "rparen" });
      i += 1;
      continue;
    }
    if (["+", "-", "*", "/", "^", "%", "!"].includes(ch)) {
      tokens.push({ type: "op", value: ch });
      i += 1;
      continue;
    }

    throw new Error(`Karakter tidak valid: ${ch}`);
  }

  // Insert implicit multiplication (e.g., 2(3), 2pi, (2)(3), 2sin(30))
  const out: Token[] = [];
  for (let idx = 0; idx < tokens.length; idx++) {
    const cur = tokens[idx];
    const prev = out[out.length - 1];
    if (prev) {
      const prevEndsValue =
        prev.type === "num" ||
        prev.type === "rparen" ||
        (prev.type === "op" && (prev.value === "%" || prev.value === "!"));
      const curStartsValue =
        cur.type === "num" || cur.type === "lparen" || cur.type === "fn";
      if (prevEndsValue && curStartsValue) {
        out.push({ type: "op", value: "*" });
      }
    }
    out.push(cur);
  }

  return out;
}

function factorial(n: number): number {
  if (n < 0 || !Number.isInteger(n) || n > 170) {
    throw new Error("Faktorial hanya untuk bilangan bulat 0–170");
  }
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

export function evaluateMathExpression(
  expression: string,
  angleMode: AngleMode = "DEG",
): { value: number | null; error: string | null } {
  const trimmed = expression.trim();
  if (!trimmed) return { value: null, error: null };

  try {
    const tokens = tokenize(trimmed);
    if (tokens.length === 0) return { value: null, error: null };
    let pos = 0;

    const peek = (): Token | undefined => tokens[pos];
    const consume = (): Token => tokens[pos++];

    function parseAddSub(): number {
      let left = parseMulDiv();
      while (true) {
        const t = peek();
        if (t?.type === "op" && (t.value === "+" || t.value === "-")) {
          consume();
          const right = parseMulDiv();
          left = t.value === "+" ? left + right : left - right;
        } else {
          break;
        }
      }
      return left;
    }

    function parseMulDiv(): number {
      let left = parsePower();
      while (true) {
        const t = peek();
        if (t?.type === "op" && (t.value === "*" || t.value === "/")) {
          consume();
          const right = parsePower();
          if (t.value === "/") {
            if (right === 0) throw new Error("Tidak bisa dibagi 0");
            left /= right;
          } else {
            left *= right;
          }
        } else {
          break;
        }
      }
      return left;
    }

    function parsePower(): number {
      const base = parseUnary();
      const t = peek();
      if (t?.type === "op" && t.value === "^") {
        consume();
        const exp = parsePower();
        return Math.pow(base, exp);
      }
      return base;
    }

    function parseUnary(): number {
      const t = peek();
      if (t?.type === "op" && t.value === "+") {
        consume();
        return parseUnary();
      }
      if (t?.type === "op" && t.value === "-") {
        consume();
        return -parseUnary();
      }
      return parsePostfix();
    }

    function parsePostfix(): number {
      let val = parsePrimary();
      while (true) {
        const t = peek();
        if (t?.type === "op" && t.value === "%") {
          consume();
          val /= 100;
        } else if (t?.type === "op" && t.value === "!") {
          consume();
          val = factorial(val);
        } else {
          break;
        }
      }
      return val;
    }

    function parsePrimary(): number {
      const t = peek();
      if (!t) throw new Error("Ekspresi belum lengkap");

      if (t.type === "num") {
        consume();
        return t.value;
      }

      if (t.type === "fn") {
        consume();
        let arg: number;
        if (peek()?.type === "lparen") {
          consume();
          arg = parseAddSub();
          if (peek()?.type !== "rparen") throw new Error("Kurung tutup belum lengkap");
          consume();
        } else {
          arg = parseUnary();
        }
        const rad = angleMode === "DEG" ? (arg * Math.PI) / 180 : arg;
        switch (t.value) {
          case "sin":
            return Math.abs(Math.sin(rad)) < 1e-12 ? 0 : Math.sin(rad);
          case "cos":
            return Math.abs(Math.cos(rad)) < 1e-12 ? 0 : Math.cos(rad);
          case "tan":
            return Math.tan(rad);
          case "sqrt":
            if (arg < 0) throw new Error("Akar bilangan negatif tidak valid");
            return Math.sqrt(arg);
          case "log":
            if (arg <= 0) throw new Error("Logaritma harus > 0");
            return Math.log10(arg);
          case "ln":
            if (arg <= 0) throw new Error("Ln harus > 0");
            return Math.log(arg);
          case "abs":
            return Math.abs(arg);
          default:
            throw new Error("Fungsi tidak didukung");
        }
      }

      if (t.type === "lparen") {
        consume();
        const inner = parseAddSub();
        if (peek()?.type !== "rparen") throw new Error("Kurung tutup belum lengkap");
        consume();
        return inner;
      }

      throw new Error("Sintaks tidak valid");
    }

    const result = parseAddSub();
    if (pos !== tokens.length) throw new Error("Ekspresi tidak valid");
    if (!Number.isFinite(result)) throw new Error("Hasil tidak terdefinisi");

    // Clean floating-point noise (e.g. 0.1 + 0.2 -> 0.3)
    const cleaned = Number(result.toPrecision(12));
    return { value: cleaned, error: null };
  } catch (err) {
    return { value: null, error: err instanceof Error ? err.message : "Perhitungan gagal" };
  }
}

export interface CompoundInvestmentResult {
  finalBalance: number;
  totalContributed: number;
  totalProfit: number;
  roiPercent: number;
  yearlyBreakdown: Array<{
    year: number;
    contributed: number;
    balance: number;
    profit: number;
  }>;
}

export function calculateCompoundInvestment(input: {
  initialDeposit: number;
  monthlyContribution: number;
  annualReturnPct: number;
  years: number;
}): CompoundInvestmentResult {
  const initial = Math.max(0, input.initialDeposit);
  const monthly = Math.max(0, input.monthlyContribution);
  const years = Math.max(1, Math.min(50, Math.round(input.years)));
  const monthlyRate = Math.max(0, input.annualReturnPct) / 100 / 12;

  let balance = initial;
  let contributed = initial;
  const yearlyBreakdown: CompoundInvestmentResult["yearlyBreakdown"] = [];

  for (let y = 1; y <= years; y++) {
    for (let m = 0; m < 12; m++) {
      balance = (balance + monthly) * (1 + monthlyRate);
      contributed += monthly;
    }
    const roundedBal = Math.round(balance);
    const roundedContrib = Math.round(contributed);
    yearlyBreakdown.push({
      year: y,
      contributed: roundedContrib,
      balance: roundedBal,
      profit: Math.max(0, roundedBal - roundedContrib),
    });
  }

  const finalBalance = Math.round(balance);
  const totalContributed = Math.round(contributed);
  const totalProfit = Math.max(0, finalBalance - totalContributed);
  const roiPercent =
    totalContributed > 0 ? Math.round((totalProfit / totalContributed) * 1000) / 10 : 0;

  return {
    finalBalance,
    totalContributed,
    totalProfit,
    roiPercent,
    yearlyBreakdown,
  };
}

export interface DiscountTaxResult {
  subtotal: number;
  discountAmount: number;
  priceAfterDiscount: number;
  taxAmount: number;
  finalTotal: number;
  effectiveDiscountPct: number;
}

export function calculateDiscountAndTax(input: {
  unitPrice: number;
  quantity: number;
  discountPct: number;
  extraDiscountPct?: number;
  taxPct: number;
}): DiscountTaxResult {
  const price = Math.max(0, input.unitPrice);
  const qty = Math.max(1, Math.round(input.quantity || 1));
  const d1 = Math.min(100, Math.max(0, input.discountPct));
  const d2 = Math.min(100, Math.max(0, input.extraDiscountPct ?? 0));
  const tax = Math.min(100, Math.max(0, input.taxPct));

  const subtotal = Math.round(price * qty);
  const afterFirst = subtotal * (1 - d1 / 100);
  const priceAfterDiscount = Math.round(afterFirst * (1 - d2 / 100));
  const discountAmount = Math.max(0, subtotal - priceAfterDiscount);
  const taxAmount = Math.round(priceAfterDiscount * (tax / 100));
  const finalTotal = priceAfterDiscount + taxAmount;
  const effectiveDiscountPct =
    subtotal > 0 ? Math.round((discountAmount / subtotal) * 1000) / 10 : 0;

  return {
    subtotal,
    discountAmount,
    priceAfterDiscount,
    taxAmount,
    finalTotal,
    effectiveDiscountPct,
  };
}

export type PtkpStatus = "TK/0" | "K/0" | "K/1" | "K/2" | "K/3";

export interface SalaryNetResult {
  grossMonthly: number;
  bpjsKesehatan: number;
  bpjsKetenagakerjaan: number;
  estimatedPph21Monthly: number;
  totalDeductions: number;
  netMonthly: number;
  netAnnual: number;
}

const PTKP_ANNUAL: Record<PtkpStatus, number> = {
  "TK/0": 54_000_000,
  "K/0": 58_500_000,
  "K/1": 63_000_000,
  "K/2": 67_500_000,
  "K/3": 72_000_000,
};

export function calculateSalaryNet(input: {
  baseSalary: number;
  fixedAllowance: number;
  ptkpStatus: PtkpStatus;
  includeBpjs: boolean;
}): SalaryNetResult {
  const grossMonthly = Math.max(0, Math.round(input.baseSalary + input.fixedAllowance));
  const bpjsKesehatan = input.includeBpjs
    ? Math.round(Math.min(grossMonthly, 12_000_000) * 0.01)
    : 0;
  const jht = input.includeBpjs ? Math.round(grossMonthly * 0.02) : 0;
  const jp = input.includeBpjs
    ? Math.round(Math.min(grossMonthly, 10_042_300) * 0.01)
    : 0;
  const bpjsKetenagakerjaan = jht + jp;

  // Biaya jabatan 5% max 500rb/bln
  const biayaJabatan = Math.min(500_000, Math.round(grossMonthly * 0.05));
  const netTaxableAnnual = Math.max(
    0,
    (grossMonthly - biayaJabatan - bpjsKetenagakerjaan) * 12,
  );
  const pkp = Math.max(0, netTaxableAnnual - PTKP_ANNUAL[input.ptkpStatus]);

  // Indonesian progressive PPh 21 tiers (UU HPP)
  let annualTax = 0;
  let rem = pkp;
  const tiers: Array<[number, number]> = [
    [60_000_000, 0.05],
    [190_000_000, 0.15],
    [250_000_000, 0.25],
    [4_500_000_000, 0.3],
    [Number.POSITIVE_INFINITY, 0.35],
  ];
  for (const [cap, rate] of tiers) {
    if (rem <= 0) break;
    const chunk = Math.min(rem, cap);
    annualTax += chunk * rate;
    rem -= chunk;
  }

  const estimatedPph21Monthly = Math.round(annualTax / 12);
  const totalDeductions = bpjsKesehatan + bpjsKetenagakerjaan + estimatedPph21Monthly;
  const netMonthly = Math.max(0, grossMonthly - totalDeductions);

  return {
    grossMonthly,
    bpjsKesehatan,
    bpjsKetenagakerjaan,
    estimatedPph21Monthly,
    totalDeductions,
    netMonthly,
    netAnnual: netMonthly * 12,
  };
}

export interface RetirementPlanResult {
  yearsToRetire: number;
  futureMonthlyExpense: number;
  requiredCorpus: number;
  projectedExistingSavings: number;
  monthlyInvestmentNeeded: number;
}

export function calculateRetirementPlan(input: {
  currentAge: number;
  retirementAge: number;
  currentMonthlyExpense: number;
  inflationPct: number;
  expectedReturnPct: number;
  currentSavings: number;
}): RetirementPlanResult {
  const yearsToRetire = Math.max(1, Math.round(input.retirementAge - input.currentAge));
  const inflation = Math.max(0, input.inflationPct) / 100;
  const annualReturn = Math.max(0, input.expectedReturnPct) / 100;
  const futureMonthlyExpense = Math.round(
    Math.max(0, input.currentMonthlyExpense) * Math.pow(1 + inflation, yearsToRetire),
  );
  // 25x annual future expense (4% safe withdrawal rule)
  const requiredCorpus = futureMonthlyExpense * 12 * 25;
  const projectedExistingSavings = Math.round(
    Math.max(0, input.currentSavings) * Math.pow(1 + annualReturn, yearsToRetire),
  );
  const gap = Math.max(0, requiredCorpus - projectedExistingSavings);

  const n = yearsToRetire * 12;
  const r = annualReturn / 12;
  let monthlyInvestmentNeeded = 0;
  if (gap > 0) {
    if (r === 0) {
      monthlyInvestmentNeeded = Math.round(gap / n);
    } else {
      monthlyInvestmentNeeded = Math.round((gap * r) / (Math.pow(1 + r, n) - 1));
    }
  }

  return {
    yearsToRetire,
    futureMonthlyExpense,
    requiredCorpus,
    projectedExistingSavings,
    monthlyInvestmentNeeded,
  };
}

export type UnitCategory = "length" | "weight" | "temperature" | "area" | "data";

export interface UnitDef {
  id: string;
  label: string;
  toBase: (v: number) => number;
  fromBase: (v: number) => number;
}

export const UNIT_CATALOG: Record<UnitCategory, { label: string; units: UnitDef[] }> = {
  length: {
    label: "Panjang",
    units: [
      { id: "mm", label: "Milimeter (mm)", toBase: (v) => v / 1000, fromBase: (v) => v * 1000 },
      { id: "cm", label: "Sentimeter (cm)", toBase: (v) => v / 100, fromBase: (v) => v * 100 },
      { id: "m", label: "Meter (m)", toBase: (v) => v, fromBase: (v) => v },
      { id: "km", label: "Kilometer (km)", toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
      { id: "in", label: "Inci (in)", toBase: (v) => v * 0.0254, fromBase: (v) => v / 0.0254 },
      { id: "ft", label: "Kaki (ft)", toBase: (v) => v * 0.3048, fromBase: (v) => v / 0.3048 },
      { id: "mi", label: "Mil (mi)", toBase: (v) => v * 1609.344, fromBase: (v) => v / 1609.344 },
    ],
  },
  weight: {
    label: "Berat",
    units: [
      { id: "mg", label: "Miligram (mg)", toBase: (v) => v / 1000, fromBase: (v) => v * 1000 },
      { id: "g", label: "Gram (g)", toBase: (v) => v, fromBase: (v) => v },
      { id: "ons", label: "Ons (100g)", toBase: (v) => v * 100, fromBase: (v) => v / 100 },
      { id: "kg", label: "Kilogram (kg)", toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
      { id: "ton", label: "Ton (t)", toBase: (v) => v * 1_000_000, fromBase: (v) => v / 1_000_000 },
      { id: "lb", label: "Pon (lb)", toBase: (v) => v * 453.59237, fromBase: (v) => v / 453.59237 },
      { id: "oz", label: "Ounce (oz)", toBase: (v) => v * 28.34952, fromBase: (v) => v / 28.34952 },
    ],
  },
  temperature: {
    label: "Suhu",
    units: [
      { id: "c", label: "Celsius (°C)", toBase: (v) => v, fromBase: (v) => v },
      {
        id: "f",
        label: "Fahrenheit (°F)",
        toBase: (v) => ((v - 32) * 5) / 9,
        fromBase: (v) => (v * 9) / 5 + 32,
      },
      { id: "k", label: "Kelvin (K)", toBase: (v) => v - 273.15, fromBase: (v) => v + 273.15 },
    ],
  },
  area: {
    label: "Luas",
    units: [
      { id: "m2", label: "Meter Persegi (m²)", toBase: (v) => v, fromBase: (v) => v },
      { id: "are", label: "Are (100 m²)", toBase: (v) => v * 100, fromBase: (v) => v / 100 },
      { id: "ha", label: "Hektare (ha)", toBase: (v) => v * 10_000, fromBase: (v) => v / 10_000 },
      { id: "km2", label: "Kilometer Persegi (km²)", toBase: (v) => v * 1_000_000, fromBase: (v) => v / 1_000_000 },
      { id: "ft2", label: "Kaki Persegi (ft²)", toBase: (v) => v * 0.092903, fromBase: (v) => v / 0.092903 },
    ],
  },
  data: {
    label: "Data Digital",
    units: [
      { id: "b", label: "Byte (B)", toBase: (v) => v, fromBase: (v) => v },
      { id: "kb", label: "Kilobyte (KB)", toBase: (v) => v * 1024, fromBase: (v) => v / 1024 },
      { id: "mb", label: "Megabyte (MB)", toBase: (v) => v * 1024 ** 2, fromBase: (v) => v / 1024 ** 2 },
      { id: "gb", label: "Gigabyte (GB)", toBase: (v) => v * 1024 ** 3, fromBase: (v) => v / 1024 ** 3 },
      { id: "tb", label: "Terabyte (TB)", toBase: (v) => v * 1024 ** 4, fromBase: (v) => v / 1024 ** 4 },
    ],
  },
};

export function convertUnit(
  value: number,
  category: UnitCategory,
  fromId: string,
  toId: string,
): number {
  const safe = Number.isFinite(value) ? value : 0;
  const list = UNIT_CATALOG[category].units;
  const from = list.find((u) => u.id === fromId);
  const to = list.find((u) => u.id === toId);
  if (!from || !to) return safe;
  const baseVal = from.toBase(safe);
  const res = to.fromBase(baseVal);
  return Number(res.toPrecision(10));
}
