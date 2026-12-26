/**
 * NUSARTA 2,000+ Question Knowledge Base & Visual Tutorial Mapping:
 * - 35+ deep feature & troubleshooting topics covering every menu and workflow in NUSARTA
 * - Every teaching/tutorial topic attaches official visual guide images from `/tutorials/`
 * - Dynamically expands & memoizes 2,200+ deduplicated natural Indonesian/English questions
 *   for instant live autocomplete and high-precision matching with tiny bundle size.
 */

export interface BotAction {
  label: string;
  href?: string;
  tab?:
    | "dashboard"
    | "accounts"
    | "transactions"
    | "wealth"
    | "calendar"
    | "debts"
    | "business"
    | "accounting"
    | "tax"
    | "calculators"
    | "import"
    | "hub"
    | "budgets"
    | "goals"
    | "reports"
    | "security"
    | "settings";
  command?: "openTour" | "addAccount" | "addTransaction" | "openPin";
}

export interface BotTutorialImage {
  src: string;
  caption: string;
  stepBadge?: string;
}

export interface KnowledgeTopicSpec {
  id: string;
  category: string;
  title: string;
  keywords: Array<[string, number]>;
  /** Phrases combined with universal question stems to generate 2,000+ indexed Q&As */
  phrases: string[];
  /** Custom standalone question variations specific to this topic */
  extraQuestions?: string[];
  summary: (inWorkspace: boolean, institution?: string) => string;
  steps: (inWorkspace: boolean, institution?: string) => string[];
  example?: string;
  images: BotTutorialImage[];
  actions: (inWorkspace: boolean) => BotAction[];
  suggestions: (inWorkspace: boolean) => string[];
}

export interface KnowledgeQuestionEntry {
  question: string;
  normalized: string;
  topicId: string;
  category: string;
}

export const AUTO_NOTIF_IMAGES: BotTutorialImage[] = [
  {
    src: "/tutorials/auto-notif-step-1.jpg?v=official-brand",
    stepBadge: "Langkah 1/6",
    caption: "Buka Google Play Store → Foto Profil → Play Protect",
  },
  {
    src: "/tutorials/auto-notif-step-2.jpg?v=official-brand",
    stepBadge: "Langkah 2/6",
    caption: "Ketuk ikon Pengaturan → matikan sementara Pindai Play Protect",
  },
  {
    src: "/tutorials/auto-notif-step-3.jpg?v=official-brand",
    stepBadge: "Langkah 3/6",
    caption: "Instal NUSARTA.apk (v2.2.1) dari folder Unduhan HP",
  },
  {
    src: "/tutorials/auto-notif-step-4.jpg?v=real-notif",
    stepBadge: "Langkah 4/6",
    caption: "Buka NUSARTA → ketuk Izinkan pada dialog notifikasi Android",
  },
  {
    src: "/tutorials/auto-notif-step-5.jpg?v=official-brand",
    stepBadge: "Langkah 5/6",
    caption: "Android 13–16: Aplikasi → NUSARTA → titik tiga (⋮) → Izinkan setelan dibatasi",
  },
  {
    src: "/tutorials/auto-notif-step-6.jpg?v=official-brand",
    stepBadge: "Langkah 6/6",
    caption: "Nyalakan NUSARTA Auto-Catat Notifikasi Bank & aktifkan lagi Play Protect",
  },
];

export const OFFICIAL_TUTORIAL_GALLERY = [
  {
    id: "daftar-login",
    src: "/tutorials/guide-daftar-login.svg",
    title: "Daftar Instan, Login & Reset Sandi",
    caption: "Langkah daftar cepat langsung masuk beranda, lupa sandi via OTP, dan solusi jam tidak sinkron.",
  },
  {
    id: "akun-bank",
    src: "/tutorials/guide-akun-bank.svg",
    title: "Tambah Akun Bank, E-Wallet & Kantong",
    caption: "Cara membuat akun Kas, Bank, E-Wallet lengkap dengan saldo Rupiah otomatis dan kantong tabungan.",
  },
  {
    id: "catat-transaksi",
    src: "/tutorials/guide-catat-transaksi.svg",
    title: "Catat Transaksi, Suara, #Tag & Edit",
    caption: "Catat 1-ketuk, input suara, tanda #Tag, edit saldo otomatis, hingga pulihkan Tong Sampah.",
  },
  {
    id: "scan-struk",
    src: "/tutorials/guide-scan-struk.svg",
    title: "Scan Foto Struk, Tempel Notif & CSV",
    caption: "Potret struk kasir dari kamera, tempel teks mutasi bank/QRIS, dan impor massal CSV/Excel.",
  },
  {
    id: "budget-tantangan",
    src: "/tutorials/guide-budget-tantangan.svg",
    title: "Budget 50/30/20 & Tantangan Menabung",
    caption: "Template pembagian gaji 50/30/20, pindahkan sisa anggaran ke tujuan, dan papan tantangan menabung.",
  },
  {
    id: "rutin-splitbill",
    src: "/tutorials/guide-rutin-splitbill.svg",
    title: "Jadwal Rutin, Hutang & Split Bill WA",
    caption: "Atur gaji/kos rutin 1-ketuk, catat hutang-piutang, dan bagi tagihan makan bareng via WhatsApp.",
  },
  {
    id: "kalkulator-kurs",
    src: "/tutorials/guide-kalkulator-kurs.svg",
    title: "Kalkulator 10 Mode & Kurs Online Live",
    caption: "Kalkulator ilmiah, kurs 166 mata uang bergaya Google + grafik 5T, KPR, Gaji Bersih, dan Zakat.",
  },
  {
    id: "laporan-rekap",
    src: "/tutorials/guide-laporan-rekap.svg",
    title: "Kartu Rekap PNG/WA, Langganan & UMKM",
    caption: "Unduh kartu rekap bulanan, pelacak langganan otomatis, ekspor PDF/Sheets, dan PPh UMKM 0,5%.",
  },
  {
    id: "keamanan-pin",
    src: "/tutorials/guide-keamanan-pin.svg",
    title: "PIN 6 Digit, Biometrik & Cek Perangkat",
    caption: "Kunci PIN 6 digit, Face ID/Sidik Jari, reset lupa PIN, dan pantau semua perangkat aktif.",
  },
  {
    id: "iphone-pwa",
    src: "/tutorials/guide-iphone-pwa.svg",
    title: "Pasang di iPhone, 17 Bahasa & Offline",
    caption: "Pasang full-screen di Safari iPhone bebas zoom, ganti 17 bahasa/160+ mata uang, dan mode offline.",
  },
] as const;

export const SUPPORTED_INSTITUTIONS = [
  "BCA",
  "BRI",
  "BNI",
  "Mandiri",
  "BSI",
  "CIMB Niaga",
  "SeaBank",
  "Bank Jago",
  "Blu by BCA",
  "Danamon",
  "Permata",
  "OCBC",
  "GoPay",
  "DANA",
  "OVO",
  "ShopeePay",
  "LinkAja",
  "AstraPay",
  "DOKU",
  "QRIS",
] as const;

export const WORLD_CURRENCIES_QA = [
  ["USD", "Dolar Amerika"],
  ["SGD", "Dolar Singapura"],
  ["MYR", "Ringgit Malaysia"],
  ["EUR", "Euro"],
  ["GBP", "Poundsterling"],
  ["JPY", "Yen Jepang"],
  ["SAR", "Riyal Arab Saudi"],
  ["AUD", "Dolar Australia"],
  ["CNY", "Yuan Tiongkok"],
  ["KRW", "Won Korea"],
  ["THB", "Baht Thailand"],
  ["AED", "Dirham UAE"],
  ["HKD", "Dolar Hong Kong"],
  ["TWD", "Dolar Taiwan"],
  ["CHF", "Franc Swiss"],
  ["CAD", "Dolar Kanada"],
  ["NZD", "Dolar Selandia Baru"],
  ["INR", "Rupee India"],
  ["PHP", "Peso Filipina"],
  ["VND", "Dong Vietnam"],
] as const;

