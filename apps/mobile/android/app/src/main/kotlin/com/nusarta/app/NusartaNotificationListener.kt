package com.nusarta.app

import android.app.Notification
import android.content.Context
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONArray
import org.json.JSONObject

/**
 * Read-only Android NotificationListenerService that captures transaction alerts
 * strictly from whitelisted Indonesian bank & e-wallet packages.
 * Never reads chats, SMS, or OTP codes, and never requires bank credentials.
 */
class NusartaNotificationListener : NotificationListenerService() {
    companion object {
        const val PREFS_NAME = "nusarta_bank_notif_queue"
        const val KEY_QUEUE = "pending_items"
        private const val MAX_ITEMS = 50

        val BANK_PACKAGES: Map<String, String> = mapOf(
            "com.bca" to "BCA",
            "com.bca.mybca.omni.android" to "myBCA",
            "id.bmri.livin" to "Mandiri",
            "id.co.bri.brimo" to "BRI",
            "src.com.bni" to "BNI",
            "id.bni.wondr" to "BNI",
            "com.bsm.activity2" to "BSI",
            "id.co.bankbkemobile.digitalbank" to "SeaBank",
            "com.jago.digitalBanking" to "Bank Jago",
            "com.cimbniaga.octo" to "CIMB Niaga",
            "com.gojek.app" to "GoPay",
            "com.gojek.gopay" to "GoPay",
            "ovo.id" to "OVO",
            "id.dana" to "DANA",
            "com.shopee.id" to "ShopeePay",
            "com.telkom.mwallet" to "LinkAja",
        )

        private val OTP_PATTERN = Regex(
            "(?i)\\b(otp|kode verifikasi|verification code|rahasia|jangan berikan)\\b",
        )
        private val MONEY_PATTERN = Regex("(?i)(rp\\.?|idr)\\s*[0-9][0-9.,]+")

        fun popQueueJson(context: Context): String {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val current = prefs.getString(KEY_QUEUE, "[]") ?: "[]"
            prefs.edit().putString(KEY_QUEUE, "[]").apply()
            return current
        }
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        val pkg = sbn?.packageName ?: return
        val institution = BANK_PACKAGES[pkg] ?: return
        val extras = sbn.notification?.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
        val text = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()?.trim()
            ?.takeIf { it.isNotEmpty() }
            ?: extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim().orEmpty()
        val combined = "$title $text".trim()
        if (combined.isEmpty()) return
        if (OTP_PATTERN.containsMatchIn(combined)) return
        if (!MONEY_PATTERN.containsMatchIn(combined)) return

        val prefs = applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val arr = try {
            JSONArray(prefs.getString(KEY_QUEUE, "[]") ?: "[]")
        } catch (_: Exception) {
            JSONArray()
        }
        val item = JSONObject().apply {
            put("packageName", pkg)
            put("institution", institution)
            put("title", title)
            put("text", text)
            put("postedAt", sbn.postTime)
        }
        arr.put(item)
        val trimmed = JSONArray()
        val start = maxOf(0, arr.length() - MAX_ITEMS)
        for (i in start until arr.length()) {
            trimmed.put(arr.get(i))
        }
        prefs.edit().putString(KEY_QUEUE, trimmed.toString()).apply()
    }
}
