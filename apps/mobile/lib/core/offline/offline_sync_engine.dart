import 'dart:convert';
import 'dart:math';

import '../constants/secure_keys.dart';
import '../security/secure_store.dart';

/// Exception thrown when a user attempts to execute an external bank/e-wallet
/// transfer while offline. Master Prompt Section 12 strictly prohibits
/// offline execution of external bank or e-wallet transfers.
class OfflineTransferBlockedException implements Exception {
  const OfflineTransferBlockedException([
    this.message =
        'Transfer bank/e-wallet eksternal memerlukan koneksi internet aktif dan konfirmasi resmi penyedia. Mode offline hanya mendukung pencatatan transaksi lokal.',
  ]);

  final String message;

  @override
  String toString() => 'OfflineTransferBlockedException: $message';
}

enum OfflineSyncStatus {
  pending,
  syncing,
  synced,
  conflict,
  failed;

  static OfflineSyncStatus fromString(String? raw) {
    switch ((raw ?? '').trim().toLowerCase()) {
      case 'syncing':
        return OfflineSyncStatus.syncing;
      case 'synced':
        return OfflineSyncStatus.synced;
      case 'conflict':
        return OfflineSyncStatus.conflict;
      case 'failed':
        return OfflineSyncStatus.failed;
      default:
        return OfflineSyncStatus.pending;
    }
  }
}

enum OfflineConflictResolution {
  keepLocal,
  keepServer,
  discard,
}

class OfflineTransactionEntry {
  const OfflineTransactionEntry({
    required this.clientIdempotencyKey,
    required this.accountId,
    required this.kind,
    required this.amount,
    required this.occurredAt,
    required this.createdAt,
    this.workspaceId,
    this.categoryId,
    this.title,
    this.note,
    this.status = OfflineSyncStatus.pending,
    this.retryCount = 0,
    this.lastError,
  });

  final String clientIdempotencyKey;
  final String? workspaceId;
  final String accountId;
  final String? categoryId;
  final String kind; // 'income' | 'expense'
  final double amount;
  final String? title;
  final String? note;
  final DateTime occurredAt;
  final DateTime createdAt;
  final OfflineSyncStatus status;
  final int retryCount;
  final String? lastError;

  OfflineTransactionEntry copyWith({
    String? clientIdempotencyKey,
    OfflineSyncStatus? status,
    int? retryCount,
    String? lastError,
  }) {
    return OfflineTransactionEntry(
      clientIdempotencyKey: clientIdempotencyKey ?? this.clientIdempotencyKey,
      workspaceId: workspaceId,
      accountId: accountId,
      categoryId: categoryId,
      kind: kind,
      amount: amount,
      title: title,
      note: note,
      occurredAt: occurredAt,
      createdAt: createdAt,
      status: status ?? this.status,
      retryCount: retryCount ?? this.retryCount,
      lastError: lastError,
    );
  }

  Map<String, dynamic> toMap() => {
        'client_idempotency_key': clientIdempotencyKey,
        'workspace_id': workspaceId,
        'account_id': accountId,
        'category_id': categoryId,
        'kind': kind,
        'amount': amount,
        'title': title,
        'note': note,
        'occurred_at': occurredAt.toIso8601String(),
        'created_at': createdAt.toIso8601String(),
        'status': status.name,
        'retry_count': retryCount,
        'last_error': lastError,
      };

  factory OfflineTransactionEntry.fromMap(Map<String, dynamic> map) {
    return OfflineTransactionEntry(
      clientIdempotencyKey: (map['client_idempotency_key'] ?? '').toString(),
      workspaceId: map['workspace_id']?.toString(),
      accountId: (map['account_id'] ?? '').toString(),
      categoryId: map['category_id']?.toString(),
      kind: (map['kind'] ?? 'expense').toString(),
      amount: (map['amount'] as num?)?.toDouble() ?? 0,
      title: map['title']?.toString(),
      note: map['note']?.toString(),
      occurredAt: DateTime.tryParse((map['occurred_at'] ?? '').toString()) ??
          DateTime.now(),
      createdAt: DateTime.tryParse((map['created_at'] ?? '').toString()) ??
          DateTime.now(),
      status: OfflineSyncStatus.fromString(map['status']?.toString()),
      retryCount: (map['retry_count'] as num?)?.toInt() ?? 0,
      lastError: map['last_error']?.toString(),
    );
  }
}

