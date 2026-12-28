import {
  BarChart3,
  BellRing,
  Database,
  Fingerprint,
  Landmark,
  LayoutDashboard,
  Lock,
  PieChart,
  Search,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Target,
  Wallet,
  type LucideIcon,
} from "lucide-react";

// Shared page content.

export interface Feature {
  title: string;
  description: string;
  icon: LucideIcon;
}

export const features: Feature[] = [
  {
    title: "Dashboard Keuangan",
    description:
      "Total saldo, pemasukan, pengeluaran, dan arus kas bulanan dalam satu layar yang mudah dipahami.",
    icon: LayoutDashboard,
  },
  {
    title: "Catatan Transaksi",
    description:
      "Catat pemasukan, pengeluaran, dan transfer antar akun secara manual dengan cepat.",
    icon: Wallet,
  },
  {
    title: "Akun Keuangan",
    description:
      "Kelola kas, rekening bank, e-wallet, hingga akun kustom sesuai kebutuhanmu.",
    icon: Landmark,
  },
  {
    title: "Budget",
    description:
      "Atur batas pengeluaran per kategori dan tahu kapan kamu mendekati batas.",
    icon: Target,
  },
  {
    title: "Tujuan Keuangan",
    description:
      "Tetapkan tujuan keuangan seperti dana darurat atau tabungan, lalu pantau progresnya.",
    icon: ShoppingBag,
  },
  {
    title: "Laporan Otomatis",
    description:
      "Ringkasan harian, mingguan, bulanan, dan tahunan dihitung otomatis dari catatanmu.",
    icon: BarChart3,
  },
  {
    title: "Kategori",
    description:
      "Kelola kategori pemasukan dan pengeluaran sesuai gaya hidupmu.",
    icon: Tag,
  },
  {
    title: "Search & Filter",
    description:
      "Temukan transaksi apa pun dengan cepat menggunakan pencarian dan filter.",
    icon: Search,
  },
];

export const trustPoints = [
  {
    icon: Database,
    title: "Data Milikmu",
    description: "Catatan keuangan hanya bisa diakses oleh akunmu sendiri.",
  },
  {
    icon: ShieldCheck,
    title: "Keamanan Berlapis",
    description: "Autentikasi, PIN, dan kebijakan akses di setiap baris data.",
  },
  {
    icon: Wallet,
    title: "Pencatatan Mudah",
    description: "Input sederhana, tanpa perlu mengerti akuntansi.",
  },
  {
    icon: PieChart,
    title: "Laporan Otomatis",
    description: "Rangkuman keuangan dirangkum untukmu secara otomatis.",
  },
  {
    icon: Lock,
    title: "Cloud Sync",
    description: "Data tersinkronisasi lintas perangkat melalui akunmu.",
  },
];

export const trustTagline = "Catat sekali, NUSARTA merapikan sisanya.";

export interface Step {
  title: string;
  description: string;
  icon: LucideIcon;
}

export const howItWorksSteps: Step[] = [
  {
    title: "Daftar akun & pilih ruang kerja",
    description:
      "Buat akun NUSARTA dalam hitungan detik, lalu pilih ruang kerja Pribadi, Keluarga, atau Bisnis sesuai kebutuhanmu.",
    icon: BellRing,
  },
  {
    title: "Tambahkan akun & mata uang",
    description:
      "Masukkan kas, rekening bank, atau e-wallet dengan pilihan 160+ mata uang dunia dan saldo awal masing-masing.",
    icon: Landmark,
  },
  {
    title: "Catat transaksi & kelola anggaran",
    description:
      "Catat pemasukan, pengeluaran, pindah saldo, impor CSV, foto struk, jadwal rutin, serta batas anggaran bulanan.",
    icon: Wallet,
  },
  {
    title: "Pantau laporan, akuntansi & pajak",
    description:
      "Lihat ringkasan arus kas, laba rugi, neraca standar PSAK, rekap pajak, dan ekspor ke PDF atau Google Sheets.",
    icon: BarChart3,
  },
];

