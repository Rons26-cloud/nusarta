import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/data/supabase_client.dart';
import '../../core/notifications/bank_notification_auto_sync.dart';
import '../../core/notifications/bank_notification_parser.dart';
import '../../core/security/secure_store.dart';
import '../../core/security/security_integrity_service.dart';
import '../../core/theme/app_colors.dart';
import '../../core/updates/update_models.dart';
import '../../data/repositories/device_repository.dart';
import '../../features/accounts/accounts_page.dart';
import '../../features/dashboard/dashboard_page.dart';
import '../../features/profile/profile_page.dart';
import '../../features/reports/reports_page.dart';
import '../../features/transactions/transactions_page.dart';
import '../../providers/locale_provider.dart';
import '../../providers/offline_sync_provider.dart';
import '../../providers/update_provider.dart';
import '../../providers/workspace_provider.dart';

class AppShell extends StatelessWidget {
  const AppShell({super.key});

  @override
  Widget build(BuildContext context) {
    return const _ShellScaffold();
  }
}

class _ShellScaffold extends ConsumerStatefulWidget {
  const _ShellScaffold();

  @override
  ConsumerState<_ShellScaffold> createState() => _ShellScaffoldState();
}

class _ShellScaffoldState extends ConsumerState<_ShellScaffold>
    with WidgetsBindingObserver {
  int _index = 0;
  final _visited = <int>{0};

  static const _pages = [
    DashboardPage(),
    TransactionsPage(),
    AccountsPage(),
    ReportsPage(),
    ProfilePage(),
  ];

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      DeviceRepository.ensureRegistered();
      _checkDeviceIntegrity();
      _checkForAppUpdate();
      _initBankNotificationAutoCapture();
      ref.read(workspaceProvider.notifier).loadWorkspaces();
      ref
          .read(offlineSyncProvider.notifier)
          .refreshQueue()
          .then((_) => ref.read(offlineSyncProvider.notifier).syncNow());
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    BankNotificationBridge.setLiveListener(null);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _syncPendingBankNotifications();
      ref.read(offlineSyncProvider.notifier).syncNow();
    }
  }

  Future<void> _checkDeviceIntegrity() async {
    final status = await SecurityIntegrityService.check();
    if (!mounted || status == null || !status.hasRisk) return;
    final reason = status.isDebuggerAttached
        ? 'Debugger aktif terdeteksi pada perangkat ini.'
        : 'Perangkat terdeteksi dalam kondisi Root / dimodifikasi.';
    if (SupabaseConfig.isInitialized) {
      try {
        await SupabaseConfig.client.rpc('log_security_event', params: {
          'p_event_type':
              status.isDebuggerAttached ? 'debugger_detected' : 'root_detected',
          'p_metadata': {
            'is_rooted': status.isRooted,
            'is_debugger': status.isDebuggerAttached,
            'installer': status.installerPackage,
          },
        });
      } catch (_) {}
    }
    if (!mounted) return;
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Row(
          children: [
            Icon(Icons.gpp_maybe_rounded, color: Colors.orange),
            SizedBox(width: 10),
            Expanded(
              child: Text(
                'Peringatan Keamanan Perangkat',
                style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
              ),
            ),
          ],
        ),
        content: Text(
          '$reason\n\nDemi keamanan data keuanganmu, pastikan kamu tidak '
          'menginstal aplikasi mencurigakan, aktifkan PIN 6 digit, dan '
          'gunakan NUSARTA versi resmi Google Play Store.',
        ),
        actions: [
          FilledButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Saya Mengerti'),
          ),
        ],
      ),
    );
  }

  Future<void> _initBankNotificationAutoCapture() async {
    if (!SupabaseConfig.isInitialized || !mounted) return;
    final supported = await BankNotificationBridge.isNativeSupported();
    if (!supported || !mounted) return;

    BankNotificationBridge.setLiveListener((parsed) {
      _handleLiveBankNotification(parsed);
    });

    final granted = await BankNotificationBridge.isAccessGranted();
    if (!mounted) return;
    if (granted) {
      await _syncPendingBankNotifications();
      return;
    }

    final alreadyPrompted = await AppSecureStore.notifPermissionPrompted;
    if (alreadyPrompted || !mounted) return;
    await _showNotificationPermissionDialog();
  }

  Future<void> _handleLiveBankNotification(
    ParsedBankNotification parsed,
  ) async {
    if (!mounted) return;
    final recorded = await BankNotificationAutoSync.drainAndAutoRecord(
      ref,
      incoming: [parsed],
    );
    if (!mounted || recorded.isEmpty) return;
    _announceAutoRecorded(recorded);
  }

  Future<void> _syncPendingBankNotifications() async {
    if (!SupabaseConfig.isInitialized || !mounted) return;
    final granted = await BankNotificationBridge.isAccessGranted();
    if (!granted || !mounted) return;
    final recorded = await BankNotificationAutoSync.drainAndAutoRecord(ref);
    if (!mounted || recorded.isEmpty) return;
    _announceAutoRecorded(recorded);
  }

  void _announceAutoRecorded(List<AutoRecordedNotifEntry> recorded) {
    final fmt = NumberFormat.currency(
      locale: 'id_ID',
      symbol: 'Rp ',
      decimalDigits: 0,
    );
    final msg = recorded.length == 1
        ? 'Otomatis tercatat: '
            '${recorded.first.isIncome ? "Pemasukan" : "Pengeluaran"} '
            '${fmt.format(recorded.first.amount)} '
            '(${recorded.first.institution})'
        : '${recorded.length} transaksi dari notifikasi bank/e-wallet '
            'otomatis dicatat & saldo diperbarui.';
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(msg)),
    );
  }

  Future<void> _showNotificationPermissionDialog() async {
    await showDialog<void>(
      context: context,
      builder: (ctx) => Dialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(28)),
        insetPadding: const EdgeInsets.symmetric(horizontal: 28),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 28, 24, 22),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 56,
                height: 56,
                decoration: BoxDecoration(
                  color: AppColors.primary.withAlpha(24),
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.notifications_active_rounded,
                  color: AppColors.primary,
                  size: 30,
                ),
              ),
              const SizedBox(height: 16),
              const Text(
                'Izinkan NUSARTA mengakses notifikasi?',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                  height: 1.3,
                ),
              ),
              const SizedBox(height: 10),
              Text(
                'Untuk mencatat otomatis mutasi masuk, pengeluaran & QRIS '
                'dari Bank & E-Wallet (BCA, Mandiri, BRI, BNI, SeaBank, Jago, '
                'GoPay, OVO, DANA, ShopeePay). 100% Read-Only, OTP diabaikan.',
                textAlign: TextAlign.center,
                style: Theme.of(ctx).textTheme.bodySmall?.copyWith(
                      height: 1.45,
                      color: AppColors.neutral,
                    ),
              ),
              const SizedBox(height: 22),
              SizedBox(
                width: double.infinity,
                height: 46,
                child: FilledButton(
                  style: FilledButton.styleFrom(
                    shape: const StadiumBorder(),
                  ),
                  onPressed: () async {
                    await AppSecureStore.setNotifPermissionPrompted(true);
                    if (ctx.mounted) Navigator.pop(ctx);
                    await BankNotificationBridge
                        .requestNotificationPermission();
                    await BankNotificationBridge.openAccessSettings();
                  },
                  child: const Text(
                    'Izinkan',
                    style: TextStyle(fontWeight: FontWeight.w700),
                  ),
                ),
              ),
              const SizedBox(height: 10),
              SizedBox(
                width: double.infinity,
                height: 46,
                child: OutlinedButton(
                  style: OutlinedButton.styleFrom(
                    shape: const StadiumBorder(),
                  ),
                  onPressed: () {
                    AppSecureStore.setNotifPermissionPrompted(true);
                    Navigator.pop(ctx);
                  },
                  child: const Text(
                    'Jangan izinkan',
                    style: TextStyle(fontWeight: FontWeight.w600),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _checkForAppUpdate() async {
    if (!SupabaseConfig.isInitialized || !mounted) return;
    final state = await ref.read(updateControllerProvider).check();
    if (!mounted) return;
    final release = state.release;
    if (state.status != UpdateStatus.updateAvailable || release == null) {
      return;
    }
    final dismissed = await AppSecureStore.dismissedUpdateVersion;
    if (dismissed == release.version || !mounted) return;
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Pembaruan Tersedia'),
        content: Text(
          'NUSARTA v${release.version} sudah tersedia.\n\n'
          'Ketuk Perbarui Sekarang untuk mengunduh dan memperbarui '
          'aplikasi langsung tanpa menghapus akun atau data keuanganmu.',
        ),
        actions: [
          TextButton(
            onPressed: () {
              AppSecureStore.dismissUpdateVersion(release.version);
              Navigator.pop(ctx);
            },
            child: const Text('Nanti'),
          ),
          FilledButton(
            onPressed: () {
              launchUrl(
                Uri.parse(release.apkDownloadUrl),
                mode: LaunchMode.externalApplication,
              );
              Navigator.pop(ctx);
            },
            child: const Text('Perbarui Sekarang'),
          ),
        ],
      ),
    );
  }

  void _onDestinationSelected(int index) {
    if (_index == index) return;
    setState(() {
      _visited.add(index);
      _index = index;
    });
  }

  @override
  Widget build(BuildContext context) {
    final localePrefs = ref.watch(localePrefsProvider);
    final t = AppStrings.of(localePrefs.languageCode);
    final systemUi = SystemUiOverlayStyle(
      statusBarColor: AppColors.deepEmerald,
      systemNavigationBarColor: Theme.of(context).colorScheme.surface,
      statusBarIconBrightness: Brightness.light,
      systemNavigationBarIconBrightness:
          Theme.of(context).brightness == Brightness.dark
              ? Brightness.light
              : Brightness.dark,
      systemNavigationBarDividerColor: Colors.transparent,
    );
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: systemUi,
      child: Scaffold(
        extendBody: false,
        body: IndexedStack(
          index: _index,
          children: [
            // Lazy keep-alive: a tab is built only on its first visit, then
            // kept alive so scroll position and state survive tab switches.
            for (var i = 0; i < _pages.length; i++)
              _visited.contains(i)
                  ? TickerMode(
                      enabled: i == _index,
                      child: RepaintBoundary(child: _pages[i]))
                  : const SizedBox.shrink(),
          ],
        ),
        bottomNavigationBar: DecoratedBox(
          decoration: BoxDecoration(
            border: Border(top: BorderSide(color: AppColors.border)),
          ),
          child: NavigationBar(
            selectedIndex: _index,
            onDestinationSelected: _onDestinationSelected,
            backgroundColor: Theme.of(context).colorScheme.surface,
            overlayColor: WidgetStateProperty.all(Colors.transparent),
            animationDuration: const Duration(milliseconds: 180),
            destinations: [
              NavigationDestination(
                icon: const Icon(Icons.home_outlined),
                selectedIcon: const Icon(Icons.home_rounded),
                label: t.navHome,
              ),
              NavigationDestination(
                icon: const Icon(Icons.swap_vert_rounded),
                selectedIcon: const Icon(Icons.swap_vert_rounded),
                label: t.navTransactions,
              ),
              NavigationDestination(
                icon: const Icon(Icons.account_balance_wallet_outlined),
                selectedIcon: const Icon(Icons.account_balance_wallet_rounded),
                label: t.navAccounts,
              ),
              NavigationDestination(
                icon: const Icon(Icons.pie_chart_outline_rounded),
                selectedIcon: const Icon(Icons.pie_chart_rounded),
                label: t.navReports,
              ),
              NavigationDestination(
                icon: const Icon(Icons.person_outline_rounded),
                selectedIcon: const Icon(Icons.person_rounded),
                label: t.navMore,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
