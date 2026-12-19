import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../core/data/supabase_client.dart';
import '../../core/security/biometric_service.dart';
import '../../core/security/pin_service.dart';
import '../../core/security/secure_store.dart';
import '../../core/theme/app_colors.dart';
import '../../providers/auth_provider.dart';
import '../../providers/finance_providers.dart';
import '../../providers/locale_provider.dart';
import '../../providers/profile_provider.dart';
import '../../providers/theme_provider.dart';
import '../../widgets/profile_avatar.dart';
import '../../widgets/settings_section.dart';
import 'avatar_edit_sheet.dart';

class ProfilePage extends ConsumerStatefulWidget {
  const ProfilePage({super.key});

  @override
  ConsumerState<ProfilePage> createState() => _ProfilePageState();
}

class _ProfilePageState extends ConsumerState<ProfilePage> {
  bool _brankasTestSubmitted = false;
  bool _biometricEnabled = false;
  bool _biometricBusy = false;

  @override
  void initState() {
    super.initState();
    _loadBiometric();
  }

  Future<void> _loadBiometric() async {
    final enabled = await BiometricService.isEnabled;
    if (mounted) setState(() => _biometricEnabled = enabled);
  }

  Future<void> _toggleBiometric(bool value) async {
    if (_biometricBusy) return;
    setState(() => _biometricBusy = true);
    try {
      if (value) {
        final ok = await BiometricService.enable();
        if (!mounted) return;
        if (ok) {
          setState(() => _biometricEnabled = true);
          ref
              .read(authControllerProvider)
              .logSecurityEvent('biometric_enabled');
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Buka kunci Wajah / Sidik Jari diaktifkan.'),
            ),
          );
        } else {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text(
                'Pastikan PIN sudah diatur dan Wajah / Sidik Jari aktif '
                'di pengaturan HP kamu.',
              ),
            ),
          );
        }
      } else {
        await BiometricService.setEnabled(false);
        if (!mounted) return;
        setState(() => _biometricEnabled = false);
        ref.read(authControllerProvider).logSecurityEvent('biometric_disabled');
      }
    } finally {
      if (mounted) setState(() => _biometricBusy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(currentUserProvider);
    final metadata = user?.userMetadata ?? const <String, dynamic>{};
    final rawName = metadata['display_name'] as String?;
    final name = rawName == null || rawName.trim().isEmpty
        ? 'Pengguna NUSARTA'
        : rawName.trim();
    final email = user?.email?.trim();
    final phone = user?.phone?.trim();
    final verified = user?.emailConfirmedAt != null;
    final devices = ref.watch(devicesProvider);
    final themeMode = ref.watch(themeModeProvider);
    final localePrefs = ref.watch(localePrefsProvider);
    final activeCountry = findWorldCountry(localePrefs.countryCode);
    final activeCurrency = findWorldCurrency(localePrefs.currencyCode);
    final activeLanguage = findWorldLanguage(localePrefs.languageCode);
    final avatarUrl = ref.watch(profileAvatarUrlProvider);

    return Scaffold(
      backgroundColor: AppColors.backgroundOff,
      appBar: AppBar(title: const Text('Profil & Pengaturan')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
        children: [
          _ProfileCard(
            name: name,
            email: email,
            verified: verified,
            avatarUrl: avatarUrl,
            onEdit: () => _editProfile(context),
            onPhotoTap: () => _openAvatarSheet(name, avatarUrl),
          ),
          SettingsSection(title: 'AKUN', children: [
            _item(context, Icons.settings_outlined, 'Pengaturan',
                'Keamanan, preferensi, privasi, dan bantuan', '/settings'),
            _item(context, Icons.person_outline, 'Informasi Pribadi',
                'Kelola nama dan identitas akun', null,
                onTap: () => _editProfile(context)),
            _item(context, Icons.mail_outline, 'Email',
                email ?? 'Belum tersedia', null,
                onTap: () => _emailAction(context, ref)),
            if (phone != null && phone.isNotEmpty)
              _item(
                  context, Icons.phone_outlined, 'Nomor Telepon', phone, null),
            _item(
                context,
                Icons.account_balance_wallet_outlined,
                'Akun Keuangan',
                'Kelola akun bank, e-wallet, dan tunai',
                '/accounts'),
            _item(context, Icons.flag_outlined, 'Tujuan Keuangan',
                'Pantau target finansialmu', '/goals'),
          ]),
          SettingsSection(title: 'KEAMANAN', children: [
            _item(context, Icons.shield_outlined, 'Pusat Keamanan',
                'PIN, Biometrik, Auto-lock & Aktivitas', '/security'),
            _statusItem(
                context,
                Icons.password_outlined,
                'PIN NUSARTA',
                PinService.isSet,
                'Aktif',
                'Belum diatur',
                '/settings?section=pin'),
            SwitchListTile(
              secondary: const Icon(
                Icons.face_retouching_natural_rounded,
                color: AppColors.primary,
              ),
              title: const Text('Biometrik (Wajah & Sidik Jari)'),
              subtitle: Text(_biometricEnabled ? 'Aktif' : 'Nonaktif'),
              value: _biometricEnabled,
              onChanged: _biometricBusy ? null : _toggleBiometric,
            ),
            _item(context, Icons.lock_clock_outlined, 'Kunci Otomatis',
                'Atur durasi penguncian', '/settings?section=auto-lock'),
            _item(context, Icons.lock_reset_rounded, 'Lupa / Reset PIN',
                'Reset PIN lewat verifikasi email', '/settings?section=pin'),
            _item(
                context,
                Icons.devices_outlined,
                'Perangkat',
                devices.when(
                    data: (v) => '${v.length} perangkat',
                    loading: () => 'Memuat…',
                    error: (_, __) => 'Tidak tersedia'),
                '/devices'),
            _item(context, Icons.history_outlined, 'Aktivitas Keamanan',
                'Riwayat login dan keamanan', '/security'),
          ]),
          SettingsSection(title: 'PREFERENSI', children: [
            _item(context, Icons.brightness_6_outlined, 'Tema',
                _themeLabel(themeMode), '/settings?section=theme'),
            _item(
              context,
              Icons.public_outlined,
              'Negara',
              '${activeCountry.flag} ${activeCountry.name} (${activeCountry.code})',
              null,
              onTap: () => _pickCountry(context),
            ),
            _item(
              context,
              Icons.currency_exchange_outlined,
              'Mata Uang',
              '${activeCurrency.code} (${activeCurrency.symbol.trim()}) — ${activeCurrency.name}',
              null,
              onTap: () => _pickCurrency(context),
            ),
            _item(
              context,
              Icons.language_outlined,
              'Bahasa',
              '${activeLanguage.flag} ${activeLanguage.nativeName}',
              null,
              onTap: () => _pickLanguage(context),
            ),
            _item(context, Icons.notifications_active_outlined, 'Notifikasi',
                'Auto-Catat Bank & Notifikasi', '/auto-capture'),
            _item(
                context,
                Icons.calculate_outlined,
                'Alat Pintar & Integritas',
                'Kalkulator Zakat, Dana Darurat, KPR & Cek Keamanan',
                '/wealth-tools'),
          ]),
          SettingsSection(title: 'BANTUAN & INFORMASI', children: [
            _item(context, Icons.school_outlined, 'Panduan NUSARTA',
                'Tutorial interaktif penggunaan aplikasi', '/tutorial'),
            _item(context, Icons.link_rounded, 'Panduan Menghubungkan Akun',
                'Cara menyambungkan bank & e-wallet', '/tutorial/link-account'),
            _item(context, Icons.help_outline_rounded, 'Pusat Bantuan',
                'Jawaban untuk pertanyaan umum', '/help'),
            _item(context, Icons.info_outline_rounded, 'Tentang NUSARTA',
                'Keuanganmu, Dalam Kendalimu.', '/about'),
            _item(context, Icons.policy_outlined, 'Kebijakan Privasi',
                'Pelajari perlindungan data NUSARTA', '/privacy'),
            _item(context, Icons.description_outlined, 'Syarat & Ketentuan',
                'Aturan penggunaan layanan', '/terms'),
            _item(context, Icons.system_update_outlined, 'Versi Aplikasi',
                'Cek versi dan pembaruan', '/version'),
          ]),
          SettingsSection(title: 'LAINNYA', children: [
            _item(context, Icons.person_remove_outlined, 'Hapus Akun',
                'Hapus akun dan data secara permanen', '/delete-account',
                destructive: true),
          ]),
          const SizedBox(height: 20),
          if (kDebugMode)
            SettingsSection(title: 'DEVELOPER', children: [
              _item(context, Icons.science_outlined, 'Brankas Sandbox Test',
                  'DEBUG ONLY', null,
                  onTap: _runBrankasSandboxTest),
            ]),
          FilledButton.tonalIcon(
            icon: const Icon(Icons.logout_rounded),
            label: const Text('Keluar dari Akun'),
            style: FilledButton.styleFrom(
              foregroundColor: AppColors.expense,
              backgroundColor: AppColors.expense.withValues(alpha: .08),
              minimumSize: const Size.fromHeight(50),
            ),
            onPressed: () => _logout(context, ref),
          ),
        ],
      ),
    );
  }

  Widget _item(BuildContext context, IconData icon, String title,
      String subtitle, String? route,
      {VoidCallback? onTap, bool destructive = false}) {
    return ListTile(
      leading: Icon(icon,
          color: destructive ? AppColors.expense : AppColors.primary),
      title: Text(title,
          style: destructive
              ? TextStyle(color: AppColors.expense, fontWeight: FontWeight.w700)
              : null),
      subtitle: Text(subtitle),
      trailing: (route == null && onTap == null)
          ? null
          : const Icon(Icons.chevron_right_rounded),
      onTap: onTap ?? (route == null ? null : () => context.push(route)),
    );
  }

  Widget _statusItem(BuildContext context, IconData icon, String title,
      Future<bool> status, String yes, String no, String route) {
    return FutureBuilder<bool>(
      future: status,
      builder: (context, snapshot) => _item(
        context,
        icon,
        title,
        snapshot.connectionState == ConnectionState.waiting
            ? 'Memuat…'
            : snapshot.data == true
                ? yes
                : no,
        route,
      ),
    );
  }

  String _themeLabel(String mode) => switch (mode) {
        'light' => 'Terang',
        'dark' => 'Gelap',
        _ => 'Mengikuti Sistem',
      };

  Future<void> _openAvatarSheet(String name, String? avatarUrl) async {
    final changed = await showAvatarEditSheet(context,
        avatarUrl: avatarUrl, displayName: name);
    if (changed == true && mounted) {
      debugPrint('AVATAR_PROVIDER_REFRESH');
      ref.invalidate(profileProvider);
      await ref.read(profileProvider.future);
      if (!mounted) return;
      debugPrint('AVATAR_UI_REFRESH');
    }
  }

  Future<void> _emailAction(BuildContext context, WidgetRef ref) async {
    final user = ref.read(currentUserProvider);
    if (user?.emailConfirmedAt != null) {
      _showInfo(context, 'Email terverifikasi',
          'Email akun ini sudah terverifikasi.');
      return;
    }
    final email = user?.email;
    if (email == null || email.isEmpty) return;
    try {
      await SupabaseConfig.client.auth
          .resend(type: OtpType.signup, email: email);
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Email verifikasi dikirim ulang.')));
      }
    } catch (_) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Gagal mengirim ulang verifikasi.')));
      }
    }
  }

  Future<void> _editProfile(BuildContext context) async {
    final user = ref.read(currentUserProvider);
    if (user == null) return;
    final name = TextEditingController(
        text: user.userMetadata?['display_name'] as String? ?? '');
    final phone = TextEditingController(text: user.phone ?? '');
    final email = TextEditingController(text: user.email ?? '');
    final saved = await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
              title: const Text('Informasi Pribadi'),
              content: Column(mainAxisSize: MainAxisSize.min, children: [
                TextField(
                    controller: name,
                    textCapitalization: TextCapitalization.words,
                    decoration:
                        const InputDecoration(labelText: 'Nama Lengkap')),
                const SizedBox(height: 12),
                TextField(
                    controller: phone,
                    keyboardType: TextInputType.phone,
                    decoration:
                        const InputDecoration(labelText: 'Nomor Telepon')),
                const SizedBox(height: 12),
                TextField(
                    enabled: false,
                    controller: email,
                    decoration: const InputDecoration(
                        labelText: 'Email (dikelola Supabase)')),
                if (user.emailConfirmedAt == null) ...[
                  const SizedBox(height: 12),
                  Text(
                    'Email belum terverifikasi. Verifikasi diperlukan untuk '
                    'reset PIN dan pemulihan akun.',
                    style: Theme.of(context)
                        .textTheme
                        .bodySmall
                        ?.copyWith(color: AppColors.neutral),
                  ),
                ],
              ]),
              actions: [
                TextButton(
                    onPressed: () => Navigator.pop(ctx, false),
                    child: const Text('Batal')),
                FilledButton(
                    onPressed: () => Navigator.pop(ctx, true),
                    child: const Text('Simpan'))
              ],
            ));
    if (saved != true) {
      name.dispose();
      phone.dispose();
      email.dispose();
      return;
    }
    try {
      await SupabaseConfig.client.auth.updateUser(UserAttributes(
          data: {'display_name': name.text.trim()},
          phone: phone.text.trim().isEmpty ? null : phone.text.trim()));
      try {
        await SupabaseConfig.client.from('profiles').update({
          'display_name': name.text.trim(),
          'updated_at': DateTime.now().toUtc().toIso8601String()
        }).eq('id', user.id);
      } catch (_) {
        // The auth metadata is authoritative; the profile row may not exist.
      }
      ref.invalidate(currentUserProvider);
      ref.invalidate(profileProvider);
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Profil berhasil diperbarui.')));
      }
    } catch (_) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Profil belum berhasil disimpan.')));
      }
    } finally {
      name.dispose();
      phone.dispose();
      email.dispose();
    }
  }

  void _showInfo(BuildContext context, String title, String body) =>
      showDialog<void>(
          context: context,
          builder: (_) => AlertDialog(
                  title: Text(title),
                  content: Text(body),
                  actions: [
                    TextButton(
                        onPressed: () => Navigator.pop(context),
                        child: const Text('Tutup'))
                  ]));
  Future<void> _runBrankasSandboxTest() async {
    if (!kDebugMode || !SupabaseConfig.isInitialized || _brankasTestSubmitted) {
      return;
    }
    if (SupabaseConfig.client.auth.currentSession == null) {
      _showInfo(context, 'Brankas Sandbox Test', 'Sesi login tidak tersedia.');
      return;
    }
    _brankasTestSubmitted = true;
    try {
      final response = await SupabaseConfig.client.functions
          .invoke('brankas-preflight', body: <String, dynamic>{});
      if (!mounted) return;
      final data = response.data;
      final active = data is Map && data['active_pending_transfer'] == true;
      _showInfo(
        context,
        'Brankas Sandbox Test',
        active
            ? 'Masih ada transfer yang perlu direkonsiliasi. Transfer diblokir.'
            : 'PREFLIGHT: Transfer diblokir sampai deployment, perlindungan '
                'duplikasi, dan tujuan sandbox resmi terverifikasi.',
      );
    } catch (_) {
      if (mounted) {
        _showInfo(context, 'Brankas Sandbox Test',
            'PREFLIGHT: Verifikasi backend tidak tersedia. Transfer diblokir.');
      }
    } finally {
      _brankasTestSubmitted = false;
    }
  }

  Future<void> _pickCountry(BuildContext context) async {
    final selected = await showModalBottomSheet<WorldCountryOption>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (sheetCtx) => _SearchablePickerSheet<WorldCountryOption>(
        title: 'Pilih Negara (${worldCountries.length}+ Dunia)',
        searchHint: 'Cari negara (Indonesia, Japan, USA, Saudi...)',
        items: worldCountries,
        selectedMatch: (c) =>
            c.code == ref.read(localePrefsProvider).countryCode,
        matchesQuery: (c, q) =>
            c.name.toLowerCase().contains(q) ||
            c.code.toLowerCase().contains(q) ||
            c.defaultCurrency.toLowerCase().contains(q),
        leadingBuilder: (c) =>
            Text(c.flag, style: const TextStyle(fontSize: 22)),
        titleBuilder: (c) => '${c.name} (${c.code})',
        subtitleBuilder: (c) =>
            'Mata uang default: ${c.defaultCurrency} · Bahasa: ${c.defaultLanguage.toUpperCase()}',
      ),
    );
    if (selected == null || !mounted) return;
    await ref.read(localePrefsProvider.notifier).selectCountry(selected);
    if (!mounted) return;
    ScaffoldMessenger.of(this.context).showSnackBar(
      SnackBar(
        content: Text(
          'Negara diubah ke ${selected.flag} ${selected.name} (${selected.defaultCurrency})',
        ),
      ),
    );
  }

  Future<void> _pickCurrency(BuildContext context) async {
    final selected = await showModalBottomSheet<WorldCurrencyOption>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (sheetCtx) => _SearchablePickerSheet<WorldCurrencyOption>(
        title: 'Pilih Mata Uang (${worldCurrencies.length}+ ISO-4217)',
        searchHint: 'Cari kode atau nama (IDR, USD, EUR, SAR, JPY...)',
        items: worldCurrencies,
        selectedMatch: (c) =>
            c.code == ref.read(localePrefsProvider).currencyCode,
        matchesQuery: (c, q) =>
            c.code.toLowerCase().contains(q) ||
            c.name.toLowerCase().contains(q) ||
            c.symbol.toLowerCase().contains(q),
        leadingBuilder: (c) => CircleAvatar(
          radius: 18,
          backgroundColor: AppColors.primary.withValues(alpha: 0.12),
          child: Text(
            c.symbol.trim(),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w800,
              color: AppColors.primary,
            ),
          ),
        ),
        titleBuilder: (c) => '${c.code} — ${c.name}',
        subtitleBuilder: (c) => 'Simbol: ${c.symbol.trim()}',
      ),
    );
    if (selected == null || !mounted) return;
    await ref
        .read(localePrefsProvider.notifier)
        .update(currencyCode: selected.code);
    if (!mounted) return;
    ScaffoldMessenger.of(this.context).showSnackBar(
      SnackBar(
        content: Text(
            'Mata uang utama diubah ke ${selected.code} (${selected.name})'),
      ),
    );
  }

  Future<void> _pickLanguage(BuildContext context) async {
    final selected = await showModalBottomSheet<WorldLanguageOption>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (sheetCtx) => _SearchablePickerSheet<WorldLanguageOption>(
        title: 'Pilih Bahasa (${worldLanguages.length} Bahasa Dunia)',
        searchHint: 'Cari bahasa (Indonesia, English, Arabic, Japanese...)',
        items: worldLanguages,
        selectedMatch: (l) =>
            l.code == ref.read(localePrefsProvider).languageCode,
        matchesQuery: (l, q) =>
            l.nativeName.toLowerCase().contains(q) ||
            l.englishName.toLowerCase().contains(q) ||
            l.code.toLowerCase().contains(q),
        leadingBuilder: (l) =>
            Text(l.flag, style: const TextStyle(fontSize: 22)),
        titleBuilder: (l) => l.nativeName,
        subtitleBuilder: (l) =>
            '${l.englishName} (${l.code.toUpperCase()})${l.rtl ? ' · RTL' : ''}',
      ),
    );
    if (selected == null || !mounted) return;
    await ref
        .read(localePrefsProvider.notifier)
        .update(languageCode: selected.code);
    if (!mounted) return;
    ScaffoldMessenger.of(this.context).showSnackBar(
      SnackBar(
        content:
            Text('Bahasa diubah ke ${selected.flag} ${selected.nativeName}'),
      ),
    );
  }

  Future<void> _logout(BuildContext context, WidgetRef ref) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Keluar dari NUSARTA?'),
        content: const Text('Anda perlu masuk kembali untuk mengakses akun.'),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(dialogContext, false),
              child: const Text('Batal')),
          FilledButton(
              onPressed: () => Navigator.pop(dialogContext, true),
              child: const Text('Keluar')),
        ],
      ),
    );
    if (confirmed != true || !context.mounted) return;
    await ref.read(authControllerProvider).signOut();
    await SecureStore.clear();
    if (context.mounted) context.go('/login');
  }
}

