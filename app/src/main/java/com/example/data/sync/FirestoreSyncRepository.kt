package com.example.data.sync

import android.content.Context
import android.util.Log
import com.example.R
import com.example.model.AccentPalette
import com.example.model.FinanceTransaction
import com.example.model.HeroCardStyle
import com.example.model.RecurringFrequency
import com.example.model.RecurringRule
import com.example.model.SavingsGoal
import com.example.model.ThemeMode
import com.example.model.TransactionCategory
import com.example.model.TransactionSource
import com.example.model.TransactionType
import com.example.model.UserPreferences
import com.google.firebase.Firebase
import com.google.firebase.auth.auth
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.tasks.await
import org.json.JSONArray
import org.json.JSONObject

enum class OperationType(val value: String) {
    CREATE("create"),
    UPDATE("update"),
    DELETE("delete"),
    LIST("list"),
    GET("get"),
    WRITE("write"),
}

fun handleFirestoreError(exception: Throwable, operationType: OperationType, path: String?): String {
    val causes = generateSequence(exception) { it.cause }
    val rootError = causes.firstOrNull { it is FirebaseFirestoreException }
        ?: causes.firstOrNull { it !is CancellationException }
        ?: exception

    val auth = Firebase.auth
    val currentUser = auth.currentUser

    val providerInfoList = currentUser?.providerData?.map { provider ->
        JSONObject().apply {
            put("providerId", provider.providerId)
            put("email", provider.email)
        }
    } ?: emptyList()

    val authInfoJson = JSONObject().apply {
        put("userId", currentUser?.uid)
        put("email", currentUser?.email)
        put("emailVerified", currentUser?.isEmailVerified)
        put("tenantId", currentUser?.tenantId)
        put("providerInfo", JSONArray(providerInfoList))
    }

    val errorInfoJson = JSONObject().apply {
        put("error", rootError.message ?: rootError.toString())
        put("operationType", operationType.value)
        put("path", path)
        put("authInfo", authInfoJson)
    }

    val jsonString = errorInfoJson.toString()
    Log.e("FirestoreError", "Firestore Error: $jsonString")
    return jsonString
}

data class SyncBundle(
    val transactions: List<FinanceTransaction>,
    val categoryBudgets: Map<TransactionCategory, Double>,
    val recurringRules: List<RecurringRule>,
    val savingsGoals: List<SavingsGoal>,
    val preferences: UserPreferences?,
)

class FirestoreSyncRepository(private val db: FirebaseFirestore) {

    constructor(context: Context) : this(
        FirebaseFirestore.getInstance(
            context.applicationContext.getString(R.string.firestore_database_id)
        )
    )

    private val auth = Firebase.auth

    private fun requireUserId(): String {
        val uid = auth.currentUser?.uid
        if (uid.isNullOrBlank()) {
            throw IllegalStateException("Trebuie să fii conectat cu Google pentru sincronizare cloud.")
        }
        return uid
    }

    private fun sanitizeId(raw: String): String =
        raw.replace(Regex("[^a-zA-Z0-9_\\-]"), "-").take(128).ifBlank { "id-${System.currentTimeMillis()}" }

