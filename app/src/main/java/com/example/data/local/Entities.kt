package com.example.data.local

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "transactions")
data class TransactionEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val title: String,
    val amount: Double,
    val type: String,
    val category: String,
    val note: String = "",
    val timestamp: Long = System.currentTimeMillis(),
    val isRecurring: Boolean = false,
    val syncId: String = java.util.UUID.randomUUID().toString(),
    val source: String = "MANUAL",
    val recurringRuleId: String? = null,
    val updatedAt: Long = System.currentTimeMillis(),
    val deletedAt: Long? = null,
    val wallet: String = "MAIN",
)

@Entity(tableName = "recurring_rules")
data class RecurringRuleEntity(
    @PrimaryKey val syncId: String,
    val title: String,
    val amount: Double,
    val type: String,
    val category: String,
    val frequency: String = "MONTHLY",
    val dayOfMonth: Int = 1,
    val nextDueAt: Long,
    val autoCreate: Boolean = true,
    val remindDaysBefore: Int = 2,
    val active: Boolean = true,
    val updatedAt: Long = System.currentTimeMillis(),
    val deletedAt: Long? = null,
)

@Entity(tableName = "savings_goals")
data class SavingsGoalEntity(
    @PrimaryKey val syncId: String,
    val title: String,
    val targetAmount: Double,
    val currentAmount: Double = 0.0,
    val targetDate: Long? = null,
    val accentKey: String = "EMERALD",
    val updatedAt: Long = System.currentTimeMillis(),
    val deletedAt: Long? = null,
)

@Entity(tableName = "category_budgets")
data class CategoryBudgetEntity(
    @PrimaryKey val category: String,
    val monthlyLimit: Double,
)

@Entity(tableName = "user_preferences")
data class UserPreferencesEntity(
    @PrimaryKey val id: Int = 1,
    val monthlyBudget: Double = 4000.0,
    val currency: String = "RON",
    val themeMode: String = "DARK",
    val accentPalette: String = "EMERALD",
    val customAccentHex: String? = null,
    val heroCardStyle: String = "EMERALD",
    val liquidGlassEnabled: Boolean = true,
    val glassIntensity: Float = 0.65f,
)

@Entity(tableName = "user_profile")
data class UserProfileEntity(
    @PrimaryKey val id: Int = 1,
    val displayName: String,
    val email: String,
    val passwordSalt: String,
    val passwordHash: String,
    val biometricEnabled: Boolean = true,
    val biometricPreference: String = "ANY",
    val createdAt: Long = System.currentTimeMillis(),
)