export const KNOWLEDGE_TOPICS: KnowledgeTopicSpec[] = [
  {
    id: "greeting",
    category: "Pengenalan",
    title: "Kenalan dengan Asisten Bot NUSARTA",
    keywords: [
      ["halo", 3],
      ["hai", 3],
      ["hi", 2],
      ["hello", 2],
      ["assalamualaikum", 4],
      ["selamat pagi", 4],
      ["selamat siang", 4],
      ["selamat sore", 4],
      ["selamat malam", 4],
      ["siapa kamu", 5],
      ["apa yang bisa", 4],
      ["daftar pertanyaan", 5],
      ["bisa tanya apa", 5],
    ],
    phrases: [
      "Asisten Bot NUSARTA",
      "fungsi chatbot NUSARTA",
      "cara geser tombol bot NUSARTA",
      "bantuan pintar NUSARTA",
    ],
    extraQuestions: [
      "Halo asisten NUSARTA",
      "Apa saja yang bisa dibantu bot NUSARTA?",
      "Bagaimana cara menggeser logo bot biar tidak menutupi input?",
      "Apakah bot ini bisa mengajari semua fitur NUSARTA dengan gambar?",
    ],
    summary: (inApp) =>
      inApp
        ? "Halo! Saya **Asisten NUSARTA** dengan basis **2.000+ panduan tanya-jawab bergambar**. Ketik fungsi apa saja (mis. *\"ajari fungsi budget 50/30/20\"*, *\"ajari cara pasang auto notif\"*, atau *\"cek saldo saya\"*), saya jelaskan langkah demi langkah lengkap dengan gambar tutorial!"
        : "Halo! Saya **Asisten NUSARTA** dengan **2.000+ panduan tanya-jawab bergambar**. Tanyakan cara pakai fitur apa saja, cara pasang di iPhone/Android, solusi lupa sandi/PIN, hingga keluhan — saya jawab detail lengkap dengan gambar panduan!",
    steps: (inApp) =>
      inApp
        ? [
            "Tanya data pribadimu langsung: \"Cek saldo saya\", \"Pengeluaran bulan ini?\", atau \"Skor kesehatan keuangan saya\".",
            "Tanya cara pakai fitur dengan gambar: ketik \"Ajari fungsi ...\" (contoh: \"Ajari fungsi scan struk\" atau \"Ajari fungsi kalkulator\").",
            "Hitung langsung di chat: ketik \"100 USD ke IDR\" atau \"hitung 250000 * 12\".",
            "Tip: Tahan & geser logo bot atau header chat ke posisi mana saja agar tidak menutupi kolom input.",
          ]
        : [
            "Ketik fitur yang ingin dipelajari — contoh: \"Ajari cara mulai pakai NUSARTA\" atau \"Ajari pasang auto notif Play Protect\".",
            "Ketuk gambar tutorial di dalam jawaban untuk memperbesar (zoom) agar tiap langkah mudah dibaca.",
            "Coba juga hitung kurs langsung di chat: \"100 USD ke IDR\" atau \"50 SGD ke Rupiah\".",
            "Tip: Logo bot dan jendela chat bisa kamu geser bebas ke mana saja di layar HP maupun laptop.",
          ],
    images: [
      {
        src: "/hero.webp",
        stepBadge: "Tampilan Utama",
        caption: "Pratinjau ruang kerja NUSARTA: Beranda, Saldo, Catat Cepat & Laporan",
      },
    ],
    actions: (inApp) =>
      inApp
        ? [
            { label: "Mulai Panduan Spotlight (?)", command: "openTour" },
            { label: "Catat Transaksi", command: "addTransaction" },
          ]
        : [
            { label: "Buka Halaman Tutorial", href: "/how-it-works" },
            { label: "Buka Aplikasi Web", href: "/app" },
          ],
    suggestions: (inApp) =>
      inApp
        ? [
            "Ajari cara mulai pakai NUSARTA",
            "Cek saldo saya",
            "Ajari fungsi scan foto struk",
            "Ajari pasang APK Auto-Notif",
          ]
        : [
            "Ajari cara mulai pakai NUSARTA",
            "Ajari cara pasang di iPhone",
            "Ajari pasang APK Auto-Notif Play Protect",
            "Ajari fungsi kalkulator & kurs",
          ],
  },

  {
    id: "getting-started",
    category: "Panduan Pemula",
    title: "Alur Lengkap Pemula Mulai Pakai NUSARTA",
    keywords: [
      ["cara pakai", 5],
      ["cara menggunakan", 5],
      ["cara mulai", 5],
      ["pemula", 5],
      ["bingung", 5],
      ["tidak paham", 5],
      ["tutorial", 4],
      ["panduan", 4],
      ["alur", 5],
      ["spotlight", 6],
      ["coachmark", 5],
      ["ikon tanda tanya", 5],
    ],
    phrases: [
      "mulai pakai NUSARTA untuk pemula",
      "alur penggunaan aplikasi NUSARTA",
      "panduan spotlight interaktif di aplikasi",
      "langkah pertama setelah daftar NUSARTA",
      "fungsi tombol tanda tanya panduan di bar atas",
      "menggunakan NUSARTA dari nol sampai mahir",
    ],
    summary: () =>
      "Agar langsung paham tanpa bingung, ikuti **4 langkah berurutan** memakai NUSARTA berikut (kamu juga bisa tekan ikon **(?)** di pojok kanan atas aplikasi untuk Panduan Spotlight mengambang ke tiap tombol asli):",
    steps: () => [
      "1. Buat Akun Pertama: Buka menu **Akun → + Tambah Akun**, pilih Dompet Tunai, BCA, SeaBank, GoPay, atau DANA lalu isi saldo awalmu sekarang.",
      "2. Catat Pemasukan & Pengeluaran: Ketuk tombol **+ Emas** (tengah bawah di HP / pojok atas di laptop), pakai bar **Catat Cepat 1-Ketuk**, tombol **Suara**, atau **Scan Foto Struk**.",
      "3. Atur Budget 50/30/20: Buka menu **Budget**, masukkan gaji bulananmu, lalu klik **Terapkan 50/30/20** agar batas belanja langsung terbuat otomatis.",
      "4. Pantau & Evaluasi: Cek **Skor Kesehatan Keuangan (0–100)** di Beranda, mainkan **Tantangan Menabung** di menu Tujuan, dan unduh **Kartu Rekap Bulanan** di menu Laporan.",
    ],
    example: "Contoh pemula: Buat akun 'Dompet Tunai' Rp 300.000 & 'BCA' Rp 4.500.000 → catat beli makan Rp 25.000 → saldo Dompet otomatis jadi Rp 275.000!",
    images: [
      {
        src: "/hero.webp",
        stepBadge: "Gambaran Umum",
        caption: "Tampilan Beranda NUSARTA — total saldo, arus kas, dan tombol cepat",
      },
      {
        src: "/tutorials/guide-akun-bank.svg",
        stepBadge: "Langkah 1",
        caption: "Panduan tambah akun Kas, Bank & E-Wallet pertama",
      },
      {
        src: "/tutorials/guide-catat-transaksi.svg",
        stepBadge: "Langkah 2",
        caption: "Panduan catat transaksi cepat, suara, #Tag & edit saldo",
      },
    ],
    actions: (inApp) =>
      inApp
        ? [
            { label: "Mulai Panduan Spotlight (?)", command: "openTour" },
            { label: "Tambah Akun Pertama", command: "addAccount" },
          ]
        : [
            { label: "Buka Halaman Tutorial Lengkap", href: "/how-it-works" },
            { label: "Daftar Gratis Sekarang", href: "/register" },
          ],
    suggestions: () => [
      "Ajari cara tambah akun bank/e-wallet",
      "Ajari cara catat transaksi cepat",
      "Ajari fungsi budget 50/30/20",
      "Ajari cara pasang di iPhone",
    ],
  },

  {
    id: "auth-login-register",
    category: "Akun & Akses",
    title: "Cara Daftar, Login, Lupa Sandi, OTP & Solusi Error JWT",
    keywords: [
      ["daftar", 4],
      ["register", 4],
      ["registrasi", 5],
      ["buat akun baru", 6],
      ["tidak bisa daftar", 7],
      ["tidak bisa login", 7],
      ["tidak bisa masuk", 7],
      ["kata sandi", 5],
      ["lupa kata sandi", 8],
      ["reset kata sandi", 7],
      ["otp", 6],
      ["jwt", 8],
      ["future", 7],
      ["google", 4],
      ["login google", 6],
      ["verifikasi email", 6],
    ],
    phrases: [
      "daftar akun baru NUSARTA",
      "login masuk ke aplikasi NUSARTA",
      "reset lupa kata sandi pakai OTP email",
      "mengatasi tidak bisa daftar atau tidak bisa login",
      "mengatasi error JWT issued at future saat login",
      "login akun NUSARTA di HP baru dan laptop sekaligus",
      "cek kode OTP email yang tidak masuk di spam",
    ],
    summary: () =>
      "Panduan lengkap **Daftar Instan, Login, Reset Kata Sandi via OTP**, dan solusi kendala akses akun NUSARTA:",
    steps: () => [
      "1. Daftar Baru (Instan): Buka halaman **Daftar**, isi Nama Tampilan (mis. Rony Saputra), Email aktif, dan Kata Sandi minimal 6 karakter → klik Daftar, kamu **langsung masuk ke Beranda** tanpa perlu tunggu verifikasi email awal.",
      "2. Login Kembali: Buka halaman **Masuk**, masukkan email & kata sandi yang sudah terdaftar (atau gunakan tombol **Masuk dengan Google** jika terhubung).",
      "3. Lupa Kata Sandi: Klik **\"Lupa kata sandi?\"** di halaman Masuk → masukkan emailmu → cek **Kotak Masuk atau folder Spam/Promosi** untuk kode OTP / tautan reset lalu buat sandi baru.",
      "4. Solusi Error \"JWT issued at future\": Ini terjadi karena jam di HP/laptop terlalu cepat/lambat. Buka **Pengaturan Perangkat → Tanggal & Waktu → aktifkan Atur Otomatis**, lalu muat ulang dan login lagi.",
    ],
    example: "Contoh: Jika saat daftar muncul 'Email sudah terdaftar', berarti akunmu sudah pernah dibuat — langsung gunakan halaman Masuk atau klik Lupa Kata Sandi.",
    images: [
      {
        src: "/tutorials/guide-daftar-login.svg",
        stepBadge: "Panduan Daftar & Login",
        caption: "Langkah daftar instan, reset lupa sandi via OTP & solusi error jam perangkat",
      },
      {
        src: "/splash-nusarta.webp",
        stepBadge: "Masuk Ruang Kerja",
        caption: "Layar pembuka resmi NUSARTA saat memuat ruang kerja pribadimu",
      },
    ],
    actions: () => [
      { label: "Halaman Masuk", href: "/login" },
      { label: "Reset Kata Sandi", href: "/forgot-password" },
      { label: "Daftar Baru", href: "/register" },
    ],
    suggestions: () => [
      "Ajari cara reset lupa PIN 6 digit",
      "Ajari cara pasang PIN & biometrik",
      "Ajari cara mulai pakai NUSARTA",
    ],
  },

  {
    id: "dashboard-health",
    category: "Beranda & Analisis",
    title: "Fungsi Beranda, Skor Kesehatan Keuangan & Proyeksi Akhir Bulan",
    keywords: [
      ["beranda", 5],
      ["dashboard", 5],
      ["skor kesehatan", 7],
      ["kesehatan keuangan", 7],
      ["proyeksi", 6],
      ["akhir bulan", 5],
      ["arus kas", 5],
      ["ringkasan beranda", 6],
      ["defisit", 6],
      ["rasio tabungan", 6],
    ],
    phrases: [
      "fungsi halaman Beranda NUSARTA",
      "arti Skor Kesehatan Keuangan 0 sampai 100",
      "fungsi proyeksi saldo akhir bulan",
      "cara menaikkan skor kesehatan keuangan",
      "melihat ringkasan pemasukan dan pengeluaran bulan ini",
      "fungsi kartu peringatan risiko saldo defisit",
    ],
    summary: () =>
      "**Beranda NUSARTA** dirancang seperti kokpit keuanganmu agar dalam 3 detik kamu tahu apakah keuangan bulan ini aman atau perlu direm:",
    steps: () => [
      "1. Kartu Total Saldo Gabungan: Menjumlahkan otomatis seluruh rekening Kas, Bank, dan E-Wallet (tekan **ikon Mata** di bilah atas untuk menyembunyikan angka di tempat umum).",
      "2. Skor Kesehatan Keuangan (0–100): Menghitung kualitas keuanganmu dari rasio tabungan, kepatuhan budget, dana darurat, dan keamanan PIN — semakin tinggi skornya semakin sehat.",
      "3. Proyeksi Saldo Akhir Bulan: Membaca rata-rata belanjamu per hari lalu memprediksi sisa uangmu di tanggal 30/31. Jika berisiko minus (defisit), muncul peringatan dini.",
      "4. Bar Catat Cepat & Banner Tagihan Jatuh Tempo: Langsung catat kopi/makan/bensin atau tagihan rutin jatuh tempo hanya dengan 1 ketuk dari Beranda.",
    ],
    example: "Contoh: Jika rasio tabunganmu 25%, semua budget di bawah 80%, dan PIN aktif, skor kesehatanmu bisa menembus 85–95 (Sangat Sehat).",
    images: [
      {
        src: "/hero.webp",
        stepBadge: "Beranda NUSARTA",
        caption: "Ringkasan total saldo, skor kesehatan keuangan, dan arus kas bulanan",
      },
    ],
    actions: (inApp) =>
      inApp
        ? [
            { label: "Buka Beranda", tab: "dashboard" },
            { label: "Mulai Panduan Spotlight", command: "openTour" },
          ]
        : [{ label: "Buka Aplikasi Web", href: "/app" }],
    suggestions: (inApp) =>
      inApp
        ? ["Skor kesehatan keuangan saya?", "Cek saldo saya", "Ajari fungsi budget 50/30/20"]
        : ["Ajari cara mulai pakai NUSARTA", "Ajari fungsi budget 50/30/20"],
  },

  {
    id: "accounts-pockets",
    category: "Akun & Rekening",
    title: "Fungsi Menu Akun, Logo Bank/E-Wallet, Kantong Tabungan & Sinkron Saldo",
    keywords: [
      ["akun", 4],
      ["tambah akun", 7],
      ["rekening", 5],
      ["bank", 4],
      ["ewallet", 5],
      ["e-wallet", 5],
      ["dompet", 4],
      ["kantong", 7],
      ["pocket", 6],
      ["saldo tidak cocok", 8],
      ["saldo beda", 7],
      ["kalibrasi", 7],
      ["sinkron saldo", 7],
      ["nominal rupiah", 6],
    ],
    phrases: [
      "menu Akun untuk menambah bank dan e-wallet",
      "tambah rekening bank dengan logo resmi",
      "memasukkan saldo awal dengan format titik Rupiah",
      "fungsi Kantong Tabungan untuk pisahkan dana",
      "menyamakan atau kalibrasi saldo yang tidak cocok dengan rekening asli",
      "membuat banyak dompet dan rekening dalam satu akun",
      "menghapus atau menonaktifkan rekening lama",
    ],
    summary: (_inApp, inst) =>
      inst
        ? `Panduan lengkap menghubungkan & mengelola akun **${inst}** di NUSARTA (termasuk Kantong Tabungan dan Sinkron Saldo):`
        : "Panduan lengkap mengelola **Akun Keuangan (Kas, Bank, E-Wallet)**, **Kantong Tabungan**, dan **Sinkronisasi Saldo**:",
    steps: (_inApp, inst) => [
      inst
        ? `1. Buka menu **Akun** → ketuk **+ Tambah Akun** → pilih preset **${inst}** (logo resmi otomatis tampil) lalu masukkan saldo awalmu saat ini.`
        : "1. Buka menu **Akun** → ketuk **+ Tambah Akun** → pilih preset logo bank/e-wallet (BCA, BRI, Mandiri, SeaBank, Bank Jago, GoPay, DANA, OVO, ShopeePay, atau Tunai).",
      "2. Format Nominal Otomatis: Saat mengetik saldo awal (mis. `2500000`), kolom otomatis memformat menjadi `2.500.000` sesuai mata uang pilihan agar tidak salah nol.",
      "3. Buat Kantong Tabungan: Gulir ke bagian **Kantong Tabungan** di menu Akun untuk memisahkan alokasi dana (Dana Darurat, Liburan, Pendidikan, Modal) tanpa membuka rekening baru.",
      "4. Saldo Berbeda dengan Rekening Asli? Buka panel **Sinkron Saldo / Kalibrasi** di menu Akun atau tempel teks notifikasi mutasi bank agar saldo langsung cocok kembali.",
    ],
    example: "Contoh: Buat akun 'BCA Utama' Rp 8.500.000, 'GoPay' Rp 450.000, dan 'Tunai' Rp 200.000 → total di Beranda langsung Rp 9.150.000.",
    images: [
      {
        src: "/tutorials/guide-akun-bank.svg",
        stepBadge: "Panduan Akun & Bank",
        caption: "Cara menambah akun Bank/E-Wallet, mengatur Kantong Tabungan & sinkron saldo",
      },
    ],
    actions: (inApp) =>
      inApp
        ? [
            { label: "Buka Menu Akun", tab: "accounts" },
            { label: "Tambah Akun Sekarang", command: "addAccount" },
          ]
        : [{ label: "Buka Aplikasi Web", href: "/app" }],
    suggestions: () => [
      "Ajari cara catat transaksi & pindah saldo",
      "Ajari pasang APK Auto-Notif bank",
      "Ajari fungsi tempel notifikasi bank",
    ],
  },

  {
    id: "transactions-edit-tags",
    category: "Transaksi Harian",
    title: "Fungsi Catat Transaksi, Input Suara, #Tag, Edit, Pindah Saldo & Anti Dobel",
    keywords: [
      ["transaksi", 4],
      ["catat", 4],
      ["pengeluaran", 4],
      ["pemasukan", 4],
      ["edit", 6],
      ["ubah transaksi", 7],
      ["salah ketik", 7],
      ["salah nominal", 7],
      ["hapus transaksi", 6],
      ["pulihkan", 6],
      ["tong sampah", 7],
      ["trash", 6],
      ["tag", 6],
      ["hashtag", 6],
      ["suara", 6],
      ["mikrofon", 6],
      ["voice", 5],
      ["transfer", 5],
      ["pindah saldo", 7],
      ["ganda", 6],
      ["catat cepat", 6],
      ["template cepat", 6],
    ],
    phrases: [
      "catat transaksi pengeluaran dan pemasukan harian",
      "fungsi tombol plus emas di tengah bawah",
      "fungsi pindah saldo atau transfer antar rekening sendiri",
      "fungsi Catat Cepat 1-Ketuk untuk kopi makan dan bensin",
      "fungsi input suara mikrofon untuk catat transaksi sambil bicara",
      "fungsi #Tag seperti #Kantor #Reimburse dan #Liburan",
      "cara edit transaksi yang salah nominal agar saldo ikut terkoreksi",
      "cara memulihkan transaksi yang terhapus di Tong Sampah 30 hari",
      "fungsi detektor transaksi ganda dan tombol hapus dobel",
    ],
    summary: () =>
      "Panduan detail seluruh fitur pencatatan **Transaksi Harian** di NUSARTA — mulai dari catat 3 detik hingga koreksi salah input:",
    steps: () => [
      "1. Catat Manual / Pindah Saldo: Ketuk tombol **+ Emas** → pilih **Pengeluaran**, **Pemasukan**, atau **Pindah Saldo** (untuk transfer BCA ke GoPay agar tidak dihitung pengeluaran) → isi nominal (titik ribuan otomatis) → Simpan.",
      "2. Catat 1-Ketuk & Input Suara: Gunakan tombol preset **Catat Cepat** (Kopi, Makan, Bensin, Parkir) di Beranda, atau ketuk **tombol Suara (Mikrofon)** lalu ucapkan *\"Beli makan siang 35 ribu pakai GoPay\"*.",
      "3. Pakai #Tag Pintar: Ketuk chip **#Kantor**, **#Reimburse**, **#Liburan**, **#Keluarga**, atau **#Usaha** saat mencatat. Di halaman Transaksi kamu bisa memfilter total pengeluaran khusus per #Tag.",
      "4. Edit, Pulihkan & Hapus Dobel: Salah nominal? Klik **ikon Pensil (Edit)** → ubah & simpan (saldo otomatis terkoreksi). Terhapus tak sengaja? Pulihkan hingga 30 hari di **Tong Sampah**. Ada catatan kembar? Klik **Hapus Dobel 1-klik** pada banner detektor ganda.",
    ],
    example: "Contoh Pindah Saldo: Top-up GoPay Rp 500.000 dari BCA → pilih tab 'Pindah Saldo', Dari: BCA, Ke: GoPay → saldo BCA -500rb, GoPay +500rb, total aset tetap akurat!",
    images: [
      {
        src: "/tutorials/guide-catat-transaksi.svg",
        stepBadge: "Panduan Transaksi",
        caption: "Catat cepat, input suara, #Tag, edit nominal otomatis & anti-transaksi ganda",
      },
    ],
    actions: (inApp) =>
      inApp
        ? [
            { label: "Catat Transaksi Sekarang", command: "addTransaction" },
            { label: "Buka Menu Transaksi", tab: "transactions" },
          ]
        : [{ label: "Buka Aplikasi Web", href: "/app" }],
    suggestions: () => [
      "Ajari fungsi scan foto struk kamera",
      "Ajari fungsi jadwal transaksi rutin",
      "Ajari fungsi budget 50/30/20",
    ],
  },

  {
    id: "scan-receipt-import",
    category: "Impor & Struk",
    title: "Fungsi Scan Foto Struk Kamera, Tempel Notifikasi Bank & Impor CSV/Excel",
    keywords: [
      ["struk", 7],
      ["scan", 7],
      ["foto struk", 8],
      ["kamera", 6],
      ["galeri", 5],
      ["impor", 6],
      ["import", 6],
      ["csv", 6],
      ["excel", 6],
      ["tempel notifikasi", 8],
      ["tempel teks", 7],
      ["clipboard", 6],
      ["qris", 5],
    ],
    phrases: [
      "scan foto struk belanja lewat kamera HP",
      "simpan foto bukti struk ke dalam transaksi",
      "tempel notifikasi bank atau struk QRIS di Web dan iPhone",
      "impor banyak transaksi sekaligus dari file CSV atau Excel",
      "memindahkan catatan lama dari spreadsheet ke NUSARTA",
      "fungsi menu Impor dan Struk di aplikasi",
    ],
    summary: () =>
      "Menu **Impor & Struk** mempermudah kamu mencatat tanpa mengetik satu per satu — bisa lewat **Kamera HP**, **Tempel Notif Bank**, maupun **File CSV/Excel**:",
    steps: () => [
      "1. Scan Foto Struk Kamera/Galeri: Buka menu **Impor & Struk** → klik **\"Foto / Pilih Struk\"** → potret struk minimarket/restoran (atau pilih dari galeri), cek nominal & kategori, lalu simpan transaksi lengkap dengan foto buktinya.",
      "2. Tempel Notifikasi Bank / QRIS: Salin teks pesan mutasi dari BCA, SeaBank, Mandiri, GoPay, DANA, atau QRIS → tempel ke kotak **\"Tempel Struk atau Notifikasi\"** → nominal, jenis transaksi, dan kategori otomatis terbaca.",
      "3. Impor Massal CSV / Excel: Simpan catatan Excel-mu sebagai `.csv`, unggah di tab **Impor CSV**, pratinjau kolom tanggal/nominal/keterangan, lalu impor puluhan hingga ratusan transaksi sekaligus.",
    ],
    example: "Contoh Tempel Notif: Tempel 'Pembayaran QRIS Indomaret Rp 42.500 berhasil dari SeaBank' → otomatis terisi Pengeluaran Rp 42.500, Akun SeaBank, Kategori Belanja!",
    images: [
      {
        src: "/tutorials/guide-scan-struk.svg",
        stepBadge: "Panduan Impor & Struk",
        caption: "Cara foto struk kasir dari kamera, tempel teks mutasi bank & impor CSV",
      },
    ],
    actions: (inApp) =>
      inApp
        ? [{ label: "Buka Menu Impor & Struk", tab: "import" }]
        : [{ label: "Buka Tutorial Lengkap", href: "/how-it-works" }],
    suggestions: () => [
      "Ajari pasang APK Auto-Notif Android",
      "Ajari fungsi ekspor PDF & Google Sheets",
      "Ajari cara edit transaksi",
    ],
  },

  {
    id: "budget-goals-challenges",
    category: "Budget & Tabungan",
    title: "Fungsi Budget 50/30/20, Pindah Sisa Anggaran, Tujuan & Tantangan Menabung",
    keywords: [
      ["budget", 7],
      ["anggaran", 7],
      ["50 30 20", 8],
      ["50/30/20", 8],
      ["tujuan", 5],
      ["target", 5],
      ["tabungan", 5],
      ["tantangan", 7],
      ["challenge", 7],
      ["52 minggu", 8],
      ["30 hari", 7],
      ["12 minggu", 7],
      ["streak", 6],
      ["sisa anggaran", 7],
      ["sweep", 6],
    ],
    phrases: [
      "fungsi menu Budget dan batas pengeluaran bulanan",
      "cara pakai template pembagian gaji 50/30/20 otomatis",
      "cara memindahkan sisa anggaran akhir bulan ke Tujuan Tabungan",
      "fungsi menu Tujuan Keuangan untuk target rumah menikah atau liburan",
      "fungsi Tantangan Menabung 30 Hari 12 Minggu dan 52 Minggu",
      "cara membangun streak menabung di papan ceklis tantangan",
      "mengatasi pengeluaran yang sering melebihi budget bulanan",
    ],
    summary: () =>
      "Panduan lengkap **Budget 50/30/20**, **Tujuan Keuangan**, dan **Papan Tantangan Menabung** agar uang tidak habis tanpa jejak:",
    steps: () => [
      "1. Template Gaji 50/30/20 (1 Klik): Buka menu **Budget** → masukkan gaji bulananmu (mis. `6.000.000`) → klik **Terapkan 50/30/20**. NUSARTA otomatis membuat pos Kebutuhan (50% = Rp 3jt), Keinginan (30% = Rp 1,8jt), dan Tabungan (20% = Rp 1,2jt).",
      "2. Peringatan Dini & Pindahkan Sisa Budget: Jika pemakaian kategori melewati 80%, kartu berubah kuning/merah. Di akhir bulan, jika ada sisa anggaran, klik **\"Pindahkan Sisa ke Tujuan\"** agar otomatis jadi tabungan.",
      "3. Buat Tujuan Keuangan: Buka menu **Tujuan** → tambah target (Dana Darurat, DP Rumah, Umrah, Gadget) beserta target nominal & tanggal — progres persen terhitung otomatis.",
      "4. Tantangan Menabung Interaktif: Masih di menu **Tujuan**, pilih papan ceklis **30 Hari (Rp 20rb/hari)**, **12 Minggu (Dana Lebaran)**, atau **52 Minggu Bertahap**. Ketuk kotak setiap kali menyisihkan uang untuk menaikkan streak!",
    ],
    example: "Contoh: Gaji Rp 5.000.000 → 50/30/20 langsung membagi Rp 2.500.000 Kebutuhan, Rp 1.500.000 Keinginan, dan Rp 1.000.000 Tabungan!",
    images: [
      {
        src: "/tutorials/guide-budget-tantangan.svg",
        stepBadge: "Budget & Tantangan",
        caption: "Panduan template 50/30/20, pindahkan sisa budget & papan tantangan menabung",
      },
    ],
    actions: (inApp) =>
      inApp
        ? [
            { label: "Buka Menu Budget", tab: "budgets" },
            { label: "Buka Tujuan & Tantangan", tab: "goals" },
          ]
        : [{ label: "Buka Aplikasi Web", href: "/app" }],
    suggestions: () => [
      "Ajari fungsi jadwal transaksi rutin",
      "Ajari fungsi kartu rekap bulanan PNG",
      "Ajari fungsi kalkulator dana darurat",
    ],
  },

  {
    id: "recurring-debts-splitbill",
    category: "Tagihan & Patungan",
    title: "Fungsi Jadwal Transaksi Rutin, Hutang/Piutang & Patungan (Split Bill WA)",
    keywords: [
      ["rutin", 6],
      ["berulang", 7],
      ["recurring", 7],
      ["jadwal", 5],
      ["tagihan", 6],
      ["jatuh tempo", 7],
      ["gaji bulanan", 6],
      ["bayar kos", 6],
      ["hutang", 7],
      ["utang", 7],
      ["piutang", 7],
      ["pinjaman", 6],
      ["split bill", 8],
      ["patungan", 8],
      ["bagi tagihan", 8],
      ["tagih", 6],
    ],
    phrases: [
      "fungsi Jadwal Transaksi Rutin otomatis untuk gaji kos listrik dan Wi-Fi",
      "cara pakai banner tagihan jatuh tempo 1-ketuk di Beranda",
      "fungsi catat Hutang dan Piutang serta cicilan",
      "cara kirim pengingat tagih piutang sopan lewat WhatsApp",
      "fungsi Split Bill atau Patungan makan bareng teman",
      "cara hitung bagi tagihan beserta pajak PB1 dan service charge",
    ],
    summary: () =>
      "Menu **Hutang & Tagihan** menyatukan 3 alat praktis harian: **Jadwal Rutin 1-Ketuk**, **Catatan Hutang/Piutang**, dan **Patungan (Split Bill)**:",
    steps: () => [
      "1. Jadwal Transaksi Rutin: Buka **Hutang & Tagihan → tab Tagihan & Rutin** → klik preset cepat (**+ Gaji Bulanan**, **+ Bayar Kos**, **+ Wi-Fi**, **+ Listrik**) atau buat jadwal sendiri. Saat tanggal jatuh tempo tiba, banner muncul di **Beranda** untuk langsung dicatat 1 ketuk!",
      "2. Catat Hutang & Piutang: Pilih tab **Hutang & Piutang** → masukkan nama orang, nominal, dan tanggal jatuh tempo. Kamu bisa catat bayar sebagian (cicilan), tandai lunas, atau tekan ikon **WhatsApp** untuk mengirim pengingat sopan otomatis.",
      "3. Patungan / Split Bill: Buka tab **Patungan (Split Bill)** → masukkan daftar menu/nominal per orang beserta persentase pajak & biaya layanan → sistem otomatis menghitung bagian tiap orang dan bisa langsung dikirim ke grup WhatsApp atau disimpan jadi Piutang!",
    ],
    example: "Contoh Split Bill: Makan bertiga total Rp 240.000 + PPN 11% + Servis 5% → NUSARTA otomatis menghitung porsi akurat tiap orang siap kirim ke WA.",
    images: [
      {
        src: "/tutorials/guide-rutin-splitbill.svg",
        stepBadge: "Rutin & Split Bill",
        caption: "Panduan jadwal gaji/kos 1-ketuk, catatan hutang-piutang WA & patungan",
      },
    ],
    actions: (inApp) =>
      inApp
        ? [{ label: "Buka Hutang, Tagihan & Split Bill", tab: "debts" }]
        : [{ label: "Buka Aplikasi Web", href: "/app" }],
    suggestions: () => [
      "Ajari fungsi pelacak langganan bulanan",
      "Ajari fungsi kartu rekap bulanan PNG",
      "Ajari fungsi kalender arus kas",
    ],
  },

  {
    id: "reports-recap-subscriptions",
    category: "Laporan & Ekspor",
    title: "Fungsi Kartu Rekap PNG/WA, Pelacak Langganan, Perbandingan Bulan & Ekspor",
    keywords: [
      ["laporan", 6],
      ["pdf", 6],
      ["google sheets", 7],
      ["rekap", 6],
      ["kartu rekap", 8],
      ["png", 6],
      ["langganan", 7],
      ["subscription", 7],
      ["netflix", 6],
      ["spotify", 6],
      ["perbandingan", 6],
      ["bulan lalu", 6],
      ["ekspor", 6],
      ["export", 6],
      ["cetak", 5],
      ["kalender", 6],
      ["heatmap", 6],
      ["kekayaan bersih", 7],
      ["net worth", 7],
      ["aset", 5],
    ],
    phrases: [
      "fungsi menu Laporan keuangan bulanan NUSARTA",
      "cara unduh Kartu Rekap Bulanan PNG dan bagikan ke WhatsApp",
      "cara menyembunyikan nominal angka di Kartu Rekap sebelum dibagikan",
      "fungsi Perbandingan Pengeluaran Bulan Ini vs Bulan Lalu",
      "fungsi Pelacak Langganan Bulanan Netflix Spotify dan Wi-Fi",
      "cara ekspor laporan ke PDF CSV dan Google Sheets",
      "fungsi Kalender Arus Kas dan peta panas belanja harian",
      "fungsi menu Kekayaan Bersih dan pencatatan aset",
    ],
    summary: () =>
      "Panduan lengkap menu **Laporan**, **Kalender**, dan **Kekayaan Bersih** untuk membedah pola keuanganmu secara mendalam:",
    steps: () => [
      "1. Kartu Rekap Bulanan (PNG & WhatsApp): Di menu **Laporan**, klik **Unduh Kartu PNG** atau **Bagikan ke WhatsApp**. Centang opsi **\"Sembunyikan Nominal\"** jika ingin memamerkan Skor Kesehatan & Rasio Tabungan tanpa menampilkan angka saldo.",
      "2. Perbandingan Bulan Ini vs Bulan Lalu: Lihat persentase kategori mana yang membengkak (merah) atau berhasil dihemat (hijau) dibanding bulan kemarin.",
      "3. Pelacak Langganan Otomatis: NUSARTA otomatis mendeteksi transaksi berulang (Netflix, Spotify, Wi-Fi, Gym, iCloud) dan menghitung total tagihannya per bulan & per tahun.",
      "4. Ekspor 1-Klik + Kalender & Aset: Unduh laporan **PDF**, **CSV**, atau salin ke **Google Sheets**. Gunakan juga menu **Kalender** (peta panas belanja harian) dan menu **Kekayaan** (total aset vs kewajiban).",
    ],
    example: "Contoh: Pelacak Langganan bisa langsung menunjukkan 4 langganan Rp 320.000/bulan = Rp 3.840.000/tahun sehingga kamu tahu mana yang bisa dihentikan.",
    images: [
      {
        src: "/tutorials/guide-laporan-rekap.svg",
        stepBadge: "Laporan & Rekap",
        caption: "Kartu rekap bulanan PNG/WA, perbandingan bulan, pelacak langganan & ekspor PDF",
      },
    ],
    actions: (inApp) =>
      inApp
        ? [
            { label: "Buka Menu Laporan", tab: "reports" },
            { label: "Buka Kalender Arus Kas", tab: "calendar" },
          ]
        : [{ label: "Buka Aplikasi Web", href: "/app" }],
    suggestions: () => [
      "Ajari fungsi mode usaha UMKM & pajak 0,5%",
      "Ajari fungsi kalkulator 10 mode & kurs",
      "Ajari fungsi budget 50/30/20",
    ],
  },

  {
    id: "calculators-fx",
    category: "Kalkulator & Kurs",
    title: "Fungsi Kalkulator 10 Mode & Kurs Online Live 166 Mata Uang (Grafik Google)",
    keywords: [
      ["kalkulator", 7],
      ["kurs", 6],
      ["konversi", 6],
      ["grafik kurs", 8],
      ["kpr", 7],
      ["cicilan", 6],
      ["zakat", 7],
      ["dana darurat", 7],
      ["pensiun", 7],
      ["investasi", 6],
      ["bunga majemuk", 7],
      ["diskon", 6],
      ["ppn", 6],
      ["gaji bersih", 7],
      ["pph 21", 7],
      ["bpjs", 6],
      ["satuan", 6],
      ["ilmiah", 6],
    ],
    phrases: [
      "fungsi menu Kalkulator Lengkap 10 Mode di NUSARTA",
      "cara pakai Kalkulator Standar dan Ilmiah dengan titik ribuan otomatis",
      "cara cek Kurs Online Live 166 mata uang dan grafik tren 5H sampai 5T",
      "cara pakai tombol Ke Kurs dari hasil hitungan kalkulator",
      "cara hitung simulasi KPR dan cicilan rumah atau kendaraan",
      "cara hitung simulasi Investasi Bunga Majemuk bulanan",
      "cara hitung Diskon belanja dan pajak PPN 11 atau 12 persen",
      "cara hitung Gaji Bersih Take Home Pay setelah BPJS dan PPh 21",
      "cara hitung target Dana Darurat dan Dana Pensiun",
      "cara hitung Zakat Maal nisab 85 gram emas dan Konversi Satuan",
    ],
    summary: () =>
      "Menu **Kalkulator** di NUSARTA bukan sekadar kalkulator biasa — di dalamnya ada **10 alat hitung finansial lengkap + Kurs Online Live 166 mata uang bergaya Google**:",
    steps: () => [
      "1. Kalkulator Standar & Ilmiah: Format angka otomatis bertitik ribuan Rupiah, dilengkapi riwayat hitungan dan tombol **\"Ke Kurs\"** untuk langsung mengonversi hasil hitungan ke mata uang asing.",
      "2. Kurs Online Live (166 Mata Uang): Pilih mata uang asal & tujuan (USD, SGD, MYR, EUR, JPY, SAR, dll.), ketik nominal, lalu pantau **grafik tren 5H, 1B, 3B, 1T, hingga 5T** persis seperti Google Finance.",
      "3. 8 Simulasi Keuangan Siap Pakai: **Investasi Majemuk**, **KPR & Cicilan**, **Diskon & PPN**, **Gaji Bersih (BPJS + PPh 21)**, **Dana Pensiun**, **Dana Darurat**, **Zakat Maal**, dan **Konversi Satuan**.",
      "4. Hitung Instan di Chat Bot: Kamu juga bisa langsung mengetik di chat ini, misal: `100 USD ke IDR` atau `hitung 350000 * 12`.",
    ],
    example: "Contoh cepat di chat: Ketik '250 SGD ke IDR' untuk kurs real-time, atau ketik 'hitung 1500000 * 0.11' untuk langsung hitung PPN 11%!",
    images: [
      {
        src: "/tutorials/guide-kalkulator-kurs.svg",
        stepBadge: "Kalkulator & Kurs",
        caption: "10 mode kalkulator finansial, konverter 166 mata uang & grafik tren 5T",
      },
    ],
    actions: (inApp) =>
      inApp
        ? [{ label: "Buka Kalkulator & Kurs Online", tab: "calculators" }]
        : [{ label: "Buka Aplikasi Web", href: "/app" }],
    suggestions: () => [
      "100 USD ke IDR",
      "hitung 250000 * 12",
      "Ajari cara ganti mata uang & bahasa",
    ],
  },

  {
    id: "business-umkm",
    category: "Usaha & Keluarga",
    title: "Fungsi Mode Usaha UMKM, Pajak PPh Final 0,5% & Dompet Bersama",
    keywords: [
      ["usaha", 6],
      ["umkm", 8],
      ["bisnis", 6],
      ["toko", 5],
      ["omzet", 7],
      ["pajak umkm", 8],
      ["pph final", 8],
      ["0 5", 6],
      ["0,5", 7],
      ["spt", 7],
      ["bersama", 6],
      ["pasangan", 6],
      ["keluarga", 5],
      ["suami istri", 6],
    ],
    phrases: [
      "fungsi menu Usaha dan Bersama di NUSARTA",
      "cara pisahkan pembukuan usaha UMKM dari uang pribadi",
      "cara hitung otomatis pajak UMKM PPh Final 0,5 persen",
      "cara cetak ringkasan SPT pajak UMKM dalam bentuk PDF",
      "cara pakai Dompet Bersama untuk keuangan rumah tangga dan pasangan",
      "cara catat modal dan omzet toko harian",
    ],
    summary: () =>
      "Menu **Usaha & Bersama** memudahkan pemilik UMKM dan keluarga agar uang toko tidak pernah tercampur dengan uang belanja pribadi:",
    steps: () => [
      "1. Pisahkan Pembukuan UMKM: Buka menu **Usaha & Bersama** lalu aktifkan catatan usaha (atau beri `#Usaha` pada transaksi toko) untuk memantau omzet kotor, biaya operasional, dan laba bersih bulanan.",
      "2. Hitung PPh Final UMKM 0,5% Otomatis: Sistem otomatis menghitung estimasi pajak UMKM 0,5% dari omzet bulananmu dan menyediakan tombol ekspor ringkasan siap lapor SPT PDF.",
      "3. Dompet Bersama Keluarga / Tim: Catat anggaran rumah tangga atau proyek bersama pasangan/rekan kerja secara transparan dalam satu tampilan terpisah.",
    ],
    example: "Contoh: Omzet toko bulan ini Rp 24.000.000 → PPh Final 0,5% otomatis terhitung Rp 120.000 siap dicetak sebagai ringkasan laporan.",
    images: [
      {
        src: "/tutorials/guide-laporan-rekap.svg",
        stepBadge: "UMKM & Laporan",
        caption: "Pembukuan usaha UMKM, estimasi PPh Final 0,5% & ekspor laporan PDF",
      },
    ],
    actions: (inApp) =>
      inApp
        ? [{ label: "Buka Usaha & Bersama", tab: "business" }]
        : [{ label: "Lihat Semua Fitur", href: "/features" }],
    suggestions: () => [
      "Ajari fungsi #Tag #Usaha di transaksi",
      "Ajari fungsi ekspor PDF & Google Sheets",
      "Ajari fungsi kartu rekap bulanan",
    ],
  },

  {
    id: "android-apk-playprotect",
    category: "Android & Auto-Notif",
    title: "Cara Pasang APK Auto-Notif Android (6 Langkah Bergambar Bebas Play Protect)",
    keywords: [
      ["play protect", 8],
      ["playprotek", 8],
      ["apk", 5],
      ["android", 4],
      ["auto notif", 8],
      ["auto input", 7],
      ["auto-input", 7],
      ["otomatis notifikasi", 8],
      ["notifikasi bank", 7],
      ["izin dibatasi", 8],
      ["setelan yang dibatasi", 8],
      ["tombol abu-abu", 8],
      ["tidak terinstal", 7],
      ["diblokir", 7],
      ["android 13", 6],
      ["android 14", 6],
      ["android 15", 6],
      ["android 16", 6],
    ],
    phrases: [
      "pasang APK NUSARTA Edisi Auto-Notif di Android tanpa diblokir Play Protect",
      "mengatasi aplikasi diblokir Google Play Protect saat instal APK",
      "mengaktifkan izin NUSARTA Auto-Catat Notifikasi Bank dan E-Wallet",
      "mengatasi tombol izin notifikasi abu-abu atau setelan dibatasi di Android 13 14 15 16",
      "cara kerja auto input notifikasi transfer masuk keluar dan QRIS otomatis",
      "apakah auto notif bank aman dan mengabaikan kode OTP",
    ],
    summary: (_inApp, inst) =>
      inst
        ? `Berikut **6 langkah bergambar resmi** memasang **NUSARTA.apk Edisi Auto-Notif (v2.2.1)** agar notifikasi **${inst}** otomatis tercatat (100% Read-Only, tanpa PIN bank, kode OTP otomatis diabaikan):`
        : "Berikut **6 langkah bergambar resmi** memasang **NUSARTA.apk Edisi Auto-Notif (v2.2.1)** di Android agar bebas blokir Play Protect dan otomatis mencatat notifikasi bank & e-wallet:",
    steps: () => [
      "1. Buka **Google Play Store → Foto Profil (pojok kanan atas) → Play Protect**.",
      "2. Ketuk **ikon Pengaturan** → matikan sementara **\"Pindai aplikasi dengan Play Protect\"** selama proses instalasi.",
      "3. Unduh & instal **NUSARTA.apk (v2.2.1)** dari halaman Download (aktifkan izin *Install unknown apps* jika diminta).",
      "4. Buka aplikasi NUSARTA → saat muncul dialog **Izinkan notifikasi**, ketuk **Izinkan**.",
      "5. Khusus **Android 13–16** jika tombol izin notifikasi berwarna abu-abu: buka **Pengaturan HP → Aplikasi → NUSARTA → titik tiga (⋮) di pojok kanan atas → Izinkan setelan yang dibatasi**.",
      "6. Kembali ke Akses Notifikasi → nyalakan **NUSARTA Auto-Catat Notifikasi Bank**. Setelah aktif, **nyalakan kembali Play Protect** di Play Store. Selesai!",
    ],
    example: "Geser 6 gambar tutorial di bawah ini atau ketuk gambar untuk memperbesar tiap langkahnya!",
    images: AUTO_NOTIF_IMAGES,
    actions: () => [
      { label: "Halaman Download APK", href: "/download" },
      { label: "Video Tutorial 6 Langkah", href: "/how-it-works" },
    ],
    suggestions: () => [
      "Kenapa versi lama APK dikunci?",
      "Perbedaan Edisi Input Manual vs Auto-Notif",
      "Ajari cara pasang di iPhone",
    ],
  },

  {
    id: "releases-legacy-locked",
    category: "Unduhan & Versi",
    title: "Perbedaan 2 Edisi Terbaru & Alasan Versi Lama Dikunci Developer",
    keywords: [
      ["versi lama", 8],
      ["versi terdahulu", 8],
      ["dikunci", 7],
      ["terkunci", 7],
      ["download versi", 7],
      ["input manual", 7],
      ["perbedaan edisi", 8],
      ["v2.3.0", 7],
      ["v2.2.1", 7],
      ["v2.1.0", 7],
      ["v2.0.0", 7],
      ["v1.3.0", 7],
      ["v1.2.0", 7],
      ["v1.1.0", 7],
      ["v1.0.3", 7],
      ["update otomatis", 6],
      ["instal ulang", 6],
    ],
    phrases: [
      "kenapa versi lama NUSARTA dikunci dan tidak bisa diunduh",
      "perbedaan NUSARTA Edisi Input Manual v2.3.0 dan Edisi Auto-Input v2.2.1",
      "cara memilih edisi APK NUSARTA yang cocok untuk HP saya",
      "apakah saat ada update baru harus instal ulang APK",
      "dimana halaman download resmi NUSARTA.apk",
    ],
    summary: () =>
      "Di situs resmi NUSARTA, **seluruh versi lama memang dikunci developer** (*\"Maaf, developer tidak mengizinkan untuk mendownload versi ini\"*) demi keamanan dan sinkronisasi data. Hanya **2 edisi terbaru** yang aktif untuk diunduh:",
    steps: () => [
      "1. **Edisi Input Manual (v2.3.0)**: Bebas peringatan Google Play Protect (tanpa izin akses notifikasi sistem), mendukung input manual, suara, scan struk, dan tempel teks notifikasi 1-ketuk.",
      "2. **Edisi Auto-Input Notifikasi (v2.2.1)**: Menangkap notifikasi transfer masuk, keluar & QRIS bank/e-wallet secara otomatis di latar belakang (ikuti 6 langkah tutorial Play Protect).",
      "3. **Web-APK (PWA)**: Bisa langsung dipasang dari browser Chrome/Safari di iPhone, Android & laptop — pembaruan fitur selalu langsung aktif otomatis tanpa instal ulang APK!",
    ],
    images: [
      {
        src: "/tutorials/auto-notif-step-3.jpg?v=official-brand",
        stepBadge: "Unduhan Resmi",
        caption: "Hanya 2 edisi terbaru (Input Manual & Auto-Input) yang diizinkan developer",
      },
    ],
    actions: () => [
      { label: "Buka Halaman Download Resmi", href: "/download" },
      { label: "Lihat Daftar Rilis", href: "/releases" },
    ],
    suggestions: () => [
      "Ajari pasang APK Auto-Notif Play Protect",
      "Ajari cara pasang di iPhone",
      "Ajari cara mulai pakai NUSARTA",
    ],
  },

  {
    id: "iphone-pwa",
    category: "iPhone & Web-APK",
    title: "Cara Pasang NUSARTA di iPhone (Safari Full-Screen Bebas Auto-Zoom)",
    keywords: [
      ["iphone", 7],
      ["ipad", 6],
      ["ios", 6],
      ["safari", 6],
      ["layar utama", 6],
      ["home screen", 6],
      ["besar kecil", 7],
      ["zoom", 6],
      ["web apk", 6],
      ["pwa", 6],
      ["app store", 6],
    ],
    phrases: [
      "pasang aplikasi NUSARTA di iPhone lewat Safari",
      "tambah NUSARTA ke Layar Utama iPhone seperti aplikasi App Store",
      "mengatasi layar besar kecil atau zoom otomatis di iPhone",
      "apakah NUSARTA bisa dipakai di iPhone dan iPad",
      "pasang NUSARTA Web-APK tanpa unduh file APK besar",
    ],
    summary: () =>
      "Pengguna **iPhone / iPad** bisa memasang NUSARTA langsung ke layar utama agar tampil **full-screen persis aplikasi asli** dan **bebas auto-zoom saat mengetik**:",
    steps: () => [
      "1. Buka `https://nusarta.com/app` menggunakan browser **Safari** di iPhone.",
      "2. Ketuk ikon **Bagikan (kotak dengan panah ke atas ↑)** di bagian bawah layar Safari.",
      "3. Gulir sedikit lalu pilih **\"Tambah ke Layar Utama\" (Add to Home Screen)** → ketuk **Tambah**.",
      "4. Buka ikon resmi NUSARTA dari layar utama iPhone — tampil penuh tanpa bilah browser, navigasi bawah + tombol tengah emas, dan sinkron otomatis dengan Android/laptop!",
    ],
    images: [
      {
        src: "/tutorials/guide-iphone-pwa.svg",
        stepBadge: "Panduan iPhone",
        caption: "Langkah pasang NUSARTA full-screen di Safari iPhone + bahasa & mode offline",
      },
    ],
    actions: () => [
      { label: "Buka Aplikasi Web", href: "/app" },
      { label: "Lihat Panduan Lengkap", href: "/how-it-works" },
    ],
    suggestions: () => [
      "Ajari pasang APK Auto-Notif Android",
      "Ajari cara ganti bahasa & mata uang",
      "Ajari cara mulai pakai NUSARTA",
    ],
  },

  {
    id: "pin-security",
    category: "Keamanan & Privasi",
    title: "Fungsi PIN 6 Digit, Lupa PIN, Biometrik (Face ID/Sidik Jari) & Cek Perangkat",
    keywords: [
      ["pin", 6],
      ["lupa pin", 8],
      ["reset pin", 8],
      ["kunci layar", 6],
      ["biometrik", 7],
      ["face id", 7],
      ["wajah", 6],
      ["sidik jari", 7],
      ["fingerprint", 7],
      ["aman", 4],
      ["keamanan", 5],
      ["perangkat", 6],
      ["device", 5],
      ["hack", 6],
      ["retas", 6],
      ["enkripsi", 6],
      ["keluar semua", 6],
    ],
    phrases: [
      "cara pasang kunci PIN 6 digit untuk melindungi saldo",
      "cara reset jika lupa PIN 6 digit aplikasi",
      "cara aktifkan buka kunci pakai wajah Face ID atau sidik jari",
      "cara melihat daftar HP dan lokasi yang sedang login ke akun saya",
      "cara keluar dari semua perangkat jika HP hilang atau dicuri",
      "seberapa aman data keuangan saya di NUSARTA",
    ],
    summary: () =>
      "NUSARTA dilengkapi **Pusat Keamanan tingkat perbankan**: PIN 6 digit terenkripsi, buka kunci Biometrik (Wajah/Sidik Jari), dan pemantau perangkat aktif:",
    steps: () => [
      "1. Pasang PIN 6 Digit: Buka menu **Keamanan** → klik **Buat PIN 6 Digit** → masukkan 6 angka lalu konfirmasi. Setelah aktif, ikon gembok muncul di bilah atas untuk mengunci layar kapan saja.",
      "2. Aktifkan Wajah / Sidik Jari: Masih di menu **Keamanan**, nyalakan **Biometrik** agar buka kunci cukup pakai Face ID / Face Unlock / Sidik Jari perangkat.",
      "3. Solusi Lupa PIN: Klik tombol **\"Lupa PIN?\"** di layar kunci PIN → verifikasi menggunakan **kata sandi akun** atau **kode OTP email** untuk membuat PIN baru dengan aman.",
      "4. Pantau Perangkat & Wilayah Login: Di menu **Keamanan**, lihat daftar HP/browser beserta lokasi yang pernah login, lalu tekan **Keluar Semua Perangkat** bila ada aktivitas tak dikenal.",
    ],
    images: [
      {
        src: "/tutorials/guide-keamanan-pin.svg",
        stepBadge: "Pusat Keamanan",
        caption: "Panduan PIN 6 digit, biometrik wajah/sidik jari, reset lupa PIN & pantau perangkat",
      },
    ],
    actions: (inApp) =>
      inApp
        ? [
            { label: "Buka Pusat Keamanan", tab: "security" },
            { label: "Pasang PIN Sekarang", command: "openPin" },
          ]
        : [{ label: "Pelajari Keamanan NUSARTA", href: "/security" }],
    suggestions: () => [
      "Ajari cara sembunyikan saldo & hapus akun",
      "Ajari cara reset lupa kata sandi",
      "Ajari fungsi daftar & login",
    ],
  },

  {
    id: "language-currency-offline",
    category: "Bahasa, Mata Uang & Offline",
    title: "Fungsi 17 Bahasa Dunia, 160+ Mata Uang & Mode Offline Auto-Sync",
    keywords: [
      ["bahasa", 7],
      ["ganti bahasa", 8],
      ["mata uang", 7],
      ["ganti mata uang", 8],
      ["negara", 6],
      ["english", 6],
      ["offline", 7],
      ["tanpa internet", 7],
      ["tidak ada sinyal", 7],
      ["sinkron", 6],
      ["sync", 6],
      ["beda perangkat", 6],
      ["lintas perangkat", 6],
    ],
    phrases: [
      "cara mengganti bahasa aplikasi ke Bahasa Indonesia Inggris Arab Jepang atau lainnya",
      "cara mengubah mata uang utama akun ke USD SGD MYR EUR atau mata uang dunia lainnya",
      "cara memakai NUSARTA saat tidak ada internet atau mode offline",
      "apakah transaksi offline otomatis tersinkron saat internet menyala",
      "apakah data iPhone Android dan laptop otomatis sinkron di 1 akun",
    ],
    summary: () =>
      "NUSARTA mendukung **17 bahasa dunia, 160+ mata uang global, dan pencatatan offline dengan sinkronisasi cloud otomatis**:",
    steps: () => [
      "1. Ganti Bahasa & Negara: Ketuk **ikon bendera/bahasa** di bilah atas (atau buka menu **Pengaturan**) → pilih bahasa & negara pilihanmu. Seluruh teks menu dan format angka otomatis ikut berubah.",
      "2. Ganti Mata Uang Utama: Di menu **Pengaturan** atau saat membuat akun baru, pilih dari 160+ mata uang dunia (IDR, USD, SGD, MYR, EUR, JPY, SAR, dll.). Format pemisah ribuan otomatis menyesuaikan.",
      "3. Mode Offline Auto-Sync: Saat berada di tempat tanpa sinyal, tetap catat transaksi seperti biasa — data disimpan aman sementara di perangkat lalu otomatis dikirim ke cloud begitu sinyal aktif kembali.",
    ],
    images: [
      {
        src: "/tutorials/guide-iphone-pwa.svg",
        stepBadge: "Global & Offline",
        caption: "Pengaturan 17 bahasa dunia, 160+ mata uang, dan mode offline otomatis",
      },
    ],
    actions: (inApp) =>
      inApp
        ? [{ label: "Buka Pengaturan", tab: "settings" }]
        : [{ label: "Buka Aplikasi Web", href: "/app" }],
    suggestions: () => [
      "100 USD ke IDR",
      "Ajari fungsi kalkulator & kurs online",
      "Ajari cara pasang di iPhone",
    ],
  },

  {
    id: "delete-account-privacy",
    category: "Privasi & Kontrol Data",
    title: "Fungsi Sembunyikan Saldo (Mode Privasi), Pengaturan Cookie & Hapus Akun Permanen",
    keywords: [
      ["hapus akun", 8],
      ["delete account", 8],
      ["tutup akun", 7],
      ["privasi", 6],
      ["sembunyikan saldo", 8],
      ["sensor saldo", 7],
      ["ikon mata", 6],
      ["cookie", 6],
    ],
    phrases: [
      "cara menyembunyikan nominal saldo saat membuka aplikasi di tempat umum",
      "fungsi tombol ikon mata untuk sensor angka saldo",
      "cara mengubah pengaturan cookie di web utama NUSARTA",
      "cara menghapus akun dan seluruh data keuangan secara permanen",
    ],
    summary: () =>
      "Kontrol penuh privasi ada di tanganmu — mulai dari menyembunyikan angka saldo hingga menghapus akun permanen:",
    steps: () => [
      "1. Sembunyikan Saldo (Mode Privasi): Ketuk **ikon Mata** di bilah atas aplikasi untuk menyensor seluruh nominal saldo menjadi `•••••` saat di keramaian.",
      "2. Pengaturan Cookie Web: Klik tautan **\"Pengaturan Cookie\"** di bagian bawah (footer) web utama kapan saja untuk mengatur preferensi analitik & kenyamanan.",
      "3. Hapus Akun Permanen: Buka menu **Pengaturan** atau halaman **/delete-account** untuk menghapus akun beserta seluruh riwayat data secara permanen.",
    ],
    images: [
      {
        src: "/tutorials/guide-keamanan-pin.svg",
        stepBadge: "Privasi Data",
        caption: "Kontrol privasi saldo, PIN keamanan, dan manajemen akun NUSARTA",
      },
    ],
    actions: (inApp) =>
      inApp
        ? [
            { label: "Buka Pengaturan", tab: "settings" },
            { label: "Halaman Hapus Akun", href: "/delete-account" },
          ]
        : [
            { label: "Kebijakan Privasi", href: "/privacy" },
            { label: "Halaman Hapus Akun", href: "/delete-account" },
          ],
    suggestions: () => [
      "Ajari cara pasang PIN 6 digit",
      "Lapor keluhan ke tim NUSARTA",
    ],
  },

  {
    id: "about-nusarta",
    category: "Tentang NUSARTA",
    title: "Apa Itu NUSARTA, Keunggulan & Daftar Fitur Lengkap",
    keywords: [
      ["apa itu nusarta", 8],
      ["tentang nusarta", 7],
      ["fitur apa saja", 8],
      ["semua fitur", 7],
      ["daftar fitur", 7],
      ["keunggulan", 6],
      ["siapa pembuat", 7],
      ["developer", 6],
      ["cara kerja", 6],
      ["fungsi nusarta", 7],
      ["kegunaan nusarta", 7],
      ["daftar menu", 6],
    ],
    phrases: [
      "apa itu aplikasi keuangan NUSARTA",
      "daftar lengkap semua fitur dan menu di NUSARTA",
      "keunggulan NUSARTA dibanding aplikasi pencatat keuangan lain",
      "cara kerja sinkronisasi Web iPhone dan Android di NUSARTA",
    ],
    extraQuestions: [
      "Apa itu NUSARTA?",
      "Fitur apa saja yang ada di NUSARTA?",
      "Siapa pembuat aplikasi NUSARTA?",
      "Apa saja yang bisa dijawab oleh Asisten NUSARTA?",
    ],
    summary: () =>
      "**NUSARTA (Nusa Arta — Keuanganmu, Dalam Kendalimu)** adalah aplikasi pengelola keuangan pribadi & usaha UMKM serba lengkap untuk **Web, iPhone, dan Android** dalam 1 akun tersinkronisasi:",
    steps: () => [
      "1. **Pencatatan Super Cepat**: Catat 1-ketuk, Input Suara, Scan Foto Struk Kamera, Tempel Notif Bank/QRIS, hingga Auto-Input Notifikasi Bank & E-Wallet di Android.",
      "2. **Kontrol Penuh Arus Kas**: Multi-akun Bank/E-Wallet berlogo resmi, Kantong Tabungan, Budget 50/30/20, Jadwal Rutin, Hutang-Piutang, Split Bill WA, dan Tantangan Menabung.",
      "3. **Analisis & Alat Hitung Lengkap**: Skor Kesehatan Keuangan (0–100), Proyeksi Akhir Bulan, Kartu Rekap PNG/WA, Pelacak Langganan, Mode UMKM PPh 0,5%, serta Kalkulator 10 Mode + Kurs 166 Mata Uang.",
      "4. **Keamanan & Global**: PIN 6 Digit, Biometrik Wajah/Sidik Jari, Pantau Perangkat Login, 17 Bahasa Dunia, dan Mode Offline Auto-Sync.",
    ],
    images: [
      {
        src: "/hero.webp",
        stepBadge: "Tentang NUSARTA",
        caption: "Ekosistem keuangan NUSARTA: Beranda, Akun Bank/E-Wallet, Budget & Laporan",
      },
      {
        src: "/splash-nusarta.webp",
        stepBadge: "Keuanganmu, Dalam Kendalimu",
        caption: "Tampilan resmi aplikasi NUSARTA untuk Web, iPhone & Android",
      },
    ],
    actions: (inApp) =>
      inApp
        ? [{ label: "Mulai Panduan Spotlight (?)", command: "openTour" }]
        : [
            { label: "Lihat Semua Fitur", href: "/features" },
            { label: "Coba Aplikasi Web Gratis", href: "/app" },
          ],
    suggestions: () => [
      "Apakah NUSARTA gratis atau berbayar?",
      "Ajari cara mulai pakai NUSARTA",
      "Ajari pasang APK Auto-Notif Play Protect",
      "Ajari cara pasang di iPhone",
    ],
  },

  {
    id: "pricing-free",
    category: "Biaya & Gratis",
    title: "Apakah NUSARTA Gratis atau Berbayar?",
    keywords: [
      ["gratis", 7],
      ["bayar", 6],
      ["berbayar", 7],
      ["harga", 7],
      ["biaya", 6],
      ["premium", 6],
      ["pro", 4],
      ["iklan", 6],
      ["free", 6],
    ],
    phrases: [
      "apakah aplikasi NUSARTA gratis dipakai",
      "apakah ada biaya langganan atau iklan di NUSARTA",
    ],
    extraQuestions: [
      "Apakah NUSARTA gratis atau berbayar?",
      "Berapa harga aplikasi NUSARTA?",
      "Apakah ada iklan di dalam aplikasi NUSARTA?",
    ],
    summary: () =>
      "**NUSARTA 100% gratis digunakan** tanpa iklan yang mengganggu untuk seluruh fitur utama pengelolaan keuangan harian, budget, kalkulator, kurs online, hingga sinkronisasi lintas perangkat!",
    steps: () => [
      "1. **Gratis di Semua Perangkat**: Bebas dipakai di Web, iPhone (Web-APK Safari), maupun Android (APK Input Manual & Auto-Input).",
      "2. **Bebas Fitur Terkunci untuk Kebutuhan Harian**: Akun tak terbatas, Budget 50/30/20, Scan Foto Struk, Kalkulator 10 Mode, Kurs 166 Mata Uang, Kartu Rekap PNG, dan PIN Keamanan langsung bisa dipakai.",
      "3. **Privasi Terjaga**: NUSARTA tidak menjual data transaksimu dan tidak pernah meminta PIN/kata sandi rekening bank.",
    ],
    images: [
      {
        src: "/tutorials/guide-daftar-login.svg",
        stepBadge: "Gratis Selamanya",
        caption: "Daftar gratis dalam 30 detik dan langsung masuk ke Beranda NUSARTA",
      },
    ],
    actions: (inApp) =>
      inApp
        ? [{ label: "Buka Beranda", tab: "dashboard" }]
        : [
            { label: "Daftar Gratis Sekarang", href: "/register" },
            { label: "Halaman Download", href: "/download" },
          ],
    suggestions: () => [
      "Apa itu NUSARTA?",
      "Ajari cara mulai pakai NUSARTA",
      "Ajari cara pasang di iPhone",
    ],
  },

  {
    id: "money-tips-saving",
    category: "Tips Keuangan",
    title: "Tips Atur Gaji Bulanan, Cara Hemat & Biar Tidak Boros dengan NUSARTA",
    keywords: [
      ["tips hemat", 8],
      ["cara hemat", 8],
      ["biar tidak boros", 8],
      ["jangan boros", 7],
      ["atur gaji", 8],
      ["mengatur gaji", 8],
      ["gaji umr", 7],
      ["cara menabung", 7],
      ["cara nabung", 7],
      ["mengelola uang", 7],
      ["kelola keuangan", 6],
      ["keuangan sehat", 6],
    ],
    phrases: [
      "tips mengatur gaji bulanan biar tidak habis di tengah bulan",
      "cara menabung rutin untuk gaji UMR dengan NUSARTA",
      "cara berhenti boros dan kontrol pengeluaran harian",
    ],
    summary: () =>
      "Ini **4 strategi praktis mengatur gaji & mencegah boros** yang bisa langsung kamu praktikkan di NUSARTA hari ini:",
    steps: () => [
      "1. **Begitu Gaji Masuk, Langsung Bagi 50/30/20**: Buka menu **Budget**, masukkan gaji bulananmu, klik **Terapkan 50/30/20** — sisihkan 20% tabungan di awal bulan (jangan tunggu sisa).",
      "2. **Pisahkan Uang di Kantong Tabungan**: Di menu **Akun**, buat kantong *Dana Darurat* dan *Tagihan Wajib* agar uang makan harian tidak tercampur uang kos/listrik.",
      "3. **Catat Tiap Keluar Uang (< 3 Detik)**: Pakai **Catat Cepat 1-Ketuk**, **Suara**, atau **Auto-Notif Android** — kebiasaan mencatat terbukti menekan belanja impulsif hingga 20–30%.",
      "4. **Cek Pelacak Langganan & Tantangan 30 Hari**: Hentikan langganan yang jarang dipakai di menu **Laporan**, lalu mainkan papan **Tantangan Menabung 30 Hari** di menu **Tujuan**!",
    ],
    example: "Contoh Gaji Rp 4.000.000: Rp 2.000.000 Kebutuhan (kos/makan/transport), Rp 1.200.000 Keinginan, dan Rp 800.000 langsung masuk Kantong Tabungan!",
    images: [
      {
        src: "/tutorials/guide-budget-tantangan.svg",
        stepBadge: "Tips Atur Gaji",
        caption: "Terapkan 50/30/20 dan papan Tantangan Menabung agar gaji tidak habis di tengah bulan",
      },
    ],
    actions: (inApp) =>
      inApp
        ? [
            { label: "Atur Budget 50/30/20", tab: "budgets" },
            { label: "Mulai Tantangan Menabung", tab: "goals" },
          ]
        : [{ label: "Mulai Atur Keuanganmu", href: "/app" }],
    suggestions: () => [
      "Ajari fungsi budget 50/30/20",
      "Ajari fungsi pelacak langganan",
      "Ajari fungsi kalkulator dana darurat",
    ],
  },

  {
    id: "casual-thanks-ping",
    category: "Obrolan Cepat",
    title: "Sapaan Singkat, Tes Bot & Ucapan Terima Kasih",
    keywords: [
      ["terima kasih", 6],
      ["makasih", 6],
      ["thanks", 6],
      ["thank you", 6],
      ["mantap", 5],
      ["keren", 5],
      ["bagus", 4],
      ["oke", 4],
      ["ok", 4],
      ["siap", 4],
      ["tes", 5],
      ["test", 5],
      ["ping", 5],
      ["cek bot", 6],
    ],
    phrases: [
      "tes apakah Asisten Bot NUSARTA aktif membalas",
    ],
    summary: (inApp) =>
      inApp
        ? "Siap, sama-sama! **Asisten NUSARTA aktif 24/7** dan siap membalas kapan saja. Mau cek saldo, belajar fitur pakai gambar, hitung kurs, atau atasi kendala?"
        : "Siap, sama-sama! **Asisten NUSARTA aktif 24/7** dan siap membalas cepat. Ketik pertanyaan apa saja (mis. *\"Ajari fungsi budget\"*, *\"100 USD ke IDR\"*, atau ketuk salah satu tombol cepat di bawah)!",
    steps: () => [
      "Ketik **\"Ajari fungsi ...\"** untuk penjelasan detail + gambar tutorial (contoh: *Ajari fungsi scan struk*, *Ajari pasang auto notif*).",
      "Ketik angka & kurs untuk hitung instan (contoh: *100 USD ke IDR* atau *hitung 50000 * 30*).",
      "Atau ketuk salah satu chip topik di bawah header chat agar langsung tampil panduannya!",
    ],
    images: [
      {
        src: "/hero.webp",
        stepBadge: "Siap Membantu",
        caption: "Asisten NUSARTA siap memandu semua fitur aplikasi dengan gambar",
      },
    ],
    actions: (inApp) =>
      inApp
        ? [{ label: "Mulai Panduan Spotlight (?)", command: "openTour" }]
        : [{ label: "Buka Halaman Tutorial", href: "/how-it-works" }],
    suggestions: (inApp) =>
      inApp
        ? ["Cek saldo saya", "Ajari fungsi budget 50/30/20", "Ajari fungsi scan foto struk", "100 USD ke IDR"]
        : ["Apa itu NUSARTA?", "Ajari cara mulai pakai NUSARTA", "Ajari pasang APK Auto-Notif Play Protect", "100 USD ke IDR"],
  },

  {
    id: "complaint-support",
    category: "Keluhan & Bantuan",
    title: "Solusi Kendala Teknis, Bug & Cara Hubungi Tim Dukungan NUSARTA",
    keywords: [
      ["kendala", 5],
      ["keluhan", 6],
      ["lapor", 6],
      ["cs", 7],
      ["customer service", 7],
      ["admin", 6],
      ["kontak", 6],
      ["hubungi", 6],
      ["bantuan", 4],
      ["support", 6],
      ["lambat", 6],
      ["lemot", 6],
      ["hilang", 6],
      ["tidak muncul", 6],
      ["blank", 6],
      ["putih", 5],
      ["crash", 6],
      ["keluar sendiri", 6],
    ],
    phrases: [
      "lapor keluhan atau bug ke tim CS admin NUSARTA",
      "mengatasi aplikasi lemot lambat atau halaman blank putih",
      "mengatasi data transaksi yang belum muncul setelah offline",
      "mengatasi bot chat yang menghalangi input di HP",
      "cara menghubungi tim dukungan resmi NUSARTA",
    ],
    summary: () =>
      "Mohon maaf atas kendala yang kamu alami. Coba **3 langkah perbaikan cepat** berikut atau langsung hubungi tim dukungan kami:",
    steps: () => [
      "1. Segarkan Tampilan & Cache: Muat ulang halaman atau klik tombol **Segarkan** (di laptop tekan `Ctrl + Shift + R`) agar pembaruan terbaru langsung aktif.",
      "2. Sinkronisasi Data Offline: Pastikan koneksi internet aktif lalu ketuk **Sinkronkan** di banner atas jika ada transaksi yang dicatat saat sinyal terputus.",
      "3. Kirim Laporan Detail: Jika masih terkendala, buka halaman **Kontak** dan sertakan jenis HP (iPhone/Android/Laptop), menu yang dibuka, serta kronologinya agar tim kami segera bantu.",
    ],
    images: [
      {
        src: "/tutorials/guide-daftar-login.svg",
        stepBadge: "Bantuan Cepat",
        caption: "Langkah pemecahan masalah umum dan akses bantuan resmi NUSARTA",
      },
    ],
    actions: (inApp) => [
      { label: "Hubungi Tim Dukungan", href: "/contact" },
      ...(inApp ? [{ label: "Buka Panduan Spotlight (?)", command: "openTour" as const }] : []),
    ],
    suggestions: () => [
      "Tidak bisa login / lupa kata sandi",
      "Ajari pasang APK Auto-Notif Play Protect",
      "Ajari cara pasang di iPhone",
    ],
  },
];

