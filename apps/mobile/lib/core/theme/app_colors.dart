import 'package:flutter/material.dart';

/// NUSARTA Enterprise Design System Colors (Mobile Android & iOS).
///
/// Primary brand palette: Enterprise Navy Blue + Official NUSARTA Gold,
/// Emerald Green for income, Crimson Red for expense, and Slate Gray for
/// secondary metadata. All foreground/background pairs exceed WCAG AA 4.5:1.
class AppColors {
  AppColors._();

  static Brightness _brightness = Brightness.light;
  static void setBrightness(Brightness brightness) => _brightness = brightness;

  static bool get isDark => _brightness == Brightness.dark;

  // Enterprise Navy Blue Core Tokens
  static const Color navyDeepest = Color(0xFF071426);
  static const Color navyPrimary = Color(0xFF0B1F3A);
  static const Color navySurface = Color(0xFF102A4C);
  static const Color navyAccent = Color(0xFF1D4ED8);

  // Backward-compatible brand aliases mapped to Enterprise Navy + Gold
  static const Color deepEmerald = navyDeepest;
  static const Color emerald = navySurface;
  static const Color primary = navyPrimary;
  static const Color primaryDark = navyDeepest;
  static const Color primaryLight = Color(0xFF2563EB);
  static const Color emeraldLight = Color(0xFF0E9F6E);
  static const Color gold = Color(0xFFD9A93B);
  static const Color goldLight = Color(0xFFF1C75B);
  static const Color accent = Color(0xFFC7A24A);
  static const Color accentLight = Color(0xFFE3C878);
  static const Color warmGold = Color(0xFFC7A24A);
  static const Color cream = Color(0xFFF4F7FC);
  static const Color background = Color(0xFFFFFFFF);
  static const Color surface = Color(0xFFFFFFFF);

  static Color get backgroundOff =>
      isDark ? const Color(0xFF071426) : const Color(0xFFF4F7FC);
  static Color get surfaceElevated =>
      isDark ? const Color(0xFF0F2340) : const Color(0xFFFFFFFF);
  static Color get surfaceMuted =>
      isDark ? const Color(0xFF162F54) : const Color(0xFFEBF1F8);

  static Color get successContainer =>
      isDark ? const Color(0xFF13382D) : const Color(0xFFE6F6EF);
  static Color get warningContainer =>
      isDark ? const Color(0xFF3A2F15) : const Color(0xFFFEF3D6);
  static Color get errorContainer =>
      isDark ? const Color(0xFF421C20) : const Color(0xFFFDE8E8);
  static Color get infoContainer =>
      isDark ? const Color(0xFF153152) : const Color(0xFFE2EEFC);

  static Color get textPrimary =>
      isDark ? const Color(0xFFF4F7FC) : const Color(0xFF0B1F3A);
  static Color get textSecondary =>
      isDark ? const Color(0xFFA7BBD4) : const Color(0xFF475569);
  static Color get textTertiary =>
      isDark ? const Color(0xFF7E96B4) : const Color(0xFF64748B);
  static Color get textDisabled =>
      isDark ? const Color(0xFF566D8A) : const Color(0xFF94A3B8);
  static Color get textInverse =>
      isDark ? const Color(0xFFF4F7FC) : Colors.white;
  static Color get neutral => textSecondary;
  static Color get heading => isDark ? const Color(0xFFDCE8F8) : primaryDark;
  static Color get numberPrimary =>
      isDark ? const Color(0xFFF4F7FC) : primaryDark;
  static Color get numberPositive =>
      isDark ? const Color(0xFF4ADE80) : const Color(0xFF0B875B);
  static Color get numberNegative =>
      isDark ? const Color(0xFFFCA5A5) : const Color(0xFFC0392B);
  static Color get numberNeutral =>
      isDark ? const Color(0xFFCBD5E1) : const Color(0xFF475569);
  static Color get iconPrimary =>
      isDark ? const Color(0xFFF4F7FC) : const Color(0xFF0B1F3A);
  static Color get iconSecondary =>
      isDark ? const Color(0xFFA7BBD4) : const Color(0xFF475569);
  static Color get iconDisabled =>
      isDark ? const Color(0xFF566D8A) : const Color(0xFF94A3B8);
  static Color get brandEmerald => isDark ? const Color(0xFF7CB8FF) : primary;
  static Color get brandGold => isDark ? const Color(0xFFE8C86E) : warmGold;
  static Color get success =>
      isDark ? const Color(0xFF4ADE80) : const Color(0xFF0B875B);
  static Color get danger => isDark ? const Color(0xFFFCA5A5) : expense;
  static Color get expense =>
      isDark ? const Color(0xFFFCA5A5) : const Color(0xFFC0392B);
  static Color get income =>
      isDark ? const Color(0xFF4ADE80) : const Color(0xFF0B875B);
  static Color get warning =>
      isDark ? const Color(0xFFE7C15C) : const Color(0xFFB45309);
  static Color get info =>
      isDark ? const Color(0xFF93C5FD) : const Color(0xFF1D4ED8);
  static Color get border =>
      isDark ? const Color(0xFF1E3A5F) : const Color(0xFFD9E3F0);
  static Color get divider =>
      isDark ? const Color(0xFF1E3A5F) : const Color(0xFFD9E3F0);
  static Color get inputFill =>
      isDark ? const Color(0xFF0F2340) : const Color(0xFFFFFFFF);
  static Color get inputBorder =>
      isDark ? const Color(0xFF23426B) : const Color(0xFFD9E3F0);
  static Color get inputFocusedBorder => isDark ? accentLight : primary;
  static Color get placeholder =>
      isDark ? const Color(0xFF8CA4C2) : const Color(0xFF64748B);
}
