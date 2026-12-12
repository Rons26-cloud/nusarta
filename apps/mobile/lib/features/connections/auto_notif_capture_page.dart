import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../core/data/supabase_client.dart';
import '../../core/notifications/bank_notification_parser.dart';
import '../../core/theme/app_colors.dart';
import '../../data/models/account.dart';
import '../../data/models/transaction.dart';
import '../../data/repositories/transaction_repository.dart';
import '../../providers/finance_providers.dart';

class AutoNotifCapturePage extends ConsumerStatefulWidget {
  const AutoNotifCapturePage({super.key});

  @override
  ConsumerState<AutoNotifCapturePage> createState() =>
      _AutoNotifCapturePageState();
}

class _AutoNotifCapturePageState extends ConsumerState<AutoNotifCapturePage> {
  final _input = TextEditingController();
  bool _accessGranted = false;
  bool _syncing = false;
  bool _saving = false;
  String? _selectedAccountId;
  ParsedBankNotification? _preview;
  List<ParsedBankNotification> _captured = const [];

  static const _supportedNames = [
    'BCA',
    'Mandiri',
    'BRI',
    'BNI',
    'BSI',
    'SeaBank',
    'Bank Jago',
    'CIMB',
    'GoPay',
    'OVO',
    'DANA',
    'ShopeePay',
    'LinkAja',
  ];

  @override
  void initState() {
    super.initState();
    _refreshStatus();
  }

  @override
  void dispose() {
    _input.dispose();
    super.dispose();
  }

  Future<void> _refreshStatus() async {
    final granted = await BankNotificationBridge.isAccessGranted();
    if (mounted) setState(() => _accessGranted = granted);
  }

  Future<void> _openSettings() async {
    await BankNotificationBridge.openAccessSettings();
    await Future<void>.delayed(const Duration(milliseconds: 500));
    await _refreshStatus();
  }

