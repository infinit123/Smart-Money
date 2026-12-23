package com.example.util

import java.text.DecimalFormat
import java.text.DecimalFormatSymbols
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

private val romanianLocale = Locale("ro", "RO")

private val romanianMonths = listOf(
    "Ianuarie", "Februarie", "Martie", "Aprilie", "Mai", "Iunie",
    "Iulie", "August", "Septembrie", "Octombrie", "Noiembrie", "Decembrie",
)

private val romanianShortMonths = listOf(
    "Ian", "Feb", "Mar", "Apr", "Mai", "Iun",
    "Iul", "Aug", "Sep", "Oct", "Nov", "Dec",
)

fun formatAmount(amount: Double, currency: String = "RON"): String {
    val symbols = DecimalFormatSymbols(romanianLocale).apply {
        groupingSeparator = '.'
        decimalSeparator = ','
    }
    val formatter = DecimalFormat("#,##0.##", symbols)
    return "${formatter.format(amount)} $currency"
}

fun formatCompactAmount(amount: Double): String {
    val symbols = DecimalFormatSymbols(romanianLocale).apply {
        groupingSeparator = '.'
        decimalSeparator = ','
    }
    return when {
        kotlin.math.abs(amount) >= 1000 -> "${DecimalFormat("#,##0.#", symbols).format(amount / 1000.0)}k"
        else -> DecimalFormat("#,##0", symbols).format(amount)
    }
}

fun monthYearLabel(year: Int, monthIndex: Int): String {
    val safeMonth = monthIndex.coerceIn(0, 11)
    return "${romanianMonths[safeMonth]} $year"
}

fun shortMonthLabel(monthIndex: Int): String {
    return romanianShortMonths[monthIndex.coerceIn(0, 11)]
}

fun formatDateHeader(timestamp: Long): String {
    val today = Calendar.getInstance()
    val target = Calendar.getInstance().apply { timeInMillis = timestamp }

    if (today.get(Calendar.YEAR) == target.get(Calendar.YEAR) &&
        today.get(Calendar.DAY_OF_YEAR) == target.get(Calendar.DAY_OF_YEAR)
    ) {
        return "Astăzi"
    }

    val yesterday = Calendar.getInstance().apply { add(Calendar.DAY_OF_YEAR, -1) }
    if (yesterday.get(Calendar.YEAR) == target.get(Calendar.YEAR) &&
        yesterday.get(Calendar.DAY_OF_YEAR) == target.get(Calendar.DAY_OF_YEAR)
    ) {
        return "Ieri"
    }

    val sdf = SimpleDateFormat("d MMM yyyy", romanianLocale)
    return sdf.format(Date(timestamp))
}

fun formatShortDate(timestamp: Long): String {
    val sdf = SimpleDateFormat("d MMM", romanianLocale)
    return sdf.format(Date(timestamp))
}

fun dayBucketKey(timestamp: Long): Long {
    val cal = Calendar.getInstance().apply {
        timeInMillis = timestamp
        set(Calendar.HOUR_OF_DAY, 0)
        set(Calendar.MINUTE, 0)
        set(Calendar.SECOND, 0)
        set(Calendar.MILLISECOND, 0)
    }
    return cal.timeInMillis
}

fun isInMonth(timestamp: Long, year: Int, monthIndex: Int): Boolean {
    val cal = Calendar.getInstance().apply { timeInMillis = timestamp }
    return cal.get(Calendar.YEAR) == year && cal.get(Calendar.MONTH) == monthIndex
}

fun defaultTimestampForMonth(year: Int, monthIndex: Int): Long {
    val now = Calendar.getInstance()
    return if (now.get(Calendar.YEAR) == year && now.get(Calendar.MONTH) == monthIndex) {
        now.timeInMillis
    } else {
        Calendar.getInstance().apply {
            set(Calendar.YEAR, year)
            set(Calendar.MONTH, monthIndex)
            set(Calendar.DAY_OF_MONTH, 15)
            set(Calendar.HOUR_OF_DAY, 12)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }.timeInMillis
    }
}
