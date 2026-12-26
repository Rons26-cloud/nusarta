/// Keys for Keystore/Keychain-backed storage.
class SecureKeys {
  SecureKeys._();

  static const String pinHash = 'nusarta.pin_hash';
  static const String pinSalt = 'nusarta.pin_salt';
  static const String pinIterations = 'nusarta.pin_iterations';
  static const String biometricEnabled = 'nusarta.biometric_enabled';
  static const String autoLockMinutes = 'nusarta.auto_lock_minutes';
  static const String lastUnlockAt = 'nusarta.last_unlock_at';
  static const String pinFailedAttempts = 'nusarta.pin_failed_attempts';
  static const String pinLockedUntil = 'nusarta.pin_locked_until';
  static const String onboarded = 'nusarta.onboarded';
  static const String hideBalance = 'nusarta.hide_balance';
  static const String session = 'nusarta.session';
  static const String deviceId = 'nusarta.device_id';
  static const String themeMode = 'nusarta.theme_mode';
  static const String updateCheckedAt = 'nusarta.update_checked_at';
  static const String updateDismissedVersion =
      'nusarta.update_dismissed_version';
  static const String notifAutoInputEnabled = 'nusarta.notif_auto_input';
  static const String notifPermissionPrompted = 'nusarta.notif_prompted';
  static const String notifDefaultAccountId = 'nusarta.notif_default_account';
  static const String notifRecentAutoLog = 'nusarta.notif_recent_log';
  static const String localeLanguage = 'nusarta.locale_language';
  static const String localeCountry = 'nusarta.locale_country';
  static const String localeCurrency = 'nusarta.locale_currency';
  static const String activeWorkspaceId = 'nusarta.active_workspace_id';
  static const String offlineTxQueue = 'nusarta.offline_tx_queue_v1';
  static const String offlineSyncedKeys = 'nusarta.offline_synced_keys_v1';
}
