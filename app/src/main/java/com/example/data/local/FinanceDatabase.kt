package com.example.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase

private val MIGRATION_1_2 = object : Migration(1, 2) {
    override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL("ALTER TABLE user_preferences ADD COLUMN accentPalette TEXT NOT NULL DEFAULT 'EMERALD'")
        db.execSQL("ALTER TABLE user_preferences ADD COLUMN customAccentHex TEXT")
        db.execSQL("ALTER TABLE user_preferences ADD COLUMN heroCardStyle TEXT NOT NULL DEFAULT 'EMERALD'")
        db.execSQL("ALTER TABLE user_preferences ADD COLUMN liquidGlassEnabled INTEGER NOT NULL DEFAULT 1")
        db.execSQL("ALTER TABLE user_preferences ADD COLUMN glassIntensity REAL NOT NULL DEFAULT 0.65")
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS user_profile (
                id INTEGER NOT NULL PRIMARY KEY,
                displayName TEXT NOT NULL,
                email TEXT NOT NULL,
                passwordSalt TEXT NOT NULL,
                passwordHash TEXT NOT NULL,
                biometricEnabled INTEGER NOT NULL DEFAULT 1,
                biometricPreference TEXT NOT NULL DEFAULT 'ANY',
                createdAt INTEGER NOT NULL
            )
            """.trimIndent()
        )
    }
}

private val MIGRATION_2_3 = object : Migration(2, 3) {
    override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS user_profile (
                id INTEGER NOT NULL PRIMARY KEY,
                displayName TEXT NOT NULL,
                email TEXT NOT NULL,
                passwordSalt TEXT NOT NULL,
                passwordHash TEXT NOT NULL,
                biometricEnabled INTEGER NOT NULL DEFAULT 1,
                biometricPreference TEXT NOT NULL DEFAULT 'ANY',
                createdAt INTEGER NOT NULL
            )
            """.trimIndent()
        )
    }
}

private val MIGRATION_3_4 = object : Migration(3, 4) {
    override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL("ALTER TABLE transactions ADD COLUMN syncId TEXT NOT NULL DEFAULT ''")
        db.execSQL("UPDATE transactions SET syncId = 'tx-' || id || '-' || timestamp WHERE syncId = ''")
        db.execSQL("ALTER TABLE transactions ADD COLUMN source TEXT NOT NULL DEFAULT 'MANUAL'")
        db.execSQL("ALTER TABLE transactions ADD COLUMN recurringRuleId TEXT")
        db.execSQL("ALTER TABLE transactions ADD COLUMN updatedAt INTEGER NOT NULL DEFAULT 0")
        db.execSQL("UPDATE transactions SET updatedAt = timestamp WHERE updatedAt = 0")
        db.execSQL("ALTER TABLE transactions ADD COLUMN deletedAt INTEGER")
        db.execSQL("ALTER TABLE transactions ADD COLUMN wallet TEXT NOT NULL DEFAULT 'MAIN'")
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS recurring_rules (
                syncId TEXT NOT NULL PRIMARY KEY,
                title TEXT NOT NULL,
                amount REAL NOT NULL,
                type TEXT NOT NULL,
                category TEXT NOT NULL,
                frequency TEXT NOT NULL DEFAULT 'MONTHLY',
                dayOfMonth INTEGER NOT NULL DEFAULT 1,
                nextDueAt INTEGER NOT NULL,
                autoCreate INTEGER NOT NULL DEFAULT 1,
                remindDaysBefore INTEGER NOT NULL DEFAULT 2,
                active INTEGER NOT NULL DEFAULT 1,
                updatedAt INTEGER NOT NULL,
                deletedAt INTEGER
            )
            """.trimIndent()
        )
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS savings_goals (
                syncId TEXT NOT NULL PRIMARY KEY,
                title TEXT NOT NULL,
                targetAmount REAL NOT NULL,
                currentAmount REAL NOT NULL DEFAULT 0.0,
                targetDate INTEGER,
                accentKey TEXT NOT NULL DEFAULT 'EMERALD',
                updatedAt INTEGER NOT NULL,
                deletedAt INTEGER
            )
            """.trimIndent()
        )
    }
}

@Database(
    entities = [
        TransactionEntity::class,
        RecurringRuleEntity::class,
        SavingsGoalEntity::class,
        CategoryBudgetEntity::class,
        UserPreferencesEntity::class,
        UserProfileEntity::class,
    ],
    version = 4,
    exportSchema = false,
)
abstract class FinanceDatabase : RoomDatabase() {
    abstract fun financeDao(): FinanceDao

    companion object {
        @Volatile
        private var INSTANCE: FinanceDatabase? = null

        fun getInstance(context: Context): FinanceDatabase =
            INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    FinanceDatabase::class.java,
                    "banismart_local.db",
                )
                    .addMigrations(MIGRATION_1_2, MIGRATION_2_3, MIGRATION_3_4)
                    .build()
                    .also { INSTANCE = it }
            }
    }
}
