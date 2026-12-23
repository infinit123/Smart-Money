package com.example.data.repository

import com.example.data.local.CategoryBudgetEntity
import com.example.data.local.FinanceDao
import com.example.data.local.TransactionEntity
import com.example.data.local.UserPreferencesEntity
import com.example.data.local.UserProfileEntity
import com.example.model.AccentPalette
import com.example.model.BiometricPreference
import com.example.model.FinanceTransaction
import com.example.model.HeroCardStyle
import com.example.model.ThemeMode
import com.example.model.TransactionCategory
import com.example.model.TransactionType
import com.example.model.UserPreferences
import com.example.model.UserProfile
import com.example.util.SecurityHelper
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.withContext

class FinanceRepository(private val dao: FinanceDao) {

    val allTransactions: Flow<List<FinanceTransaction>> =
        dao.observeAllTransactions().map { list -> list.map { it.toDomain() } }

    val categoryBudgetLimits: Flow<Map<TransactionCategory, Double>> =
        dao.observeCategoryBudgets().map { list ->
            list.mapNotNull { entity ->
                val category = TransactionCategory.entries.firstOrNull { it.name == entity.category }
                category?.let { it to entity.monthlyLimit }
            }.toMap()
        }

    val userPreferences: Flow<UserPreferences> =
        dao.observeUserPreferences().map { entity ->
            if (entity == null) {
                UserPreferences()
            } else {
                UserPreferences(
                    monthlyBudget = entity.monthlyBudget,
                    currency = entity.currency,
                    themeMode = ThemeMode.fromName(entity.themeMode),
                    accentPalette = AccentPalette.fromName(entity.accentPalette),
                    customAccentHex = entity.customAccentHex,
                    heroCardStyle = HeroCardStyle.fromName(entity.heroCardStyle),
                    liquidGlassEnabled = entity.liquidGlassEnabled,
                    glassIntensity = entity.glassIntensity.coerceIn(0.2f, 1f),
                )
            }
        }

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

    suspend fun saveTransaction(transaction: FinanceTransaction): Long =
        dao.insertTransaction(transaction.toEntity())

    suspend fun updateTransaction(transaction: FinanceTransaction) =
        dao.updateTransaction(transaction.toEntity())

    suspend fun deleteTransaction(id: Long) =
        dao.deleteTransactionById(id)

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

    suspend fun updateProfileInfo(
        displayName: String,
        email: String,
    ) {
        val existing = dao.getUserProfile() ?: return
        dao.upsertUserProfile(
            existing.copy(
                displayName = displayName.trim(),
                email = email.trim(),
            )
        )
    }

    suspend fun updateBiometricSettings(
        biometricEnabled: Boolean,
        biometricPreference: BiometricPreference,
    ) {
        val existing = dao.getUserProfile() ?: return
        dao.upsertUserProfile(
            existing.copy(
                biometricEnabled = biometricEnabled,
                biometricPreference = biometricPreference.name,
            )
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
    }

    private fun TransactionEntity.toDomain(): FinanceTransaction {
        val domainType = TransactionType.entries.firstOrNull { it.name == type }
            ?: TransactionType.EXPENSE
        return FinanceTransaction(
            id = id,
            title = title,
            amount = amount,
            type = domainType,
            category = TransactionCategory.fromName(category, domainType),
            note = note,
            timestamp = timestamp,
            isRecurring = isRecurring,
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
            isRecurring = isRecurring,
        )
}
