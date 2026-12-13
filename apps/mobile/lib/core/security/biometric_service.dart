import 'package:local_auth/local_auth.dart';
import 'auto_lock_service.dart';
import 'pin_service.dart';
import 'secure_store.dart';

class BiometricCapability {
  const BiometricCapability({
    this.supported = false,
    this.canCheck = false,
    this.types = const [],
  });

  final bool supported;
  final bool canCheck;
  final List<BiometricType> types;

  bool get available => supported && (canCheck || types.isNotEmpty);
  bool get fingerprint =>
      types.contains(BiometricType.fingerprint) ||
      types.contains(BiometricType.strong);
  bool get face =>
      types.contains(BiometricType.face) || types.contains(BiometricType.weak);
  bool get generic => available && !fingerprint && !face;

  String get displayLabel {
    if (face && fingerprint) return 'Wajah & Sidik Jari';
    if (face) return 'Pengenalan Wajah';
    if (fingerprint) return 'Sidik Jari / Biometrik';
    return 'Wajah / Sidik Jari';
  }
}

class BiometricService {
  BiometricService._();
  static final LocalAuthentication _auth = LocalAuthentication();
  static bool _authenticating = false;
  static bool get authenticating => _authenticating;

  static Future<BiometricCapability> capability() async {
    try {
      return BiometricCapability(
        supported: await _auth.isDeviceSupported(),
        canCheck: await _auth.canCheckBiometrics,
        types: await _auth.getAvailableBiometrics(),
      );
    } catch (_) {
      return const BiometricCapability();
    }
  }

  static Future<bool> isSupported() async => (await capability()).supported;
  static Future<bool> canAuthenticate() async => (await capability()).available;
  static Future<bool> get isEnabled => AppSecureStore.isBiometricEnabled;

  /// Uses `sensitiveTransaction: false` so Android Class 2 Face Unlock
  /// (Samsung, Xiaomi, Oppo, Vivo, Realme) works alongside Fingerprint.
  static Future<bool> _authenticate({
    String reason = 'Gunakan wajah atau sidik jari untuk membuka NUSARTA',
    bool requirePinSet = true,
  }) async {
    if (_authenticating) return false;
    if (requirePinSet && !await PinService.isSet) return false;
    if (!await canAuthenticate()) return false;
    _authenticating = true;
    try {
      return await _auth.authenticate(
        localizedReason: reason,
        options: const AuthenticationOptions(
          stickyAuth: true,
          biometricOnly: true,
          sensitiveTransaction: false,
        ),
      );
    } catch (_) {
      return false;
    } finally {
      _authenticating = false;
    }
  }

  static Future<bool> unlock() async {
    if (!await isEnabled) return false;
    final ok = await _authenticate();
    if (ok) await AutoLockService.recordActivity();
    return ok;
  }

  static Future<bool> authenticateForLogin() async {
    final ok = await _authenticate(
      reason: 'Verifikasi wajah atau sidik jari untuk masuk ke NUSARTA',
      requirePinSet: false,
    );
    if (ok) await AutoLockService.recordActivity();
    return ok;
  }

  static Future<bool> enable() async {
    if (!await _authenticate(
      reason: 'Aktifkan buka kunci wajah & sidik jari untuk NUSARTA',
    )) {
      return false;
    }
    await setEnabled(true);
    return true;
  }

  static Future<void> setEnabled(bool value) =>
      AppSecureStore.setBiometricEnabled(value);
}
