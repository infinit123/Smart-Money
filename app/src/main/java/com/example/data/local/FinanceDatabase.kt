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

@Database(
    entities = [
        TransactionEntity::class,
        CategoryBudgetEntity::class,
        UserPreferencesEntity::class,
        UserProfileEntity::class,
    ],
    version = 3,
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
                    .addMigrations(MIGRATION_1_2, MIGRATION_2_3)
                    .build()
                    .also { INSTANCE = it }
            }
    }
}