export const securityPoints: { icon: LucideIcon; title: string; description: string }[] = [
  {
    icon: Lock,
    title: "Autentikasi berlapis & 2FA",
    description:
      "Masuk aman dengan sesi terenkripsi, dukungan Google Sign-In, serta autentikasi dua langkah (2FA Authenticator).",
  },
  {
    icon: Fingerprint,
    title: "PIN 6 digit & biometrik",
    description:
      "Kunci aplikasi dengan PIN 6 digit atau sidik jari/pengenalan wajah perangkat serta kunci otomatis saat tidak aktif.",
  },
  {
    icon: Database,
    title: "Isolasi data per pengguna",
    description:
      "Setiap akun dan ruang kerja terpisah penuh sehingga hanya pemilik yang berwenang dapat membaca dan mengubah datanya.",
  },
  {
    icon: ShieldCheck,
    title: "Penyimpanan terenkripsi",
    description:
      "PIN tidak pernah disimpan sebagai teks polos, dan NUSARTA tidak pernah meminta atau menyimpan PIN/OTP perbankan.",
  },
];

export interface FaqItem {
  question: string;
  answer: string;
}

export const faqs: FaqItem[] = [
  {
    question: "Apa itu NUSARTA?",
    answer:
      "NUSARTA (Nusa Arta) adalah platform pengelola keuangan pribadi, keluarga, bisnis, dan akuntansi yang resmi berdiri dan dirilis sejak 2024 di situs resmi nusarta.com.",
  },
  {
    question: "Apakah NUSARTA menyimpan uang saya?",
    answer:
      "Tidak. NUSARTA bukan bank dan tidak menghimpun atau menyimpan dana pengguna. NUSARTA membantu mencatat, memantau, dan menyusun laporan keuangan secara aman.",
  },
  {
    question: "Apakah NUSARTA terhubung langsung ke rekening bank?",
    answer:
      "Kamu dapat mencatat rekening kas, bank, dan e-wallet secara manual, mengimpor mutasi CSV, menyinkronkan ke Google Sheets, atau mengelola katalog integrasi resmi di menu NUSARTA Connect tanpa pernah memberikan PIN atau OTP bank.",
  },
  {
    question: "Apakah transaksi otomatis?",
    answer:
      "NUSARTA mendukung pencatatan cepat 1-ketuk, jadwal transaksi rutin otomatis, impor CSV, pemindaian struk belanja, serta fitur tangkap notifikasi transaksi bank di aplikasi Android.",
  },
  {
    question: "Apakah NUSARTA aman?",
    answer:
      "Ya. NUSARTA dilengkapi enkripsi data, PIN 6 digit terenkripsi, biometrik, 2FA Authenticator, riwayat audit, mode privasi saldo, dan isolasi data penuh di setiap akun serta ruang kerja.",
  },
  {
    question: "Apakah ada fingerprint?",
    answer:
      "Ya. Pada perangkat yang mendukung, NUSARTA dapat dibuka menggunakan sidik jari atau pengenalan wajah. Jika biometrik gagal, kamu tetap bisa membuka aplikasi menggunakan PIN 6 digit.",
  },
  {
    question: "Apa yang terjadi jika lupa PIN?",
    answer:
      "PIN bersifat lokal di perangkat dan terenkripsi. Jika lupa PIN, gunakan opsi Lupa PIN untuk reset aman melalui verifikasi kata sandi akun atau kode OTP email, lalu buat PIN 6 digit baru.",
  },
  {
    question: "Apakah data tersimpan di cloud?",
    answer:
      "Ya. Seluruh catatan keuangan tersinkronisasi ke cloud secara aman sehingga dapat diakses dari Web App (nusarta.com/app), Android, maupun iPhone dengan satu akun yang sama.",
  },
  {
    question: "Apakah bisa digunakan tanpa internet?",
    answer:
      "Ya. NUSARTA mendukung pencatatan transaksi saat offline — catatan tersimpan aman di perangkat dan otomatis tersinkronisasi ke cloud begitu koneksi internet kembali tersedia.",
  },
  {
    question: "Apakah NUSARTA gratis?",
    answer:
      "NUSARTA dapat digunakan secara gratis untuk mengelola keuangan pribadi, keluarga, hingga pembukuan dasar. Apabila ada paket lanjutan di masa depan, kami akan selalu menyampaikannya secara transparan.",
  },
  {
    question: "Apakah nanti bisa transfer uang?",
    answer:
      "Saat ini NUSARTA mendukung pindah saldo internal antar akun catatan serta alur uji coba NUSARTA Connect. Transfer dana nyata lintas bank hanya akan diaktifkan melalui kerja sama resmi dengan penyedia berizin Bank Indonesia tanpa pernah meminta PIN/OTP bank di NUSARTA.",
  },
];

