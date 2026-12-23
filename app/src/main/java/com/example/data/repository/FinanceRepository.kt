package com.example.data.repository

import com.example.data.backup.UnifiedBackupCodec
import com.example.data.backup.UnifiedBackupPayload
import com.example.data.local.CategoryBudgetEntity
import com.example.data.local.FinanceDao
import com.example.data.local.RecurringRuleEntity
import com.example.data.local.SavingsGoalEntity
import com.example.data.local.TransactionEntity
import com.example.data.local.UserPreferencesEntity
import com.example.data.local.UserProfileEntity
import com.example.data.sync.SyncBundle
import com.example.model.AccentPalette
import com.example.model.BiometricPreference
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
import com.example.model.UserProfile
import com.example.model.WalletType
import com.example.util.SecurityHelper
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.withContext
import java.util.Calendar
import java.util.UUID

class FinanceRepository(private val dao: FinanceDao) {

    val allTransactions: Flow<List<FinanceTransaction>> =
        dao.observeAllTransactions().map { list -> list.map { it.toDomain() } }

    val recurringRules: Flow<List<RecurringRule>> =
        dao.observeRecurringRules().map { list -> list.map { it.toDomain() } }

    val savingsGoals: Flow<List<SavingsGoal>> =
        dao.observeSavingsGoals().map { list -> list.map { it.toDomain() } }

    val categoryBudgetLimits: Flow<Map<TransactionCategory, Double>> =
        dao.observeCategoryBudgets().map { list ->
            list.mapNotNull { entity ->
                val category = TransactionCategory.entries.firstOrNull { it.name == entity.category }
                category?.let { it to entity.monthlyLimit }
            }.toMap()
        }

    val userPreferences: Flow<UserPreferences> =
        dao.observeUserPreferences().map { entity -> entity.toDomain() }

    val userProfile: Flow<UserProfile?> =
        dao.observeUserProfile().map { entity ->
            entity?.let {
                UserProfile(
                    displayName = it.displayName,
                    email = it.email,
                    biometricEnabled = it.biometricEnabled,
                    biometricPreference = BiometricPreference.fromName(it.biometricPreference),
                    createdAt = it.createdAt,
                )
            }
        }

    suspend fun saveTransaction(transaction: FinanceTransaction): Long {
        val now = System.currentTimeMillis()
        val withMeta = transaction.copy(
            syncId = transaction.syncId.ifBlank { UUID.randomUUID().toString() },
            updatedAt = now,
            deletedAt = null,
        )
        return dao.insertTransaction(withMeta.toEntity())
    }

    suspend fun saveTransactionsBatch(transactions: List<FinanceTransaction>) {
        if (transactions.isEmpty()) return
        val now = System.currentTimeMillis()
        dao.insertTransactions(
            transactions.map { tx ->
                tx.copy(
                    id = 0,
                    syncId = tx.syncId.ifBlank { UUID.randomUUID().toString() },
                    updatedAt = now,
                    deletedAt = null,
                ).toEntity()
            }
        )
    }

    suspend fun updateTransaction(transaction: FinanceTransaction) {
        val now = System.currentTimeMillis()
        dao.updateTransaction(transaction.copy(updatedAt = now).toEntity())
    }

    suspend fun deleteTransaction(id: Long) {
        dao.softDeleteTransactionById(id, System.currentTimeMillis())
    }

    suspend fun upsertRecurringRule(rule: RecurringRule) {
        val now = System.currentTimeMillis()
        dao.upsertRecurringRule(rule.copy(updatedAt = now, deletedAt = null).toEntity())
    }

    suspend fun deleteRecurringRule(syncId: String) {
        dao.softDeleteRecurringRule(syncId, System.currentTimeMillis())
    }

    suspend fun upsertSavingsGoal(goal: SavingsGoal) {
        val now = System.currentTimeMillis()
        dao.upsertSavingsGoal(goal.copy(updatedAt = now, deletedAt = null).toEntity())
    }

    suspend fun deleteSavingsGoal(syncId: String) {
        dao.softDeleteSavingsGoal(syncId, System.currentTimeMillis())
    }