class OfflineUploadOutcome {
  const OfflineUploadOutcome._({
    required this.synced,
    required this.isDuplicate,
    required this.isConflict,
    this.errorMessage,
  });

  final bool synced;
  final bool isDuplicate;
  final bool isConflict;
  final String? errorMessage;

  factory OfflineUploadOutcome.synced() => const OfflineUploadOutcome._(
        synced: true,
        isDuplicate: false,
        isConflict: false,
      );

  factory OfflineUploadOutcome.duplicate() => const OfflineUploadOutcome._(
        synced: true,
        isDuplicate: true,
        isConflict: false,
      );

  factory OfflineUploadOutcome.conflict(String reason) =>
      OfflineUploadOutcome._(
        synced: false,
        isDuplicate: false,
        isConflict: true,
        errorMessage: reason,
      );

  factory OfflineUploadOutcome.retryableError(String reason) =>
      OfflineUploadOutcome._(
        synced: false,
        isDuplicate: false,
        isConflict: false,
        errorMessage: reason,
      );
}

class OfflineFlushSummary {
  const OfflineFlushSummary({
    required this.syncedCount,
    required this.duplicateCount,
    required this.conflictCount,
    required this.remainingCount,
  });

  final int syncedCount;
  final int duplicateCount;
  final int conflictCount;
  final int remainingCount;
}

/// Encrypted key-value persistence contract (Keystore on Android / Keychain on iOS).
abstract class OfflineStorageAdapter {
  Future<String?> read(String key);
  Future<void> write(String key, String value);
}

class SecureOfflineStorageAdapter implements OfflineStorageAdapter {
  const SecureOfflineStorageAdapter();

  @override
  Future<String?> read(String key) => SecureStore.read(key);

  @override
  Future<void> write(String key, String value) => SecureStore.write(key, value);
}

typedef OfflineEntryUploader = Future<OfflineUploadOutcome> Function(
  OfflineTransactionEntry entry,
);

/// Encrypted Offline Queue & Conflict-Safe Synchronization Engine for NUSARTA Mobile.
class OfflineSyncEngine {
  OfflineSyncEngine({
    OfflineStorageAdapter? storage,
  }) : _storage = storage ?? const SecureOfflineStorageAdapter();

  final OfflineStorageAdapter _storage;

  /// Enforces Master Prompt Section 12: external bank/e-wallet transfers
  /// MUST NEVER execute offline.
  static void assertOnlineForExternalTransfer({required bool isOnline}) {
    if (!isOnline) {
      throw const OfflineTransferBlockedException();
    }
  }

  static String generateClientKey() {
    final rng = Random.secure();
    final bytes = List<int>.generate(12, (_) => rng.nextInt(256));
    final hex = bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
    return 'off_${DateTime.now().millisecondsSinceEpoch}_$hex';
  }

  Future<List<OfflineTransactionEntry>> loadQueue() async {
    final raw = await _storage.read(SecureKeys.offlineTxQueue);
    if (raw == null || raw.trim().isEmpty) return const [];
    try {
      final decoded = jsonDecode(raw);
      if (decoded is! List) return const [];
      return decoded
          .whereType<Map<String, dynamic>>()
          .map(OfflineTransactionEntry.fromMap)
          .where((e) => e.clientIdempotencyKey.isNotEmpty)
          .toList();
    } catch (_) {
      return const [];
    }
  }

  Future<Set<String>> _loadSyncedKeys() async {
    final raw = await _storage.read(SecureKeys.offlineSyncedKeys);
    if (raw == null || raw.trim().isEmpty) return <String>{};
    try {
      final decoded = jsonDecode(raw);
      if (decoded is! List) return <String>{};
      return decoded.map((e) => e.toString()).toSet();
    } catch (_) {
      return <String>{};
    }
  }

