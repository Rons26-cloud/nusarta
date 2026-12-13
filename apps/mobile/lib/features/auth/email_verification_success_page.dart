import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../core/theme/app_colors.dart';
import '../../widgets/nusarta_brand.dart';

class EmailVerificationSuccessPage extends StatelessWidget {
  final VoidCallback? onContinue;
  const EmailVerificationSuccessPage({super.key, this.onContinue});

  @override
  Widget build(BuildContext context) {
    final surface = Theme.of(context).colorScheme.surface;
    return NusartaAuthScaffold(
      artworkAsset: 'assets/brand/email_verifikasi.png',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsets.fromLTRB(22, 28, 22, 24),
            decoration: BoxDecoration(
              color: surface,
              borderRadius: BorderRadius.circular(24),
              border: Border.all(color: AppColors.border),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withAlpha(12),
                  blurRadius: 18,
                  offset: const Offset(0, 6),
                ),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Center(
                  child: Container(
                    width: 84,
                    height: 84,
                    decoration: BoxDecoration(
                      color: AppColors.primary.withAlpha(28),
                      shape: BoxShape.circle,
                      border: Border.all(
                        color: AppColors.gold.withAlpha(120),
                        width: 2,
                      ),
                    ),
                    child: const Icon(
                      Icons.check_rounded,
                      color: AppColors.primaryDark,
                      size: 46,
                    ),
                  ),
                ),
                const SizedBox(height: 18),
                Text(
                  'Email Berhasil Diverifikasi!',
                  textAlign: TextAlign.center,
                  style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                        fontWeight: FontWeight.w800,
                        color: AppColors.textPrimary,
                      ),
                ),
                const SizedBox(height: 10),
                Text(
                  'Akun kamu sekarang aktif.\n'
                  'Lanjutkan untuk membuat PIN keamanan.',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    height: 1.45,
                  ),
                ),
                const SizedBox(height: 24),
                NusartaPrimaryButton(
                  label: 'Lanjutkan',
                  onPressed: onContinue ?? () => context.go('/pin-setup'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 22),
          const Row(
            mainAxisAlignment: MainAxisAlignment.spaceEvenly,
            children: [
              _TrustItem(
                icon: Icons.shield_outlined,
                label: 'Aman',
                caption: 'Data terlindungi',
              ),
              _TrustItem(
                icon: Icons.bolt_rounded,
                label: 'Mudah',
                caption: 'Proses cepat',
              ),
              _TrustItem(
                icon: Icons.eco_outlined,
                label: 'Terpercaya',
                caption: 'Untuk masa depanmu',
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _TrustItem extends StatelessWidget {
  const _TrustItem({
    required this.icon,
    required this.label,
    required this.caption,
  });
  final IconData icon;
  final String label;
  final String caption;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Column(
        children: [
          CircleAvatar(
            radius: 18,
            backgroundColor: AppColors.primary.withAlpha(22),
            child: Icon(icon, size: 18, color: AppColors.brandEmerald),
          ),
          const SizedBox(height: 6),
          Text(
            label,
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w700,
              color: AppColors.textPrimary,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            caption,
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 10.5, color: AppColors.textSecondary),
          ),
        ],
      ),
    );
  }
}