/** Universal natural Indonesian & English question frames multiplied over topic phrases */
const QUESTION_STEMS = [
  "Ajari cara {p}",
  "Ajari fungsi {p}",
  "Bagaimana cara {p}?",
  "Cara {p}",
  "Tutorial lengkap {p}",
  "Panduan {p} dengan gambar",
  "Apa fungsi {p}?",
  "Tolong jelaskan detail {p}",
  "Langkah-langkah {p}",
  "Dimana menu untuk {p}?",
  "Contoh penggunaan {p}",
  "Kenapa tidak bisa {p}?",
  "Solusi kendala {p}",
  "Bisakah saya {p} di NUSARTA?",
  "Gimana caranya {p}?",
  "Bantu ajari {p} biar paham",
  "Tips cepat {p}",
  "Apakah ada panduan gambar untuk {p}?",
  "Cara pakai fitur {p} di HP",
  "Cara pakai fitur {p} di Web",
] as const;

const BANK_STEMS: Array<{ tpl: string; topicId: string; category: string }> = [
  { tpl: "Ajari cara tambah akun {b} di NUSARTA", topicId: "accounts-pockets", category: "Akun & Rekening" },
  { tpl: "Cara hubungkan auto notif {b} otomatis di Android", topicId: "android-apk-playprotect", category: "Android & Auto-Notif" },
  { tpl: "Bagaimana cara sinkron saldo {b} yang tidak cocok?", topicId: "accounts-pockets", category: "Akun & Rekening" },
  { tpl: "Cara tempel notifikasi mutasi {b} di Web dan iPhone", topicId: "scan-receipt-import", category: "Impor & Struk" },
  { tpl: "Cara catat transfer atau pindah saldo dari {b}", topicId: "transactions-edit-tags", category: "Transaksi Harian" },
  { tpl: "Kenapa notifikasi {b} belum tercatat otomatis?", topicId: "android-apk-playprotect", category: "Android & Auto-Notif" },
  { tpl: "Apakah logo resmi {b} sudah tersedia di NUSARTA?", topicId: "accounts-pockets", category: "Akun & Rekening" },
  { tpl: "Panduan gambar catat transaksi {b} di NUSARTA", topicId: "transactions-edit-tags", category: "Transaksi Harian" },
];