  Future<void> _saveQueue(List<OfflineTransactionEntry> items) async {
    await _storage.write(
      SecureKeys.offlineTxQueue,
      jsonEncode(items.map((e) => e.toMap()).toList()),
    );
  }

  Future<void> _saveSyncedKeys(Set<String> keys) async {
    // Keep the most recent 500 idempotency keys to bound secure storage size.
    final list = keys.toList();
    final trimmed = list.length > 500 ? list.sublist(list.length - 500) : list;
    await _storage.write(SecureKeys.offlineSyncedKeys, jsonEncode(trimmed));
  }

  /// Adds an offline transaction into the encrypted queue with duplicate prevention.
  /// Returns `true` if queued, or `false` if deduplicated.
  Future<bool> enqueue(OfflineTransactionEntry entry) async {
    if (entry.amount <= 0) {
      throw ArgumentError(
          'Nominal transaksi offline harus lebih besar dari 0.');
    }
    if (entry.kind != 'income' && entry.kind != 'expense') {
      throw ArgumentError(
        'Mode offline hanya mendukung pencatatan income atau expense.',
      );
    }

    final existing = await loadQueue();
    final syncedKeys = await _loadSyncedKeys();
    final key = entry.clientIdempotencyKey;

    if (syncedKeys.contains(key) ||
        existing.any((e) => e.clientIdempotencyKey == key)) {
      return false;
    }

    final updated = [...existing, entry];
    await _saveQueue(updated);
    return true;
  }

  /// Flushes all pending/failed entries in FIFO order with conflict & duplicate handling.
  Future<OfflineFlushSummary> flushPending(
    OfflineEntryUploader uploader,
  ) async {
    final queue = await loadQueue();
    if (queue.isEmpty) {
      return const OfflineFlushSummary(
        syncedCount: 0,
        duplicateCount: 0,
        conflictCount: 0,
        remainingCount: 0,
      );
    }

    final syncedKeys = await _loadSyncedKeys();
    final remaining = <OfflineTransactionEntry>[];
    var syncedCount = 0;
    var duplicateCount = 0;
    var conflictCount = 0;

    for (final item in queue) {
      if (item.status == OfflineSyncStatus.conflict) {
        remaining.add(item);
        conflictCount++;
        continue;
      }
      if (syncedKeys.contains(item.clientIdempotencyKey)) {
        duplicateCount++;
        continue;
      }

      final outcome = await uploader(item);
      if (outcome.synced) {
        syncedKeys.add(item.clientIdempotencyKey);
        if (outcome.isDuplicate) {
          duplicateCount++;
        } else {
          syncedCount++;
        }
      } else if (outcome.isConflict) {
        conflictCount++;
        remaining.add(
          item.copyWith(
            status: OfflineSyncStatus.conflict,
            lastError:
                outcome.errorMessage ?? 'Konflik versi data dengan server.',
          ),
        );
      } else {
        remaining.add(
          item.copyWith(
            status: OfflineSyncStatus.failed,
            retryCount: item.retryCount + 1,
            lastError:
                outcome.errorMessage ?? 'Koneksi terputus saat sinkronisasi.',
          ),
        );
      }
    }

    await _saveQueue(remaining);
    await _saveSyncedKeys(syncedKeys);

    return OfflineFlushSummary(
      syncedCount: syncedCount,
      duplicateCount: duplicateCount,
      conflictCount: conflictCount,
      remainingCount: remaining.length,
    );
  }

  /// Resolves a conflicted offline transaction cleanly.
  Future<List<OfflineTransactionEntry>> resolveConflict(
    String clientIdempotencyKey,
    OfflineConflictResolution resolution,
  ) async {
    final queue = await loadQueue();
    final next = <OfflineTransactionEntry>[];
    for (final item in queue) {
      if (item.clientIdempotencyKey != clientIdempotencyKey) {
        next.add(item);
        continue;
      }
      if (resolution == OfflineConflictResolution.keepLocal) {
        next.add(
          item.copyWith(
            clientIdempotencyKey: generateClientKey(),
            status: OfflineSyncStatus.pending,
            lastError: null,
          ),
        );
      }
      // keepServer / discard removes the local entry from the queue.
    }
    await _saveQueue(next);
    return next;
  }
}
