export interface SplitParticipant {
  id: string;
  name: string;
  phone: string;
  customAmount?: number;
  paid: boolean;
}

export interface SplitBillInput {
  title: string;
  subtotal: number;
  taxPercent: number;
  servicePercent: number;
  mode: "equal" | "custom";
  participants: SplitParticipant[];
}

export interface SplitBillShare {
  id: string;
  name: string;
  phone: string;
  amount: number;
  paid: boolean;
}

export interface SplitBillResult {
  subtotal: number;
  taxAmount: number;
  serviceAmount: number;
  grandTotal: number;
  shares: SplitBillShare[];
}

export function calculateSplitBill(input: SplitBillInput): SplitBillResult {
  const subtotal = Math.max(0, Number.isFinite(input.subtotal) ? input.subtotal : 0);
  const taxPct = Math.max(0, Math.min(50, Number.isFinite(input.taxPercent) ? input.taxPercent : 0));
  const svcPct = Math.max(
    0,
    Math.min(50, Number.isFinite(input.servicePercent) ? input.servicePercent : 0),
  );
  const taxAmount = Math.round((subtotal * taxPct) / 100);
  const serviceAmount = Math.round((subtotal * svcPct) / 100);
  const grandTotal = subtotal + taxAmount + serviceAmount;

  const people = input.participants.filter((p) => p.name.trim().length > 0);
  if (people.length === 0) {
    return { subtotal, taxAmount, serviceAmount, grandTotal, shares: [] };
  }

  if (input.mode === "custom") {
    const rawSum = people.reduce((s, p) => s + Math.max(0, p.customAmount ?? 0), 0);
    const extraMultiplier = rawSum > 0 ? grandTotal / rawSum : 1;
    const shares = people.map((p) => ({
      id: p.id,
      name: p.name.trim(),
      phone: p.phone.trim(),
      amount: Math.round(Math.max(0, p.customAmount ?? 0) * extraMultiplier),
      paid: p.paid,
    }));
    return { subtotal, taxAmount, serviceAmount, grandTotal, shares };
  }

  const baseShare = Math.floor(grandTotal / people.length);
  let remainder = grandTotal - baseShare * people.length;
  const shares = people.map((p) => {
    const extra = remainder > 0 ? 1 : 0;
    if (remainder > 0) remainder -= 1;
    return {
      id: p.id,
      name: p.name.trim(),
      phone: p.phone.trim(),
      amount: baseShare + extra,
      paid: p.paid,
    };
  });

  return { subtotal, taxAmount, serviceAmount, grandTotal, shares };
}

export function normalizeWhatsappPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits;
}

export function buildWhatsappUrl(message: string, phone?: string): string {
  const cleanPhone = phone ? normalizeWhatsappPhone(phone) : "";
  const encoded = encodeURIComponent(message);
  return cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function buildSplitBillWhatsappMessage(
  title: string,
  result: SplitBillResult,
  formatMoney: (n: number) => string,
  paymentNote?: string,
): string {
  const lines = [
    `*Patungan: ${title.trim() || "Tagihan Bersama"}*`,
    `Total: ${formatMoney(result.grandTotal)}`,
    "",
    "Rincian per orang:",
    ...result.shares.map(
      (s) => `- ${s.name}: ${formatMoney(s.amount)} ${s.paid ? "(Lunas)" : "(Belum bayar)"}`,
    ),
  ];
  if (paymentNote?.trim()) {
    lines.push("", `Transfer ke: ${paymentNote.trim()}`);
  }
  lines.push("", "Dicatat dengan NUSARTA");
  return lines.join("\n");
}

export function buildDebtReminderWhatsappMessage(params: {
  personName: string;
  amountFormatted: string;
  note?: string;
  dueDate?: string | null;
}): string {
  const lines = [
    `Halo ${params.personName}, izin mengingatkan tagihan patungan/pinjaman sebesar *${params.amountFormatted}*`,
  ];
  if (params.note?.trim()) lines.push(`Keterangan: ${params.note.trim()}`);
  if (params.dueDate) lines.push(`Jatuh tempo: ${params.dueDate}`);
  lines.push("Terima kasih!");
  return lines.join("\n");
}
