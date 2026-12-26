enum WorkspaceType {
  personal,
  family,
  business,
  enterprise;

  static WorkspaceType fromString(String? raw) {
    switch ((raw ?? '').trim().toLowerCase()) {
      case 'family':
        return WorkspaceType.family;
      case 'business':
        return WorkspaceType.business;
      case 'enterprise':
        return WorkspaceType.enterprise;
      default:
        return WorkspaceType.personal;
    }
  }

  String get labelId {
    switch (this) {
      case WorkspaceType.personal:
        return 'Pribadi';
      case WorkspaceType.family:
        return 'Keluarga';
      case WorkspaceType.business:
        return 'Bisnis';
      case WorkspaceType.enterprise:
        return 'Enterprise';
    }
  }
}

class EnterpriseWorkspace {
  const EnterpriseWorkspace({
    required this.id,
    required this.name,
    required this.slug,
    required this.type,
    this.baseCurrency = 'IDR',
    this.role = 'owner',
    this.isDefault = false,
  });

  final String id;
  final String name;
  final String slug;
  final WorkspaceType type;
  final String baseCurrency;
  final String role;
  final bool isDefault;

  factory EnterpriseWorkspace.personalFallback({String? userId}) {
    return EnterpriseWorkspace(
      id: userId ?? 'personal-default',
      name: 'Keuangan Pribadi',
      slug: 'personal',
      type: WorkspaceType.personal,
      baseCurrency: 'IDR',
      role: 'owner',
      isDefault: true,
    );
  }

  factory EnterpriseWorkspace.fromMap(Map<String, dynamic> map) {
    return EnterpriseWorkspace(
      id: (map['id'] ?? '').toString(),
      name: (map['name'] ?? 'Workspace').toString(),
      slug: (map['slug'] ?? 'workspace').toString(),
      type: WorkspaceType.fromString(map['workspace_type']?.toString()),
      baseCurrency: (map['base_currency'] ?? 'IDR').toString().toUpperCase(),
      role: (map['role'] ?? 'owner').toString(),
      isDefault: map['is_default'] == true,
    );
  }

  Map<String, dynamic> toMap() => {
        'id': id,
        'name': name,
        'slug': slug,
        'workspace_type': type.name,
        'base_currency': baseCurrency,
        'role': role,
        'is_default': isDefault,
      };
}
