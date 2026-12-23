package com.example.data.local

import android.content.Context
import org.json.JSONObject

/**
 * Lightweight local store for per-month AI objectives (keyed by "YYYY-MM"),
 * keeping the Room schema and Firestore rules untouched while remaining
 * exportable/importable via Unified Backup v2.
 */
class MonthlyGoalStore(context: Context) {

    private val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun getAll(): Map<String, String> {
        val raw = prefs.getString(KEY_GOALS_JSON, null) ?: return emptyMap()
        return try {
            val obj = JSONObject(raw)
            buildMap {
                val keys = obj.keys()
                while (keys.hasNext()) {
                    val key = keys.next()
                    val value = obj.optString(key, "").trim()
                    if (MONTH_KEY_REGEX.matches(key) && value.isNotEmpty()) {
                        put(key, value.take(MAX_GOAL_LENGTH))
                    }
                }
            }
        } catch (_: Exception) {
            emptyMap()
        }
    }

    fun setGoal(monthKey: String, goal: String): Map<String, String> {
        val current = getAll().toMutableMap()
        val trimmed = goal.trim().take(MAX_GOAL_LENGTH)
        if (MONTH_KEY_REGEX.matches(monthKey)) {
            if (trimmed.isEmpty()) current.remove(monthKey) else current[monthKey] = trimmed
            persist(current)
        }
        return current
    }

    fun mergeOrReplace(incoming: Map<String, String>, replaceExisting: Boolean): Map<String, String> {
        val target = if (replaceExisting) mutableMapOf() else getAll().toMutableMap()
        incoming.forEach { (k, v) ->
            val trimmed = v.trim().take(MAX_GOAL_LENGTH)
            if (MONTH_KEY_REGEX.matches(k) && trimmed.isNotEmpty()) {
                target[k] = trimmed
            }
        }
        persist(target)
        return target
    }

    fun clearAll() {
        prefs.edit().remove(KEY_GOALS_JSON).apply()
    }

    private fun persist(map: Map<String, String>) {
        val obj = JSONObject()
        map.forEach { (k, v) -> obj.put(k, v) }
        prefs.edit().putString(KEY_GOALS_JSON, obj.toString()).apply()
    }

    companion object {
        private const val PREFS_NAME = "sm_monthly_ai_goals"
        private const val KEY_GOALS_JSON = "goals_json"
        private const val MAX_GOAL_LENGTH = 300
        private val MONTH_KEY_REGEX = Regex("^\\d{4}-\\d{2}$")
    }
}
