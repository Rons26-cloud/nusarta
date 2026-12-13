import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;

import '../../core/config/app_config.dart';
import '../../core/data/supabase_client.dart';
import '../../core/security/secure_store.dart';
import '../models/device.dart';

class DeviceRepository {
  DeviceRepository._();

  static const _table = 'devices';
  static const _channel = MethodChannel('com.nusarta.app/bank_notifications');
  static const _geoUrl =
      'https://nusarta.nusarta-official.workers.dev/api/device-context';

  static Future<List<Device>> listMine() async {
    final rows = await SupabaseConfig.client
        .from(_table)
        .select()
        .eq('user_id', SupabaseConfig.client.auth.currentUser!.id)
        .order('last_seen_at', ascending: false);
    return rows.map((r) => Device.fromMap(r)).toList();
  }

  static Future<({String label, String? osVersion})> _readNativeModel() async {
    if (kIsWeb) return (label: 'NUSARTA (Web)', osVersion: null);
    try {
      final raw = await _channel.invokeMapMethod<String, dynamic>(
        'getDeviceInfo',
      );
      if (raw != null) {
        final mfg = '${raw['manufacturer'] ?? ''}'.trim();
        final model = '${raw['model'] ?? ''}'.trim();
        final osVer = '${raw['osVersion'] ?? ''}'.trim();
        final prettyMfg = mfg.isEmpty
            ? ''
            : '${mfg[0].toUpperCase()}${mfg.substring(1).toLowerCase()}';
        final fullModel = model.toLowerCase().startsWith(mfg.toLowerCase())
            ? model
            : '$prettyMfg $model'.trim();
        final label = fullModel.isNotEmpty
            ? '$fullModel${osVer.isNotEmpty ? ' · $osVer' : ''}'
            : 'NUSARTA ($_platformLabelName)';
        return (label: label, osVersion: osVer.isEmpty ? null : osVer);
      }
    } catch (_) {}
    return (label: 'NUSARTA ($_platformLabelName)', osVersion: null);
  }

  static Future<
      ({
        String? city,
        String? region,
        String? country,
        String? label,
        String? timezone,
        String? ipMasked,
      })> _fetchEdgeGeo() async {
    try {
      final res = await http
          .get(Uri.parse(_geoUrl))
          .timeout(const Duration(seconds: 4));
      if (res.statusCode == 200) {
        final json = jsonDecode(res.body);
        if (json is Map<String, dynamic>) {
          return (
            city: json['city'] as String?,
            region: json['region'] as String?,
            country: json['country'] as String?,
            label: json['locationLabel'] as String?,
            timezone: json['timezone'] as String?,
            ipMasked: json['ipMasked'] as String?,
          );
        }
      }
    } catch (_) {}
    return (
      city: null,
      region: null,
      country: null,
      label: null,
      timezone: null,
      ipMasked: null,
    );
  }

  static Future<void> ensureRegistered({String action = 'login'}) async {
    try {
      final user = SupabaseConfig.client.auth.currentUser;
      if (user == null) return;

      final identifier = await AppSecureStore.getOrCreateDeviceId();
      final platform = _detectPlatform();
      const version = '${AppConfig.version}+${AppConfig.buildNumber}';
      final biometricEnabled = await AppSecureStore.isBiometricEnabled;
      final native = await _readNativeModel();
      final geo = await _fetchEdgeGeo();
      final nowIso = DateTime.now().toUtc().toIso8601String();

      final existing = await SupabaseConfig.client
          .from(_table)
          .select('id')
          .eq('user_id', user.id)
          .eq('device_identifier', identifier)
          .maybeSingle();

      final fallbackName = geo.label != null && geo.label!.isNotEmpty
          ? '${native.label} • ${geo.label}'
          : native.label;

      final richRow = {
        'user_id': user.id,
        'device_identifier': identifier,
        'platform': platform.dbValue,
        'app_version': version,
        'device_name': native.label,
        'os_version': native.osVersion,
        'location_city': geo.city,
        'location_region': geo.region,
        'location_country': geo.country,
        'location_label': geo.label,
        'timezone': geo.timezone,
        'ip_masked': geo.ipMasked,
        'first_action': action,
        'biometric_enabled': biometricEnabled,
        'last_seen_at': nowIso,
      };

      final baseRow = {
        'user_id': user.id,
        'device_identifier': identifier,
        'platform': platform.dbValue,
        'app_version': version,
        'device_name': fallbackName,
        'biometric_enabled': biometricEnabled,
        'last_seen_at': nowIso,
      };

      try {
        if (existing == null) {
          await SupabaseConfig.client.from(_table).insert(richRow);
        } else {
          await SupabaseConfig.client.from(_table).update({
            'last_seen_at': nowIso,
            'platform': platform.dbValue,
            'app_version': version,
            'device_name': native.label,
            'os_version': native.osVersion,
            'location_city': geo.city,
            'location_region': geo.region,
            'location_country': geo.country,
            'location_label': geo.label,
            'timezone': geo.timezone,
            'ip_masked': geo.ipMasked,
            'biometric_enabled': biometricEnabled,
          }).eq('id', existing['id'] as String);
        }
      } catch (_) {
        if (existing == null) {
          await SupabaseConfig.client.from(_table).insert(baseRow);
        } else {
          await SupabaseConfig.client.from(_table).update({
            'last_seen_at': nowIso,
            'platform': platform.dbValue,
            'app_version': version,
            'device_name': fallbackName,
          }).eq('id', existing['id'] as String);
        }
      }
    } catch (_) {}
  }

  static DevicePlatform _detectPlatform() {
    if (kIsWeb) return DevicePlatform.web;
    return switch (defaultTargetPlatform) {
      TargetPlatform.android => DevicePlatform.android,
      TargetPlatform.iOS || TargetPlatform.macOS => DevicePlatform.ios,
      _ => DevicePlatform.other,
    };
  }

  static String get _platformLabelName {
    if (kIsWeb) return 'Web';
    return switch (defaultTargetPlatform) {
      TargetPlatform.android => 'Android',
      TargetPlatform.iOS => 'iOS',
      TargetPlatform.macOS => 'macOS',
      TargetPlatform.windows => 'Windows',
      TargetPlatform.linux => 'Linux',
      _ => 'Lainnya',
    };
  }
}
