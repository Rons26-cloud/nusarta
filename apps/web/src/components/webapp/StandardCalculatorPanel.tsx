"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, Check, Copy, Delete, History, Trash2 } from "lucide-react";
import { evaluateMathExpression, type AngleMode } from "@/lib/calculator-engine";
import {
  formatExpressionDisplay,
  getShortCurrencyPrefix,
  isZeroDecimalCurrency,
} from "@/lib/currency-input";
import { formatIdr } from "@/lib/finance-api";

interface CalcHistoryItem {
  id: string;
  expression: string;
  displayExpr: string;
  result: string;
  at: string;
}

const CALC_HISTORY_NAME = "nusarta.calc_history.v1";

function formatCalcNumber(num: number, currencyCode: string, asMoney: boolean): string {
  if (!Number.isFinite(num)) return "0";
  if (asMoney && Math.abs(num) < 1e14) {
    return formatIdr(
      isZeroDecimalCurrency(currencyCode) ? Math.round(num) : num,
      currencyCode,
    );
  }
  if (Math.abs(num) >= 1e12 || (Math.abs(num) > 0 && Math.abs(num) < 1e-7)) {
    return num.toExponential(6);
  }
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 8 }).format(num);
}

export function StandardCalculatorPanel({
  currencyCode = "IDR",
  onSendToFx,
}: {
  currencyCode?: string;
  onSendToFx?: (amount: number, fromCurrency: string) => void;
}) {
  const [expression, setExpression] = useState("");
  const [scientific, setScientific] = useState(false);
  const [angleMode, setAngleMode] = useState<AngleMode>("DEG");
  const [moneyMode, setMoneyMode] = useState(true);
  const [justEvaluated, setJustEvaluated] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<CalcHistoryItem[]>([]);

  const currencyPrefix = getShortCurrencyPrefix(currencyCode);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CALC_HISTORY_NAME);
      if (raw) {
        const parsed = JSON.parse(raw) as CalcHistoryItem[];
        if (Array.isArray(parsed)) setHistory(parsed.slice(0, 20));
      }
    } catch {
      /* ignore */
    }
  }, []);

  const persistHistory = useCallback((next: CalcHistoryItem[]) => {
    setHistory(next);
    try {
      window.localStorage.setItem(CALC_HISTORY_NAME, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, []);

  const liveEval = useMemo(
    () => evaluateMathExpression(expression, angleMode),
    [expression, angleMode],
  );

  const formattedExpr = useMemo(() => formatExpressionDisplay(expression), [expression]);

  const appendToken = useCallback(
    (token: string) => {
      setErrorMsg(null);
      setExpression((prev) => {
        const isOperator = /^[+\-×÷−^%]$/.test(token);
        if (justEvaluated && !isOperator) {
          setJustEvaluated(false);
          return token;
        }
        setJustEvaluated(false);
        return prev + token;
      });
    },
    [justEvaluated],
  );

  const handleClear = useCallback(() => {
    setExpression("");
    setErrorMsg(null);
    setJustEvaluated(false);
  }, []);

  const handleBackspace = useCallback(() => {
    setErrorMsg(null);
    setJustEvaluated(false);
    setExpression((prev) => prev.slice(0, -1));
  }, []);

  const handleEvaluate = useCallback(() => {
    if (!expression.trim()) return;
    const res = evaluateMathExpression(expression, angleMode);
    if (res.error || res.value === null) {
      setErrorMsg(res.error ?? "Perhitungan tidak valid");
      return;
    }
    const formatted = String(res.value);
    const nextItem: CalcHistoryItem = {
      id: `calc-${Date.now()}`,
      expression,
      displayExpr: formatExpressionDisplay(expression),
      result: formatCalcNumber(res.value, currencyCode, moneyMode),
      at: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
    };
    persistHistory([nextItem, ...history].slice(0, 20));
    setExpression(formatted);
    setErrorMsg(null);
    setJustEvaluated(true);
  }, [expression, angleMode, currencyCode, moneyMode, history, persistHistory]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (/^[0-9.()]$/.test(e.key)) {
        e.preventDefault();
        appendToken(e.key);
      } else if (e.key === "+") {
        e.preventDefault();
        appendToken("+");
      } else if (e.key === "-") {
        e.preventDefault();
        appendToken("−");
      } else if (e.key === "*") {
        e.preventDefault();
        appendToken("×");
      } else if (e.key === "/") {
        e.preventDefault();
        appendToken("÷");
      } else if (e.key === "%") {
        e.preventDefault();
        appendToken("%");
      } else if (e.key === "^") {
        e.preventDefault();
        appendToken("^");
      } else if (e.key === "Enter" || e.key === "=") {
        e.preventDefault();
        handleEvaluate();
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === "Escape") {
        e.preventDefault();
        handleClear();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [appendToken, handleEvaluate, handleBackspace, handleClear]);

  async function handleCopy() {
    const val =
      liveEval.value !== null
        ? moneyMode
          ? formatCalcNumber(liveEval.value, currencyCode, true)
          : String(liveEval.value)
        : expression.trim();
    if (!val) return;
    try {
      await navigator.clipboard.writeText(val);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  }

  const quickAddValues = isZeroDecimalCurrency(currencyCode)
    ? [
        { label: "+10rb", val: "10000" },
        { label: "+50rb", val: "50000" },
        { label: "+100rb", val: "100000" },
        { label: "+1jt", val: "1000000" },
      ]
    : [
        { label: "+10", val: "10" },
        { label: "+50", val: "50" },
        { label: "+100", val: "100" },
        { label: "+1.000", val: "1000" },
      ];

  const numBtn =
    "flex h-12 items-center justify-center rounded-2xl border border-border bg-background font-display text-base font-bold text-foreground transition-colors hover:border-brand/50 hover:bg-muted active:scale-[0.98]";
  const opBtn =
    "flex h-12 items-center justify-center rounded-2xl border border-brand/25 bg-nusa-primary/10 font-display text-base font-bold text-brand transition-colors hover:bg-nusa-primary/20 active:scale-[0.98]";
  const sciBtn =
    "flex h-10 items-center justify-center rounded-xl border border-border bg-muted/60 text-xs font-semibold text-foreground transition-colors hover:border-brand/50 hover:bg-muted active:scale-[0.98]";

  return (
    <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
      <div className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-muted p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setScientific(false)}
              className={`rounded-lg px-3 py-1.5 transition-colors ${
                !scientific ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
              }`}
            >
              Standar
            </button>
            <button
              type="button"
              onClick={() => setScientific(true)}
              className={`rounded-lg px-3 py-1.5 transition-colors ${
                scientific ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
              }`}
            >
              Ilmiah
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMoneyMode((m) => !m)}
              className={`rounded-xl border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                moneyMode
                  ? "border-brand bg-nusa-primary/15 text-brand"
                  : "border-border bg-muted text-muted-foreground"
              }`}
            >
              Format {currencyPrefix} ({currencyCode})
            </button>
            {scientific && (
              <button
                type="button"
                onClick={() => setAngleMode((m) => (m === "DEG" ? "RAD" : "DEG"))}
                className="rounded-xl border border-border bg-muted px-2.5 py-1 text-[11px] font-bold text-foreground hover:border-brand"
              >
                {angleMode}
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1 rounded-xl border border-border bg-background px-2.5 py-1 text-[11px] font-semibold text-muted-foreground hover:border-brand hover:text-foreground"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-positive" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Disalin" : "Salin"}
            </button>
            {onSendToFx && liveEval.value !== null && liveEval.value > 0 && (
              <button
                type="button"
                onClick={() => onSendToFx(liveEval.value as number, currencyCode)}
                className="inline-flex items-center gap-1 rounded-xl bg-nusa-gold px-2.5 py-1 text-[11px] font-bold text-nusa-deepest hover:bg-nusa-goldlight"
              >
                <ArrowLeftRight className="h-3 w-3" />
                Ke Kurs
              </button>
            )}
          </div>
        </div>

        {/* Display screen with live thousand-dot preview */}
        <div className="mt-4 rounded-2xl border border-nusa-gold/25 bg-gradient-to-br from-[#042A21] via-[#063E30] to-[#08523F] p-5 text-right text-white shadow-inner">
          <div className="min-h-[20px] truncate text-xs font-medium text-[#B7CBBF]">
            {formattedExpr || `Mode ${moneyMode ? currencyCode : "Angka"}`}
          </div>
          <input
            type="text"
            value={expression}
            onChange={(e) => {
              setJustEvaluated(false);
              setErrorMsg(null);
              setExpression(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleEvaluate();
              }
            }}
            placeholder="0"
            aria-label="Ekspresi kalkulator"
            className="mt-1 w-full bg-transparent text-right font-display text-2xl font-extrabold tracking-tight text-white outline-none placeholder:text-white/40 sm:text-3xl"
          />
          <div className="mt-2 min-h-[24px] text-base font-bold">
            {errorMsg ? (
              <span className="text-xs text-[#FF9B94]">{errorMsg}</span>
            ) : liveEval.value !== null ? (
              <span className="text-nusa-goldlight">
                = {formatCalcNumber(liveEval.value, currencyCode, moneyMode)}
              </span>
            ) : (
              <span className="text-xs font-normal text-white/45">
                Ketik angka atau gunakan tombol di bawah
              </span>
            )}
          </div>
        </div>

        {/* Quick nominal shortcuts */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {quickAddValues.map((q) => (
            <button
              key={q.label}
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setExpression((prev) => {
                  const trimmed = prev.trim();
                  if (!trimmed || justEvaluated) {
                    setJustEvaluated(false);
                    return q.val;
                  }
                  if (/[+\-×÷−^(]$/.test(trimmed)) return `${trimmed}${q.val}`;
                  return `${trimmed}+${q.val}`;
                });
              }}
              className="rounded-lg border border-border bg-muted/60 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground hover:border-brand hover:text-foreground"
            >
              {q.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => appendToken("000")}
            className="rounded-lg border border-border bg-muted/60 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground hover:border-brand hover:text-foreground"
          >
            .000
          </button>
        </div>

        {/* Scientific keypad */}
        {scientific && (
          <div className="mt-3 grid grid-cols-5 gap-2">
            {[
              { label: "sin", token: "sin(" },
              { label: "cos", token: "cos(" },
              { label: "tan", token: "tan(" },
              { label: "log", token: "log(" },
              { label: "ln", token: "ln(" },
              { label: "√", token: "√(" },
              { label: "x²", token: "^2" },
              { label: "xʸ", token: "^" },
              { label: "π", token: "π" },
              { label: "e", token: "e" },
              { label: "(", token: "(" },
              { label: ")", token: ")" },
              { label: "n!", token: "!" },
              { label: "|x|", token: "abs(" },
              { label: "000", token: "000" },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => appendToken(item.token)}
                className={sciBtn}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        {/* Standard keypad */}
        <div className="mt-3 grid grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={handleClear}
            className="flex h-12 items-center justify-center rounded-2xl border border-red-500/25 bg-red-500/10 font-display text-sm font-bold text-negative hover:bg-red-500/15"
          >
            AC
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Hapus satu karakter"
            className={opBtn}
          >
            <Delete className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => appendToken("%")} className={opBtn}>
            %
          </button>
          <button type="button" onClick={() => appendToken("÷")} className={opBtn}>
            ÷
          </button>

          {["7", "8", "9"].map((n) => (
            <button key={n} type="button" onClick={() => appendToken(n)} className={numBtn}>
              {n}
            </button>
          ))}
          <button type="button" onClick={() => appendToken("×")} className={opBtn}>
            ×
          </button>

          {["4", "5", "6"].map((n) => (
            <button key={n} type="button" onClick={() => appendToken(n)} className={numBtn}>
              {n}
            </button>
          ))}
          <button type="button" onClick={() => appendToken("−")} className={opBtn}>
            −
          </button>

          {["1", "2", "3"].map((n) => (
            <button key={n} type="button" onClick={() => appendToken(n)} className={numBtn}>
              {n}
            </button>
          ))}
          <button type="button" onClick={() => appendToken("+")} className={opBtn}>
            +
          </button>

          <button type="button" onClick={() => appendToken("00")} className={numBtn}>
            00
          </button>
          <button type="button" onClick={() => appendToken("0")} className={numBtn}>
            0
          </button>
          <button type="button" onClick={() => appendToken(".")} className={numBtn}>
            ,
          </button>
          <button
            type="button"
            onClick={handleEvaluate}
            className="flex h-12 items-center justify-center rounded-2xl bg-nusa-gold font-display text-lg font-extrabold text-nusa-deepest shadow-sm hover:bg-nusa-goldlight active:scale-[0.98]"
          >
            =
          </button>
        </div>
      </div>

      {/* History panel */}
      <aside className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-foreground">
            <History className="h-4 w-4 text-brand" />
            Riwayat Perhitungan
          </h3>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => persistHistory([])}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-negative/10 hover:text-negative"
            >
              <Trash2 className="h-3 w-3" />
              Bersihkan
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-border bg-muted/40 p-6 text-center text-xs text-muted-foreground">
            Belum ada riwayat hitungan. Tekan <strong>=</strong> atau <strong>Enter</strong> untuk
            menyimpan hasil perhitungan di sini.
          </div>
        ) : (
          <ul className="mt-4 max-h-[420px] divide-y divide-border overflow-y-auto">
            {history.map((item) => (
              <li key={item.id} className="py-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setExpression(item.expression);
                    setJustEvaluated(false);
                  }}
                  className="w-full rounded-xl p-1.5 text-right transition-colors hover:bg-muted/70"
                >
                  <p className="truncate text-xs text-muted-foreground">
                    {item.displayExpr || item.expression} ·{" "}
                    <span className="text-[10px]">{item.at}</span>
                  </p>
                  <p className="mt-0.5 font-display text-base font-bold text-brand">
                    = {item.result}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}
