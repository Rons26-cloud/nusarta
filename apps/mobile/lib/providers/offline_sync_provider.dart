import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/data/supabase_client.dart';
import '../core/offline/offline_sync_engine.dart';
import '../data/models/transaction.dart';
import '../data/repositories/transaction_repository.dart';

class OfflineSyncState {
  const OfflineSyncState({
    this.entries = const [],
    this.syncing = false,
    this.lastSyncedAt,
    this.lastMessage,
  });

  final List<OfflineTransactionEntry> entries;
  final bool syncing;
  final DateTime? lastSyncedAt;
  final String? lastMessage;

  int get pendingCount => entries
      .where((e) =>
          e.status == OfflineSyncStatus.pending ||
          e.status == OfflineSyncStatus.failed)
      .length;

  int get conflictCount =>
      entries.where((e) => e.status == OfflineSyncStatus.conflict).length;

  OfflineSyncState copyWith({
    List<OfflineTransactionEntry>? entries,
    bool? syncing,
    DateTime? lastSyncedAt,
    String? lastMessage,
  }) {
    return OfflineSyncState(
      entries: entries ?? this.entries,
      syncing: syncing ?? this.syncing,
      lastSyncedAt: lastSyncedAt ?? this.lastSyncedAt,
      lastMessage: lastMessage,
    );
  }
}

class OfflineSyncNotifier extends StateNotifier<OfflineSyncState> {
  OfflineSyncNotifier({OfflineSyncEngine? engine})
      : _engine = engine ?? OfflineSyncEngine(),
        super(const OfflineSyncState());

  final OfflineSyncEngine _engine;

  Future<void> refreshQueue() async {
    final entries = await _engine.loadQueue();
    state = state.copyWith(entries: entries);
  }

  Future<bool> enqueueTransaction({
    required String accountId,
    required String kind,
    required double amount,
    String? workspaceId,
    String? categoryId,
    String? title,
    String? note,
    DateTime? occurredAt,
    String? clientIdempotencyKey,
  }) async {
    final now = DateTime.now();
    final entry = OfflineTransactionEntry(
      clientIdempotencyKey:
          clientIdempotencyKey ?? OfflineSyncEngine.generateClientKey(),
      workspaceId: workspaceId,
      accountId: accountId,
      categoryId: categoryId,
      kind: kind,
      amount: amount,
      title: title,
      note: note,
      occurredAt: occurredAt ?? now,
      createdAt: now,
    );
    final queued = await _engine.enqueue(entry);
    final entries = await _engine.loadQueue();
    state = state.copyWith(
      entries: entries,
      lastMessage: queued
          ? 'Transaksi disimpan aman secara offline (terenkripsi) dan menunggu sinkronisasi.'
          : 'Transaksi offline ini sudah tercatat sebelumnya (duplikat dicegah).',
    );
    return queued;
  }

  Future<OfflineFlushSummary> syncNow({OfflineEntryUploader? uploader}) async {
    if (state.syncing) {
      return OfflineFlushSummary(
        syncedCount: 0,
        duplicateCount: 0,
        conflictCount: state.conflictCount,
        remainingCount: state.entries.length,
      );
    }

    state = state.copyWith(syncing: true, lastMessage: null);
    final effectiveUploader = uploader ?? _defaultSupabaseUploader;
    final summary = await _engine.flushPending(effectiveUploader);
    final remaining = await _engine.loadQueue();

    String? message;
    if (summary.syncedCount > 0 || summary.duplicateCount > 0) {
      message =
          'Sinkronisasi selesai: ${summary.syncedCount} transaksi masuk, ${summary.duplicateCount} duplikat dilewati.';
    } else if (summary.conflictCount > 0) {
      message =
          '${summary.conflictCount} transaksi memerlukan penyelesaian konflik.';
    }

    state = state.copyWith(
      entries: remaining,
      syncing: false,
      lastSyncedAt: DateTime.now(),
      lastMessage: message,
    );
    return summary;
  }

  Future<void> resolveConflict(
    String clientIdempotencyKey,
    OfflineConflictResolution resolution,
  ) async {
    final next =
        await _engine.resolveConflict(clientIdempotencyKey, resolution);
    state = state.copyWith(
      entries: next,
      lastMessage: resolution == OfflineConflictResolution.keepLocal
          ? 'Data lokal dijadwalkan ulang untuk sinkronisasi.'
          : 'Konflik diselesaikan dengan mempertahankan data server.',
    );
  }

  Future<OfflineUploadOutcome> _defaultSupabaseUploader(
    OfflineTransactionEntry entry,
  ) async {
    if (!SupabaseConfig.isInitialized) {
      return OfflineUploadOutcome.retryableError(
          'Koneksi Supabase belum aktif.');
    }
    final user = SupabaseConfig.client.auth.currentUser;
    if (user == null) {
      return OfflineUploadOutcome.retryableError('Sesi pengguna belum aktif.');
    }
    try {
      final tx = Transaction(
        id: '',
        userId: user.id,
        accountId: entry.accountId,
        categoryId: entry.categoryId,
        kind: entry.kind == 'income'
            ? TransactionKind.income
            : TransactionKind.expense,
        amount: entry.amount,
        note: [
          if (entry.title != null && entry.title!.trim().isNotEmpty)
            entry.title!.trim(),
          if (entry.note != null && entry.note!.trim().isNotEmpty)
            entry.note!.trim(),
          '[offline:${entry.clientIdempotencyKey}]',
        ].join(' · '),
        occurredAt: entry.occurredAt,
      );
      await TransactionRepository.create(tx);
      return OfflineUploadOutcome.synced();
    } catch (e) {
      final msg = e.toString().toLowerCase();
      if (msg.contains('duplicate') || msg.contains('23505')) {
        return OfflineUploadOutcome.duplicate();
      }
      if (msg.contains('409') || msg.contains('conflict')) {
        return OfflineUploadOutcome.conflict(e.toString());
      }
      return OfflineUploadOutcome.retryableError(e.toString());
    }
  }
}

final offlineSyncProvider =
    StateNotifierProvider<OfflineSyncNotifier, OfflineSyncState>(
  (ref) => OfflineSyncNotifier(),
);
