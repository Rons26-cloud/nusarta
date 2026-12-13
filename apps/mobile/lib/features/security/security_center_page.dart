import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../core/data/supabase_client.dart';
import '../../core/security/pin_service.dart';
import '../../core/security/secure_store.dart';
import '../../core/theme/app_colors.dart';
import '../../providers/lock_provider.dart';

class _SecurityEventItem {
  const _SecurityEventItem({
    required this.type,
    required this.createdAt,
  });

  final String type;
  final DateTime createdAt;
}

class SecurityCenterPage extends ConsumerStatefulWidget {
  const SecurityCenterPage({super.key});

  @override
  ConsumerState<SecurityCenterPage> createState() => _SecurityCenterPageState();
}

class _SecurityCenterPageState extends ConsumerState<SecurityCenterPage> {
  bool _pinSet = false;
  bool _biometricEnabled = false;
  int _autoLockMinutes = 5;
  bool _loadingEvents = true;
  List<_SecurityEventItem> _events = const [];

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  Future<void> _loadAll() async {
    final pin = await PinService.isSet;
    final bio = await ref.read(lockControllerProvider).isBiometricEnabled();
    final autoLock = await AppSecureStore.autoLockMinutes;
    final events = await _fetchEvents();
    if (!mounted) return;
    setState(() {
      _pinSet = pin;
      _biometricEnabled = bio;
      _autoLockMinutes = autoLock;
      _events = events;
      _loadingEvents = false;
    });
  }

  Future<List<_SecurityEventItem>> _fetchEvents() async {
    if (!SupabaseConfig.isInitialized) return const [];
    final uid = SupabaseConfig.client.auth.currentUser?.id;
    if (uid == null) return const [];
    try {
      final rows = await SupabaseConfig.client
          .from('security_events')
          .select('event_type, created_at')
          .eq('user_id', uid)
          .order('created_at', ascending: false)
          .limit(20);
      return (rows as List<dynamic>)
          .whereType<Map<String, dynamic>>()
          .map(
            (r) => _SecurityEventItem(
              type: '${r['event_type'] ?? 'login_success'}',
              createdAt: DateTime.tryParse('${r['created_at'] ?? ''}') ??
                  DateTime.now(),
            ),
          )
          .toList();
    } catch (_) {
      return const [];
    }
  }

  (String, IconData, Color) _eventVisual(String type) => switch (type) {
        'google_login' => (
            'Login Google berhasil',
            Icons.check_circle_rounded,
            AppColors.income,
          ),
        'login_success' || 'account_created' => (
            'Login berhasil',
            Icons.check_circle_rounded,
            AppColors.income,
          ),
        'pin_failed' => (
            'PIN salah',
            Icons.cancel_rounded,
            AppColors.expense,
          ),
        'biometric_enabled' => (
            'Biometrik diaktifkan',
            Icons.fingerprint_rounded,
            AppColors.primary,
          ),
        'biometric_disabled' => (
            'Biometrik dinonaktifkan',
            Icons.fingerprint_rounded,
            AppColors.neutral,
          ),
        'pin_setup' || 'pin_changed' => (
            'PIN diperbarui',
            Icons.lock_outline_rounded,
            AppColors.primary,
          ),
        'new_device' => (
            'Perangkat baru',
            Icons.smartphone_rounded,
            AppColors.primary,
          ),
        'notif_permission_enabled' => (
            'Izin notifikasi bank aktif',
            Icons.notifications_active_rounded,
            AppColors.primary,
          ),
        'password_reset' => (
            'Kata sandi direset',
            Icons.key_rounded,
            AppColors.accent,
          ),
        _ => (
            'Aktivitas keamanan',
            Icons.shield_outlined,
            AppColors.primary,
          ),
      };

