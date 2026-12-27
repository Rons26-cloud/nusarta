"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Boxes,
  Building,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import {
  calculateDocumentTotals,
  computeArApAgingSummary,
  computeInventoryValuation,
  computeStraightLineDepreciation,
  type CommercialDocumentRecord,
  type FixedAssetRecord,
  type ProductRecord,
} from "@/lib/enterprise-erp-engine";
import { formatIdr } from "@/lib/finance-api";
import { getSupabaseClient } from "@/lib/supabase";
import { useWorkspace } from "./WorkspaceContext";

interface ApprovalRequestRecord {
  id: string;
  workspace_id: string;
  requester_name: string;
  title: string;
  category: string;
  amount: number;
  status: "pending" | "approved" | "rejected";
  created_at: string;
}

type ErpSubTab = "docs" | "inventory" | "assets" | "approvals";

export function EnterpriseErpView() {
  const { user, data, activeWorkspace, localePrefs } = useWorkspace();
  const [subTab, setSubTab] = useState<ErpSubTab>("docs");
  const [loading, setLoading] = useState(true);
  const [dbReady, setDbReady] = useState(false);
  const [docs, setDocs] = useState<CommercialDocumentRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [fixedAssets, setFixedAssets] = useState<FixedAssetRecord[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRequestRecord[]>([]);
  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  // Invoice / Bill form
  const [docType, setDocType] = useState<"invoice" | "bill">("invoice");
  const [contactName, setContactName] = useState("");
  const [itemDesc, setItemDesc] = useState("");
  const [itemQty, setItemQty] = useState("1");
  const [itemPrice, setItemPrice] = useState("");
  const [itemTaxPct, setItemTaxPct] = useState("11");
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });

  // Inventory product form
  const [sku, setSku] = useState("");
  const [prodName, setProdName] = useState("");
  const [costPrice, setCostPrice] = useState("");
  const [sellPrice, setSellPrice] = useState("");
  const [stockQty, setStockQty] = useState("10");

  // Fixed asset form
  const [assetCode, setAssetCode] = useState("");
  const [assetName, setAssetName] = useState("");
  const [assetCost, setAssetCost] = useState("");
  const [assetLife, setAssetLife] = useState("48");

  // Family approval request form
  const [reqTitle, setReqTitle] = useState("");
  const [reqAmount, setReqAmount] = useState("");

  const wsId = activeWorkspace?.id ?? `personal-local-${user?.id ?? "anon"}`;
  const isPersistedWs = Boolean(activeWorkspace) && !activeWorkspace!.id.startsWith("personal-local-");

  const loadErp = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client || !user || !isPersistedWs) {
      setDocs([]);
      setProducts([]);
      setFixedAssets([]);
      setApprovals([]);
      setDbReady(false);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [dRes, pRes, aRes, apRes] = await Promise.all([
        client
          .from("commercial_documents")
          .select("*")
          .eq("workspace_id", wsId)
          .order("issue_date", { ascending: false })
          .limit(100),
        client.from("products").select("*").eq("workspace_id", wsId).order("name"),
        client.from("fixed_assets").select("*").eq("workspace_id", wsId).order("acquisition_date", { ascending: false }),
        client.from("approval_requests").select("*").eq("workspace_id", wsId).order("created_at", { ascending: false }).limit(50),
      ]);
      if (dRes.error || pRes.error) {
        setDbReady(false);
      } else {
        setDocs((dRes.data ?? []) as CommercialDocumentRecord[]);
        setProducts((pRes.data ?? []) as ProductRecord[]);
        setFixedAssets(aRes.error ? [] : ((aRes.data ?? []) as FixedAssetRecord[]));
        setApprovals(apRes.error ? [] : ((apRes.data ?? []) as ApprovalRequestRecord[]));
        setDbReady(true);
      }
    } finally {
      setLoading(false);
    }
  }, [isPersistedWs, user, wsId]);

  useEffect(() => {
    void loadErp();
  }, [loadErp]);

  const arAp = useMemo(() => computeArApAgingSummary(docs), [docs]);
  const invVal = useMemo(() => computeInventoryValuation(products), [products]);
  const previewTotals = useMemo(
    () =>
      calculateDocumentTotals([
        {
          description: itemDesc || "Item",
          quantity: Number(itemQty) || 1,
          unitPrice: Number(itemPrice) || 0,
          taxRatePct: Number(itemTaxPct) || 0,
        },
      ]),
    [itemDesc, itemQty, itemPrice, itemTaxPct],
  );

  function requireDbMessage(): boolean {
    if (!dbReady || !isPersistedWs) {
      setBanner({
        kind: "err",
        text: "Pilih ruang kerja bisnis atau keluarga yang aktif terlebih dahulu untuk menyimpan data ini.",
      });
      return false;
    }
    return true;
  }

  async function handleCreateDoc(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    if (!requireDbMessage()) return;
    const client = getSupabaseClient();
    if (!client || !user) return;
    if (!contactName.trim() || previewTotals.totalAmount <= 0) {
      setBanner({ kind: "err", text: "Isi nama pelanggan/pemasok dan nominal yang valid." });
      return;
    }
    setSaving(true);
    try {
      const prefix = docType === "invoice" ? "INV" : "BILL";
      const docNumber = `${prefix}-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(100 + Math.random() * 900)}`;
      const { error } = await client.from("commercial_documents").insert({
        workspace_id: wsId,
        doc_type: docType,
        doc_number: docNumber,
        contact_name: contactName.trim(),
        due_date: dueDate,
        currency_code: localePrefs.currency,
        subtotal: previewTotals.subtotal,
        tax_amount: previewTotals.taxAmount,
        total_amount: previewTotals.totalAmount,
        paid_amount: 0,
        status: "issued",
        notes: itemDesc.trim() || null,
        created_by: user.id,
      });
      if (error) throw new Error(error.message);
      setContactName("");
      setItemDesc("");
      setItemPrice("");
      setBanner({ kind: "ok", text: `${docNumber} berhasil diterbitkan.` });
      await loadErp();
    } catch (err) {
      setBanner({ kind: "err", text: err instanceof Error ? err.message : "Gagal membuat dokumen." });
    } finally {
      setSaving(false);
    }
  }

  async function handleMarkDocPaid(doc: CommercialDocumentRecord) {
    const client = getSupabaseClient();
    if (!client) return;
    const { error } = await client
      .from("commercial_documents")
      .update({ paid_amount: doc.total_amount, status: "paid" })
      .eq("id", doc.id);
    if (!error) {
      setBanner({ kind: "ok", text: `${doc.doc_number} ditandai LUNAS.` });
      await loadErp();
    }
  }

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    if (!requireDbMessage()) return;
    const client = getSupabaseClient();
    if (!client) return;
    setSaving(true);
    try {
      const { error } = await client.from("products").insert({
        workspace_id: wsId,
        sku: sku.trim().toUpperCase(),
        name: prodName.trim(),
        cost_price: Number(costPrice) || 0,
        selling_price: Number(sellPrice) || 0,
        stock_on_hand: Number(stockQty) || 0,
      });
      if (error) throw new Error(error.message);
      setSku("");
      setProdName("");
      setCostPrice("");
      setSellPrice("");
      setBanner({ kind: "ok", text: "Produk & stok inventaris ditambahkan." });
      await loadErp();
    } catch (err) {
      setBanner({ kind: "err", text: err instanceof Error ? err.message : "Gagal menambah produk." });
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateAsset(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    if (!requireDbMessage()) return;
    const client = getSupabaseClient();
    if (!client) return;
    setSaving(true);
    try {
      const { error } = await client.from("fixed_assets").insert({
        workspace_id: wsId,
        asset_code: assetCode.trim().toUpperCase(),
        name: assetName.trim(),
        acquisition_cost: Number(assetCost) || 0,
        useful_life_months: Math.max(1, Number(assetLife) || 48),
      });
      if (error) throw new Error(error.message);
      setAssetCode("");
      setAssetName("");
      setAssetCost("");
      setBanner({ kind: "ok", text: "Aset tetap & jadwal depresiasi garis lurus tersimpan." });
      await loadErp();
    } catch (err) {
      setBanner({ kind: "err", text: err instanceof Error ? err.message : "Gagal menyimpan aset tetap." });
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateApproval(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    if (!requireDbMessage()) return;
    const client = getSupabaseClient();
    if (!client || !user) return;
    setSaving(true);
    try {
      const { error } = await client.from("approval_requests").insert({
        workspace_id: wsId,
        requested_by: user.id,
        requester_name: data.profile?.display_name || user.email?.split("@")[0] || "Anggota",
        title: reqTitle.trim(),
        amount: Number(reqAmount) || 0,
        currency_code: localePrefs.currency,
        status: "pending",
      });
      if (error) throw new Error(error.message);
      setReqTitle("");
      setReqAmount("");
      setBanner({ kind: "ok", text: "Permintaan persetujuan dana dikirim." });
      await loadErp();
    } catch (err) {
      setBanner({ kind: "err", text: err instanceof Error ? err.message : "Gagal membuat permintaan." });
    } finally {
      setSaving(false);
    }
  }

  async function handleDecideApproval(id: string, status: "approved" | "rejected") {
    const client = getSupabaseClient();
    if (!client || !user) return;
    await client
      .from("approval_requests")
      .update({ status, decided_by: user.id, decided_at: new Date().toISOString() })
      .eq("id", id);
    await loadErp();
  }

  return (
    <div className="space-y-6">
      {/* Operational Business & Family KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-xs">
          <p className="text-xs font-semibold text-muted-foreground">Piutang Usaha</p>
          <p className="mt-1 truncate font-display text-base font-extrabold tabular-nums text-positive sm:text-lg">
            {formatIdr(arAp.totalReceivable)}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {arAp.overdueInvoicesCount} faktur jatuh tempo
          </p>
        </div>
        <div className="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-xs">
          <p className="text-xs font-semibold text-muted-foreground">Hutang Usaha</p>
          <p className="mt-1 truncate font-display text-base font-extrabold tabular-nums text-negative sm:text-lg">
            {formatIdr(arAp.totalPayable)}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {arAp.overdueBillsCount} tagihan jatuh tempo
          </p>
        </div>
        <div className="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-xs">
          <p className="text-xs font-semibold text-muted-foreground">Nilai Persediaan</p>
          <p className="mt-1 truncate font-display text-base font-extrabold tabular-nums text-foreground sm:text-lg">
            {formatIdr(invVal.totalCostValue)}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {invVal.totalSkuCount} SKU · {invVal.lowStockProducts.length} stok menipis
          </p>
        </div>
        <div className="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-xs">
          <p className="text-xs font-semibold text-muted-foreground">Menunggu Persetujuan</p>
          <p className="mt-1 truncate font-display text-base font-extrabold tabular-nums text-foreground sm:text-lg">
            {approvals.filter((a) => a.status === "pending").length}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {fixedAssets.length} aset tetap terdaftar
          </p>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
          {(
            [
              { id: "docs", label: "Faktur & Tagihan", icon: FileText },
              { id: "inventory", label: "Stok & Produk", icon: Boxes },
              { id: "assets", label: "Aset Tetap", icon: Building },
              { id: "approvals", label: "Persetujuan Dana", icon: ClipboardCheck },
            ] as Array<{ id: ErpSubTab; label: string; icon: typeof FileText }>
          ).map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold ${
                  active
                    ? "bg-[#052D22] text-white dark:bg-nusa-gold dark:text-[#031D16]"
                    : "border border-border bg-card text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => void loadErp()}
          className="inline-flex items-center gap-1 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Segarkan
        </button>
      </div>

      {banner && (
        <div
          role={banner.kind === "err" ? "alert" : "status"}
          className={`flex items-start gap-2 rounded-2xl border px-4 py-3 text-xs font-medium ${
            banner.kind === "ok"
              ? "border-emerald-500/35 bg-emerald-500/10 text-positive"
              : "border-red-500/35 bg-red-500/10 text-negative"
          }`}
        >
          {banner.kind === "ok" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* TAB 1: INVOICES AR & BILLS AP */}
      {subTab === "docs" && (
        <div className="space-y-5">
          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-display text-base font-extrabold text-foreground">
              Terbitkan Sales Invoice (AR) / Purchase Bill (AP)
            </h2>
            <form onSubmit={handleCreateDoc} className="mt-4 grid gap-3 text-xs sm:grid-cols-3">
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value as "invoice" | "bill")}
                className="rounded-xl border border-border bg-background px-3 py-2 font-semibold"
              >
                <option value="invoice">Sales Invoice (Piutang AR)</option>
                <option value="bill">Purchase Bill (Hutang AP)</option>
              </select>
              <input
                type="text"
                required
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder={docType === "invoice" ? "Nama Pelanggan" : "Nama Pemasok / Supplier"}
                className="rounded-xl border border-border bg-background px-3 py-2"
              />
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                aria-label="Tanggal jatuh tempo"
                className="rounded-xl border border-border bg-background px-3 py-2"
              />
              <input
                type="text"
                required
                value={itemDesc}
                onChange={(e) => setItemDesc(e.target.value)}
                placeholder="Deskripsi Barang / Jasa"
                className="rounded-xl border border-border bg-background px-3 py-2"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min={1}
                  value={itemQty}
                  onChange={(e) => setItemQty(e.target.value)}
                  placeholder="Qty"
                  className="rounded-xl border border-border bg-background px-2 py-2 tabular-nums"
                />
                <input
                  type="number"
                  min={1}
                  required
                  value={itemPrice}
                  onChange={(e) => setItemPrice(e.target.value)}
                  placeholder="Harga"
                  className="col-span-2 rounded-xl border border-border bg-background px-2.5 py-2 tabular-nums"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={itemTaxPct}
                  onChange={(e) => setItemTaxPct(e.target.value)}
                  placeholder="PPN %"
                  className="w-20 rounded-xl border border-border bg-background px-2.5 py-2 tabular-nums"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#052D22] px-4 py-2 font-bold text-white hover:bg-[#074434] dark:bg-nusa-gold dark:text-[#031D16]"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-4 w-4" />}
                  Terbitkan ({formatIdr(previewTotals.totalAmount)})
                </button>
              </div>
            </form>
          </section>

          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h3 className="font-display text-sm font-bold text-foreground">
              Daftar Invoice &amp; Tagihan ({docs.length})
            </h3>
            {docs.length === 0 ? (
              <p className="mt-3 rounded-2xl bg-muted/60 p-4 text-xs text-muted-foreground">
                Belum ada Invoice AR atau Bill AP di workspace ini.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {docs.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-background px-4 py-3 text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-brand dark:text-nusa-goldlight">
                        {doc.doc_number}
                      </span>{" "}
                      · <span className="font-semibold">{doc.contact_name}</span>
                      <p className="text-[11px] text-muted-foreground">
                        Jatuh tempo {doc.due_date} · Subtotal {formatIdr(doc.subtotal)} + Pajak{" "}
                        {formatIdr(doc.tax_amount)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-extrabold tabular-nums">
                        {formatIdr(doc.total_amount)}
                      </span>
                      {doc.status !== "paid" ? (
                        <button
                          type="button"
                          onClick={() => void handleMarkDocPaid(doc)}
                          className="rounded-lg bg-positive px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          Tandai Lunas
                        </button>
                      ) : (
                        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-positive">
                          LUNAS
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: INVENTORY */}
      {subTab === "inventory" && (
        <div className="space-y-5">
          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-display text-base font-extrabold text-foreground">
              Tambah Produk / Inventaris Stok
            </h2>
            <form onSubmit={handleCreateProduct} className="mt-4 grid gap-3 text-xs sm:grid-cols-5">
              <input
                type="text"
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="SKU (mis. BRG-01)"
                className="rounded-xl border border-border bg-background px-3 py-2 font-mono"
              />
              <input
                type="text"
                required
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                placeholder="Nama Produk"
                className="rounded-xl border border-border bg-background px-3 py-2"
              />
              <input
                type="number"
                min={0}
                required
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                placeholder="Harga Beli (HPP)"
                className="rounded-xl border border-border bg-background px-3 py-2 tabular-nums"
              />
              <input
                type="number"
                min={0}
                required
                value={sellPrice}
                onChange={(e) => setSellPrice(e.target.value)}
                placeholder="Harga Jual"
                className="rounded-xl border border-border bg-background px-3 py-2 tabular-nums"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  min={0}
                  value={stockQty}
                  onChange={(e) => setStockQty(e.target.value)}
                  placeholder="Stok"
                  className="w-20 rounded-xl border border-border bg-background px-2.5 py-2 tabular-nums"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex flex-1 items-center justify-center rounded-xl bg-[#052D22] px-3 py-2 font-bold text-white hover:bg-[#074434] dark:bg-nusa-gold dark:text-[#031D16]"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </form>
          </section>

          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h3 className="font-display text-sm font-bold text-foreground">
              Daftar Stok &amp; Valuasi ({products.length} SKU · {formatIdr(invVal.totalCostValue)})
            </h3>
            <div className="mt-3 space-y-2">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-background px-4 py-3 text-xs"
                >
                  <div>
                    <span className="font-mono font-bold">{p.sku}</span> ·{" "}
                    <span className="font-semibold">{p.name}</span>
                    <p className="text-[11px] text-muted-foreground">
                      HPP {formatIdr(p.cost_price)} · Jual {formatIdr(p.selling_price)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold tabular-nums">
                      {p.stock_on_hand} {p.unit}
                    </p>
                    <p className="text-[11px] tabular-nums text-muted-foreground">
                      Nilai: {formatIdr(p.stock_on_hand * p.cost_price)}
                    </p>
                  </div>
                </div>
              ))}
              {products.length === 0 && (
                <p className="rounded-2xl bg-muted/60 p-4 text-xs text-muted-foreground">
                  Belum ada data produk inventaris.
                </p>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: FIXED ASSETS & DEPRECIATION */}
      {subTab === "assets" && (
        <div className="space-y-5">
          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-display text-base font-extrabold text-foreground">
              Catat Aset Tetap &amp; Depresiasi Garis Lurus
            </h2>
            <form onSubmit={handleCreateAsset} className="mt-4 grid gap-3 text-xs sm:grid-cols-4">
              <input
                type="text"
                required
                value={assetCode}
                onChange={(e) => setAssetCode(e.target.value)}
                placeholder="Kode Aset (FA-001)"
                className="rounded-xl border border-border bg-background px-3 py-2 font-mono"
              />
              <input
                type="text"
                required
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
                placeholder="Nama Aset (mis. Laptop Operasional)"
                className="rounded-xl border border-border bg-background px-3 py-2"
              />
              <input
                type="number"
                min={1}
                required
                value={assetCost}
                onChange={(e) => setAssetCost(e.target.value)}
                placeholder="Harga Perolehan (Rp)"
                className="rounded-xl border border-border bg-background px-3 py-2 tabular-nums"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  max={600}
                  value={assetLife}
                  onChange={(e) => setAssetLife(e.target.value)}
                  placeholder="Bulan"
                  className="w-20 rounded-xl border border-border bg-background px-2.5 py-2 tabular-nums"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex flex-1 items-center justify-center rounded-xl bg-[#052D22] px-3 py-2 font-bold text-white hover:bg-[#074434] dark:bg-nusa-gold dark:text-[#031D16]"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </form>
          </section>

          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h3 className="font-display text-sm font-bold text-foreground">
              Daftar Aset Tetap ({fixedAssets.length})
            </h3>
            <div className="mt-3 space-y-2">
              {fixedAssets.map((a) => {
                const dep = computeStraightLineDepreciation(a);
                return (
                  <div
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-background px-4 py-3 text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold">{a.asset_code}</span> ·{" "}
                      <span className="font-semibold">{a.name}</span>
                      <p className="text-[11px] text-muted-foreground">
                        Perolehan {formatIdr(a.acquisition_cost)} · Masa manfaat {a.useful_life_months} bln
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold tabular-nums text-foreground">
                        Nilai Buku: {formatIdr(dep.netBookValue)}
                      </p>
                      <p className="text-[11px] tabular-nums text-muted-foreground">
                        Depresiasi/bln: {formatIdr(dep.monthlyDepreciation)}
                      </p>
                    </div>
                  </div>
                );
              })}
              {fixedAssets.length === 0 && (
                <p className="rounded-2xl bg-muted/60 p-4 text-xs text-muted-foreground">
                  Belum ada aset tetap terdaftar.
                </p>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: FAMILY & TEAM APPROVAL REQUESTS */}
      {subTab === "approvals" && (
        <div className="space-y-5">
          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-display text-base font-extrabold text-foreground">
              Ajukan Permintaan Persetujuan Dana (Family / Tim)
            </h2>
            <form onSubmit={handleCreateApproval} className="mt-4 grid gap-3 text-xs sm:grid-cols-3">
              <input
                type="text"
                required
                value={reqTitle}
                onChange={(e) => setReqTitle(e.target.value)}
                placeholder="Keperluan (mis. Belanja Bulanan / Pembelian Stok)"
                className="rounded-xl border border-border bg-background px-3 py-2"
              />
              <input
                type="number"
                min={1}
                required
                value={reqAmount}
                onChange={(e) => setReqAmount(e.target.value)}
                placeholder="Nominal (Rp)"
                className="rounded-xl border border-border bg-background px-3 py-2 tabular-nums"
              />
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#052D22] px-4 py-2 font-bold text-white hover:bg-[#074434] dark:bg-nusa-gold dark:text-[#031D16]"
              >
                <Plus className="h-4 w-4" />
                Ajukan Persetujuan
              </button>
            </form>
          </section>

          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h3 className="font-display text-sm font-bold text-foreground">
              Daftar Permintaan Persetujuan ({approvals.length})
            </h3>
            <div className="mt-3 space-y-2">
              {approvals.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-background px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-foreground">{req.title}</p>
                    <p className="text-[11px] text-muted-foreground">
                      Diajukan oleh {req.requester_name} · {formatIdr(req.amount)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {req.status === "pending" ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleDecideApproval(req.id, "approved")}
                          className="inline-flex items-center gap-1 rounded-lg bg-positive px-2.5 py-1 font-bold text-white"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Setujui
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDecideApproval(req.id, "rejected")}
                          className="inline-flex items-center gap-1 rounded-lg bg-negative px-2.5 py-1 font-bold text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                          Tolak
                        </button>
                      </>
                    ) : (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          req.status === "approved"
                            ? "bg-emerald-500/15 text-positive"
                            : "bg-red-500/15 text-negative"
                        }`}
                      >
                        {req.status}
                      </span>
                    )}
                  </div>
                </div>
              ))}
              {approvals.length === 0 && (
                <p className="rounded-2xl bg-muted/60 p-4 text-xs text-muted-foreground">
                  Belum ada permintaan persetujuan dana.
                </p>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
