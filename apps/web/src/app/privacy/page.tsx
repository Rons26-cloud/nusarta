import type { Metadata } from "next";
import Link from "next/link";
import { canonicalMetadata } from "@/lib/site";
import { LegalLayout, LegalSection } from "@/components/LegalLayout";

export const metadata: Metadata = {
  title: "Kebijakan Privasi",
  description:
    "Kebijakan privasi NUSARTA: bagaimana data akun, catatan keuangan, izin perangkat, dan keamanan dikelola.",
  alternates: canonicalMetadata("/privacy"),
};

export default function PrivacyPage() {
  return (
    <LegalLayout title="Kebijakan Privasi" lastUpdated="19 Desember 2026">
      <LegalSection title="1. Pendahuluan">
        <p>
          Kebijakan Privasi ini menjelaskan bagaimana NUSARTA mengumpulkan,
          menggunakan, dan melindungi data saat kamu menggunakan aplikasi Android
          maupun situs web NUSARTA.
        </p>
        <p>
          NUSARTA adalah aplikasi pencatatan keuangan pribadi dan usaha kecil.
          NUSARTA bukan bank, tidak menyimpan dana nasabah, dan tidak pernah
          meminta PIN, kata sandi, atau kode OTP layanan perbankanmu.
        </p>
      </LegalSection>

      <LegalSection title="2. Data yang Kami Proses">
        <p>Untuk menjalankan fitur aplikasi, kami memproses data berikut:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Informasi akun</strong> — nama tampilan, alamat email, dan foto
            profil yang kamu pilih.
          </li>
          <li>
            <strong>Catatan keuangan</strong> — rekening/dompet, kantong tabungan,
            transaksi, budget, tujuan keuangan, hutang/piutang, aset, dan catatan
            usaha yang kamu masukkan.
          </li>
          <li>
            <strong>Lampiran struk (opsional)</strong> — foto atau PDF struk belanja
            yang kamu unggah secara sukarela disimpan di penyimpanan privat khusus
            akunmu.
          </li>
          <li>
            <strong>Preferensi &amp; perangkat</strong> — bahasa, negara, mata uang,
            tema, serta nama perangkat dan wilayah login untuk keamanan akun.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Izin Perangkat (Opsional)">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Mikrofon (Catat Suara)</strong> — hanya aktif ketika kamu
            menekan tombol Suara untuk mengubah ucapan menjadi teks transaksi.
            Rekaman audio tidak disimpan di server kami.
          </li>
          <li>
            <strong>Kamera / Galeri</strong> — hanya dipakai saat kamu memilih foto
            profil atau melampirkan foto struk transaksi.
          </li>
          <li>
            <strong>Biometrik (Wajah / Sidik Jari)</strong> — diproses sepenuhnya
            oleh sistem keamanan perangkat; data biometrik tidak pernah dikirim ke
            server.
          </li>
          <li>
            <strong>Notifikasi (Khusus Edisi Auto-Notif Android)</strong> — hanya
            membaca notifikasi mutasi transaksi yang kamu izinkan secara eksplisit
            untuk pencatatan otomatis; pesan OTP selalu diabaikan dan tidak pernah
            disimpan.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="4. Keamanan &amp; Privasi Data">
        <p>
          Seluruh komunikasi dilindungi enkripsi transport, data setiap akun
          diisolasi ketat sehingga hanya dapat diakses pemilik akun, PIN 6 digit
          disimpan dalam bentuk terenkripsi satu arah, dan tersedia opsi verifikasi
          2 langkah. Kami tidak menjual data pribadi dan tidak menampilkan iklan
          berbasis catatan keuanganmu.
        </p>
      </LegalSection>

      <LegalSection title="5. Hak Unduh &amp; Penghapusan Data">
        <p>
          Kamu dapat mengunduh salinan lengkap datamu kapan saja melalui menu{" "}
          <strong>Keamanan → Unduh Data Akun</strong>. Untuk menghapus akun dan
          seluruh data secara permanen, ikuti panduan resmi di{" "}
          <Link href="/delete-account" className="font-semibold text-brand underline">
            halaman Penghapusan Akun
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection title="6. Perubahan Kebijakan &amp; Kontak">
        <p>
          Kebijakan ini dapat diperbarui mengikuti perkembangan layanan. Pertanyaan
          terkait privasi dapat dikirim melalui{" "}
          <Link href="/contact" className="font-semibold text-brand underline">
            halaman Kontak
          </Link>
          .
        </p>
      </LegalSection>
    </LegalLayout>
  );
}