    /**
     * Checks due active recurring rules (`nextDueAt <= now`), creates auto transactions once,
     * advances `nextDueAt`, and returns rules with upcoming reminders (for WorkManager / banner).
     */
    suspend fun processDueRecurringRules(nowMs: Long = System.currentTimeMillis()): List<RecurringRule> {
        val all = dao.getAllRecurringRulesIncludingDeleted().filter { it.deletedAt == null && it.active }
        val reminders = mutableListOf<RecurringRule>()
        for (entity in all) {
            var nextDue = entity.nextDueAt
            val freq = RecurringFrequency.fromName(entity.frequency)
            var changed = false
            while (nextDue <= nowMs) {
                if (entity.autoCreate) {
                    val txSyncId = "rec-${entity.syncId}-$nextDue"
                    val existing = dao.getTransactionBySyncId(txSyncId)
                    if (existing == null) {
                        dao.insertTransaction(
                            TransactionEntity(
                                title = entity.title,
                                amount = entity.amount,
                                type = entity.type,
                                category = entity.category,
                                note = "Generat automat (${freq.label})",
                                timestamp = nextDue,
                                isRecurring = true,
                                syncId = txSyncId,
                                source = TransactionSource.RECURRING.name,
                                recurringRuleId = entity.syncId,
                                updatedAt = nowMs,
                                wallet = WalletType.MAIN.name,
                            )
                        )
                    }
                }
                nextDue = advanceDueDate(nextDue, freq, entity.dayOfMonth)
                changed = true
            }
            if (changed) {
                dao.upsertRecurringRule(entity.copy(nextDueAt = nextDue, updatedAt = nowMs))
            }
            val remindWindowMs = entity.remindDaysBefore.coerceAtLeast(0) * 86_400_000L
            if (entity.remindDaysBefore > 0 && nextDue - nowMs in 0..remindWindowMs) {
                reminders += entity.copy(nextDueAt = nextDue).toDomain()
            }
        }
        return reminders
    }

    private fun advanceDueDate(currentMs: Long, freq: RecurringFrequency, dayOfMonth: Int): Long {
        val cal = Calendar.getInstance().apply { timeInMillis = currentMs }
        when (freq) {
            RecurringFrequency.WEEKLY -> cal.add(Calendar.DAY_OF_YEAR, 7)
            RecurringFrequency.MONTHLY -> {
                cal.add(Calendar.MONTH, 1)
                val maxDay = cal.getActualMaximum(Calendar.DAY_OF_MONTH)
                cal.set(Calendar.DAY_OF_MONTH, dayOfMonth.coerceIn(1, maxDay))
            }
            RecurringFrequency.YEARLY -> cal.add(Calendar.YEAR, 1)
        }
        return cal.timeInMillis
    }

    suspend fun setCategoryBudget(category: TransactionCategory, limit: Double) {
        if (limit <= 0.0) {
            dao.deleteCategoryBudget(category.name)
        } else {
            dao.upsertCategoryBudget(CategoryBudgetEntity(category.name, limit))
        }
    }

    suspend fun updatePreferences(preferences: UserPreferences) {
        dao.upsertUserPreferences(
            UserPreferencesEntity(
                id = 1,
                monthlyBudget = preferences.monthlyBudget,
                currency = preferences.currency,
                themeMode = preferences.themeMode.name,
                accentPalette = preferences.accentPalette.name,
                customAccentHex = preferences.customAccentHex,
                heroCardStyle = preferences.heroCardStyle.name,
                liquidGlassEnabled = preferences.liquidGlassEnabled,
                glassIntensity = preferences.glassIntensity.coerceIn(0.2f, 1f),
            )
        )
    }

    suspend fun buildSyncBundle(): SyncBundle {
        val txs = dao.getAllTransactionsIncludingDeleted().map { it.toDomain() }
        val budgets = dao.getAllCategoryBudgets().mapNotNull { e ->
            TransactionCategory.entries.firstOrNull { it.name == e.category }?.let { it to e.monthlyLimit }
        }.toMap()
        val rules = dao.getAllRecurringRulesIncludingDeleted().map { it.toDomain() }
        val goals = dao.getAllSavingsGoalsIncludingDeleted().map { it.toDomain() }
        val prefs = dao.getUserPreferences().toDomain()
        return SyncBundle(txs, budgets, rules, goals, prefs)
    }

