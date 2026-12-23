package com.example.util

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.example.R
import com.example.model.RecurringRule

object NotificationHelper {
    private const val CHANNEL_ID = "smart_money_reminders"

    fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = context.getSystemService(NotificationManager::class.java) ?: return
            if (manager.getNotificationChannel(CHANNEL_ID) == null) {
                val channel = NotificationChannel(
                    CHANNEL_ID,
                    "Plăți recurente & Alerte",
                    NotificationManager.IMPORTANCE_DEFAULT,
                ).apply {
                    description = "Notificări pentru abonamente și facturi cu scadență apropiată."
                }
                manager.createNotificationChannel(channel)
            }
        }
    }

    fun showUpcomingReminders(context: Context, rules: List<RecurringRule>, currency: String) {
        if (rules.isEmpty()) return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS,
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) return
        }
        ensureChannel(context)
        val manager = NotificationManagerCompat.from(context)
        rules.take(3).forEachIndexed { index, rule ->
            val daysLeft = ((rule.nextDueAt - System.currentTimeMillis()) / 86_400_000L).coerceAtLeast(0L)
            val whenText = when (daysLeft) {
                0L -> "scadent astăzi"
                1L -> "scadent mâine"
                else -> "scadent în $daysLeft zile"
            }
            val notification = NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle("Plată apropiată: ${rule.title}")
                .setContentText("${formatAmount(rule.amount, currency)} • $whenText")
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setAutoCancel(true)
                .build()
            manager.notify(4100 + index, notification)
        }
    }
}
