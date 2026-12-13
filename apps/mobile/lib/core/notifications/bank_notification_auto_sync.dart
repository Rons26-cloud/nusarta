import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../data/models/account.dart';
import '../../data/models/transaction.dart';
import '../../data/repositories/account_repository.dart';
import '../../data/repositories/transaction_repository.dart';
import '../../providers/finance_providers.dart';
import '../data/supabase_client.dart';
import '../security/secure_store.dart';
import 'bank_notification_parser.dart';

class AutoRecordedNotifEntry {
  const AutoRecordedNotifEntry({
    required this.institution,
    required this.accountName,
    required this.isIncome,
    required this.amount,
    required this.category,
    required this.title,
    required this.recordedAt,
  });

  final String institution;
  final String accountName;
  final bool isIncome;
  final double amount;
  final String category;
  final String title;
  final DateTime recordedAt;

  Map<String, dynamic> toMap() => {
        'institution': institution,
        'accountName': accountName,
        'isIncome': isIncome,
        'amount': amount,
        'category': category,
        'title': title,
        'recordedAt': recordedAt.toIso8601String(),
      };

  static AutoRecordedNotifEntry? fromMap(Object? raw) {
    if (raw is! Map) return null;
    final amount = (raw['amount'] as num?)?.toDouble();
    final recordedAt = DateTime.tryParse('${raw['recordedAt'] ?? ''}');
    if (amount == null || recordedAt == null) return null;
    return AutoRecordedNotifEntry(
      institution: '${raw['institution'] ?? 'Bank / E-Wallet'}',
      accountName: '${raw['accountName'] ?? 'Akun'}',
      isIncome: raw['isIncome'] == true,
      amount: amount,
      category: '${raw['category'] ?? 'Lainnya'}',
      title: '${raw['title'] ?? ''}',
      recordedAt: recordedAt,
    );
  }
}

class BankNotificationAutoSync {
  BankNotificationAutoSync._();

  static const _maxLogEntries = 20;
  static const _dedupeWindow = Duration(seconds: 90);
  static final Map<String, DateTime> _recentKeys = <String, DateTime>{};
  static bool _draining = false;

  static Account? matchBestAccount(
    ParsedBankNotification item,
    List<Account> activeAccounts, {
    String? preferredAccountId,
  }) {
    if (activeAccounts.isEmpty) return null;
    final inst = item.institution.toLowerCase();
    for (final a in activeAccounts) {
      final name = a.name.toLowerCase();
      final display = (a.displayName ?? '').toLowerCase();
      if (name.contains(inst) ||
          display.contains(inst) ||
          inst.contains(name)) {
        return a;
      }
    }
    if (preferredAccountId != null && preferredAccountId.isNotEmpty) {
      for (final a in activeAccounts) {
        if (a.id == preferredAccountId) return a;
      }
    }
    for (final a in activeAccounts) {
      if (a.isPrimary) return a;
    }
    return activeAccounts.first;
  }

  static Future<List<AutoRecordedNotifEntry>> loadRecentLog() async {
    try {
      final raw = await AppSecureStore.notifRecentAutoLogJson;
      if (raw == null || raw.isEmpty) return const [];
      final decoded = jsonDecode(raw);
      if (decoded is! List) return const [];
      return decoded
          .map(AutoRecordedNotifEntry.fromMap)
          .whereType<AutoRecordedNotifEntry>()
          .toList();
    } catch (_) {
      return const [];
    }
  }

  static Future<void> _appendLog(List<AutoRecordedNotifEntry> entries) async {
    if (entries.isEmpty) return;
    try {
      final existing = await loadRecentLog();
      final combined = [...entries, ...existing].take(_maxLogEntries).toList();
      await AppSecureStore.setNotifRecentAutoLogJson(
        jsonEncode(combined.map((e) => e.toMap()).toList()),
      );
    } catch (_) {}
  }

  static bool _isDuplicate(String key, DateTime now) {
    _recentKeys.removeWhere((_, ts) => now.difference(ts) > _dedupeWindow);
    final prev = _recentKeys[key];
    if (prev != null && now.difference(prev) <= _dedupeWindow) return true;
    _recentKeys[key] = now;
    return false;
  }