const CURRENCY_STEMS: Array<{ tpl: string; topicId: string; category: string }> = [
  { tpl: "Cek kurs 100 {c} ({n}) ke Rupiah hari ini", topicId: "calculators-fx", category: "Kalkulator & Kurs" },
  { tpl: "Cara lihat grafik tren kurs {c} ({n}) 1 tahun di NUSARTA", topicId: "calculators-fx", category: "Kalkulator & Kurs" },
  { tpl: "Cara ganti mata uang akun ke {c} ({n})", topicId: "language-currency-offline", category: "Bahasa, Mata Uang & Offline" },
  { tpl: "Bagaimana cara konversi {n} ({c}) ke IDR di kalkulator?", topicId: "calculators-fx", category: "Kalkulator & Kurs" },
  { tpl: "Apakah NUSARTA mendukung pencatatan saldo {c} ({n})?", topicId: "language-currency-offline", category: "Bahasa, Mata Uang & Offline" },
];

const DEVICE_TROUBLESHOOTING_QA: Array<{ q: string; topicId: string; category: string }> = [
  { q: "Cara pasang NUSARTA di HP Samsung Android 14", topicId: "android-apk-playprotect", category: "Android & Auto-Notif" },
  { q: "Cara pasang NUSARTA di HP Xiaomi HyperOS MIUI", topicId: "android-apk-playprotect", category: "Android & Auto-Notif" },
  { q: "Cara pasang NUSARTA di HP OPPO ColorOS", topicId: "android-apk-playprotect", category: "Android & Auto-Notif" },
  { q: "Cara pasang NUSARTA di HP Vivo FuntouchOS", topicId: "android-apk-playprotect", category: "Android & Auto-Notif" },
  { q: "Cara pasang NUSARTA di HP Realme dan Infinix", topicId: "android-apk-playprotect", category: "Android & Auto-Notif" },
  { q: "Cara izinkan setelan dibatasi di Samsung Android 15", topicId: "android-apk-playprotect", category: "Android & Auto-Notif" },
  { q: "Cara izinkan setelan dibatasi di Xiaomi Android 14", topicId: "android-apk-playprotect", category: "Android & Auto-Notif" },
  { q: "Cara izinkan setelan dibatasi di OPPO Android 15", topicId: "android-apk-playprotect", category: "Android & Auto-Notif" },
  { q: "Cara pasang NUSARTA di iPhone 11 12 13 14 15 16", topicId: "iphone-pwa", category: "iPhone & Web-APK" },
  { q: "Kenapa di iPhone layar jadi besar kecil saat mengetik?", topicId: "iphone-pwa", category: "iPhone & Web-APK" },
  { q: "Cara buka NUSARTA di laptop Windows dan MacBook", topicId: "iphone-pwa", category: "iPhone & Web-APK" },
  { q: "Cek total saldo semua rekening saya sekarang", topicId: "dashboard-health", category: "Beranda & Analisis" },
  { q: "Berapa pengeluaran dan pemasukan saya bulan ini?", topicId: "dashboard-health", category: "Beranda & Analisis" },
  { q: "Berapa skor kesehatan keuangan saya saat ini?", topicId: "dashboard-health", category: "Beranda & Analisis" },
  { q: "Apakah ada budget saya yang hampir habis bulan ini?", topicId: "budget-goals-challenges", category: "Budget & Tabungan" },
  { q: "Apakah ada transaksi dobel di akun saya?", topicId: "transactions-edit-tags", category: "Transaksi Harian" },
];

