package com.example.data.backup

import com.example.model.AccentPalette
import com.example.model.FinanceTransaction
import com.example.model.HeroCardStyle
import com.example.model.ParsedDraftTransaction
import com.example.model.RecurringFrequency
import com.example.model.RecurringRule
import com.example.model.SavingsGoal
import com.example.model.ThemeMode
import com.example.model.TransactionCategory
import com.example.model.TransactionSource
import com.example.model.TransactionType
import com.example.model.UserPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import java.util.UUID
import kotlin.math.abs
import kotlin.math.roundToLong

data class UnifiedBackupPayload(
    val schemaVersion: Int,
    val exportedAt: String,
    val transactions: List<FinanceTransaction>,
    val budgets: Map<TransactionCategory, Double>,
    val recurringRules: List<RecurringRule>,
    val savingsGoals: List<SavingsGoal>,
    val preferences: UserPreferences?,
    val monthlyAiGoals: Map<String, String> = emptyMap(),
)

object UnifiedBackupCodec {
    const val SCHEMA_VERSION = 2

    fun exportJson(
        transactions: List<FinanceTransaction>,
        budgets: Map<TransactionCategory, Double>,
        recurringRules: List<RecurringRule>,
        savingsGoals: List<SavingsGoal>,
        preferences: UserPreferences,
        monthlyAiGoals: Map<String, String> = emptyMap(),
    ): String {
        val root = JSONObject()
        root.put("app", "Smart Money")
        root.put("schemaVersion", SCHEMA_VERSION)
        root.put("exportedAt", SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US).format(System.currentTimeMillis()))

        val txArr = JSONArray()
        transactions.filter { it.deletedAt == null }.forEach { tx ->
            txArr.put(
                JSONObject().apply {
                    put("syncId", tx.syncId)
                    put("title", tx.title)
                    put("amount", tx.amount)
                    put("type", tx.type.name)
                    put("category", tx.category.name)
                    put("note", tx.note)
                    put("timestamp", tx.timestamp)
                    put("isRecurring", tx.isRecurring || tx.source == TransactionSource.RECURRING)
                    put("source", tx.source.name)
                    if (!tx.recurringRuleId.isNullOrBlank()) put("recurringRuleId", tx.recurringRuleId)
                    put("wallet", tx.wallet.name)
                    put("updatedAt", tx.updatedAt)
                }
            )
        }
        root.put("transactions", txArr)

        val budgetsObj = JSONObject()
        budgets.forEach { (cat, limit) ->
            if (limit > 0.0) budgetsObj.put(cat.name, limit)
        }
        root.put("budgets", budgetsObj)

        val rulesArr = JSONArray()
        recurringRules.filter { it.deletedAt == null }.forEach { r ->
            rulesArr.put(
                JSONObject().apply {
                    put("syncId", r.syncId)
                    put("title", r.title)
                    put("amount", r.amount)
                    put("type", r.type.name)
                    put("category", r.category.name)
                    put("frequency", r.frequency.name)
                    put("dayOfMonth", r.dayOfMonth)
                    put("nextDueAt", r.nextDueAt)
                    put("autoCreate", r.autoCreate)
                    put("remindDaysBefore", r.remindDaysBefore)
                    put("active", r.active)
                    put("updatedAt", r.updatedAt)
                }
            )
        }
        root.put("recurringRules", rulesArr)

        val goalsArr = JSONArray()
        savingsGoals.filter { it.deletedAt == null }.forEach { g ->
            goalsArr.put(
                JSONObject().apply {
                    put("syncId", g.syncId)
                    put("title", g.title)
                    put("targetAmount", g.targetAmount)
                    put("currentAmount", g.currentAmount)
                    if (g.targetDate != null) put("targetDate", g.targetDate)
                    put("accentKey", g.accentKey)
                    put("updatedAt", g.updatedAt)
                }
            )
        }
        root.put("savingsGoals", goalsArr)

        root.put(
            "preferences",
            JSONObject().apply {
                put("monthlyBudget", preferences.monthlyBudget)
                put("currency", preferences.currency)
                put("themeMode", preferences.themeMode.name)
                put("accentPalette", preferences.accentPalette.name)
                if (!preferences.customAccentHex.isNullOrBlank()) put("customAccentHex", preferences.customAccentHex)
                put("heroCardStyle", preferences.heroCardStyle.name)
                put("liquidGlassEnabled", preferences.liquidGlassEnabled)
                put("glassIntensity", preferences.glassIntensity.toDouble())
            }
        )

