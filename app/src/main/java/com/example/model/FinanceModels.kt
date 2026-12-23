package com.example.model

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AccountBalance
import androidx.compose.material.icons.rounded.CardGiftcard
import androidx.compose.material.icons.rounded.DirectionsCar
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.LaptopMac
import androidx.compose.material.icons.rounded.LocalHospital
import androidx.compose.material.icons.rounded.MoreHoriz
import androidx.compose.material.icons.rounded.Movie
import androidx.compose.material.icons.rounded.Restaurant
import androidx.compose.material.icons.rounded.School
import androidx.compose.material.icons.rounded.ShoppingBag
import androidx.compose.material.icons.rounded.TrendingUp
import androidx.compose.material.icons.rounded.Work
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import com.example.ui.theme.CatEducationColor
import com.example.ui.theme.CatEntertainmentColor
import com.example.ui.theme.CatFoodColor
import com.example.ui.theme.CatFreelanceColor
import com.example.ui.theme.CatGiftColor
import com.example.ui.theme.CatHealthColor
import com.example.ui.theme.CatHousingColor
import com.example.ui.theme.CatInvestmentColor
import com.example.ui.theme.CatOtherExpenseColor
import com.example.ui.theme.CatOtherIncomeColor
import com.example.ui.theme.CatSalaryColor
import com.example.ui.theme.CatShoppingColor
import com.example.ui.theme.CatTransportColor

enum class TransactionType(val label: String) {
    EXPENSE("Cheltuială"),
    INCOME("Venit"),
}

enum class TransactionCategory(
    val label: String,
    val type: TransactionType,
    val icon: ImageVector,
    val color: Color,
) {
    FOOD("Mâncare", TransactionType.EXPENSE, Icons.Rounded.Restaurant, CatFoodColor),
    TRANSPORT("Transport", TransactionType.EXPENSE, Icons.Rounded.DirectionsCar, CatTransportColor),
    HOUSING("Casă & Utilități", TransactionType.EXPENSE, Icons.Rounded.Home, CatHousingColor),
    HEALTH("Sănătate", TransactionType.EXPENSE, Icons.Rounded.LocalHospital, CatHealthColor),
    ENTERTAINMENT("Divertisment", TransactionType.EXPENSE, Icons.Rounded.Movie, CatEntertainmentColor),
    SHOPPING("Cumpărături", TransactionType.EXPENSE, Icons.Rounded.ShoppingBag, CatShoppingColor),
    EDUCATION("Educație", TransactionType.EXPENSE, Icons.Rounded.School, CatEducationColor),
    OTHER_EXPENSE("Altele", TransactionType.EXPENSE, Icons.Rounded.MoreHoriz, CatOtherExpenseColor),

    SALARY("Salariu", TransactionType.INCOME, Icons.Rounded.Work, CatSalaryColor),
    FREELANCE("Freelance", TransactionType.INCOME, Icons.Rounded.LaptopMac, CatFreelanceColor),
    INVESTMENT("Investiții", TransactionType.INCOME, Icons.Rounded.TrendingUp, CatInvestmentColor),
    GIFT("Cadou / Bonus", TransactionType.INCOME, Icons.Rounded.CardGiftcard, CatGiftColor),
    OTHER_INCOME("Alte venituri", TransactionType.INCOME, Icons.Rounded.AccountBalance, CatOtherIncomeColor);

    companion object {
        val expenseCategories: List<TransactionCategory>
            get() = entries.filter { it.type == TransactionType.EXPENSE }

        val incomeCategories: List<TransactionCategory>
            get() = entries.filter { it.type == TransactionType.INCOME }

        fun fromName(name: String, fallbackType: TransactionType = TransactionType.EXPENSE): TransactionCategory =
            entries.firstOrNull { it.name == name }
                ?: if (fallbackType == TransactionType.INCOME) SALARY else OTHER_EXPENSE
    }
}

enum class ThemeMode(val label: String) {
    SYSTEM("Sistem"),
    LIGHT("Luminos"),
    DARK("Întunecat");

    companion object {
        fun fromName(name: String): ThemeMode =
            entries.firstOrNull { it.name == name } ?: DARK
    }
}

