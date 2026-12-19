"use client";

import { useMemo, useState } from "react";
import { Check, MessageCircle, Plus, Receipt, Trash2, Users } from "lucide-react";
import { formatIdr } from "@/lib/finance-api";
import {
  buildSplitBillWhatsappMessage,
  buildWhatsappUrl,
  calculateSplitBill,
  type SplitBillShare,
  type SplitParticipant,
} from "@/lib/split-bill";

export function SplitBillPanel({
  onSaveToReceivables,
}: {
  onSaveToReceivables: (title: string, unpaidShares: SplitBillShare[]) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [subtotal, setSubtotal] = useState("");
  const [taxPercent, setTaxPercent] = useState("10");
  const [servicePercent, setServicePercent] = useState("5");
  const [mode, setMode] = useState<"equal" | "custom">("equal");
  const [paymentNote, setPaymentNote] = useState("");
  const [participants, setParticipants] = useState<SplitParticipant[]>([
    { id: "p-1", name: "Saya", phone: "", customAmount: 0, paid: true },
    { id: "p-2", name: "", phone: "", customAmount: 0, paid: false },
  ]);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const result = useMemo(
    () =>
      calculateSplitBill({
        title,
        subtotal: Number(subtotal.replace(/[^0-9.]/g, "")) || 0,
        taxPercent: Number(taxPercent) || 0,
        servicePercent: Number(servicePercent) || 0,
        mode,
        participants,
      }),
    [title, subtotal, taxPercent, servicePercent, mode, participants],
  );

  function addPerson() {
    setParticipants((prev) => [
      ...prev,
      { id: `p-${Date.now()}`, name: "", phone: "", customAmount: 0, paid: false },
    ]);
  }

  function updatePerson(id: string, patch: Partial<SplitParticipant>) {
    setParticipants((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }

  function removePerson(id: string) {
    if (participants.length <= 2) return;
    setParticipants((prev) => prev.filter((p) => p.id !== id));
  }

  function handleShareAllWhatsapp() {
    if (result.shares.length === 0 || result.grandTotal <= 0) return;
    const msg = buildSplitBillWhatsappMessage(title, result, (n) => formatIdr(n), paymentNote);
    window.open(buildWhatsappUrl(msg), "_blank", "noopener,noreferrer");
  }

  async function handleSaveUnpaid() {
    const unpaid = result.shares.filter((s) => !s.paid && s.amount > 0);
    if (unpaid.length === 0) return;
    setSaving(true);
    setSavedNotice(null);
    try {
      await onSaveToReceivables(title.trim() || "Patungan", unpaid);
      setSavedNotice(`${unpaid.length} tagihan patungan berhasil dicatat ke daftar Piutang.`);
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground outline-none focus:border-brand sm:text-sm";

  return (
    <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
      <section className="space-y-4 rounded-3xl border border-border bg-card p-6 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
            <Users className="h-4 w-4 text-brand" />
            Patungan / Split Bill
          </h2>
          <div className="inline-flex rounded-xl bg-muted p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setMode("equal")}
              className={`rounded-lg px-2.5 py-1 ${
                mode === "equal" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
              }`}
            >
              Bagi Rata
            </button>
            <button
              type="button"
              onClick={() => setMode("custom")}
              className={`rounded-lg px-2.5 py-1 ${
                mode === "custom" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
              }`}
            >
              Per Item
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">Nama Acara / Tagihan</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Makan Malam Bareng"
              className={inputClass}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">Subtotal Tagihan</label>
            <input
              type="number"
              min="0"
              value={subtotal}
              onChange={(e) => setSubtotal(e.target.value)}
              placeholder="250000"
              className={inputClass}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">Pajak (%)</label>
            <input
              type="number"
              min="0"
              max="50"
              value={taxPercent}
              onChange={(e) => setTaxPercent(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">Biaya Layanan (%)</label>
            <input
              type="number"
              min="0"
              max="50"
              value={servicePercent}
              onChange={(e) => setServicePercent(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs text-muted-foreground">
            Info Rekening Tujuan (Opsional, untuk pesan WhatsApp)
          </label>
          <input
            type="text"
            value={paymentNote}
            onChange={(e) => setPaymentNote(e.target.value)}
            placeholder="Contoh: BCA 1234567890 a.n. Rony"
            className={inputClass}
          />
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-foreground">Peserta Patungan</span>
            <button
              type="button"
              onClick={addPerson}
              className="inline-flex items-center gap-1 rounded-lg bg-nusa-primary/10 px-2.5 py-1 text-[11px] font-bold text-brand hover:bg-nusa-primary/20"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Orang
            </button>
          </div>
          {participants.map((p, idx) => (
            <div
              key={p.id}
              className="grid grid-cols-1 gap-2 rounded-2xl border border-border bg-background p-3 sm:grid-cols-[1.2fr_1fr_auto]"
            >
              <input
                type="text"
                value={p.name}
                onChange={(e) => updatePerson(p.id, { name: e.target.value })}
                placeholder={`Nama orang ${idx + 1}`}
                className={inputClass}
              />
              {mode === "custom" ? (
                <input
                  type="number"
                  min="0"
                  value={p.customAmount || ""}
                  onChange={(e) =>
                    updatePerson(p.id, { customAmount: Number(e.target.value) || 0 })
                  }
                  placeholder="Nominal item"
                  className={inputClass}
                />
              ) : (
                <input
                  type="tel"
                  value={p.phone}
                  onChange={(e) => updatePerson(p.id, { phone: e.target.value })}
                  placeholder="No. WA (opsional)"
                  className={inputClass}
                />
              )}
              <div className="flex items-center justify-between gap-2 sm:justify-end">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={p.paid}
                    onChange={(e) => updatePerson(p.id, { paid: e.target.checked })}
                    className="h-4 w-4 accent-nusa-primary"
                  />
                  Lunas
                </label>
                {participants.length > 2 && (
                  <button
                    type="button"
                    onClick={() => removePerson(p.id)}
                    aria-label="Hapus peserta"
                    className="rounded-lg p-1.5 text-muted-foreground hover:text-negative"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col justify-between rounded-3xl border border-border bg-card p-6 shadow-sm">
        <div>
          <h3 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
            <Receipt className="h-4 w-4 text-brand" />
            Ringkasan Pembagian
          </h3>
          <div className="mt-4 space-y-1.5 rounded-2xl bg-muted/50 p-4 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="font-semibold text-foreground">{formatIdr(result.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Pajak ({taxPercent || 0}%)</span>
              <span className="font-semibold text-foreground">{formatIdr(result.taxAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Layanan ({servicePercent || 0}%)</span>
              <span className="font-semibold text-foreground">
                {formatIdr(result.serviceAmount)}
              </span>
            </div>
            <div className="flex justify-between border-t border-border pt-2 text-sm font-extrabold text-foreground">
              <span>Total Akhir</span>
              <span className="text-brand">{formatIdr(result.grandTotal)}</span>
            </div>
          </div>

          <ul className="mt-4 divide-y divide-border text-xs">
            {result.shares.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-foreground">{s.name}</p>
                  <p className={s.paid ? "text-positive" : "text-amber-600 dark:text-amber-400"}>
                    {s.paid ? "Sudah bayar" : "Belum bayar"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-display font-bold text-foreground">
                    {formatIdr(s.amount)}
                  </span>
                  {!s.paid && s.amount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const msg = `Halo ${s.name}, bagian patungan "${title || "Tagihan"}" sebesar ${formatIdr(s.amount)}.${paymentNote ? ` Transfer ke: ${paymentNote}` : ""}`;
                        window.open(buildWhatsappUrl(msg, s.phone), "_blank", "noopener,noreferrer");
                      }}
                      title={`Kirim WA ke ${s.name}`}
                      className="rounded-lg bg-emerald-600/15 p-1.5 text-emerald-700 hover:bg-emerald-600/25 dark:text-emerald-300"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>

          {savedNotice && (
            <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-positive/10 px-3 py-2 text-xs font-medium text-positive">
              <Check className="h-3.5 w-3.5 shrink-0" />
              {savedNotice}
            </p>
          )}
        </div>

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            disabled={saving || result.shares.filter((s) => !s.paid && s.amount > 0).length === 0}
            onClick={() => void handleSaveUnpaid()}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-nusa-gold px-4 py-2.5 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight disabled:opacity-50"
          >
            {saving ? "Menyimpan..." : "Catat Belum Bayar ke Piutang"}
          </button>
          <button
            type="button"
            disabled={result.grandTotal <= 0 || result.shares.length === 0}
            onClick={handleShareAllWhatsapp}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#168A4A] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#12733D] disabled:opacity-50"
          >
            <MessageCircle className="h-4 w-4" />
            Bagikan Ringkasan via WhatsApp
          </button>
        </div>
      </section>
    </div>
  );
}