  static Future<List<AutoRecordedNotifEntry>> drainAndAutoRecord(
    WidgetRef ref, {
    List<ParsedBankNotification>? incoming,
    bool forceRecord = false,
  }) async {
    if (!SupabaseConfig.isInitialized) return const [];
    final uid = SupabaseConfig.client.auth.currentUser?.id;
    if (uid == null) return const [];

    if (!forceRecord) {
      final enabled = await AppSecureStore.notifAutoInputEnabled;
      if (!enabled) return const [];
    }

    if (_draining && incoming == null) return const [];
    _draining = true;
    try {
      final items = incoming ?? await BankNotificationBridge.popPending();
      if (items.isEmpty) return const [];

      final allAccounts = await AccountRepository.listAll();
      final active = allAccounts.where((a) => !a.isArchived).toList();
      final preferredId = await AppSecureStore.notifDefaultAccountId;
      final cats = ref.read(allCategoriesProvider).valueOrNull ?? const [];

      final recorded = <AutoRecordedNotifEntry>[];
      final now = DateTime.now();

      for (final item in items) {
        if (_isDuplicate(item.dedupeKey, now)) continue;

        var target = matchBestAccount(
          item,
          active,
          preferredAccountId: preferredId,
        );
        if (target == null) {
          target = await AccountRepository.createSimple(
            name: item.institution,
            type: item.isEwallet ? AccountType.ewallet : AccountType.bank,
            balance: 0,
          );
          active.add(target);
        }

        String? catId;
        for (final c in cats) {
          if (c.name.toLowerCase() == item.suggestedCategory.toLowerCase()) {
            catId = c.id;
            break;
          }
        }

        final created = await TransactionRepository.create(
          Transaction(
            id: '',
            userId: uid,
            accountId: target.id,
            categoryId: catId,
            kind: item.isIncome
                ? TransactionKind.income
                : TransactionKind.expense,
            source: TransactionSource.imported,
            amount: item.amount,
            title: item.title,
            note: 'Otomatis dari Notifikasi (${item.institution})',
            occurredAt: DateTime.now(),
          ),
        );

        try {
          await SupabaseConfig.client.from('notification_capture_logs').insert({
            'user_id': uid,
            'account_id': target.id,
            'transaction_id': created.id,
            'institution': item.institution,
            'kind': item.isIncome ? 'income' : 'expense',
            'amount': item.amount,
            'suggested_category': item.suggestedCategory,
            'title': item.title,
            'detected_balance': item.detectedBalance,
            'notification_hash': item.dedupeKey,
          });
        } catch (_) {
          // Best-effort cloud sync when v2 SQL migration is applied.
        }

        // If the bank/e-wallet notification explicitly reports the real
        // remaining balance ("Saldo akhir Rp X"), reconcile the account's
        // balance automatically so NUSARTA reflects the live bank balance.
        if (item.detectedBalance != null && item.detectedBalance! >= 0) {
          try {
            final row = await SupabaseConfig.client
                .from('accounts')
                .select('balance, opening_balance')
                .eq('id', target.id)
                .maybeSingle();
            if (row != null) {
              final currentBal = (row['balance'] as num?)?.toDouble() ?? 0;
              final openingBal =
                  (row['opening_balance'] as num?)?.toDouble() ?? 0;
              final delta = item.detectedBalance! - currentBal;
              if (delta.abs() >= 1) {
                await SupabaseConfig.client.from('accounts').update({
                  'opening_balance': openingBal + delta,
                  'balance': item.detectedBalance,
                  'last_synced_at': DateTime.now().toIso8601String(),
                }).eq('id', target.id);
              }
            }
          } catch (_) {
            // Keep ledger balance if direct reconciliation is restricted.
          }
        }

        recorded.add(
          AutoRecordedNotifEntry(
            institution: item.institution,
            accountName: target.displayName ?? target.name,
            isIncome: item.isIncome,
            amount: item.amount,
            category: item.suggestedCategory,
            title: item.title,
            recordedAt: DateTime.now(),
          ),
        );
      }

      if (recorded.isNotEmpty) {
        await _appendLog(recorded);
        ref.invalidate(transactionsProvider);
        ref.invalidate(accountsProvider);
      }
      return recorded;
    } catch (_) {
      return const [];
    } finally {
      _draining = false;
    }
  }
}
