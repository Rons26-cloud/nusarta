import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';

/// Step-by-step visual guide for connecting a bank/e-wallet account.
/// Providers that are not live yet are clearly labeled "Segera Hadir" —
/// no fake active flow is ever shown.
class LinkAccountTutorialPage extends StatelessWidget {
  const LinkAccountTutorialPage({super.key});

  static const _steps = <(String, String, String)>[
    (
      'Persiapan',
      'Buka Akun',
      'Masuk ke tab Beranda, lalu buka halaman "Akun keuangan".',
    ),
    (
      'Persiapan',
      'Pilih Tambah / Hubungkan Akun',
      'Tekan tombol "Hubungkan Akun" atau tambahkan lewat daftar akun.',
    ),
    (
      'Persiapan',
      'Pilih Bank atau E-Wallet',
      'Pilih kategori bank atau e-wallet dari katalog institusi.',
    ),
    (
      'Persiapan',
      'Pilih institusi',
      'Ketuk kartu institusi, contohnya BCA, Mandiri, GoPay, atau DANA.',
    ),
    (
      'Otorisasi Resmi',
      'Lanjutkan ke authorization resmi',
      'NUSARTA akan mengarahkanmu ke halaman otorisasi resmi provider.',
    ),
    (
      'Otorisasi Resmi',
      'Berikan consent',
      'Setujui akses yang diminta. NUSARTA tidak pernah meminta PIN, '
          'kata sandi, atau OTP bank.',
    ),
    (
      'Otorisasi Resmi',
      'Kembali ke NUSARTA',
      'Setelah otorisasi, kamu akan diarahkan kembali ke aplikasi.',
    ),
    (
      'Sinkronisasi',
      'Akun berhasil terhubung',
      'Akun muncul di daftar dengan nomor yang disamarkan dan status sinkron.',
    ),
    (
      'Sinkronisasi',
      'Sinkron transaksi',
      'Transaksi tersinkron otomatis dan tidak pernah diduplikasi.',
    ),
    (
      'Sinkronisasi',
      'Lihat dashboard & laporan',
      'Saldo, pengeluaran, dan laporan diperbarui dari data provider.',
    ),
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.backgroundOff,
      appBar: AppBar(title: const Text('Panduan Menghubungkan Akun')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
        children: [
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [AppColors.deepEmerald, AppColors.primaryDark],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: AppColors.gold.withAlpha(90)),
            ),
            child: const Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.timeline_rounded, color: AppColors.goldLight),
                SizedBox(width: 12),
                Expanded(
                  child: Text(
                    'Cara kerja penyambungan akun sangat bergantung pada '
                    'provider resmi. Selama provider belum aktif, setiap '
                    'institusi diberi label "Segera Hadir".',
                    style: TextStyle(
                      color: AppColors.cream,
                      height: 1.5,
                      fontSize: 13,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          for (var i = 0; i < _steps.length; i++)
            _StepCard(
              index: i + 1,
              phase: _steps[i].$1,
              title: _steps[i].$2,
              body: _steps[i].$3,
              isLast: i == _steps.length - 1,
            ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AppColors.surfaceElevated,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AppColors.border),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(
                  Icons.verified_user_outlined,
                  size: 18,
                  color: AppColors.brandEmerald,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    'NUSARTA menggunakan hanya OAuth resmi, API resmi, atau '
                    'provider open-finance berizin. Tidak ada koneksi palsu '
                    'yang ditampilkan.',
                    style: TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12,
                      height: 1.5,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _StepCard extends StatelessWidget {
  const _StepCard({
    required this.index,
    required this.phase,
    required this.title,
    required this.body,
    required this.isLast,
  });

  final int index;
  final String phase;
  final String title;
  final String body;
  final bool isLast;

  @override
  Widget build(BuildContext context) => IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SizedBox(
              width: 34,
              child: Column(
                children: [
                  CircleAvatar(
                    radius: 15,
                    backgroundColor: AppColors.successContainer,
                    child: Text(
                      '$index',
                      style: TextStyle(
                        color: AppColors.brandEmerald,
                        fontWeight: FontWeight.w800,
                        fontSize: 12.5,
                      ),
                    ),
                  ),
                  if (!isLast)
                    Expanded(
                      child: Container(
                        width: 2,
                        margin: const EdgeInsets.symmetric(vertical: 4),
                        color: AppColors.border,
                      ),
                    ),
                ],
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Card(
                margin: EdgeInsets.only(bottom: isLast ? 0 : 10),
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        phase.toUpperCase(),
                        style: TextStyle(
                          color: AppColors.brandGold,
                          fontSize: 10,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 1.1,
                        ),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        title,
                        style: TextStyle(
                          color: AppColors.textPrimary,
                          fontWeight: FontWeight.w700,
                          fontSize: 14.5,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        body,
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                              color: AppColors.textSecondary,
                              height: 1.5,
                            ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      );
}