enum class AccentPalette(
    val label: String,
    val primaryLightHex: Long,
    val primaryDarkHex: Long,
    val secondaryAccentHex: Long,
) {
    EMERALD("Emerald Royal", 0xFF075940, 0xFF3ED6A0, 0xFFEAC26E),
    SAPPHIRE("Safir Nocturn", 0xFF1D4E89, 0xFF69A8F5, 0xFF91D5FF),
    OBSIDIAN("Obsidian Pur", 0xFF2B3236, 0xFFC5D0D8, 0xFF8FA3B0),
    GOLD("Auriu Șampanie", 0xFF8F6510, 0xFFEBC065, 0xFFF3D89A),
    RUBY("Rubin Velvet", 0xFF8C1D3E, 0xFFF27D9B, 0xFFFFC1CE),
    COPPER("Cupru Nordic", 0xFF8C4A2B, 0xFFF09B72, 0xFFF5C9A8),
    CUSTOM("Personalizat", 0xFF075940, 0xFF3ED6A0, 0xFFEAC26E);

    companion object {
        val curated: List<AccentPalette>
            get() = entries.filter { it != CUSTOM }

        fun fromName(name: String): AccentPalette =
            entries.firstOrNull { it.name == name } ?: EMERALD
    }
}

enum class HeroCardStyle(val label: String) {
    EMERALD("Emerald"),
    OBSIDIAN("Obsidian"),
    GOLD("Auriu");

    companion object {
        fun fromName(name: String): HeroCardStyle =
            entries.firstOrNull { it.name == name } ?: EMERALD
    }
}

enum class TransactionFilter(val label: String) {
    ALL("Toate"),
    EXPENSE("Cheltuieli"),
    INCOME("Venituri"),
}

enum class TransactionSource(val label: String) {
    MANUAL("Manual"),
    RECEIPT("Bon scanat"),
    CSV("Import CSV"),
    VOICE("Dictare rapidă"),
    RECURRING("Automat");

    companion object {
        fun fromName(name: String): TransactionSource =
            entries.firstOrNull { it.name == name } ?: MANUAL
    }
}

enum class RecurringFrequency(val label: String) {
    WEEKLY("Săptămânal"),
    MONTHLY("Lunar"),
    YEARLY("Anual");

    companion object {
        fun fromName(name: String): RecurringFrequency =
            entries.firstOrNull { it.name == name } ?: MONTHLY
    }
}

enum class WalletType(val label: String) {
    MAIN("Cont principal"),
    MEAL_VOUCHERS("Bonuri de masă");

    companion object {
        fun fromName(name: String): WalletType =
            entries.firstOrNull { it.name == name } ?: MAIN
    }
}

data class FinanceTransaction(
    val id: Long = 0,
    val title: String,
    val amount: Double,
    val type: TransactionType,
    val category: TransactionCategory,
    val note: String = "",
    val timestamp: Long = System.currentTimeMillis(),
    val isRecurring: Boolean = false,
    val syncId: String = java.util.UUID.randomUUID().toString(),
    val source: TransactionSource = TransactionSource.MANUAL,
    val recurringRuleId: String? = null,
    val updatedAt: Long = System.currentTimeMillis(),
    val deletedAt: Long? = null,
    val wallet: WalletType = WalletType.MAIN,
)

data class RecurringRule(
    val syncId: String = java.util.UUID.randomUUID().toString(),
    val title: String,
    val amount: Double,
    val type: TransactionType,
    val category: TransactionCategory,
    val frequency: RecurringFrequency = RecurringFrequency.MONTHLY,
    val dayOfMonth: Int = 1,
    val nextDueAt: Long,
    val autoCreate: Boolean = true,
    val remindDaysBefore: Int = 2,
    val active: Boolean = true,
    val updatedAt: Long = System.currentTimeMillis(),
    val deletedAt: Long? = null,
)

data class SavingsGoal(
    val syncId: String = java.util.UUID.randomUUID().toString(),
    val title: String,
    val targetAmount: Double,
    val currentAmount: Double = 0.0,
    val targetDate: Long? = null,
    val accentKey: String = "EMERALD",
    val updatedAt: Long = System.currentTimeMillis(),
    val deletedAt: Long? = null,
) {
    val progress: Float
        get() = if (targetAmount <= 0.0) 0f else (currentAmount / targetAmount).toFloat().coerceIn(0f, 1f)
}