let cachedCatalog: KnowledgeQuestionEntry[] | null = null;

function simpleNormalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[?!.,;:()"/']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function getKnowledgeCatalog(): KnowledgeQuestionEntry[] {
  if (cachedCatalog) return cachedCatalog;
  const seen = new Set<string>();
  const entries: KnowledgeQuestionEntry[] = [];

  const push = (question: string, topicId: string, category: string) => {
    const norm = simpleNormalize(question);
    if (!norm || seen.has(norm)) return;
    seen.add(norm);
    entries.push({ question, normalized: norm, topicId, category });
  };

  // 1. Expand 15 core topics × rich Indonesian phrases × 20 natural question stems (~2,000+ entries)
  for (const topic of KNOWLEDGE_TOPICS) {
    if (topic.extraQuestions) {
      for (const q of topic.extraQuestions) {
        push(q, topic.id, topic.category);
      }
    }
    for (const phrase of topic.phrases) {
      for (const stem of QUESTION_STEMS) {
        push(stem.replace("{p}", phrase), topic.id, topic.category);
      }
    }
  }

  // 2. Expand 20 Indonesian banks & e-wallets × 8 specific intents (160 entries)
  for (const bank of SUPPORTED_INSTITUTIONS) {
    for (const item of BANK_STEMS) {
      push(item.tpl.replace("{b}", bank), item.topicId, item.category);
    }
  }

  // 3. Expand 20 world currencies × 5 specific intents (100 entries)
  for (const [code, name] of WORLD_CURRENCIES_QA) {
    for (const item of CURRENCY_STEMS) {
      push(item.tpl.replace("{c}", code).replace("{n}", name), item.topicId, item.category);
    }
  }

  // 4. Device & live workspace quick questions
  for (const item of DEVICE_TROUBLESHOOTING_QA) {
    push(item.q, item.topicId, item.category);
  }

  cachedCatalog = entries;
  return entries;
}

export function getKnowledgeCatalogCount(): number {
  return getKnowledgeCatalog().length;
}

export function detectMentionedInstitution(raw: string): string | undefined {
  const lower = raw.toLowerCase();
  for (const inst of SUPPORTED_INSTITUTIONS) {
    const needle = inst.toLowerCase();
    // Avoid false match of Indonesian word "dana" ("dana darurat", "dana pensiun") unless clearly e-wallet context
    if (needle === "dana") {
      if (/\b(akun dana|ewallet dana|e-wallet dana|saldo dana|notif dana|aplikasi dana|dompet dana|transfer dana ke|ke dana)\b/.test(lower)) {
        return "DANA";
      }
      continue;
    }
    const regex = new RegExp(`\\b${needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (regex.test(lower)) {
      return inst;
    }
  }
  return undefined;
}
