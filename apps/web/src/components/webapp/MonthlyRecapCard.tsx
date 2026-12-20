"use client";

import { useState } from "react";
import { Download, Eye, EyeOff, MessageCircle, Share2 } from "lucide-react";
import { buildMonthlyRecapWhatsappText } from "@/lib/engagement-tools";
import { formatIdr } from "@/lib/finance-api";
import { buildWhatsappUrl } from "@/lib/split-bill";

export function MonthlyRecapCard({
  monthLabel,
  healthScore,
  healthGrade,
  savingsRate,
  totalIncome,
  totalExpense,
  net,
  topCategoryName,
  topCategoryAmount,
  currencyCode,
}: {
  monthLabel: string;
  healthScore: number;
  healthGrade: string;
  savingsRate: number;
  totalIncome: number;
  totalExpense: number;
  net: number;
  topCategoryName: string | null;
  topCategoryAmount: number;
  currencyCode: string;
}) {
  const [hideAmounts, setHideAmounts] = useState(false);

  const fmt = (v: number) =>
    hideAmounts ? `${currencyCode === "IDR" ? "Rp" : currencyCode} ••••••••` : formatIdr(v, currencyCode);

  function handleDownloadPng() {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Deep NUSARTA emerald gradient background
    const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
    grad.addColorStop(0, "#031D16");
    grad.addColorStop(0.55, "#063E30");
    grad.addColorStop(1, "#085742");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1350);

    // Subtle gold radial highlight
    const glow = ctx.createRadialGradient(880, 220, 40, 880, 220, 440);
    glow.addColorStop(0, "rgba(241, 199, 91, 0.24)");
    glow.addColorStop(1, "rgba(241, 199, 91, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1080, 1350);

    // Outer frame border
    ctx.strokeStyle = "rgba(241, 199, 91, 0.35)";
    ctx.lineWidth = 3;
    ctx.strokeRect(48, 48, 984, 1254);

    // Brand header
    ctx.fillStyle = "#F1C75B";
    ctx.font = "800 44px system-ui, -apple-system, sans-serif";
    ctx.fillText("NUSARTA", 92, 146);

    ctx.fillStyle = "#CFE0D7";
    ctx.font = "500 26px system-ui, -apple-system, sans-serif";
    ctx.fillText(`Rekap Keuangan · ${monthLabel}`, 92, 194);

    // Health score highlight box
    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    ctx.fillRect(92, 250, 896, 230);

    ctx.fillStyle = "#CFE0D7";
    ctx.font = "600 26px system-ui, -apple-system, sans-serif";
    ctx.fillText("Skor Kesehatan Keuangan", 132, 312);

    ctx.fillStyle = "#F1C75B";
    ctx.font = "800 96px system-ui, -apple-system, sans-serif";
    ctx.fillText(`${healthScore}`, 132, 424);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 34px system-ui, -apple-system, sans-serif";
    ctx.fillText(`/ 100 · ${healthGrade}`, 290, 412);

    ctx.fillStyle = "#86DDB0";
    ctx.font = "600 28px system-ui, -apple-system, sans-serif";
    ctx.fillText(`Rasio Tabungan: ${savingsRate}%`, 132, 462);

    // Metrics rows
    const rows = [
      { label: "Total Pemasukan", val: fmt(totalIncome), color: "#86DDB0" },
      { label: "Total Pengeluaran", val: fmt(totalExpense), color: "#FF9B94" },
      { label: "Arus Kas Bersih", val: fmt(net), color: "#F1C75B" },
      {
        label: "Pos Pengeluaran Terbesar",
        val: topCategoryName ? `${topCategoryName} (${fmt(topCategoryAmount)})` : "-",
        color: "#FFFFFF",
      },
    ];

    let y = 550;
    for (const row of rows) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.07)";
      ctx.fillRect(92, y, 896, 126);
      ctx.fillStyle = "#CFE0D7";
      ctx.font = "500 24px system-ui, -apple-system, sans-serif";
      ctx.fillText(row.label, 132, y + 46);
      ctx.fillStyle = row.color;
      ctx.font = "800 36px system-ui, -apple-system, sans-serif";
      ctx.fillText(row.val, 132, y + 98);
      y += 150;
    }

    // Footer tagline
    ctx.fillStyle = "#F4E7C0";
    ctx.font = "700 28px system-ui, -apple-system, sans-serif";
    ctx.fillText("Keuanganmu, Dalam Kendalimu.", 92, 1220);
    ctx.fillStyle = "#9EB8AC";
    ctx.font = "500 22px system-ui, -apple-system, sans-serif";
    ctx.fillText("nusarta.nusarta-official.workers.dev", 92, 1260);

    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `nusarta-rekap-${new Date().toISOString().slice(0, 7)}.png`;
    a.click();
  }

  function handleShareWhatsapp() {
    const msg = buildMonthlyRecapWhatsappText({
      monthLabel,
      healthScore,
      healthGrade,
      savingsRate,
      incomeFormatted: formatIdr(totalIncome, currencyCode),
      expenseFormatted: formatIdr(totalExpense, currencyCode),
      netFormatted: formatIdr(net, currencyCode),
      topCategoryName,
      hideAmounts,
    });
    window.open(buildWhatsappUrl(msg), "_blank", "noopener,noreferrer");
  }

  return (
    <section className="overflow-hidden rounded-3xl border border-nusa-gold/35 bg-gradient-to-br from-[#042A21] via-[#063E30] to-[#085742] p-6 text-white shadow-lg">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-nusa-gold/35 bg-white/10 px-3 py-1 text-[11px] font-bold text-nusa-goldlight">
            <Share2 className="h-3 w-3" />
            Kartu Rekap Siap Bagikan · {monthLabel}
          </span>
          <h2 className="mt-2 font-display text-lg font-extrabold text-white">
            Skor Keuangan {healthScore}/100 ({healthGrade})
          </h2>
          <p className="mt-0.5 text-xs text-[#CFE0D7]">
            Rasio tabungan <strong className="text-nusa-goldlight">{savingsRate}%</strong>
            {topCategoryName ? (
              <>
                {" "}
                · Pos terbesar: <strong>{topCategoryName}</strong>
              </>
            ) : null}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setHideAmounts((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#F4E7C0] hover:bg-white/20"
        >
          {hideAmounts ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          {hideAmounts ? "Nominal Disembunyikan" : "Sembunyikan Nominal"}
        </button>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-white/10 p-3.5 text-xs">
          <p className="text-[#CFE0D7]">Pemasukan</p>
          <p className="mt-1 font-display text-base font-bold text-[#86DDB0]">{fmt(totalIncome)}</p>
        </div>
        <div className="rounded-2xl bg-white/10 p-3.5 text-xs">
          <p className="text-[#CFE0D7]">Pengeluaran</p>
          <p className="mt-1 font-display text-base font-bold text-[#FF9B94]">{fmt(totalExpense)}</p>
        </div>
        <div className="rounded-2xl bg-white/10 p-3.5 text-xs">
          <p className="text-[#CFE0D7]">Arus Kas Bersih</p>
          <p className="mt-1 font-display text-base font-bold text-nusa-goldlight">{fmt(net)}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleDownloadPng}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-nusa-gold px-4 py-2 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight"
        >
          <Download className="h-4 w-4" />
          Unduh Kartu PNG
        </button>
        <button
          type="button"
          onClick={handleShareWhatsapp}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/20"
        >
          <MessageCircle className="h-4 w-4 text-[#86DDB0]" />
          Bagikan ke WhatsApp
        </button>
      </div>
    </section>
  );
}