data class ParsedDraftTransaction(
    val tempId: String = java.util.UUID.randomUUID().toString(),
    val title: String,
    val amount: Double,
    val type: TransactionType,
    val category: TransactionCategory,
    val note: String = "",
    val timestamp: Long = System.currentTimeMillis(),
    val source: TransactionSource = TransactionSource.MANUAL,
    val selected: Boolean = true,
    val isDuplicate: Boolean = false,
    val wallet: WalletType = WalletType.MAIN,
)

sealed interface SyncStatus {
    data object LocalOnly : SyncStatus
    data object Syncing : SyncStatus
    data class Synced(val lastSyncAt: Long, val userEmail: String?) : SyncStatus
    data class Error(val message: String) : SyncStatus
}

data class CategoryBudget(
    val category: TransactionCategory,
    val monthlyLimit: Double,
    val spent: Double = 0.0,
) {
    val progress: Float
        get() = if (monthlyLimit <= 0.0) 0f else (spent / monthlyLimit).toFloat().coerceAtLeast(0f)
    val isExceeded: Boolean
        get() = monthlyLimit > 0.0 && spent > monthlyLimit
}

data class UserPreferences(
    val monthlyBudget: Double = 4000.0,
    val currency: String = "RON",
    val themeMode: ThemeMode = ThemeMode.DARK,
    val accentPalette: AccentPalette = AccentPalette.EMERALD,
    val customAccentHex: String? = null,
    val heroCardStyle: HeroCardStyle = HeroCardStyle.EMERALD,
    val liquidGlassEnabled: Boolean = true,
    val glassIntensity: Float = 0.65f,
)

enum class BiometricPreference(val label: String) {
    ANY("Ambele"),
    FINGERPRINT("Amprentă"),
    FACE("Face ID");

    companion object {
        fun fromName(name: String): BiometricPreference =
            entries.firstOrNull { it.name == name } ?: ANY
    }
}

data class UserProfile(
    val displayName: String,
    val email: String,
    val biometricEnabled: Boolean = true,
    val biometricPreference: BiometricPreference = BiometricPreference.ANY,
    val createdAt: Long = System.currentTimeMillis(),
) {
    val initials: String
        get() = displayName
            .trim()
            .split(Regex("\\s+"))
            .filter { it.isNotBlank() }
            .take(2)
            .joinToString("") { it.first().uppercaseChar().toString() }
            .ifBlank { "SM" }

    val firstName: String
        get() = displayName.trim().substringBefore(" ").ifBlank { displayName.trim() }
}

data class CategoryStat(
    val category: TransactionCategory,
    val amount: Double,
    val percentage: Float,
)

data class MonthlyComparison(
    val monthLabel: String,
    val year: Int,
    val monthIndex: Int,
    val income: Double,
    val expense: Double,
)

data class FinancialSnapshot(
    val monthLabel: String,
    val currency: String,
    val totalIncome: Double,
    val totalExpenses: Double,
    val balance: Double,
    val monthlyBudget: Double,
    val savingsRatePercent: Int,
    val topExpenseCategories: List<CategoryStat>,
    val exceededBudgets: List<CategoryBudget>,
    val recurringExpensesTotal: Double,
    val transactionCount: Int,
    val monthlyGoal: String = "",
)

enum class InsightSeverity {
    POSITIVE,
    INFO,
    WARNING,
    TIP,
}

data class AiInsight(
    val id: String,
    val title: String,
    val description: String,
    val impactLabel: String,
    val severity: InsightSeverity,
    val isPlaceholder: Boolean = false,
)

data class AiAnalysisResult(
    val healthScore: Int,
    val headline: String,
    val summary: String,
    val insights: List<AiInsight>,
    val isPlaceholder: Boolean = false,
    val requiresFirebaseNotice: Boolean = false,
)

data class AdvisorChatMessage(
    val id: String,
    val text: String,
    val isUser: Boolean,
    val timestamp: Long = System.currentTimeMillis(),
    val isStreaming: Boolean = false,
    val isError: Boolean = false,
)
