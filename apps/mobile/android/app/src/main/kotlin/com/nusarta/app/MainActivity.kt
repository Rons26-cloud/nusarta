package com.nusarta.app

import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import io.flutter.embedding.android.FlutterFragmentActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterFragmentActivity() {
    companion object {
        private const val NOTIF_CHANNEL = "com.nusarta.app/bank_notifications"
    }

    private var notifChannel: MethodChannel? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Prevent balances, transactions, and PIN screens from leaking in
        // Recent Apps previews or unauthorized screen captures.
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            splashScreen.setOnExitAnimationListener { view -> view.remove() }
        }
    }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        // Keep method channel stubbed cleanly without NotificationListenerService
        // so direct-download APK complies 100% with Google Play Protect.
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