class _ProfileCard extends StatelessWidget {
  const _ProfileCard(
      {required this.name,
      required this.email,
      required this.verified,
      this.avatarUrl,
      this.onEdit,
      this.onPhotoTap});
  final String name;
  final String? email;
  final bool verified;
  final String? avatarUrl;
  final VoidCallback? onEdit;
  final VoidCallback? onPhotoTap;

  @override
  Widget build(BuildContext context) {
    final shownEmail = email == null || email!.isEmpty
        ? 'Email belum tersedia'
        : _maskEmail(email!);
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
            colors: [AppColors.deepEmerald, AppColors.primaryDark]),
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: AppColors.gold.withAlpha(90)),
        boxShadow: const [
          BoxShadow(
              color: Color(0x18031D16), blurRadius: 18, offset: Offset(0, 8))
        ],
      ),
      child: Row(
        children: [
          Stack(children: [
            ProfileAvatar(
                name: name, url: avatarUrl, radius: 30, lightBackground: true),
            if (onPhotoTap != null)
              Positioned(
                right: -2,
                bottom: -2,
                child: GestureDetector(
                  onTap: onPhotoTap,
                  child: Container(
                    padding: const EdgeInsets.all(4),
                    decoration: BoxDecoration(
                      color: AppColors.gold,
                      shape: BoxShape.circle,
                      border: Border.all(color: Colors.white, width: 2),
                    ),
                    child: Icon(Icons.photo_camera_rounded,
                        size: 13, color: AppColors.heading),
                  ),
                ),
              ),
          ]),
          const SizedBox(width: 14),
          Expanded(
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                Text(name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                        color: Colors.white,
                        fontSize: 19,
                        fontWeight: FontWeight.w800)),
                const SizedBox(height: 4),
                Text(shownEmail,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(color: Colors.white70)),
                const SizedBox(height: 9),
                Row(children: [
                  Icon(verified ? Icons.verified_rounded : Icons.info_outline,
                      size: 16, color: AppColors.goldLight),
                  const SizedBox(width: 5),
                  Flexible(
                      child: Text(
                          verified
                              ? 'Akun Terverifikasi'
                              : 'Verifikasi email diperlukan',
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                              color: AppColors.goldLight,
                              fontSize: 12,
                              fontWeight: FontWeight.w700)))
                ]),
              ])),
          const SizedBox(width: 8),
          Image.asset('assets/brand/logo.png',
              width: 46, height: 28, fit: BoxFit.contain),
          if (onEdit != null) ...[
            const SizedBox(width: 4),
            IconButton(
              onPressed: onEdit,
              tooltip: 'Ubah profil',
              color: Colors.white,
              icon: const Icon(Icons.edit_outlined, size: 18),
            ),
          ],
        ],
      ),
    );
  }
}