    suspend fun syncWithCloud(local: SyncBundle): Result<SyncBundle> {
        var activePath = "users"
        return try {
            val uid = requireUserId()
            val userRef = db.collection("users").document(uid)

            // 1. Transactions bidirectional merge (last-write-wins by updatedAt + soft delete)
            activePath = "users/$uid/transactions"
            val txCol = userRef.collection("transactions")
            val remoteTxSnap = txCol.get().await()
            val remoteTxMap = remoteTxSnap.documents.mapNotNull { doc ->
                val data = doc.getData(DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) ?: return@mapNotNull null
                val syncId = (data["syncId"] as? String).orEmpty().ifBlank { doc.id }
                val type = TransactionType.entries.firstOrNull { it.name == (data["type"] as? String) } ?: TransactionType.EXPENSE
                val updatedAtTs = data["updatedAt"] as? com.google.firebase.Timestamp
                syncId to FinanceTransaction(
                    id = 0,
                    syncId = syncId,
                    title = (data["title"] as? String).orEmpty().ifBlank { "Tranzacție" },
                    amount = (data["amount"] as? Number)?.toDouble()?.coerceAtLeast(0.01) ?: 0.01,
                    type = type,
                    category = TransactionCategory.fromName((data["category"] as? String).orEmpty(), type),
                    note = (data["note"] as? String).orEmpty(),
                    timestamp = (data["timestamp"] as? Number)?.toLong() ?: System.currentTimeMillis(),
                    isRecurring = (data["source"] as? String) == TransactionSource.RECURRING.name,
                    source = TransactionSource.fromName((data["source"] as? String).orEmpty()),
                    recurringRuleId = data["recurringRuleId"] as? String,
                    updatedAt = updatedAtTs?.toDate()?.time ?: (data["timestamp"] as? Number)?.toLong() ?: 0L,
                    deletedAt = (data["deletedAt"] as? Number)?.toLong(),
                    wallet = com.example.model.WalletType.fromName((data["wallet"] as? String).orEmpty()),
                )
            }.toMap()

            val localTxMap = local.transactions.associateBy { sanitizeId(it.syncId) }
            val mergedTx = mutableListOf<FinanceTransaction>()
            val allTxIds = (remoteTxMap.keys + localTxMap.keys).toSet()
            for (syncId in allTxIds) {
                val l = localTxMap[syncId]
                val r = remoteTxMap[syncId]
                when {
                    l != null && r == null -> {
                        if (l.amount > 0.0 && l.title.isNotBlank()) {
                            upsertTransactionDoc(uid, l.copy(syncId = syncId), existsRemotely = false)
                        }
                        mergedTx += l.copy(syncId = syncId)
                    }
                    l == null && r != null -> mergedTx += r
                    l != null && r != null -> {
                        if (l.updatedAt > r.updatedAt + 1000L) {
                            upsertTransactionDoc(uid, l.copy(syncId = syncId), existsRemotely = true)
                            mergedTx += l.copy(syncId = syncId)
                        } else {
                            mergedTx += r
                        }
                    }
                }
            }

            // 2. Category Budgets
            activePath = "users/$uid/categoryBudgets"
            val budgetCol = userRef.collection("categoryBudgets")
            val remoteBudgetsSnap = budgetCol.get().await()
            val remoteBudgets = remoteBudgetsSnap.documents.mapNotNull { doc ->
                val data = doc.getData(DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) ?: return@mapNotNull null
                val catName = (data["category"] as? String) ?: doc.id
                val cat = TransactionCategory.entries.firstOrNull { it.name == catName } ?: return@mapNotNull null
                cat to ((data["monthlyLimit"] as? Number)?.toDouble() ?: 0.0)
            }.toMap()

            val mergedBudgets = remoteBudgets.toMutableMap()
            local.categoryBudgets.forEach { (cat, limit) ->
                if (!mergedBudgets.containsKey(cat)) {
                    mergedBudgets[cat] = limit
                    val docRef = budgetCol.document(cat.name)
                    docRef.set(
                        mapOf(
                            "userId" to uid,
                            "category" to cat.name,
                            "monthlyLimit" to limit.coerceIn(0.0, 100_000_000.0),
                            "createdAt" to FieldValue.serverTimestamp(),
                            "updatedAt" to FieldValue.serverTimestamp(),
                        )
                    ).await()
                }
            }

            // 3. Recurring Rules
            activePath = "users/$uid/recurringRules"
            val ruleCol = userRef.collection("recurringRules")
            val remoteRuleSnap = ruleCol.get().await()
            val remoteRules = remoteRuleSnap.documents.mapNotNull { doc ->
                val data = doc.getData(DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) ?: return@mapNotNull null
                val syncId = (data["syncId"] as? String).orEmpty().ifBlank { doc.id }
                val type = TransactionType.entries.firstOrNull { it.name == (data["type"] as? String) } ?: TransactionType.EXPENSE
                val updatedAtTs = data["updatedAt"] as? com.google.firebase.Timestamp
                syncId to RecurringRule(
                    syncId = syncId,
                    title = (data["title"] as? String).orEmpty().ifBlank { "Abonament" },
                    amount = (data["amount"] as? Number)?.toDouble()?.coerceAtLeast(0.01) ?: 0.01,
                    type = type,
                    category = TransactionCategory.fromName((data["category"] as? String).orEmpty(), type),
                    frequency = RecurringFrequency.fromName((data["frequency"] as? String).orEmpty()),
                    dayOfMonth = ((data["dayOfMonth"] as? Number)?.toInt() ?: 1).coerceIn(1, 31),
                    nextDueAt = (data["nextDueAt"] as? Number)?.toLong() ?: System.currentTimeMillis(),
                    autoCreate = (data["autoCreate"] as? Boolean) ?: true,
                    remindDaysBefore = ((data["remindDaysBefore"] as? Number)?.toInt() ?: 2).coerceIn(0, 30),
                    active = (data["active"] as? Boolean) ?: true,
                    updatedAt = updatedAtTs?.toDate()?.time ?: 0L,
                    deletedAt = (data["deletedAt"] as? Number)?.toLong(),
                )
            }.toMap()

            val localRuleMap = local.recurringRules.associateBy { sanitizeId(it.syncId) }
            val mergedRules = mutableListOf<RecurringRule>()
            for (syncId in (remoteRules.keys + localRuleMap.keys)) {
                val l = localRuleMap[syncId]
                val r = remoteRules[syncId]
                when {
                    l != null && r == null -> {
                        upsertRecurringRuleDoc(uid, l.copy(syncId = syncId), existsRemotely = false)
                        mergedRules += l.copy(syncId = syncId)
                    }
                    l == null && r != null -> mergedRules += r
                    l != null && r != null -> {
                        if (l.updatedAt > r.updatedAt + 1000L) {
                            upsertRecurringRuleDoc(uid, l.copy(syncId = syncId), existsRemotely = true)
                            mergedRules += l.copy(syncId = syncId)
                        } else mergedRules += r
                    }
                }
            }

            // 4. Savings Goals
            activePath = "users/$uid/savingsGoals"
            val goalCol = userRef.collection("savingsGoals")
            val remoteGoalSnap = goalCol.get().await()
            val remoteGoals = remoteGoalSnap.documents.mapNotNull { doc ->
                val data = doc.getData(DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) ?: return@mapNotNull null
                val syncId = (data["syncId"] as? String).orEmpty().ifBlank { doc.id }
                val updatedAtTs = data["updatedAt"] as? com.google.firebase.Timestamp
                syncId to SavingsGoal(
                    syncId = syncId,
                    title = (data["title"] as? String).orEmpty().ifBlank { "Obiectiv" },
                    targetAmount = (data["targetAmount"] as? Number)?.toDouble()?.coerceAtLeast(0.01) ?: 100.0,
                    currentAmount = (data["currentAmount"] as? Number)?.toDouble()?.coerceAtLeast(0.0) ?: 0.0,
                    targetDate = (data["targetDate"] as? Number)?.toLong(),
                    accentKey = (data["accentKey"] as? String).orEmpty().ifBlank { "EMERALD" },
                    updatedAt = updatedAtTs?.toDate()?.time ?: 0L,
                    deletedAt = (data["deletedAt"] as? Number)?.toLong(),
                )
            }.toMap()

            val localGoalMap = local.savingsGoals.associateBy { sanitizeId(it.syncId) }
            val mergedGoals = mutableListOf<SavingsGoal>()
            for (syncId in (remoteGoals.keys + localGoalMap.keys)) {
                val l = localGoalMap[syncId]
                val r = remoteGoals[syncId]
                when {
                    l != null && r == null -> {
                        upsertSavingsGoalDoc(uid, l.copy(syncId = syncId), existsRemotely = false)
                        mergedGoals += l.copy(syncId = syncId)
                    }
                    l == null && r != null -> mergedGoals += r
                    l != null && r != null -> {
                        if (l.updatedAt > r.updatedAt + 1000L) {
                            upsertSavingsGoalDoc(uid, l.copy(syncId = syncId), existsRemotely = true)
                            mergedGoals += l.copy(syncId = syncId)
                        } else mergedGoals += r
                    }
                }
            }

            // 5. Preferences (docId = "preferences")
            activePath = "users/$uid/settings/preferences"
            val prefRef = userRef.collection("settings").document("preferences")
            val remotePrefSnap = prefRef.get().await()
            val mergedPrefs = if (remotePrefSnap.exists()) {
                val data = remotePrefSnap.getData(DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                if (data != null) {
                    UserPreferences(
                        monthlyBudget = (data["monthlyBudget"] as? Number)?.toDouble() ?: 4000.0,
                        currency = (data["currency"] as? String).orEmpty().ifBlank { "RON" },
                        themeMode = ThemeMode.fromName((data["themeMode"] as? String).orEmpty()),
                        accentPalette = AccentPalette.fromName((data["accentPalette"] as? String).orEmpty()),
                        customAccentHex = data["customAccentHex"] as? String,
                        heroCardStyle = HeroCardStyle.fromName((data["heroCardStyle"] as? String).orEmpty()),
                        liquidGlassEnabled = (data["liquidGlassEnabled"] as? Boolean) ?: true,
                        glassIntensity = ((data["glassIntensity"] as? Number)?.toFloat() ?: 0.65f).coerceIn(0.2f, 1.0f),
                    )
                } else local.preferences
            } else {
                local.preferences?.let { prefs ->
                    pushPreferences(prefs)
                }
                local.preferences
            }

            Result.success(
                SyncBundle(
                    transactions = mergedTx,
                    categoryBudgets = mergedBudgets,
                    recurringRules = mergedRules,
                    savingsGoals = mergedGoals,
                    preferences = mergedPrefs,
                )
            )
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.LIST, activePath)
            Result.failure(e)
        }
    }