    suspend fun applySyncBundle(bundle: SyncBundle) {
        val existingBySyncId = dao.getAllTransactionsIncludingDeleted().associateBy { it.syncId }
        val txEntities = bundle.transactions.map { tx ->
            val existingId = existingBySyncId[tx.syncId]?.id ?: 0L
            tx.copy(id = existingId).toEntity()
        }
        dao.insertTransactions(txEntities)
        bundle.categoryBudgets.forEach { (cat, limit) ->
            setCategoryBudget(cat, limit)
        }
        dao.upsertRecurringRules(bundle.recurringRules.map { it.toEntity() })
        dao.upsertSavingsGoals(bundle.savingsGoals.map { it.toEntity() })
        bundle.preferences?.let { updatePreferences(it) }
    }

    suspend fun exportUnifiedBackupJson(monthlyAiGoals: Map<String, String> = emptyMap()): String {
        val bundle = buildSyncBundle()
        return UnifiedBackupCodec.exportJson(
            transactions = bundle.transactions,
            budgets = bundle.categoryBudgets,
            recurringRules = bundle.recurringRules,
            savingsGoals = bundle.savingsGoals,
            preferences = bundle.preferences ?: UserPreferences(),
            monthlyAiGoals = monthlyAiGoals,
        )
    }

    suspend fun importUnifiedBackup(payload: UnifiedBackupPayload, replaceExisting: Boolean): Int {
        if (replaceExisting) {
            dao.clearAllTransactions()
            dao.clearAllCategoryBudgets()
            dao.clearAllRecurringRules()
            dao.clearAllSavingsGoals()
        }

        val existingTx = dao.getAllTransactionsIncludingDeleted()
        val existingSyncIds = existingTx.map { it.syncId }.toMutableSet()
        val existingFingerprints = existingTx
            .filter { it.deletedAt == null }
            .map { UnifiedBackupCodec.fingerprint(it.title, it.amount, it.timestamp) }
            .toMutableSet()

        val toInsert = mutableListOf<TransactionEntity>()
        payload.transactions.filter { it.deletedAt == null }.forEach { tx ->
            val fp = UnifiedBackupCodec.fingerprint(tx.title, tx.amount, tx.timestamp)
            if (replaceExisting || (!existingSyncIds.contains(tx.syncId) && !existingFingerprints.contains(fp))) {
                toInsert += tx.copy(id = 0).toEntity()
                existingSyncIds += tx.syncId
                existingFingerprints += fp
            }
        }
        if (toInsert.isNotEmpty()) dao.insertTransactions(toInsert)

        payload.budgets.forEach { (cat, limit) -> setCategoryBudget(cat, limit) }
        if (payload.recurringRules.isNotEmpty()) {
            dao.upsertRecurringRules(payload.recurringRules.map { it.toEntity() })
        }
        if (payload.savingsGoals.isNotEmpty()) {
            dao.upsertSavingsGoals(payload.savingsGoals.map { it.toEntity() })
        }
        payload.preferences?.let { updatePreferences(it) }
        return toInsert.size
    }

    suspend fun createProfile(
        displayName: String,
        email: String,
        password: String,
        biometricEnabled: Boolean,
        biometricPreference: BiometricPreference,
    ) = withContext(Dispatchers.Default) {
        val salt = SecurityHelper.generateSalt()
        val hash = SecurityHelper.hashPassword(password, salt)
        dao.upsertUserProfile(
            UserProfileEntity(
                id = 1,
                displayName = displayName.trim(),
                email = email.trim(),
                passwordSalt = salt,
                passwordHash = hash,
                biometricEnabled = biometricEnabled,
                biometricPreference = biometricPreference.name,
                createdAt = System.currentTimeMillis(),
            )
        )
    }

    suspend fun updateProfileInfo(displayName: String, email: String) {
        val existing = dao.getUserProfile() ?: return
        dao.upsertUserProfile(existing.copy(displayName = displayName.trim(), email = email.trim()))
    }

    suspend fun updateBiometricSettings(biometricEnabled: Boolean, biometricPreference: BiometricPreference) {
        val existing = dao.getUserProfile() ?: return
        dao.upsertUserProfile(
            existing.copy(biometricEnabled = biometricEnabled, biometricPreference = biometricPreference.name)
        )
    }

    suspend fun verifyPassword(password: String): Boolean = withContext(Dispatchers.Default) {
        val existing = dao.getUserProfile() ?: return@withContext false
        SecurityHelper.verifyPassword(password, existing.passwordSalt, existing.passwordHash)
    }