  String _formatDate(DateTime dt) {
    final local = dt.toLocal();
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final day = DateTime(local.year, local.month, local.day);
    if (day == today) {
      return 'Hari ini, ${DateFormat('HH:mm').format(local)}';
    }
    return DateFormat('d MMM yyyy, HH:mm', 'id_ID').format(local);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Keamanan')),
      body: RefreshIndicator(
        onRefresh: _loadAll,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
          children: [
            Card(
              margin: EdgeInsets.zero,
              child: Column(
                children: [
                  ListTile(
                    leading: const Icon(
                      Icons.lock_outline_rounded,
                      color: AppColors.primary,
                    ),
                    title: const Text(
                      'PIN',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    trailing: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          _pinSet ? 'Aktif' : 'Belum diatur',
                          style: TextStyle(
                            color: _pinSet
                                ? AppColors.income
                                : AppColors.textSecondary,
                            fontWeight: FontWeight.w700,
                            fontSize: 13,
                          ),
                        ),
                        const SizedBox(width: 4),
                        const Icon(Icons.chevron_right_rounded),
                      ],
                    ),
                    onTap: () => context.push('/settings?section=pin'),
                  ),
                  const Divider(height: 1),
                  ListTile(
                    leading: const Icon(
                      Icons.fingerprint_rounded,
                      color: AppColors.primary,
                    ),
                    title: const Text(
                      'Biometrik (Wajah & Sidik Jari)',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    trailing: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          _biometricEnabled ? 'Aktif' : 'Nonaktif',
                          style: TextStyle(
                            color: _biometricEnabled
                                ? AppColors.income
                                : AppColors.textSecondary,
                            fontWeight: FontWeight.w700,
                            fontSize: 13,
                          ),
                        ),
                        const SizedBox(width: 4),
                        const Icon(Icons.chevron_right_rounded),
                      ],
                    ),
                    onTap: () => context.push('/settings?section=biometric'),
                  ),
                  const Divider(height: 1),
                  ListTile(
                    leading: const Icon(
                      Icons.timer_outlined,
                      color: AppColors.primary,
                    ),
                    title: const Text(
                      'Auto-lock',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    trailing: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          '$_autoLockMinutes menit',
                          style: TextStyle(
                            color: AppColors.income,
                            fontWeight: FontWeight.w700,
                            fontSize: 13,
                          ),
                        ),
                        const SizedBox(width: 4),
                        const Icon(Icons.chevron_right_rounded),
                      ],
                    ),
                    onTap: () => context.push('/settings?section=auto-lock'),
                  ),
                  const Divider(height: 1),
                  ListTile(
                    leading: const Icon(
                      Icons.devices_rounded,
                      color: AppColors.primary,
                    ),
                    title: const Text(
                      'Perangkat',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () => context.push('/devices'),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),
            Text(
              'Aktivitas Keamanan',
              style: Theme.of(context)
                  .textTheme
                  .titleMedium
                  ?.copyWith(fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 10),
            if (_loadingEvents)
              const Padding(
                padding: EdgeInsets.all(24),
                child: Center(child: CircularProgressIndicator()),
              )
            else if (_events.isEmpty)
              Card(
                margin: EdgeInsets.zero,
                child: Padding(
                  padding: const EdgeInsets.all(20),
                  child: Text(
                    'Belum ada riwayat aktivitas keamanan tercatat.',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: AppColors.textSecondary),
                  ),
                ),
              )
            else
              Card(
                margin: EdgeInsets.zero,
                child: Column(
                  children: [
                    for (var i = 0; i < _events.length; i++) ...[
                      if (i > 0) const Divider(height: 1),
                      Builder(
                        builder: (context) {
                          final ev = _events[i];
                          final (label, icon, color) = _eventVisual(ev.type);
                          return ListTile(
                            leading: CircleAvatar(
                              backgroundColor: color.withAlpha(24),
                              child: Icon(icon, color: color, size: 20),
                            ),
                            title: Text(
                              label,
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                                fontSize: 14,
                              ),
                            ),
                            subtitle: Text(
                              _formatDate(ev.createdAt),
                              style: TextStyle(
                                color: AppColors.textSecondary,
                                fontSize: 12,
                              ),
                            ),
                          );
                        },
                      ),
                    ],
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }
}