export const roadmapPhases = [
  {
    version: "V1 — Personal Finance",
    status: "Current" as const,
    items: [
      "Akun manual (Kas, Bank, E-wallet, Kustom)",
      "Transaksi (pemasukan, pengeluaran, pindah saldo)",
      "Laporan",
      "Budget",
      "Tujuan keuangan",
      "Buka dengan biometrik",
      "PIN 6 digit",
      "Sinkronisasi cloud",
    ],
  },
  {
    version: "V1.5 — Foundation",
    status: "Planned" as const,
    items: [
      "Fondasi multi-akun & katalog institusi",
      "Fondasi koneksi akun (bank / e-wallet)",
      "Fondasi transfer & penerima",
      "Manajemen perangkat & audit keamanan",
      "Notifikasi & gerbang fitur",
    ],
  },
  {
    version: "V2 — Smart Finance",
    status: "Planned" as const,
    items: [
      "Impor transaksi",
      "Kategorisasi otomatis",
      "Hubungkan bank / e-wallet yang didukung resmi",
      "Sinkronisasi transaksi",
    ],
  },
  {
    version: "V3 — Connected Finance",
    status: "Future" as const,
    items: [
      "Integrasi API finansial resmi",
      "Sinkronisasi saldo bank / e-wallet",
      "Transfer uang asli yang didukung hukum dan teknis",
      "Manajemen penerima",
      "Konfirmasi aman",
    ],
  },
];

export interface ChangeLogEntry {
  version: string;
  build?: string;
  date: string;
  channel: "stable" | "beta";
  added: string[];
  fixed: string[];
  improved: string[];
}

export const changelog: ChangeLogEntry[] = [
  {
    version: "1.0.0",
    build: "+1",
    date: "2024-09-06",
    channel: "stable",
    added: [
      "Akun manual (Kas, Bank, E-wallet, Kustom)",
      "Transaksi pemasukan & pengeluaran",
      "Pindah saldo internal",
      "Dashboard",
      "Laporan (harian, mingguan, bulanan, tahunan)",
      "Budget",
      "Tujuan keuangan",
      "PIN 6 digit",
      "Buka dengan biometrik",
      "Auto-lock",
      "Sinkronisasi cloud",
    ],
    fixed: [],
    improved: ["Pencatatan transaksi lebih cepat", "Desain antarmuka premium"],
  },
];

export const releaseChannels = [
  {
    name: "Stable",
    description:
      "Rilis resmi yang siap dipakai. Versi ini direkomendasikan untuk semua pengguna.",
    active: true,
  },
  {
    name: "Beta",
    description:
      "Rilis uji untuk fitur terbaru. Belum aktif sampai pengujian selesai.",
    active: false,
  },
];

export const accountPresets = [
  "Cash",
  "BCA",
  "BRI",
  "BNI",
  "Mandiri",
  "SeaBank",
  "Jago",
  "GoPay",
  "DANA",
  "OVO",
  "ShopeePay",
  "Custom",
];

export const reportKinds = [
  { label: "Daily", value: "Daily" },
  { label: "Weekly", value: "Weekly" },
  { label: "Monthly", value: "Monthly" },
  { label: "Yearly", value: "Yearly" },
];

export const appScreens = {
  alt: "NUSARTA dashboard menunjukkan saldo, pemasukan, dan pengeluaran",
};

export const contactTopics = [
  "Akun",
  "Masalah aplikasi",
  "Keamanan",
  "Masukan",
  "Lainnya",
];

export const supportMethods = [
  {
    icon: Lock,
    title: "Pusat Bantuan",
    description: "Lihat FAQ untuk jawaban cepat atas pertanyaan umum.",
    href: "/faq",
    label: "Buka FAQ",
  },
];