  Future<void> _syncCaptured() async {
    setState(() => _syncing = true);
    final items = await BankNotificationBridge.popPending();
    if (!mounted) return;
    setState(() {
      _syncing = false;
      if (items.isNotEmpty) {
        _captured = [...items, ..._captured];
        _preview = items.first;
      }
    });
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          items.isEmpty
              ? 'Belum ada notifikasi bank/e-wallet baru.'
              : '${items.length} notifikasi transaksi berhasil dibaca.',
        ),
      ),
    );
  }

  void _parseInput(String raw) {
    setState(() => _preview = BankNotificationParser.parse(raw));
  }

  String _formatRp(double value) => NumberFormat.currency(
        locale: 'id_ID',
        symbol: 'Rp ',
        decimalDigits: 0,
      ).format(value);

  Future<void> _saveParsed(
    ParsedBankNotification item,
    List<Account> accounts,
  ) async {
    final uid = SupabaseConfig.isInitialized
        ? SupabaseConfig.client.auth.currentUser?.id
        : null;
    if (uid == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Masuk ke akun terlebih dahulu.')),
      );
      return;
    }
    final active = accounts.where((a) => !a.isArchived).toList();
    if (active.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Buat minimal 1 akun di menu Akun terlebih dahulu.'),
        ),
      );
      return;
    }
    final accountId = _selectedAccountId ??
        active
            .firstWhere(
              (a) =>
                  a.name.toLowerCase().contains(item.institution.toLowerCase()),
              orElse: () => active.first,
            )
            .id;

    final cats = ref.read(allCategoriesProvider).valueOrNull ?? const [];
    String? catId;
    for (final c in cats) {
      if (c.name.toLowerCase() == item.suggestedCategory.toLowerCase()) {
        catId = c.id;
        break;
      }
    }

    setState(() => _saving = true);
    try {
      await TransactionRepository.create(
        Transaction(
          id: '',
          userId: uid,
          accountId: accountId,
          categoryId: catId,
          kind:
              item.isIncome ? TransactionKind.income : TransactionKind.expense,
          source: TransactionSource.imported,
          amount: item.amount,
          title: item.title,
          note: 'Auto-Catat Notifikasi (${item.institution})',
          occurredAt: DateTime.now(),
        ),
      );
      ref.invalidate(transactionsProvider);
      ref.invalidate(accountsProvider);
      if (!mounted) return;
      setState(() {
        _captured = _captured.where((e) => e != item).toList();
        if (_preview == item) _preview = null;
        _input.clear();
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            '${item.isIncome ? "Pemasukan" : "Pengeluaran"} '
            '${_formatRp(item.amount)} dicatat & saldo diperbarui.',
          ),
        ),
      );
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Gagal menyimpan transaksi. Periksa koneksi.'),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final accounts =
        (ref.watch(accountsProvider).valueOrNull ?? const <Account>[])
            .where((a) => !a.isArchived)
            .toList();

    return Scaffold(
      appBar: AppBar(title: const Text('Catat Otomatis Notifikasi')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
        children: [
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [AppColors.deepEmerald, AppColors.primary],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: AppColors.gold.withAlpha(110)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(
                      Icons.notifications_active_outlined,
                      color: AppColors.goldLight,
                      size: 24,
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        _accessGranted
                            ? 'Akses Notifikasi Bank Aktif'
                            : 'Hubungkan Notifikasi Bank (Read-Only)',
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 16,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                const Text(
                  'Baca notifikasi transfer masuk, pembayaran QRIS, dan '
                  'pengeluaran bank/e-wallet untuk mencatat transaksi & '
                  'memperbarui saldo otomatis. Tanpa password atau PIN bank.',
                  style: TextStyle(
                    color: Colors.white70,
                    fontSize: 12.5,
                    height: 1.45,
                  ),
                ),
                const SizedBox(height: 14),
                Row(
                  children: [
                    Expanded(
                      child: FilledButton.icon(
                        style: FilledButton.styleFrom(
                          backgroundColor: AppColors.gold,
                          foregroundColor: AppColors.deepEmerald,
                        ),
                        onPressed: _openSettings,
                        icon: const Icon(Icons.settings_outlined, size: 18),
                        label: Text(
                          _accessGranted
                              ? 'Kelola Izin'
                              : 'Aktifkan Izin Notifikasi',
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    IconButton.filled(
                      style: IconButton.styleFrom(
                        backgroundColor: Colors.white.withAlpha(28),
                        foregroundColor: Colors.white,
                      ),
                      tooltip: 'Sinkronkan notifikasi masuk',
                      onPressed: _syncing ? null : _syncCaptured,
                      icon: _syncing
                          ? const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: Colors.white,
                              ),
                            )
                          : const Icon(Icons.sync_rounded),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              for (final name in _supportedNames)
                Chip(
                  visualDensity: VisualDensity.compact,
                  label: Text(name, style: const TextStyle(fontSize: 11.5)),
                ),
            ],
          ),
          const SizedBox(height: 16),
          Card(
            margin: EdgeInsets.zero,
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    'Tempel atau Uji Notifikasi Bank / E-Wallet',
                    style: Theme.of(context)
                        .textTheme
                        .titleSmall
                        ?.copyWith(fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Tempel teks notifikasi transaksi untuk otomatis membaca '
                    'nominal, jenis (masuk/keluar), dan kategori.',
                    style: TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12.5,
                    ),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _input,
                    maxLines: 3,
                    onChanged: _parseInput,
                    decoration: const InputDecoration(
                      hintText: 'Contoh: BCA: Transfer masuk Rp 1.500.000 '
                          'dari PT Nusantara. Saldo akhir Rp 8.450.000',
                    ),
                  ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      ActionChip(
                        label: const Text('Contoh Masuk BCA'),
                        onPressed: () {
                          const sample = 'BCA: Transfer masuk Rp 2.500.000 '
                              'dari Gaji Bulanan. Saldo akhir Rp 11.200.000';
                          _input.text = sample;
                          _parseInput(sample);
                        },
                      ),
                      ActionChip(
                        label: const Text('Contoh QRIS GoPay'),
                        onPressed: () {
                          const sample = 'GoPay: Pembayaran QRIS Rp 48.000 '
                              'di GoFood Ayam Geprek berhasil.';
                          _input.text = sample;
                          _parseInput(sample);
                        },
                      ),
                    ],
                  ),
                  if (accounts.isNotEmpty) ...[
                    const SizedBox(height: 12),
                    DropdownButtonFormField<String>(
                      initialValue: _selectedAccountId ?? accounts.first.id,
                      decoration: const InputDecoration(
                        labelText: 'Simpan ke Akun NUSARTA',
                      ),
                      items: [
                        for (final acc in accounts)
                          DropdownMenuItem(
                            value: acc.id,
                            child: Text(acc.displayName ?? acc.name),
                          ),
                      ],
                      onChanged: (v) => setState(() => _selectedAccountId = v),
                    ),
                  ],
                  if (_preview != null) ...[
                    const SizedBox(height: 14),
                    Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: _preview!.isIncome
                            ? AppColors.successContainer
                            : AppColors.errorContainer,
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            _preview!.isIncome
                                ? 'PEMASUKAN · ${_preview!.institution}'
                                : 'PENGELUARAN · ${_preview!.institution}',
                            style: TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 11.5,
                              color: _preview!.isIncome
                                  ? AppColors.income
                                  : AppColors.expense,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            _formatRp(_preview!.amount),
                            style: const TextStyle(
                              fontSize: 20,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Kategori otomatis: ${_preview!.suggestedCategory}',
                            style: const TextStyle(fontSize: 12),
                          ),
                          if (_preview!.detectedBalance != null)
                            Text(
                              'Saldo terdeteksi di notif: '
                              '${_formatRp(_preview!.detectedBalance!)}',
                              style: const TextStyle(fontSize: 12),
                            ),
                          const SizedBox(height: 12),
                          SizedBox(
                            width: double.infinity,
                            child: FilledButton.icon(
                              onPressed: _saving
                                  ? null
                                  : () => _saveParsed(_preview!, accounts),
                              icon: const Icon(Icons.check_circle_outline),
                              label: Text(
                                _saving
                                    ? 'Menyimpan...'
                                    : 'Catat & Perbarui Saldo',
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
          if (_captured.isNotEmpty) ...[
            const SizedBox(height: 16),
            Text(
              'Antrean Notifikasi Tertangkap (${_captured.length})',
              style: Theme.of(context)
                  .textTheme
                  .titleSmall
                  ?.copyWith(fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 8),
            for (final item in _captured)
              Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  leading: CircleAvatar(
                    backgroundColor: item.isIncome
                        ? AppColors.successContainer
                        : AppColors.errorContainer,
                    child: Icon(
                      item.isIncome
                          ? Icons.arrow_downward_rounded
                          : Icons.arrow_upward_rounded,
                      color:
                          item.isIncome ? AppColors.income : AppColors.expense,
                    ),
                  ),
                  title: Text(
                    '${item.institution} · ${_formatRp(item.amount)}',
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  subtitle: Text(
                    '${item.suggestedCategory} — ${item.title}',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                  trailing: FilledButton.tonal(
                    onPressed:
                        _saving ? null : () => _saveParsed(item, accounts),
                    child: const Text('Catat'),
                  ),
                ),
              ),
          ],
          const SizedBox(height: 16),
          Text(
            'Privasi Terjamin: NUSARTA hanya membaca notifikasi transaksi '
            'dari aplikasi bank & e-wallet resmi (Read-Only), mengabaikan '
            'kode OTP/chat pribadi, dan tidak pernah mengakses rekeningmu.',
            textAlign: TextAlign.center,
            style: TextStyle(
              color: AppColors.textSecondary,
              fontSize: 12,
              height: 1.45,
            ),
          ),
        ],
      ),
    );
  }
}
