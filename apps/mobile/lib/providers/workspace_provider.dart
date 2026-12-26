import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/data/supabase_client.dart';
import '../core/security/secure_store.dart';
import '../data/models/workspace.dart';

class WorkspaceState {
  const WorkspaceState({
    required this.workspaces,
    required this.activeWorkspace,
    this.consolidatedMode = false,
    this.loading = false,
  });

  final List<EnterpriseWorkspace> workspaces;
  final EnterpriseWorkspace activeWorkspace;
  final bool consolidatedMode;
  final bool loading;

  WorkspaceState copyWith({
    List<EnterpriseWorkspace>? workspaces,
    EnterpriseWorkspace? activeWorkspace,
    bool? consolidatedMode,
    bool? loading,
  }) {
    return WorkspaceState(
      workspaces: workspaces ?? this.workspaces,
      activeWorkspace: activeWorkspace ?? this.activeWorkspace,
      consolidatedMode: consolidatedMode ?? this.consolidatedMode,
      loading: loading ?? this.loading,
    );
  }
}

class WorkspaceNotifier extends StateNotifier<WorkspaceState> {
  WorkspaceNotifier()
      : super(
          WorkspaceState(
            workspaces: [EnterpriseWorkspace.personalFallback()],
            activeWorkspace: EnterpriseWorkspace.personalFallback(),
          ),
        );

  Future<void> loadWorkspaces() async {
    if (!SupabaseConfig.isInitialized) return;
    final user = SupabaseConfig.client.auth.currentUser;
    if (user == null) return;

    state = state.copyWith(loading: true);
    try {
      final rows = await SupabaseConfig.client
          .from('workspaces')
          .select('id, name, slug, workspace_type, base_currency, is_default')
          .order('is_default', ascending: false)
          .order('created_at', ascending: true);

      final parsed = (rows as List<dynamic>)
          .whereType<Map<String, dynamic>>()
          .map(EnterpriseWorkspace.fromMap)
          .toList();

      final list = parsed.isEmpty
          ? [EnterpriseWorkspace.personalFallback(userId: user.id)]
          : parsed;
      final savedId = await AppSecureStore.activeWorkspaceId;
      final active = list.firstWhere(
        (w) => w.id == savedId,
        orElse: () => list.first,
      );

      state = state.copyWith(
        workspaces: list,
        activeWorkspace: active,
        loading: false,
      );
    } catch (_) {
      final fallback = EnterpriseWorkspace.personalFallback(userId: user.id);
      state = state.copyWith(
        workspaces: [fallback],
        activeWorkspace: fallback,
        loading: false,
      );
    }
  }

  Future<void> selectWorkspace(EnterpriseWorkspace workspace) async {
    state = state.copyWith(
      activeWorkspace: workspace,
      consolidatedMode: false,
    );
    try {
      await AppSecureStore.setActiveWorkspaceId(workspace.id);
    } catch (_) {}
  }

  void toggleConsolidatedMode(bool enabled) {
    state = state.copyWith(consolidatedMode: enabled);
  }

  /// Creates a new Personal, Family, or Business workspace (online with safe local fallback).
  Future<EnterpriseWorkspace> createWorkspace({
    required String name,
    required WorkspaceType type,
    String baseCurrency = 'IDR',
  }) async {
    final trimmed = name.trim();
    if (trimmed.isEmpty) {
      throw ArgumentError('Nama ruang kerja tidak boleh kosong.');
    }
    final slug = trimmed
        .toLowerCase()
        .replaceAll(RegExp(r'[^a-z0-9]+'), '-')
        .replaceAll(RegExp(r'^-+|-+$'), '');
    final safeSlug = slug.isEmpty
        ? 'ws-${DateTime.now().millisecondsSinceEpoch}'
        : '$slug-${DateTime.now().millisecondsSinceEpoch % 10000}';

    EnterpriseWorkspace created = EnterpriseWorkspace(
      id: 'local-${DateTime.now().millisecondsSinceEpoch}',
      name: trimmed,
      slug: safeSlug,
      type: type,
      baseCurrency: baseCurrency.toUpperCase(),
      role: 'owner',
    );

    if (SupabaseConfig.isInitialized) {
      final user = SupabaseConfig.client.auth.currentUser;
      if (user != null) {
        try {
          final row = await SupabaseConfig.client
              .from('workspaces')
              .insert({
                'owner_user_id': user.id,
                'name': trimmed,
                'slug': safeSlug,
                'workspace_type': type.name,
                'base_currency': baseCurrency.toUpperCase(),
              })
              .select(
                  'id, name, slug, workspace_type, base_currency, is_default')
              .single();
          created = EnterpriseWorkspace.fromMap(row);
        } catch (_) {
          // Keep locally created workspace if offline or migration pending.
        }
      }
    }

    final updated = [...state.workspaces, created];
    state = state.copyWith(
      workspaces: updated,
      activeWorkspace: created,
      consolidatedMode: false,
    );
    try {
      await AppSecureStore.setActiveWorkspaceId(created.id);
    } catch (_) {}
    return created;
  }
}

final workspaceProvider =
    StateNotifierProvider<WorkspaceNotifier, WorkspaceState>(
  (ref) => WorkspaceNotifier(),
);
