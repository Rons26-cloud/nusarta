import type { Metadata } from "next";
import Link from "next/link";
import { canonicalMetadata } from "@/lib/site";
import { LegalLayout, LegalSection } from "@/components/LegalLayout";

export const metadata: Metadata = {
  title: "Penghapusan Akun & Data",
  description:
    "Panduan resmi penghapusan akun dan data pribadi NUSARTA secara permanen melalui aplikasi Android, Web, maupun permintaan dukungan.",
  alternates: canonicalMetadata("/delete-account"),
};

export default function DeleteAccountPage() {
  return (
    <LegalLayout title="Penghapusan Akun & Data" lastUpdated="19 Desember 2026">
      <LegalSection title="1. Cara Menghapus Akun Secara Mandiri (Instan)">
        <p>
          Kamu memiliki kendali penuh untuk menghapus akun NUSARTA beserta seluruh
          data keuanganmu secara permanen kapan saja tanpa perlu menunggu persetujuan
          manual:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Melalui Aplikasi Android NUSARTA:</strong> Buka menu{" "}
            <strong>Profil &amp; Pengaturan → Hapus Akun</strong>, masukkan kata
            sandi akunmu, lalu konfirmasi penghapusan.
          </li>
          <li>
            <strong>Melalui NUSARTA Web:</strong> Masuk ke{" "}
            <Link href="/app" className="font-semibold text-brand underline">
              Ruang Kerja NUSARTA
            </Link>
            , buka menu <strong>Pengaturan → Hapus Akun Permanen</strong>, masukkan
            kata sandi, ketik <strong>HAPUS</strong>, lalu konfirmasi.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="2. Data yang Dihapus Permanen">
        <p>Saat kamu menghapus akun, seluruh data berikut dihapus secara permanen:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Profil akun, alamat email, foto profil, dan preferensi bahasa/mata uang.</li>
          <li>Seluruh rekening/akun keuangan, kantong tabungan, dan saldo.</li>
          <li>Riwayat transaksi, lampiran foto struk, kategori kustom, budget, dan tujuan keuangan.</li>
          <li>Catatan hutang, piutang, tagihan berulang, aset, catatan usaha, dan daftar perangkat.</li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Retensi & Salinan Data Sebelum Menghapus">
        <p>
          Penghapusan diproses segera setelah konfirmasi. Sebelum menghapus akun,
          kamu dapat mengunduh arsip lengkap data akunmu (format JSON atau CSV/PDF)
          melalui menu <strong>Keamanan → Unduh Data Akun</strong> atau{" "}
          <strong>Laporan</strong>.
        </p>
        <p>
          Cadangan sistem otomatis terenkripsi akan kedaluwarsa dan terhapus penuh
          dalam waktu maksimal 30 hari.
        </p>
      </LegalSection>

      <LegalSection title="4. Permintaan Penghapusan via Dukungan">
        <p>
          Jika kamu tidak dapat mengakses aplikasi atau lupa akses masuk, silakan
          hubungi tim dukungan melalui{" "}
          <Link href="/contact" className="font-semibold text-brand underline">
            halaman Kontak
          </Link>{" "}
          menggunakan alamat email akun terdaftar untuk verifikasi dan penghapusan
          data.
        </p>
      </LegalSection>
    </LegalLayout>
  );
}
