import type { Metadata } from "next";
import Link from "next/link";
import { canonicalMetadata } from "@/lib/site";
import { LegalLayout, LegalSection } from "@/components/LegalLayout";

export const metadata: Metadata = {
  title: "Kebijakan Cookie",
  description:
    "Penjelasan singkat jenis cookie yang digunakan NUSARTA untuk keamanan, sesi akun, dan preferensi pengguna.",
  alternates: canonicalMetadata("/cookies"),
};

export default function CookiesPage() {
  return (
    <LegalLayout title="Kebijakan Cookie" lastUpdated="19 Desember 2026">
      <LegalSection title="1. Apa Itu Cookie?">
        <p>
          Cookie adalah berkas teks kecil yang disimpan di browser saat kamu
          membuka situs NUSARTA agar pengaturan tampilan dan keamanan sesi tetap
          terjaga.
        </p>
      </LegalSection>

      <LegalSection title="2. Jenis Cookie yang Kami Gunakan">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Cookie Esensial (Wajib):</strong> Menjaga keamanan koneksi,
            status persetujuan cookie, dan kelancaran navigasi situs.
          </li>
          <li>
            <strong>Cookie Preferensi (Opsional):</strong> Mengingat pilihan tema
            (terang/gelap), bahasa, negara, dan mata uang yang kamu pilih.
          </li>
          <li>
            <strong>Cookie Analitik (Opsional):</strong> Membantu kami meningkatkan
            kecepatan dan kualitas halaman tanpa pernah mengakses catatan
            keuanganmu.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Cara Mengubah Pilihan Cookie">
        <p>
          Kamu dapat mengubah atau mencabut persetujuan cookie kapan saja melalui
          tombol <strong>Pengaturan Cookie</strong> di bagian bawah halaman utama,
          atau menghapus cookie langsung dari pengaturan browsermu.
        </p>
        <p>
          Informasi lebih lengkap mengenai perlindungan data tersedia di{" "}
          <Link href="/privacy" className="font-semibold text-brand underline">
            Kebijakan Privasi
          </Link>
          .
        </p>
      </LegalSection>
    </LegalLayout>
  );
}
