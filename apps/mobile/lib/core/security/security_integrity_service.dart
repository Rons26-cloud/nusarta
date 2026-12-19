import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

class DeviceIntegrityStatus {
  const DeviceIntegrityStatus({
    required this.isRooted,
    required this.isDebuggerAttached,
    required this.isDebuggable,
    required this.isEmulator,
    required this.installerPackage,
    required this.fromPlayStore,
    required this.tapjackingProtected,
    required this.screenCaptureBlocked,
  });

  final bool isRooted;
  final bool isDebuggerAttached;
  final bool isDebuggable;
  final bool isEmulator;
  final String installerPackage;
  final bool fromPlayStore;
  final bool tapjackingProtected;
  final bool screenCaptureBlocked;

  bool get hasRisk => isRooted || isDebuggerAttached;
}

/// Queries native Android integrity checks (root, debugger, tapjacking, FLAG_SECURE).
class SecurityIntegrityService {
  SecurityIntegrityService._();

  static const _channel = MethodChannel('com.nusarta.app/bank_notifications');

  static Future<DeviceIntegrityStatus?> check() async {
    if (kIsWeb) return null;
    try {
      final raw = await _channel
          .invokeMapMethod<String, dynamic>('getSecurityIntegrity');
      if (raw == null) return null;
      return DeviceIntegrityStatus(
        isRooted: raw['isRooted'] == true,
        isDebuggerAttached: raw['isDebuggerAttached'] == true,
        isDebuggable: raw['isDebuggable'] == true,
        isEmulator: raw['isEmulator'] == true,
        installerPackage: (raw['installerPackage'] as String?) ?? 'unknown',
        fromPlayStore: raw['fromPlayStore'] == true,
        tapjackingProtected: raw['tapjackingProtected'] == true,
        screenCaptureBlocked: raw['screenCaptureBlocked'] == true,
      );
    } catch (_) {
      return null;
    }
  }
}