    suspend fun deleteProfile() {
        dao.deleteUserProfile()
    }

    suspend fun clearAllLocalData() {
        dao.clearAllTransactions()
        dao.clearAllCategoryBudgets()
        dao.clearAllRecurringRules()
        dao.clearAllSavingsGoals()
    }

    private fun UserPreferencesEntity?.toDomain(): UserPreferences =
        if (this == null) {
            UserPreferences()
        } else {
            UserPreferences(
                monthlyBudget = monthlyBudget,
                currency = currency,
                themeMode = ThemeMode.fromName(themeMode),
                accentPalette = AccentPalette.fromName(accentPalette),
                customAccentHex = customAccentHex,
                heroCardStyle = HeroCardStyle.fromName(heroCardStyle),
                liquidGlassEnabled = liquidGlassEnabled,
                glassIntensity = glassIntensity.coerceIn(0.2f, 1f),
            )
        }

    private fun TransactionEntity.toDomain(): FinanceTransaction {
        val domainType = TransactionType.entries.firstOrNull { it.name == type } ?: TransactionType.EXPENSE
        return FinanceTransaction(
            id = id,
            title = title,
            amount = amount,
            type = domainType,
            category = TransactionCategory.fromName(category, domainType),
            note = note,
            timestamp = timestamp,
            isRecurring = isRecurring,
            syncId = syncId,
            source = TransactionSource.fromName(source),
            recurringRuleId = recurringRuleId,
            updatedAt = updatedAt,
            deletedAt = deletedAt,
            wallet = WalletType.fromName(wallet),
        )
    }

    private fun FinanceTransaction.toEntity(): TransactionEntity =
        TransactionEntity(
            id = id,
            title = title.trim(),
            amount = amount,
            type = type.name,
            category = category.name,
            note = note.trim(),
            timestamp = timestamp,
            isRecurring = isRecurring || source == TransactionSource.RECURRING,
            syncId = syncId.ifBlank { UUID.randomUUID().toString() },
            source = source.name,
            recurringRuleId = recurringRuleId,
            updatedAt = updatedAt,
            deletedAt = deletedAt,
            wallet = wallet.name,
        )

    private fun RecurringRuleEntity.toDomain(): RecurringRule {
        val domainType = TransactionType.entries.firstOrNull { it.name == type } ?: TransactionType.EXPENSE
        return RecurringRule(
            syncId = syncId,
            title = title,
            amount = amount,
            type = domainType,
            category = TransactionCategory.fromName(category, domainType),
            frequency = RecurringFrequency.fromName(frequency),
            dayOfMonth = dayOfMonth,
            nextDueAt = nextDueAt,
            autoCreate = autoCreate,
            remindDaysBefore = remindDaysBefore,
            active = active,
            updatedAt = updatedAt,
            deletedAt = deletedAt,
        )
    }

    private fun RecurringRule.toEntity(): RecurringRuleEntity =
        RecurringRuleEntity(
            syncId = syncId.ifBlank { UUID.randomUUID().toString() },
            title = title.trim(),
            amount = amount,
            type = type.name,
            category = category.name,
            frequency = frequency.name,
            dayOfMonth = dayOfMonth.coerceIn(1, 31),
            nextDueAt = nextDueAt,
            autoCreate = autoCreate,
            remindDaysBefore = remindDaysBefore.coerceIn(0, 30),
            active = active,
            updatedAt = updatedAt,
            deletedAt = deletedAt,
        )

    private fun SavingsGoalEntity.toDomain(): SavingsGoal =
        SavingsGoal(
            syncId = syncId,
            title = title,
            targetAmount = targetAmount,
            currentAmount = currentAmount,
            targetDate = targetDate,
            accentKey = accentKey,
            updatedAt = updatedAt,
            deletedAt = deletedAt,
        )

    private fun SavingsGoal.toEntity(): SavingsGoalEntity =
        SavingsGoalEntity(
            syncId = syncId.ifBlank { UUID.randomUUID().toString() },
            title = title.trim(),
            targetAmount = targetAmount,
            currentAmount = currentAmount.coerceAtLeast(0.0),
            targetDate = targetDate,
            accentKey = accentKey,
            updatedAt = updatedAt,
            deletedAt = deletedAt,
        )
}
