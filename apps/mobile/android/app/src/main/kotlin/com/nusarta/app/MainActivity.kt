package com.nusarta.app

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.WindowManager
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import io.flutter.embedding.android.FlutterFragmentActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterFragmentActivity() {
    companion object {
        private const val NOTIF_CHANNEL = "com.nusarta.app/bank_notifications"
        private const val REQ_POST_NOTIFICATIONS = 4012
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
        val channel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, NOTIF_CHANNEL)
        notifChannel = channel
        channel.setMethodCallHandler { call, result ->
            when (call.method) {
                "isNativeSupported" -> result.success(true)
                "isNotificationAccessGranted" -> {
                    val enabled = Settings.Secure.getString(
                        contentResolver,
                        "enabled_notification_listeners",
                    ).orEmpty()
                    result.success(enabled.contains(packageName))
                }
                "requestDeviceNotificationPermission" -> {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                        val granted = ContextCompat.checkSelfPermission(
                            this,
                            Manifest.permission.POST_NOTIFICATIONS,
                        ) == PackageManager.PERMISSION_GRANTED
                        if (!granted) {
                            ActivityCompat.requestPermissions(
                                this,
                                arrayOf(Manifest.permission.POST_NOTIFICATIONS),
                                REQ_POST_NOTIFICATIONS,
                            )
                        }
                        result.success(granted)
                    } else {
                        result.success(true)
                    }
                }
                "openNotificationAccessSettings" -> {
                    val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    startActivity(intent)
                    result.success(true)
                }
                "popPendingNotifications" -> {
                    result.success(NusartaNotificationListener.popQueueJson(applicationContext))
                }
                else -> result.notImplemented()
            }
        }
        NusartaNotificationListener.onNewNotification = { itemJson ->
            runOnUiThread {
                try {
                    notifChannel?.invokeMethod("onBankNotification", itemJson)
                } catch (_: Exception) {
                    // Queue remains persisted in SharedPreferences for next resume.
                }
            }
        }
    }

    override fun onDestroy() {
        NusartaNotificationListener.onNewNotification = null
        notifChannel?.setMethodCallHandler(null)
        notifChannel = null
        super.onDestroy()
    }
}
