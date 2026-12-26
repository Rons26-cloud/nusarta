import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nusarta/core/offline/offline_sync_engine.dart';
import 'package:nusarta/core/theme/app_colors.dart';
import 'package:nusarta/core/theme/app_theme.dart';
import 'package:nusarta/data/models/workspace.dart';
import 'package:nusarta/providers/offline_sync_provider.dart';
import 'package:nusarta/providers/workspace_provider.dart';
import 'package:nusarta/widgets/enterprise_workspace_bar.dart';

class _InMemoryEncryptedStorage implements OfflineStorageAdapter {
  final Map<String, String> _store = {};

  @override
  Future<String?> read(String key) async => _store[key];

  @override
  Future<void> write(String key, String value) async {
    _store[key] = value;
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('OfflineSyncEngine — Encrypted Offline Queue & Safety Rules', () {
    test('blocks external bank/e-wallet transfers when offline (Section 12)',
        () {
      expect(
        () => OfflineSyncEngine.assertOnlineForExternalTransfer(
          isOnline: false,
        ),
        throwsA(isA<OfflineTransferBlockedException>()),
      );
      expect(
        () => OfflineSyncEngine.assertOnlineForExternalTransfer(isOnline: true),
        returnsNormally,
      );
    });

    test('queues offline transactions, prevents duplicates, and flushes FIFO',
        () async {
      final storage = _InMemoryEncryptedStorage();
      final engine = OfflineSyncEngine(storage: storage);

      final entry = OfflineTransactionEntry(
        clientIdempotencyKey: 'off-tx-001',
        workspaceId: 'ws-business-a',
        accountId: 'acc-kas',
        kind: 'expense',
        amount: 75000,
        title: 'Beli ATK Toko',
        occurredAt: DateTime.utc(2026, 12, 26, 9, 0),
        createdAt: DateTime.utc(2026, 12, 26, 9, 0),
      );

      expect(await engine.enqueue(entry), isTrue);
      // Duplicate idempotency key is prevented
      expect(await engine.enqueue(entry), isFalse);

      final queued = await engine.loadQueue();
      expect(queued, hasLength(1));
      expect(queued.first.amount, 75000);

      final uploadedKeys = <String>[];
      final summary = await engine.flushPending((item) async {
        uploadedKeys.add(item.clientIdempotencyKey);
        return OfflineUploadOutcome.synced();
      });

      expect(summary.syncedCount, 1);
      expect(summary.remainingCount, 0);
      expect(uploadedKeys, ['off-tx-001']);
      expect(await engine.loadQueue(), isEmpty);

      // Re-enqueueing an already-synced key is also rejected
      expect(await engine.enqueue(entry), isFalse);
    });

    test('preserves failed entries for retry and resolves conflicts cleanly',
        () async {
      final storage = _InMemoryEncryptedStorage();
      final engine = OfflineSyncEngine(storage: storage);

      await engine.enqueue(
        OfflineTransactionEntry(
          clientIdempotencyKey: 'off-retry-1',
          accountId: 'acc-1',
          kind: 'income',
          amount: 250000,
          occurredAt: DateTime.utc(2026, 12, 26, 10, 0),
          createdAt: DateTime.utc(2026, 12, 26, 10, 0),
        ),
      );
      await engine.enqueue(
        OfflineTransactionEntry(
          clientIdempotencyKey: 'off-conflict-2',
          accountId: 'acc-1',
          kind: 'expense',
          amount: 50000,
          occurredAt: DateTime.utc(2026, 12, 26, 10, 5),
          createdAt: DateTime.utc(2026, 12, 26, 10, 5),
        ),
      );

      final summary = await engine.flushPending((item) async {
        if (item.clientIdempotencyKey == 'off-retry-1') {
          return OfflineUploadOutcome.retryableError('Network timeout');
        }
        return OfflineUploadOutcome.conflict('Server version mismatch');
      });

      expect(summary.syncedCount, 0);
      expect(summary.conflictCount, 1);
      expect(summary.remainingCount, 2);

      final afterFlush = await engine.loadQueue();
      expect(afterFlush.first.status, OfflineSyncStatus.failed);
      expect(afterFlush.first.retryCount, 1);
      expect(afterFlush.last.status, OfflineSyncStatus.conflict);

      // Resolve conflict with keepLocal -> generates fresh key & returns to pending
      final resolvedLocal = await engine.resolveConflict(
        'off-conflict-2',
        OfflineConflictResolution.keepLocal,
      );
      final updatedConflict = resolvedLocal.last;
      expect(updatedConflict.status, OfflineSyncStatus.pending);
      expect(updatedConflict.clientIdempotencyKey, isNot('off-conflict-2'));

      // Resolve with keepServer removes it cleanly
      final resolvedServer = await engine.resolveConflict(
        updatedConflict.clientIdempotencyKey,
        OfflineConflictResolution.keepServer,
      );
      expect(resolvedServer, hasLength(1));
    });
  });

  group('Multi-Workspace Provider & EnterpriseWorkspaceBar UI', () {
    test('switches across Personal, Family, Business & Consolidated modes',
        () async {
      final notifier = WorkspaceNotifier();
      expect(notifier.state.activeWorkspace.type, WorkspaceType.personal);

      final bizA = await notifier.createWorkspace(
        name: 'Bisnis A Retail',
        type: WorkspaceType.business,
        baseCurrency: 'IDR',
      );
      final bizB = await notifier.createWorkspace(
        name: 'Bisnis B Ekspor',
        type: WorkspaceType.business,
        baseCurrency: 'USD',
      );

      expect(notifier.state.workspaces.length, 3);
      expect(notifier.state.activeWorkspace.id, bizB.id);
      expect(notifier.state.activeWorkspace.baseCurrency, 'USD');

      notifier.toggleConsolidatedMode(true);
      expect(notifier.state.consolidatedMode, isTrue);

      await notifier.selectWorkspace(bizA);
      expect(notifier.state.consolidatedMode, isFalse);
      expect(notifier.state.activeWorkspace.id, bizA.id);
    });

    testWidgets('EnterpriseWorkspaceBar renders cleanly on mobile width',
        (tester) async {
      final storage = _InMemoryEncryptedStorage();
      final engine = OfflineSyncEngine(storage: storage);

      AppColors.setBrightness(Brightness.light);
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(375, 812);
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            offlineSyncProvider.overrideWith(
              (_) => OfflineSyncNotifier(engine: engine),
            ),
          ],
          child: MaterialApp(
            theme: buildLightTheme(),
            home: const Scaffold(
              body: SafeArea(child: EnterpriseWorkspaceBar()),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Keuangan Pribadi'), findsOneWidget);
      expect(find.text('Sync'), findsOneWidget);
    });
  });
}
