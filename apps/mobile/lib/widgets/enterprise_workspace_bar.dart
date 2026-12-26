import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../core/offline/offline_sync_engine.dart';
import '../core/theme/app_colors.dart';
import '../data/models/workspace.dart';
import '../providers/finance_providers.dart';
import '../providers/offline_sync_provider.dart';
import '../providers/workspace_provider.dart';

/// Compact Enterprise Workspace Switcher + Encrypted Offline Sync Pill.
/// Designed specifically for mobile touch ergonomics & iOS/Android safe areas.
class EnterpriseWorkspaceBar extends ConsumerWidget {
  const EnterpriseWorkspaceBar({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final wsState = ref.watch(workspaceProvider);
    final syncState = ref.watch(offlineSyncProvider);
    final active = wsState.activeWorkspace;
    final hasQueue = syncState.entries.isNotEmpty;

    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
      child: Row(
        children: [
          Expanded(
            child: InkWell(
              onTap: () => _openWorkspaceSheet(context, ref),
              borderRadius: BorderRadius.circular(14),
              child: Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                decoration: BoxDecoration(
                  color: AppColors.surfaceElevated,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppColors.border),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 30,
                      height: 30,
                      decoration: BoxDecoration(
                        color: AppColors.navyDeepest,
                        borderRadius: BorderRadius.circular(9),
                      ),
                      child: Icon(
                        _iconForWorkspace(
                          active.type,
                          consolidated: wsState.consolidatedMode,
                        ),
                        size: 16,
                        color: AppColors.goldLight,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            wsState.consolidatedMode
                                ? 'Konsolidasi Multi-Bisnis'
                                : active.name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w700,
                              color: AppColors.textPrimary,
                            ),
                          ),
                          Text(
                            wsState.consolidatedMode
                                ? '${wsState.workspaces.length} ruang kerja terisolasi'
                                : '${active.type.labelId} · ${active.baseCurrency}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 11,
                              color: AppColors.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                    Icon(
                      Icons.unfold_more_rounded,
                      size: 18,
                      color: AppColors.iconSecondary,
                    ),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(width: 8),
          InkWell(
            onTap: () => _openOfflineSyncSheet(context, ref),
            borderRadius: BorderRadius.circular(14),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 11),
              decoration: BoxDecoration(
                color: hasQueue
                    ? AppColors.warningContainer
                    : AppColors.successContainer,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(
                  color: hasQueue
                      ? AppColors.warning.withAlpha(90)
                      : AppColors.success.withAlpha(80),
                ),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (syncState.syncing)
                    const SizedBox(
                      width: 14,
                      height: 14,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  else
                    Icon(
                      hasQueue
                          ? Icons.cloud_upload_outlined
                          : Icons.cloud_done_outlined,
                      size: 16,
                      color: AppColors.textPrimary,
                    ),
                  const SizedBox(width: 5),
                  Text(
                    hasQueue ? '${syncState.entries.length}' : 'Sync',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textPrimary,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  IconData _iconForWorkspace(
    WorkspaceType type, {
    required bool consolidated,
  }) {
    if (consolidated) return Icons.layers_rounded;
    switch (type) {
      case WorkspaceType.personal:
        return Icons.person_outline_rounded;
      case WorkspaceType.family:
        return Icons.family_restroom_rounded;
      case WorkspaceType.business:
      case WorkspaceType.enterprise:
        return Icons.business_center_outlined;
    }
  }

  void _openWorkspaceSheet(BuildContext context, WidgetRef ref) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (_) => const _WorkspaceSwitcherSheet(),
    );
  }

  void _openOfflineSyncSheet(BuildContext context, WidgetRef ref) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (_) => const _OfflineSyncQueueSheet(),
    );
  }
}

class _WorkspaceSwitcherSheet extends ConsumerStatefulWidget {
  const _WorkspaceSwitcherSheet();

  @override
  ConsumerState<_WorkspaceSwitcherSheet> createState() =>
      _WorkspaceSwitcherSheetState();
}

class _WorkspaceSwitcherSheetState
    extends ConsumerState<_WorkspaceSwitcherSheet> {
  final _nameCtrl = TextEditingController();
  WorkspaceType _newType = WorkspaceType.business;
  bool _creating = false;

  @override
  void dispose() {
    _nameCtrl.dispose();
    super.dispose();
  }

  Future<void> _handleCreate() async {
    final name = _nameCtrl.text.trim();
    if (name.isEmpty) return;
    setState(() => _creating = true);
    try {
      await ref.read(workspaceProvider.notifier).createWorkspace(
            name: name,
            type: _newType,
          );
      _nameCtrl.clear();
      if (mounted) Navigator.pop(context);
    } finally {
      if (mounted) setState(() => _creating = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final wsState = ref.watch(workspaceProvider);
    final bottomInset = MediaQuery.of(context).viewInsets.bottom;

    return SafeArea(
      child: Padding(
        padding: EdgeInsets.fromLTRB(20, 4, 20, 20 + bottomInset),
        child: SingleChildScrollView(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                'Ruang Kerja NUSARTA Enterprise',
                style: TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                  color: AppColors.textPrimary,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                'Pisahkan pembukuan Pribadi, Keluarga, dan Multi-Bisnis dengan isolasi data penuh.',
                style: TextStyle(fontSize: 12, color: AppColors.textSecondary),
              ),
              const SizedBox(height: 14),
              for (final ws in wsState.workspaces)
                ListTile(
                  contentPadding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 2),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                  selected: !wsState.consolidatedMode &&
                      wsState.activeWorkspace.id == ws.id,
                  selectedTileColor: AppColors.infoContainer,
                  leading: CircleAvatar(
                    backgroundColor: AppColors.navyDeepest,
                    foregroundColor: AppColors.goldLight,
                    radius: 18,
                    child: Text(
                      ws.name.isNotEmpty ? ws.name[0].toUpperCase() : 'N',
                      style: const TextStyle(fontWeight: FontWeight.w800),
                    ),
                  ),
                  title: Text(
                    ws.name,
                    style: const TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  subtitle: Text('${ws.type.labelId} · ${ws.baseCurrency}'),
                  trailing: !wsState.consolidatedMode &&
                          wsState.activeWorkspace.id == ws.id
                      ? Icon(Icons.check_circle_rounded,
                          color: AppColors.success)
                      : null,
                  onTap: () async {
                    await ref
                        .read(workspaceProvider.notifier)
                        .selectWorkspace(ws);
                    if (context.mounted) Navigator.pop(context);
                  },
                ),
              if (wsState.workspaces.length > 1) ...[
                const SizedBox(height: 6),
                SwitchListTile.adaptive(
                  contentPadding: const EdgeInsets.symmetric(horizontal: 8),
                  title: const Text(
                    'Mode Konsolidasi Multi-Bisnis',
                    style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
                  ),
                  subtitle: const Text(
                    'Pantau ringkasan semua bisnis tanpa mencampur buku besar.',
                    style: TextStyle(fontSize: 11),
                  ),
                  value: wsState.consolidatedMode,
                  onChanged: (v) {
                    ref
                        .read(workspaceProvider.notifier)
                        .toggleConsolidatedMode(v);
                    Navigator.pop(context);
                  },
                ),
              ],
              const Divider(height: 24),
              Text(
                'Tambah Ruang Kerja Baru',
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w700,
                  color: AppColors.textPrimary,
                ),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: _nameCtrl,
                decoration: const InputDecoration(
                  hintText: 'Contoh: PT Nusantara Jaya / Keuangan Keluarga',
                ),
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                children: [
                  for (final t in [
                    WorkspaceType.personal,
                    WorkspaceType.family,
                    WorkspaceType.business,
                  ])
                    ChoiceChip(
                      label: Text(t.labelId),
                      selected: _newType == t,
                      onSelected: (_) => setState(() => _newType = t),
                    ),
                ],
              ),
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  onPressed: _creating ? null : _handleCreate,
                  child: Text(_creating
                      ? 'Menyimpan...'
                      : 'Buat & Aktifkan Ruang Kerja'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _OfflineSyncQueueSheet extends ConsumerWidget {
  const _OfflineSyncQueueSheet();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final syncState = ref.watch(offlineSyncProvider);
    final fmt = NumberFormat.currency(
      locale: 'id_ID',
      symbol: 'Rp ',
      decimalDigits: 0,
    );

    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.verified_user_outlined,
                    color: AppColors.primary),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Antrean Offline Terenkripsi (${syncState.entries.length})',
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                      color: AppColors.textPrimary,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              'Transaksi offline disimpan terenkripsi di Keystore/Keychain dengan pencegahan duplikat. Transfer bank/e-wallet eksternal tidak pernah dieksekusi saat offline.',
              style: TextStyle(fontSize: 12, color: AppColors.textSecondary),
            ),
            if (syncState.lastMessage != null) ...[
              const SizedBox(height: 10),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: AppColors.infoContainer,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  syncState.lastMessage!,
                  style: TextStyle(fontSize: 12, color: AppColors.textPrimary),
                ),
              ),
            ],
            const SizedBox(height: 12),
            if (syncState.entries.isEmpty)
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: AppColors.successContainer,
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Text(
                  'Semua transaksi sudah tersinkronisasi dengan server NUSARTA.',
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                    color: AppColors.textPrimary,
                  ),
                ),
              )
            else
              ConstrainedBox(
                constraints: const BoxConstraints(maxHeight: 260),
                child: ListView.separated(
                  shrinkWrap: true,
                  itemCount: syncState.entries.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 8),
                  itemBuilder: (_, i) {
                    final item = syncState.entries[i];
                    final isConflict =
                        item.status == OfflineSyncStatus.conflict;
                    return Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: AppColors.surfaceElevated,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: AppColors.border),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Expanded(
                                child: Text(
                                  item.title?.isNotEmpty == true
                                      ? item.title!
                                      : 'Transaksi ${item.kind}',
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                    fontSize: 13,
                                  ),
                                ),
                              ),
                              Text(
                                fmt.format(item.amount),
                                style: TextStyle(
                                  fontWeight: FontWeight.w800,
                                  fontSize: 13,
                                  color: item.kind == 'income'
                                      ? AppColors.income
                                      : AppColors.expense,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Status: ${item.status.name.toUpperCase()} · Retry: ${item.retryCount}',
                            style: TextStyle(
                              fontSize: 11,
                              color: AppColors.textSecondary,
                            ),
                          ),
                          if (isConflict) ...[
                            const SizedBox(height: 8),
                            Row(
                              children: [
                                OutlinedButton(
                                  onPressed: () => ref
                                      .read(offlineSyncProvider.notifier)
                                      .resolveConflict(
                                        item.clientIdempotencyKey,
                                        OfflineConflictResolution.keepLocal,
                                      ),
                                  child: const Text('Kirim Ulang Lokal'),
                                ),
                                const SizedBox(width: 8),
                                TextButton(
                                  onPressed: () => ref
                                      .read(offlineSyncProvider.notifier)
                                      .resolveConflict(
                                        item.clientIdempotencyKey,
                                        OfflineConflictResolution.keepServer,
                                      ),
                                  child: const Text('Pakai Server'),
                                ),
                              ],
                            ),
                          ],
                        ],
                      ),
                    );
                  },
                ),
              ),
            const SizedBox(height: 14),
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                onPressed: syncState.syncing
                    ? null
                    : () async {
                        final res = await ref
                            .read(offlineSyncProvider.notifier)
                            .syncNow();
                        if (res.syncedCount > 0) {
                          ref.invalidate(accountsProvider);
                          ref.invalidate(transactionsProvider);
                        }
                      },
                icon: const Icon(Icons.sync_rounded),
                label: Text(
                  syncState.syncing
                      ? 'Menyinkronkan...'
                      : 'Sinkronkan Sekarang',
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