        if (monthlyAiGoals.isNotEmpty()) {
            val mgObj = JSONObject()
            monthlyAiGoals.forEach { (monthKey, goal) ->
                val clean = goal.trim()
                if (clean.isNotEmpty()) mgObj.put(monthKey, clean.take(300))
            }
            root.put("monthlyAiGoals", mgObj)
        }
        return root.toString(2)
    }

    fun parseJson(jsonText: String): UnifiedBackupPayload {
        val root = JSONObject(jsonText)
        val version = root.optInt("schemaVersion", 1)
        val txList = mutableListOf<FinanceTransaction>()
        val txArr = root.optJSONArray("transactions")
        if (txArr != null) {
            for (i in 0 until txArr.length()) {
                val o = txArr.optJSONObject(i) ?: continue
                val rawType = o.optString("type", "EXPENSE").uppercase(Locale.ROOT)
                val type = if (rawType == "INCOME") TransactionType.INCOME else TransactionType.EXPENSE
                val catName = o.optString("category", "").uppercase(Locale.ROOT)
                val ts = o.optLong("timestamp", System.currentTimeMillis())
                txList += FinanceTransaction(
                    id = 0,
                    syncId = o.optString("syncId", "").ifBlank { UUID.randomUUID().toString() },
                    title = o.optString("title", "Tranzacție").ifBlank { "Tranzacție" },
                    amount = o.optDouble("amount", 0.0).coerceAtLeast(0.01),
                    type = type,
                    category = TransactionCategory.fromName(catName, type),
                    note = o.optString("note", ""),
                    timestamp = ts,
                    isRecurring = o.optBoolean("isRecurring", false),
                    source = TransactionSource.fromName(o.optString("source", "MANUAL").uppercase(Locale.ROOT)),
                    recurringRuleId = o.optString("recurringRuleId", "").ifBlank { null },
                    updatedAt = o.optLong("updatedAt", ts),
                    deletedAt = if (o.has("deletedAt") && !o.isNull("deletedAt")) o.optLong("deletedAt") else null,
                    wallet = com.example.model.WalletType.fromName(o.optString("wallet", "MAIN").uppercase(Locale.ROOT)),
                )
            }
        }

        val budgets = mutableMapOf<TransactionCategory, Double>()
        val bObj = root.optJSONObject("budgets")
        if (bObj != null) {
            val keys = bObj.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                val cat = TransactionCategory.entries.firstOrNull { it.name.equals(k, ignoreCase = true) } ?: continue
                val limit = bObj.optDouble(k, 0.0)
                if (limit > 0.0) budgets[cat] = limit
            }
        }

        val rules = mutableListOf<RecurringRule>()
        val rulesArr = root.optJSONArray("recurringRules")
        if (rulesArr != null) {
            for (i in 0 until rulesArr.length()) {
                val o = rulesArr.optJSONObject(i) ?: continue
                val type = if (o.optString("type", "EXPENSE").equals("INCOME", ignoreCase = true)) {
                    TransactionType.INCOME
                } else TransactionType.EXPENSE
                rules += RecurringRule(
                    syncId = o.optString("syncId", "").ifBlank { UUID.randomUUID().toString() },
                    title = o.optString("title", "Abonament").ifBlank { "Abonament" },
                    amount = o.optDouble("amount", 0.01).coerceAtLeast(0.01),
                    type = type,
                    category = TransactionCategory.fromName(o.optString("category", "").uppercase(Locale.ROOT), type),
                    frequency = RecurringFrequency.fromName(o.optString("frequency", "MONTHLY").uppercase(Locale.ROOT)),
                    dayOfMonth = o.optInt("dayOfMonth", 1).coerceIn(1, 31),
                    nextDueAt = o.optLong("nextDueAt", System.currentTimeMillis()),
                    autoCreate = o.optBoolean("autoCreate", true),
                    remindDaysBefore = o.optInt("remindDaysBefore", 2).coerceIn(0, 30),
                    active = o.optBoolean("active", true),
                    updatedAt = o.optLong("updatedAt", System.currentTimeMillis()),
                    deletedAt = if (o.has("deletedAt") && !o.isNull("deletedAt")) o.optLong("deletedAt") else null,
                )
            }
        }

        val goals = mutableListOf<SavingsGoal>()
        val goalsArr = root.optJSONArray("savingsGoals")
        if (goalsArr != null) {
            for (i in 0 until goalsArr.length()) {
                val o = goalsArr.optJSONObject(i) ?: continue
                goals += SavingsGoal(
                    syncId = o.optString("syncId", "").ifBlank { UUID.randomUUID().toString() },
                    title = o.optString("title", "Obiectiv").ifBlank { "Obiectiv" },
                    targetAmount = o.optDouble("targetAmount", 100.0).coerceAtLeast(0.01),
                    currentAmount = o.optDouble("currentAmount", 0.0).coerceAtLeast(0.0),
                    targetDate = if (o.has("targetDate") && !o.isNull("targetDate")) o.optLong("targetDate") else null,
                    accentKey = o.optString("accentKey", "EMERALD").ifBlank { "EMERALD" },
                    updatedAt = o.optLong("updatedAt", System.currentTimeMillis()),
                    deletedAt = if (o.has("deletedAt") && !o.isNull("deletedAt")) o.optLong("deletedAt") else null,
                )
            }
        }

        val pObj = root.optJSONObject("preferences")
        val prefs = pObj?.let {
            UserPreferences(
                monthlyBudget = it.optDouble("monthlyBudget", 4000.0).coerceAtLeast(100.0),
                currency = it.optString("currency", "RON").ifBlank { "RON" },
                themeMode = ThemeMode.fromName(it.optString("themeMode", "DARK").uppercase(Locale.ROOT)),
                accentPalette = AccentPalette.fromName(it.optString("accentPalette", "EMERALD").uppercase(Locale.ROOT)),
                customAccentHex = it.optString("customAccentHex", "").ifBlank { null },
                heroCardStyle = HeroCardStyle.fromName(it.optString("heroCardStyle", "EMERALD").uppercase(Locale.ROOT)),
                liquidGlassEnabled = it.optBoolean("liquidGlassEnabled", true),
                glassIntensity = it.optDouble("glassIntensity", 0.65).toFloat().coerceIn(0.2f, 1.0f),
            )
        }

        val monthlyAiGoals = mutableMapOf<String, String>()
        val mgObj = root.optJSONObject("monthlyAiGoals")
        if (mgObj != null) {
            val keys = mgObj.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                val v = mgObj.optString(k, "").trim()
                if (k.matches(Regex("^\\d{4}-\\d{2}$")) && v.isNotEmpty()) {
                    monthlyAiGoals[k] = v.take(300)
                }
            }
        }

        return UnifiedBackupPayload(
            schemaVersion = version,
            exportedAt = root.optString("exportedAt", ""),
            transactions = txList,
            budgets = budgets,
            recurringRules = rules,
            savingsGoals = goals,
            preferences = prefs,
            monthlyAiGoals = monthlyAiGoals,
        )
    }

    fun fingerprint(title: String, amount: Double, timestamp: Long): String {
        val cal = Calendar.getInstance().apply { timeInMillis = timestamp }
        val dayKey = "${cal.get(Calendar.YEAR)}-${cal.get(Calendar.MONTH) + 1}-${cal.get(Calendar.DAY_OF_MONTH)}"
        val normTitle = title.trim().lowercase(Locale.ROOT).replace(Regex("\\s+"), " ").take(40)
        val cents = (abs(amount) * 100.0).roundToLong()
        return "$dayKey|$cents|$normTitle"
    }

    fun parseCsvBankStatement(
        csvText: String,
        existingTransactions: List<FinanceTransaction>,
    ): List<ParsedDraftTransaction> {
        val lines = csvText.lines().map { it.trim() }.filter { it.isNotEmpty() }
        if (lines.size < 2) return emptyList()

        val delimiter = if (lines.first().count { it == ';' } > lines.first().count { it == ',' }) ';' else ','
        val headers = splitCsvLine(lines.first(), delimiter).map { it.lowercase(Locale.ROOT).trim() }

        val dateIdx = headers.indexOfFirst { it.contains("date") || it.contains("data") }.takeIf { it >= 0 } ?: 0
        val descIdx = headers.indexOfFirst {
            it.contains("description") || it.contains("descriere") || it.contains("merchant") ||
                it.contains("detalii") || it.contains("beneficiar") || it.contains("title")
        }.takeIf { it >= 0 } ?: 1
        val amountIdx = headers.indexOfFirst {
            it.contains("amount") || it.contains("suma") || it.contains("valoare") || it.contains("debit")
        }.takeIf { it >= 0 } ?: 2

        val existingFingerprints = existingTransactions
            .map { fingerprint(it.title, it.amount, it.timestamp) }
            .toSet()

        val results = mutableListOf<ParsedDraftTransaction>()
        for (line in lines.drop(1).take(250)) {
            val cols = splitCsvLine(line, delimiter)
            if (cols.size <= maxOf(dateIdx, descIdx, amountIdx)) continue
            val rawAmount = parseFlexibleAmount(cols[amountIdx]) ?: continue
            if (abs(rawAmount) < 0.01) continue

            val type = if (rawAmount < 0) TransactionType.EXPENSE else TransactionType.INCOME
            val amount = abs(rawAmount)
            val title = cols[descIdx].trim().ifBlank { "Import bancar" }.take(120)
            val timestamp = parseFlexibleDate(cols[dateIdx].trim()) ?: System.currentTimeMillis()
            val fp = fingerprint(title, amount, timestamp)
            val isDup = existingFingerprints.contains(fp)

            results += ParsedDraftTransaction(
                title = title,
                amount = amount,
                type = type,
                category = guessCategory(title, type),
                note = "Importat din extras CSV",
                timestamp = timestamp,
                source = TransactionSource.CSV,
                selected = !isDup,
                isDuplicate = isDup,
            )
        }
        return results
    }

    private fun splitCsvLine(line: String, delimiter: Char): List<String> {
        val out = mutableListOf<String>()
        val sb = StringBuilder()
        var inQuotes = false
        for (ch in line) {
            when {
                ch == '"' -> inQuotes = !inQuotes
                ch == delimiter && !inQuotes -> {
                    out += sb.toString()
                    sb.clear()
                }
                else -> sb.append(ch)
            }
        }
        out += sb.toString()
        return out
    }

    private fun parseFlexibleAmount(raw: String): Double? {
        val cleaned = raw.replace(Regex("[^0-9,.-]"), "")
        if (cleaned.isBlank()) return null
        val normalized = when {
            cleaned.contains(',') && cleaned.contains('.') -> {
                if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
                    cleaned.replace(".", "").replace(',', '.')
                } else {
                    cleaned.replace(",", "")
                }
            }
            cleaned.contains(',') -> cleaned.replace(',', '.')
            else -> cleaned
        }
        return normalized.toDoubleOrNull()
    }

    private fun parseFlexibleDate(raw: String): Long? {
        val formats = listOf(
            "yyyy-MM-dd HH:mm:ss",
            "yyyy-MM-dd",
            "dd.MM.yyyy",
            "dd/MM/yyyy",
            "dd-MM-yyyy",
            "MM/dd/yyyy",
        )
        for (fmt in formats) {
            try {
                val parsed = SimpleDateFormat(fmt, Locale.US).apply { isLenient = false }.parse(raw.take(fmt.length))
                if (parsed != null) return parsed.time
            } catch (_: Exception) {
            }
        }
        return null
    }

    fun guessCategory(title: String, type: TransactionType): TransactionCategory {
        if (type == TransactionType.INCOME) {
            val l = title.lowercase(Locale.ROOT)
            return when {
                l.contains("salariu") || l.contains("salary") -> TransactionCategory.SALARY
                l.contains("freelance") || l.contains("upwork") || l.contains("factur") -> TransactionCategory.FREELANCE
                l.contains("dividend") || l.contains("dobanda") || l.contains("invest") -> TransactionCategory.INVESTMENT
                l.contains("cadou") || l.contains("bonus") -> TransactionCategory.GIFT
                else -> TransactionCategory.OTHER_INCOME
            }
        }
        val l = title.lowercase(Locale.ROOT)
        return when {
            listOf("mega", "lidl", "kaufland", "carrefour", "auchan", "cafe", "starbucks", "glovo", "bolt food", "restaurant", "pizza", "tazz").any { it in l } -> TransactionCategory.FOOD
            listOf("uber", "bolt", "omv", "petrom", "rompetrol", "mol", "metro", "stb", "cfr", "parcare", "benzin").any { it in l } -> TransactionCategory.TRANSPORT
            listOf("chirie", "enel", "engie", "digi", "orange", "vodafone", "apa nova", "utilitati", "intretinere").any { it in l } -> TransactionCategory.HOUSING
            listOf("farmac", "catena", "sensiblu", "drmax", "regina maria", "medlife", "clinic", "dent").any { it in l } -> TransactionCategory.HEALTH
            listOf("netflix", "spotify", "youtube", "cinema", "steam", "playstation", "hbo", "disney").any { it in l } -> TransactionCategory.ENTERTAINMENT
            listOf("emag", "zara", "h&m", "ikea", "dedeman", "altex", "fashion", "amazon").any { it in l } -> TransactionCategory.SHOPPING
            listOf("udemy", "coursera", "carturesti", "carte", "curs", "scoala").any { it in l } -> TransactionCategory.EDUCATION
            else -> TransactionCategory.OTHER_EXPENSE
        }
    }
}