    suspend fun pushTransaction(tx: FinanceTransaction): Result<Unit> {
        var docPath = "users/unauthenticated/transactions"
        return try {
            val uid = requireUserId()
            val id = sanitizeId(tx.syncId)
            docPath = "users/$uid/transactions/$id"
            val ref = db.collection("users").document(uid).collection("transactions").document(id)
            val exists = ref.get().await().exists()
            upsertTransactionDoc(uid, tx.copy(syncId = id), existsRemotely = exists)
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, docPath)
            Result.failure(e)
        }
    }

    private suspend fun upsertTransactionDoc(uid: String, tx: FinanceTransaction, existsRemotely: Boolean) {
        val docId = sanitizeId(tx.syncId)
        val ref = db.collection("users").document(uid).collection("transactions").document(docId)
        val mutable = mutableMapOf<String, Any?>(
            "title" to tx.title.trim().take(120).ifBlank { "Tranzacție" },
            "amount" to tx.amount.coerceIn(0.01, 100_000_000.0),
            "type" to tx.type.name,
            "category" to tx.category.name,
            "note" to tx.note.trim().take(500),
            "timestamp" to tx.timestamp.coerceAtLeast(1L),
            "source" to tx.source.name,
            "recurringRuleId" to tx.recurringRuleId?.take(128),
            "deletedAt" to tx.deletedAt,
            "wallet" to tx.wallet.name,
            "updatedAt" to FieldValue.serverTimestamp(),
        ).filterValues { it != null }

        if (existsRemotely) {
            ref.update(mutable).await()
        } else {
            val payload = mutable.toMutableMap().apply {
                put("syncId", docId)
                put("userId", uid)
                put("createdAt", FieldValue.serverTimestamp())
            }
            ref.set(payload).await()
        }
    }

    suspend fun pushRecurringRule(rule: RecurringRule): Result<Unit> {
        var docPath = "users/unauthenticated/recurringRules"
        return try {
            val uid = requireUserId()
            val id = sanitizeId(rule.syncId)
            docPath = "users/$uid/recurringRules/$id"
            val ref = db.collection("users").document(uid).collection("recurringRules").document(id)
            val exists = ref.get().await().exists()
            upsertRecurringRuleDoc(uid, rule.copy(syncId = id), existsRemotely = exists)
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, docPath)
            Result.failure(e)
        }
    }

    private suspend fun upsertRecurringRuleDoc(uid: String, rule: RecurringRule, existsRemotely: Boolean) {
        val docId = sanitizeId(rule.syncId)
        val ref = db.collection("users").document(uid).collection("recurringRules").document(docId)
        val mutable = mutableMapOf<String, Any?>(
            "title" to rule.title.trim().take(120).ifBlank { "Abonament" },
            "amount" to rule.amount.coerceIn(0.01, 100_000_000.0),
            "type" to rule.type.name,
            "category" to rule.category.name,
            "frequency" to rule.frequency.name,
            "dayOfMonth" to rule.dayOfMonth.coerceIn(1, 31),
            "nextDueAt" to rule.nextDueAt.coerceAtLeast(1L),
            "autoCreate" to rule.autoCreate,
            "remindDaysBefore" to rule.remindDaysBefore.coerceIn(0, 30),
            "active" to rule.active,
            "deletedAt" to rule.deletedAt,
            "updatedAt" to FieldValue.serverTimestamp(),
        ).filterValues { it != null }

        if (existsRemotely) {
            ref.update(mutable).await()
        } else {
            val payload = mutable.toMutableMap().apply {
                put("syncId", docId)
                put("userId", uid)
                put("createdAt", FieldValue.serverTimestamp())
            }
            ref.set(payload).await()
        }
    }

    suspend fun pushSavingsGoal(goal: SavingsGoal): Result<Unit> {
        var docPath = "users/unauthenticated/savingsGoals"
        return try {
            val uid = requireUserId()
            val id = sanitizeId(goal.syncId)
            docPath = "users/$uid/savingsGoals/$id"
            val ref = db.collection("users").document(uid).collection("savingsGoals").document(id)
            val exists = ref.get().await().exists()
            upsertSavingsGoalDoc(uid, goal.copy(syncId = id), existsRemotely = exists)
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, docPath)
            Result.failure(e)
        }
    }

    private suspend fun upsertSavingsGoalDoc(uid: String, goal: SavingsGoal, existsRemotely: Boolean) {
        val docId = sanitizeId(goal.syncId)
        val ref = db.collection("users").document(uid).collection("savingsGoals").document(docId)
        val mutable = mutableMapOf<String, Any?>(
            "title" to goal.title.trim().take(120).ifBlank { "Obiectiv" },
            "targetAmount" to goal.targetAmount.coerceIn(0.01, 100_000_000.0),
            "currentAmount" to goal.currentAmount.coerceIn(0.0, 100_000_000.0),
            "targetDate" to goal.targetDate,
            "accentKey" to goal.accentKey.take(30).ifBlank { "EMERALD" },
            "deletedAt" to goal.deletedAt,
            "updatedAt" to FieldValue.serverTimestamp(),
        ).filterValues { it != null }

        if (existsRemotely) {
            ref.update(mutable).await()
        } else {
            val payload = mutable.toMutableMap().apply {
                put("syncId", docId)
                put("userId", uid)
                put("createdAt", FieldValue.serverTimestamp())
            }
            ref.set(payload).await()
        }
    }

    suspend fun pushCategoryBudget(category: TransactionCategory, limit: Double): Result<Unit> {
        var docPath = "users/unauthenticated/categoryBudgets"
        return try {
            val uid = requireUserId()
            docPath = "users/$uid/categoryBudgets/${category.name}"
            val ref = db.collection("users").document(uid).collection("categoryBudgets").document(category.name)
            if (limit <= 0.0) {
                ref.delete().await()
            } else if (ref.get().await().exists()) {
                ref.update(
                    mapOf(
                        "monthlyLimit" to limit.coerceIn(0.0, 100_000_000.0),
                        "updatedAt" to FieldValue.serverTimestamp(),
                    )
                ).await()
            } else {
                ref.set(
                    mapOf(
                        "userId" to uid,
                        "category" to category.name,
                        "monthlyLimit" to limit.coerceIn(0.0, 100_000_000.0),
                        "createdAt" to FieldValue.serverTimestamp(),
                        "updatedAt" to FieldValue.serverTimestamp(),
                    )
                ).await()
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, docPath)
            Result.failure(e)
        }
    }

    suspend fun pushPreferences(prefs: UserPreferences): Result<Unit> {
        var docPath = "users/unauthenticated/settings/preferences"
        return try {
            val uid = requireUserId()
            docPath = "users/$uid/settings/preferences"
            val ref = db.collection("users").document(uid).collection("settings").document("preferences")
            val mutable = mutableMapOf<String, Any?>(
                "monthlyBudget" to prefs.monthlyBudget.coerceIn(0.0, 100_000_000.0),
                "currency" to prefs.currency.take(10).ifBlank { "RON" },
                "themeMode" to prefs.themeMode.name,
                "accentPalette" to prefs.accentPalette.name,
                "customAccentHex" to prefs.customAccentHex?.take(16),
                "heroCardStyle" to prefs.heroCardStyle.name,
                "liquidGlassEnabled" to prefs.liquidGlassEnabled,
                "glassIntensity" to prefs.glassIntensity.coerceIn(0.2f, 1.0f),
                "updatedAt" to FieldValue.serverTimestamp(),
            ).filterValues { it != null }

            if (ref.get().await().exists()) {
                ref.update(mutable).await()
            } else {
                val payload = mutable.toMutableMap().apply {
                    put("userId", uid)
                    put("createdAt", FieldValue.serverTimestamp())
                }
                ref.set(payload).await()
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, docPath)
            Result.failure(e)
        }
    }
}