String _maskEmail(String email) {
  final parts = email.split('@');
  if (parts.length != 2 || parts.first.length < 3) return email;
  return '${parts.first.substring(0, 3)}***@${parts.last}';
}

class _SearchablePickerSheet<T> extends StatefulWidget {
  const _SearchablePickerSheet({
    required this.title,
    required this.searchHint,
    required this.items,
    required this.selectedMatch,
    required this.matchesQuery,
    required this.leadingBuilder,
    required this.titleBuilder,
    required this.subtitleBuilder,
  });

  final String title;
  final String searchHint;
  final List<T> items;
  final bool Function(T item) selectedMatch;
  final bool Function(T item, String query) matchesQuery;
  final Widget Function(T item) leadingBuilder;
  final String Function(T item) titleBuilder;
  final String Function(T item) subtitleBuilder;

  @override
  State<_SearchablePickerSheet<T>> createState() =>
      _SearchablePickerSheetState<T>();
}

class _SearchablePickerSheetState<T> extends State<_SearchablePickerSheet<T>> {
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final q = _query.trim().toLowerCase();
    final filtered = q.isEmpty
        ? widget.items
        : widget.items.where((item) => widget.matchesQuery(item, q)).toList();

    return DraggableScrollableSheet(
      initialChildSize: 0.78,
      minChildSize: 0.45,
      maxChildSize: 0.94,
      expand: false,
      builder: (context, scrollController) {
        return Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
          child: Column(
            children: [
              Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: Colors.grey.withValues(alpha: 0.4),
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: Text(
                      widget.title,
                      style: Theme.of(context)
                          .textTheme
                          .titleMedium
                          ?.copyWith(fontWeight: FontWeight.w800),
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.close_rounded),
                    onPressed: () => Navigator.pop(context),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              TextField(
                autofocus: false,
                decoration: InputDecoration(
                  prefixIcon: const Icon(Icons.search_rounded),
                  hintText: widget.searchHint,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                  isDense: true,
                ),
                onChanged: (v) => setState(() => _query = v),
              ),
              const SizedBox(height: 10),
              Expanded(
                child: filtered.isEmpty
                    ? const Center(child: Text('Tidak ada hasil cocok.'))
                    : ListView.builder(
                        controller: scrollController,
                        itemCount: filtered.length,
                        itemBuilder: (context, index) {
                          final item = filtered[index];
                          final selected = widget.selectedMatch(item);
                          return ListTile(
                            leading: widget.leadingBuilder(item),
                            title: Text(
                              widget.titleBuilder(item),
                              style: TextStyle(
                                fontWeight: selected
                                    ? FontWeight.w800
                                    : FontWeight.w600,
                              ),
                            ),
                            subtitle: Text(widget.subtitleBuilder(item)),
                            trailing: selected
                                ? const Icon(Icons.check_circle_rounded,
                                    color: AppColors.primary)
                                : null,
                            onTap: () => Navigator.pop(context, item),
                          );
                        },
                      ),
              ),
            ],
          ),
        );
      },
    );
  }
}
