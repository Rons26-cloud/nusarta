package com.nusarta.app

import android.content.pm.ApplicationInfo
import android.os.Build
import android.os.Bundle
import android.os.Debug
import android.view.WindowManager
import io.flutter.embedding.android.FlutterFragmentActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.io.File

class MainActivity : FlutterFragmentActivity() {
    companion object {
        private const val NOTIF_CHANNEL = "com.nusarta.app/bank_notifications"
        private val ROOT_INDICATOR_PATHS = arrayOf(
            "/system/app/Superuser.apk",
            "/sbin/su",
            "/system/bin/su",
            "/system/xbin/su",
            "/data/local/xbin/su",
            "/data/local/bin/su",
            "/system/sd/xbin/su",
            "/system/bin/failsafe/su",
            "/data/local/su",
            "/su/bin/su",
            "/sbin/.magisk",
            "/data/adb/magisk",
            "/data/adb/ksu",
        )
    }

    private var notifChannel: MethodChannel? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // 1. Block screenshots, screen recording, and Recent Apps preview leakage.
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        // 2. Anti-Tapjacking: discard touches when another app draws an overlay over NUSARTA.
        window.decorView.filterTouchesWhenObscured = true
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false)
        }
        // 3. Android 12+ system-level protection against overlay banking malware.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            window.setHideOverlayWindows(true)
            splashScreen.setOnExitAnimationListener { view -> view.remove() }
        }
    }

    private fun isDeviceRooted(): Boolean {
        val buildTags = Build.TAGS
        if (buildTags != null && buildTags.contains("test-keys")) return true
        return ROOT_INDICATOR_PATHS.any { path ->
            try {
                File(path).exists()
            } catch (_: SecurityException) {
                false
            }
        }
    }

    private fun isRunningOnEmulator(): Boolean {
        return Build.FINGERPRINT.startsWith("generic") ||
            Build.FINGERPRINT.startsWith("unknown") ||
            Build.MODEL.contains("google_sdk") ||
            Build.MODEL.contains("Emulator") ||
            Build.MODEL.contains("Android SDK built for x86") ||
            Build.MANUFACTURER.contains("Genymotion") ||
            (Build.BRAND.startsWith("generic") && Build.DEVICE.startsWith("generic")) ||
            Build.PRODUCT == "google_sdk"
    }

    private fun resolveInstallerPackage(): String {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                packageManager.getInstallSourceInfo(packageName).installingPackageName ?: "sideload"
            } else {
                @Suppress("DEPRECATION")
                packageManager.getInstallerPackageName(packageName) ?: "sideload"
            }
        } catch (_: Exception) {
            "unknown"
        }
    }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        // Keep method channel stubbed cleanly without NotificationListenerService
        // so Play Store & direct-download builds comply 100% with Google Play Protect.
        val channel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, NOTIF_CHANNEL)
        notifChannel = channel
        channel.setMethodCallHandler { call, result ->
            when (call.method) {
                "isNativeSupported" -> result.success(false)
                "isNotificationAccessGranted" -> result.success(false)
                "requestDeviceNotificationPermission" -> result.success(false)
                "openNotificationAccessSettings" -> result.success(false)
                "popPendingNotifications" -> result.success("[]")
                "getDeviceInfo" -> result.success(
                    mapOf(
                        "manufacturer" to (Build.MANUFACTURER ?: ""),
                        "model" to (Build.MODEL ?: ""),
                        "osVersion" to "Android ${Build.VERSION.RELEASE ?: ""}".trim(),
                    ),
                )
                "getSecurityIntegrity" -> {
                    val isDebuggable = (applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0
                    val isDebugger = Debug.isDebuggerConnected() || Debug.waitingForDebugger()
                    val isRooted = isDeviceRooted()
                    val isEmulator = isRunningOnEmulator()
                    val installer = resolveInstallerPackage()
                    result.success(
                        mapOf(
                            "isRooted" to isRooted,
                            "isDebuggerAttached" to isDebugger,
                            "isDebuggable" to isDebuggable,
                            "isEmulator" to isEmulator,
                            "installerPackage" to installer,
                            "fromPlayStore" to (installer == "com.android.vending"),
                            "tapjackingProtected" to true,
                            "screenCaptureBlocked" to true,
                        ),
                    )
                }
                else -> result.notImplemented()
            }
        }
    }

    override fun onDestroy() {
        notifChannel?.setMethodCallHandler(null)
        notifChannel = null
        super.onDestroy()
    }
}
