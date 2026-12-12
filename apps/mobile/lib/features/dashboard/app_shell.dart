import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/data/supabase_client.dart';
import '../../core/security/secure_store.dart';
import '../../core/theme/app_colors.dart';
import '../../core/updates/update_models.dart';
import '../../data/repositories/device_repository.dart';
import '../../features/accounts/accounts_page.dart';
import '../../features/dashboard/dashboard_page.dart';
import '../../features/profile/profile_page.dart';
import '../../features/reports/reports_page.dart';
import '../../features/transactions/transactions_page.dart';
import '../../providers/update_provider.dart';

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

class _ShellScaffoldState extends ConsumerState<_ShellScaffold> {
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
    WidgetsBinding.instance.addPostFrameCallback((_) {
      DeviceRepository.ensureRegistered();
      _checkForAppUpdate();
    });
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
            destinations: const [
              NavigationDestination(
                icon: Icon(Icons.home_outlined),
                selectedIcon: Icon(Icons.home_rounded),
                label: 'Beranda',
              ),
              NavigationDestination(
                icon: Icon(Icons.swap_vert_rounded),
                selectedIcon: Icon(Icons.swap_vert_rounded),
                label: 'Transaksi',
              ),
              NavigationDestination(
                icon: Icon(Icons.account_balance_wallet_outlined),
                selectedIcon: Icon(Icons.account_balance_wallet_rounded),
                label: 'Akun',
              ),
              NavigationDestination(
                icon: Icon(Icons.pie_chart_outline_rounded),
                selectedIcon: Icon(Icons.pie_chart_rounded),
                label: 'Laporan',
              ),
              NavigationDestination(
                icon: Icon(Icons.person_outline_rounded),
                selectedIcon: Icon(Icons.person_rounded),
                label: 'Lainnya',
              ),
            ],
          ),
        ),
      ),
    );
  }
}
