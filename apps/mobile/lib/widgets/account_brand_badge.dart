import 'package:flutter/material.dart';

import '../core/branding/institution_logo_registry.dart';
import '../core/theme/app_colors.dart';
import '../data/models/account.dart';
import '../data/models/institution.dart';
import 'institution_logo.dart';

/// Resolves an official company logo or recognizable brand emblem for any
/// Indonesian bank, e-wallet, or cash account.
class AccountBrandBadge extends StatelessWidget {
  const AccountBrandBadge({
    super.key,
    required this.account,
    this.institution,
    this.size = 44,
    this.borderRadius = 12,
  });

  final Account account;
  final Institution? institution;
  final double size;
  final double borderRadius;

  static String? detectBrandCode(Account account, Institution? institution) {
    if (institution != null && institution.code.trim().isNotEmpty) {
      return institution.code.trim().toUpperCase();
    }
    final raw = '${account.displayName ?? ''} ${account.name}'.toLowerCase();
    if (raw.contains('blu')) return 'BLU';
    if (raw.contains('bca')) return 'BCA';
    if (raw.contains('seabank') || raw.contains('sea bank')) return 'SEABANK';
    if (raw.contains('mandiri') || raw.contains('livin')) return 'MANDIRI';
    if (raw.contains('bri')) return 'BRI';
    if (raw.contains('bni') || raw.contains('wondr')) return 'BNI';
    if (raw.contains('bsi') || raw.contains('byond')) return 'BSI';
    if (raw.contains('jago')) return 'JAGO';
    if (raw.contains('cimb') || raw.contains('octo')) return 'CIMB';
    if (raw.contains('jenius') || raw.contains('btpn')) return 'JENIUS';
    if (raw.contains('hsbc')) return 'HSBC';
    if (raw.contains('maybank')) return 'MAYBANK';
    if (raw.contains('permata')) return 'PERMATA';
    if (raw.contains('danamon')) return 'DANAMON';
    if (raw.contains('ocbc')) return 'OCBC';
    if (raw.contains('btn')) return 'BTN';
    if (raw.contains('allo')) return 'ALLOBANK';
    if (raw.contains('gopay') || raw.contains('gojek')) return 'GOPAY';
    if (raw.contains('dana')) return 'DANA';
    if (raw.contains('ovo')) return 'OVO';
    if (raw.contains('shopee')) return 'SHOPEEPAY';
    if (raw.contains('linkaja') || raw.contains('link aja')) return 'LINKAJA';
    if (raw.contains('doku')) return 'DOKU';
    if (raw.contains('astrapay')) return 'ASTRAPAY';
    if (raw.contains('flip')) return 'FLIP';
    return null;
  }

  static ({Color bg, Color fg, String text})? _brandSpec(String code) =>
      switch (code) {
        'DANA' => (
            bg: const Color(0xFF118EEA),
            fg: Colors.white,
            text: 'DANA',
          ),
        'BRI' => (
            bg: const Color(0xFF00529C),
            fg: Colors.white,
            text: 'BRI',
          ),
        'BNI' => (
            bg: const Color(0xFFF15A22),
            fg: Colors.white,
            text: 'BNI',
          ),
        'BSI' => (
            bg: const Color(0xFF00A39D),
            fg: Colors.white,
            text: 'BSI',
          ),
        'JAGO' => (
            bg: const Color(0xFFF5A623),
            fg: const Color(0xFF1B1B1B),
            text: 'JAGO',
          ),
        'SHOPEEPAY' => (
            bg: const Color(0xFFEE4D2D),
            fg: Colors.white,
            text: 'SPay',
          ),
        'CIMB' => (
            bg: const Color(0xFF790008),
            fg: Colors.white,
            text: 'CIMB',
          ),
        'JENIUS' => (
            bg: const Color(0xFF00AEEF),
            fg: Colors.white,
            text: 'J',
          ),
        'BLU' => (
            bg: const Color(0xFF00B8D9),
            fg: Colors.white,
            text: 'blu',
          ),
        'FLIP' => (
            bg: const Color(0xFFFD6542),
            fg: Colors.white,
            text: 'Flip',
          ),
        'PERMATA' => (
            bg: const Color(0xFF007A53),
            fg: Colors.white,
            text: 'PRM',
          ),
        'DANAMON' => (
            bg: const Color(0xFFF26522),
            fg: Colors.white,
            text: 'DNM',
          ),
        'OCBC' => (
            bg: const Color(0xFFED1C24),
            fg: Colors.white,
            text: 'OCBC',
          ),
        'BTN' => (
            bg: const Color(0xFF004B8D),
            fg: Colors.white,
            text: 'BTN',
          ),
        'ALLOBANK' => (
            bg: const Color(0xFF00A651),
            fg: Colors.white,
            text: 'Allo',
          ),
        _ => null,
      };

  @override
  Widget build(BuildContext context) {
    final code = detectBrandCode(account, institution);
    if (code != null && InstitutionLogoRegistry.hasOfficialAsset(code)) {
      return InstitutionLogo(
        code: code,
        name: institution?.name ?? account.displayName ?? account.name,
        size: size,
        borderRadius: borderRadius,
        missingMarker: false,
      );
    }

    if (code != null) {
      final spec = _brandSpec(code);
      if (spec != null) {
        return Container(
          width: size,
          height: size,
          decoration: BoxDecoration(
            color: spec.bg,
            borderRadius: BorderRadius.circular(borderRadius),
            boxShadow: [
              BoxShadow(
                color: spec.bg.withAlpha(55),
                blurRadius: 6,
                offset: const Offset(0, 2),
              ),
            ],
          ),
          alignment: Alignment.center,
          child: code == 'DANA'
              ? Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(
                      Icons.account_balance_wallet_rounded,
                      color: spec.fg,
                      size: size * .42,
                    ),
                    Text(
                      'DANA',
                      style: TextStyle(
                        color: spec.fg,
                        fontSize: size * .19,
                        fontWeight: FontWeight.w900,
                        letterSpacing: 0.4,
                      ),
                    ),
                  ],
                )
              : Text(
                  spec.text,
                  maxLines: 1,
                  style: TextStyle(
                    color: spec.fg,
                    fontSize: spec.text.length >= 4 ? size * .24 : size * .3,
                    fontWeight: FontWeight.w900,
                    letterSpacing: -0.2,
                  ),
                ),
        );
      }
    }

    final (icon, bg) = switch (account.type) {
      AccountType.cash => (
          Icons.account_balance_wallet_rounded,
          AppColors.primary,
        ),
      AccountType.bank => (
          Icons.account_balance_rounded,
          const Color(0xFF1E5F8A),
        ),
      AccountType.ewallet => (
          Icons.phone_android_rounded,
          const Color(0xFF0E6B58),
        ),
      AccountType.custom => (
          Icons.category_rounded,
          const Color(0xFF6B4A8A),
        ),
    };

    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(borderRadius),
      ),
      alignment: Alignment.center,
      child: Icon(icon, color: Colors.white, size: size * .52),
    );
  }
}
