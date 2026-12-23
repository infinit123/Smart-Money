package com.example.ui

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.example.data.ai.AiRepository
import com.example.data.repository.FinanceRepository
import com.example.model.AccentPalette
import com.example.model.AdvisorChatMessage
import com.example.model.AiAnalysisResult
import com.example.model.BiometricPreference
import com.example.model.CategoryBudget
import com.example.model.CategoryStat
import com.example.model.FinanceTransaction
import com.example.model.FinancialSnapshot
import com.example.model.HeroCardStyle
import com.example.model.MonthlyComparison
import com.example.model.ThemeMode
import com.example.model.TransactionCategory
import com.example.model.TransactionFilter
import com.example.model.TransactionType
import com.example.model.UserPreferences
import com.example.model.UserProfile
import com.example.util.formatAmount
import com.example.util.formatShortDate
import com.example.util.isInMonth
import com.example.util.monthYearLabel
import com.example.util.shortMonthLabel
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.FlowPreview
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.debounce
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.util.Calendar
import java.util.UUID
import kotlin.math.roundToInt

private const val TAG = "FinanceViewModel"

enum class AppTab(val route: String) {
    DASHBOARD("dashboard"),
    TRANSACTIONS("transactions"),
    STATS("stats"),
    ADVISOR("advisor"),
}

sealed interface AiUiState {
    data object Loading : AiUiState
    data class Success(val result: AiAnalysisResult) : AiUiState
    data class Error(val message: String) : AiUiState
}

data class MonthPeriod(
    val year: Int,
    val monthIndex: Int,
) {
    val label: String get() = monthYearLabel(year, monthIndex)

    fun shift(deltaMonths: Int): MonthPeriod {
        val cal = Calendar.getInstance().apply {
            set(Calendar.YEAR, year)
            set(Calendar.MONTH, monthIndex)
            set(Calendar.DAY_OF_MONTH, 1)
            add(Calendar.MONTH, deltaMonths)
        }
        return MonthPeriod(cal.get(Calendar.YEAR), cal.get(Calendar.MONTH))
    }

    fun remainingDaysInMonth(): Int {
        val now = Calendar.getInstance()
        return if (now.get(Calendar.YEAR) == year && now.get(Calendar.MONTH) == monthIndex) {
            (now.getActualMaximum(Calendar.DAY_OF_MONTH) - now.get(Calendar.DAY_OF_MONTH) + 1).coerceAtLeast(1)
        } else {
            val cal = Calendar.getInstance().apply {
                set(Calendar.YEAR, year)
                set(Calendar.MONTH, monthIndex)
            }
            cal.getActualMaximum(Calendar.DAY_OF_MONTH)
        }
    }

    companion object {
        fun current(): MonthPeriod {
            val cal = Calendar.getInstance()
            return MonthPeriod(cal.get(Calendar.YEAR), cal.get(Calendar.MONTH))
        }
    }
}

data class FinanceUiState(
    val selectedMonth: MonthPeriod = MonthPeriod.current(),
    val preferences: UserPreferences = UserPreferences(),
    val allTransactions: List<FinanceTransaction> = emptyList(),
    val monthTransactions: List<FinanceTransaction> = emptyList(),
    val totalIncome: Double = 0.0,
    val totalExpenses: Double = 0.0,
    val balance: Double = 0.0,
    val savingsRatePercent: Int = 0,
    val dailyAllowance: Double = 0.0,
    val expenseStats: List<CategoryStat> = emptyList(),
    val categoryBudgets: List<CategoryBudget> = emptyList(),
    val monthlyComparisons: List<MonthlyComparison> = emptyList(),
    val searchQuery: String = "",
    val selectedFilter: TransactionFilter = TransactionFilter.ALL,
    val selectedCategoryFilter: TransactionCategory? = null,
    val filteredTransactions: List<FinanceTransaction> = emptyList(),
    val filteredIncome: Double = 0.0,
    val filteredExpenses: Double = 0.0,
) {
    val snapshot: FinancialSnapshot
        get() = FinancialSnapshot(
            monthLabel = selectedMonth.label,
            currency = preferences.currency,
            totalIncome = totalIncome,
            totalExpenses = totalExpenses,
            balance = balance,
            monthlyBudget = preferences.monthlyBudget,
            savingsRatePercent = savingsRatePercent,
            topExpenseCategories = expenseStats,
            exceededBudgets = categoryBudgets.filter { it.isExceeded },
            recurringExpensesTotal = monthTransactions
                .filter { it.type == TransactionType.EXPENSE && it.isRecurring }
                .sumOf { it.amount },
            transactionCount = monthTransactions.size,
        )

    fun buildRecentContext(): String {
        val recent = monthTransactions.take(12)
        if (recent.isEmpty()) return ""
        return recent.joinToString("\n") { tx ->
            val sign = if (tx.type == TransactionType.INCOME) "+" else "-"
            "  • ${formatShortDate(tx.timestamp)} | ${tx.title} (${tx.category.label}): $sign${formatAmount(tx.amount, preferences.currency)}"
        }
    }
}

@OptIn(FlowPreview::class)
class FinanceViewModel(
    private val repository: FinanceRepository,
    private val aiRepository: AiRepository,
) : ViewModel() {

    private val _selectedMonth = MutableStateFlow(MonthPeriod.current())
    private val _searchQuery = MutableStateFlow("")
    private val _selectedFilter = MutableStateFlow(TransactionFilter.ALL)
    private val _selectedCategoryFilter = MutableStateFlow<TransactionCategory?>(null)

    private val _aiState = MutableStateFlow<AiUiState>(AiUiState.Loading)
    val aiState: StateFlow<AiUiState> = _aiState.asStateFlow()

    private val _chatMessages = MutableStateFlow<List<AdvisorChatMessage>>(emptyList())
    val chatMessages: StateFlow<List<AdvisorChatMessage>> = _chatMessages.asStateFlow()

    private val _isChatSending = MutableStateFlow(false)
    val isChatSending: StateFlow<Boolean> = _isChatSending.asStateFlow()

    private val _userProfile = MutableStateFlow<UserProfile?>(null)
    val userProfile: StateFlow<UserProfile?> = _userProfile.asStateFlow()

    private val _isProfileLoaded = MutableStateFlow(false)
    val isProfileLoaded: StateFlow<Boolean> = _isProfileLoaded.asStateFlow()

    private val _isUnlocked = MutableStateFlow(false)
    val isUnlocked: StateFlow<Boolean> = _isUnlocked.asStateFlow()

    private val _authError = MutableStateFlow<String?>(null)
    val authError: StateFlow<String?> = _authError.asStateFlow()

    val uiState: StateFlow<FinanceUiState> = combine(
        repository.allTransactions,
        repository.categoryBudgetLimits,
        repository.userPreferences,
        _selectedMonth,
        combine(_searchQuery, _selectedFilter, _selectedCategoryFilter) { q, f, c -> Triple(q, f, c) },
    ) { allTx, budgetLimits, prefs, month, filterTuple ->
        val (query, typeFilter, categoryFilter) = filterTuple
        val monthTx = allTx.filter { isInMonth(it.timestamp, month.year, month.monthIndex) }

        val income = monthTx.filter { it.type == TransactionType.INCOME }.sumOf { it.amount }
        val expenses = monthTx.filter { it.type == TransactionType.EXPENSE }.sumOf { it.amount }
        val balance = income - expenses
        val savingsRate = if (income > 0.0) ((balance / income) * 100.0).roundToInt().coerceIn(-100, 100) else 0
        val remainingBudget = (prefs.monthlyBudget - expenses).coerceAtLeast(0.0)
        val dailyAllowance = remainingBudget / month.remainingDaysInMonth().toDouble()

        val expensesByCategory = monthTx
            .filter { it.type == TransactionType.EXPENSE }
            .groupBy { it.category }
            .mapValues { entry -> entry.value.sumOf { it.amount } }

        val stats = expensesByCategory
            .entries
            .sortedByDescending { it.value }
            .map { (cat, sum) ->
                CategoryStat(
                    category = cat,
                    amount = sum,
                    percentage = if (expenses > 0.0) (sum / expenses).toFloat() else 0f,
                )
            }

        val budgets = TransactionCategory.expenseCategories.map { category ->
            CategoryBudget(
                category = category,
                monthlyLimit = budgetLimits[category] ?: 0.0,
                spent = expensesByCategory[category] ?: 0.0,
            )
        }

        val comparisons = (5 downTo 0).map { offset ->
            val period = month.shift(-offset)
            val periodTx = allTx.filter { isInMonth(it.timestamp, period.year, period.monthIndex) }
            MonthlyComparison(
                monthLabel = shortMonthLabel(period.monthIndex),
                year = period.year,
                monthIndex = period.monthIndex,
                income = periodTx.filter { it.type == TransactionType.INCOME }.sumOf { it.amount },
                expense = periodTx.filter { it.type == TransactionType.EXPENSE }.sumOf { it.amount },
            )
        }

        val normalizedQuery = query.trim().lowercase()
        val filtered = allTx.filter { tx ->
            val matchesType = when (typeFilter) {
                TransactionFilter.ALL -> true
                TransactionFilter.EXPENSE -> tx.type == TransactionType.EXPENSE
                TransactionFilter.INCOME -> tx.type == TransactionType.INCOME
            }
            val matchesCategory = categoryFilter == null || tx.category == categoryFilter
            val matchesQuery = normalizedQuery.isEmpty() ||
                tx.title.lowercase().contains(normalizedQuery) ||
                tx.note.lowercase().contains(normalizedQuery) ||
                tx.category.label.lowercase().contains(normalizedQuery)
            matchesType && matchesCategory && matchesQuery
        }

        FinanceUiState(
            selectedMonth = month,
            preferences = prefs,
            allTransactions = allTx,
            monthTransactions = monthTx,
            totalIncome = income,
            totalExpenses = expenses,
            balance = balance,
            savingsRatePercent = savingsRate,
            dailyAllowance = dailyAllowance,
            expenseStats = stats,
            categoryBudgets = budgets,
            monthlyComparisons = comparisons,
            searchQuery = query,
            selectedFilter = typeFilter,
            selectedCategoryFilter = categoryFilter,
            filteredTransactions = filtered,
            filteredIncome = filtered.filter { it.type == TransactionType.INCOME }.sumOf { it.amount },
            filteredExpenses = filtered.filter { it.type == TransactionType.EXPENSE }.sumOf { it.amount },
        )
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5000),
        initialValue = FinanceUiState(),
    )

    init {
        // Încarcă profilul local pentru poarta de autentificare fără pâlpâiri la pornire
        viewModelScope.launch {
            repository.userProfile.collect { profile ->
                _userProfile.value = profile
                _isProfileLoaded.value = true
            }
        }

        // Reanalizează automat datele financiare la modificări după deblocare, cu debounce pentru a proteja cota AI
        viewModelScope.launch {
            combine(uiState, _isUnlocked) { state, unlocked -> state to unlocked }
                .debounce(650L)
                .distinctUntilChanged { old, new ->
                    old.second == new.second && old.first.snapshot == new.first.snapshot
                }
                .collect { (state, unlocked) ->
                    if (unlocked) {
                        analyzeState(state)
                    }
                }
        }
    }

    private suspend fun analyzeState(state: FinanceUiState) {
        _aiState.value = AiUiState.Loading
        try {
            val result = aiRepository.analyzeFinances(
                snapshot = state.snapshot,
                recentContext = state.buildRecentContext(),
            )
            _aiState.value = AiUiState.Success(result)
        } catch (e: TimeoutCancellationException) {
            Log.e(TAG, "AI analysis timed out", e)
            _aiState.value = AiUiState.Error("Analiza Gemini a expirat. Te rog să încerci din nou.")
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.e(TAG, "AI analysis failed", e)
            val raw = e.localizedMessage.orEmpty()
            val friendly = when {
                raw.contains("Default FirebaseApp is not initialized", ignoreCase = true) ->
                    "Configurarea Firebase lipsește din acest APK (fișierul google-services.json nu a fost inclus la build)."
                raw.contains("App Check token is invalid", ignoreCase = true) ->
                    "Verificarea Firebase App Check a eșuat pe acest dispozitiv. Verifică conexiunea la internet și actualizează APK-ul la ultima versiune."
                raw.isNotBlank() -> raw
                else -> "Nu am putut conecta serviciul Gemini AI. Verifică conexiunea."
            }
            _aiState.value = AiUiState.Error(friendly)
        }
    }

    fun refreshAiAnalysis() {
        viewModelScope.launch {
            analyzeState(uiState.value)
        }
    }

    fun askAdvisor(question: String) {
        val trimmed = question.trim()
        if (trimmed.isEmpty() || _isChatSending.value) return

        val historySnapshot = _chatMessages.value.filter { !it.isError && !it.isStreaming }
        val userMessage = AdvisorChatMessage(
            id = UUID.randomUUID().toString(),
            text = trimmed,
            isUser = true,
        )
        val botMessageId = UUID.randomUUID().toString()
        val streamingPlaceholder = AdvisorChatMessage(
            id = botMessageId,
            text = "",
            isUser = false,
            isStreaming = true,
        )

        _chatMessages.value = _chatMessages.value + userMessage + streamingPlaceholder
        _isChatSending.value = true

        viewModelScope.launch {
            try {
                val state = uiState.value
                aiRepository.askAdvisorStream(
                    question = trimmed,
                    history = historySnapshot,
                    snapshot = state.snapshot,
                    recentContext = state.buildRecentContext(),
                ).collect { accumulated ->
                    _chatMessages.value = _chatMessages.value.map { msg ->
                        if (msg.id == botMessageId) {
                            msg.copy(text = accumulated, isStreaming = true)
                        } else {
                            msg
                        }
                    }
                }
                _chatMessages.value = _chatMessages.value.map { msg ->
                    if (msg.id == botMessageId) msg.copy(isStreaming = false) else msg
                }
            } catch (e: TimeoutCancellationException) {
                Log.e(TAG, "Streaming chat timed out", e)
                _chatMessages.value = _chatMessages.value.map { msg ->
                    if (msg.id == botMessageId) {
                        msg.copy(
                            text = "Cererea a expirat. Te rog să reîncerci în câteva momente.",
                            isStreaming = false,
                            isError = true,
                        )
                    } else msg
                }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.e(TAG, "Streaming chat failed", e)
                _chatMessages.value = _chatMessages.value.map { msg ->
                    if (msg.id == botMessageId) {
                        msg.copy(
                            text = e.localizedMessage ?: "Eroare la comunicarea cu Gemini AI.",
                            isStreaming = false,
                            isError = true,
                        )
                    } else msg
                }
            } finally {
                _isChatSending.value = false
            }
        }
    }

    fun previousMonth() {
        _selectedMonth.value = _selectedMonth.value.shift(-1)
    }

    fun nextMonth() {
        _selectedMonth.value = _selectedMonth.value.shift(1)
    }

    fun updateSearchQuery(query: String) {
        _searchQuery.value = query
    }

    fun updateFilter(filter: TransactionFilter) {
        _selectedFilter.value = filter
        val currentCategory = _selectedCategoryFilter.value
        if (currentCategory != null) {
            val incompatible = (filter == TransactionFilter.EXPENSE && currentCategory.type != TransactionType.EXPENSE) ||
                (filter == TransactionFilter.INCOME && currentCategory.type != TransactionType.INCOME)
            if (incompatible) _selectedCategoryFilter.value = null
        }
    }

    fun updateCategoryFilter(category: TransactionCategory?) {
        _selectedCategoryFilter.value = if (_selectedCategoryFilter.value == category) null else category
    }

    fun clearFilters() {
        _searchQuery.value = ""
        _selectedFilter.value = TransactionFilter.ALL
        _selectedCategoryFilter.value = null
    }

    fun saveTransaction(transaction: FinanceTransaction) {
        viewModelScope.launch {
            if (transaction.id == 0L) {
                repository.saveTransaction(transaction)
            } else {
                repository.updateTransaction(transaction)
            }
        }
    }

    fun deleteTransaction(id: Long) {
        viewModelScope.launch {
            repository.deleteTransaction(id)
        }
    }

    fun setCategoryBudget(category: TransactionCategory, limit: Double) {
        viewModelScope.launch {
            repository.setCategoryBudget(category, limit)
        }
    }

    fun updateMonthlyBudget(budget: Double) {
        if (budget <= 0.0) return
        viewModelScope.launch {
            repository.updatePreferences(uiState.value.preferences.copy(monthlyBudget = budget))
        }
    }

    fun updateCurrency(currency: String) {
        viewModelScope.launch {
            repository.updatePreferences(uiState.value.preferences.copy(currency = currency))
        }
    }

    fun updateThemeMode(themeMode: ThemeMode) {
        viewModelScope.launch {
            repository.updatePreferences(uiState.value.preferences.copy(themeMode = themeMode))
        }
    }

    fun selectAccentPalette(palette: AccentPalette) {
        viewModelScope.launch {
            repository.updatePreferences(
                uiState.value.preferences.copy(
                    accentPalette = palette,
                    customAccentHex = if (palette == AccentPalette.CUSTOM) {
                        uiState.value.preferences.customAccentHex
                    } else null,
                )
            )
        }
    }

    fun setCustomAccentHex(hex: String) {
        viewModelScope.launch {
            repository.updatePreferences(
                uiState.value.preferences.copy(
                    accentPalette = AccentPalette.CUSTOM,
                    customAccentHex = hex,
                )
            )
        }
    }

    fun selectHeroCardStyle(style: HeroCardStyle) {
        viewModelScope.launch {
            repository.updatePreferences(uiState.value.preferences.copy(heroCardStyle = style))
        }
    }

    fun setLiquidGlassEnabled(enabled: Boolean) {
        viewModelScope.launch {
            repository.updatePreferences(uiState.value.preferences.copy(liquidGlassEnabled = enabled))
        }
    }

    fun setGlassIntensity(intensity: Float) {
        viewModelScope.launch {
            repository.updatePreferences(
                uiState.value.preferences.copy(glassIntensity = intensity.coerceIn(0.2f, 1f))
            )
        }
    }

    fun resetAppearance() {
        viewModelScope.launch {
            val current = uiState.value.preferences
            repository.updatePreferences(
                current.copy(
                    themeMode = ThemeMode.DARK,
                    accentPalette = AccentPalette.EMERALD,
                    customAccentHex = null,
                    heroCardStyle = HeroCardStyle.EMERALD,
                    liquidGlassEnabled = true,
                    glassIntensity = 0.65f,
                )
            )
        }
    }

    fun createProfile(
        displayName: String,
        email: String,
        password: String,
        biometricEnabled: Boolean,
        biometricPreference: BiometricPreference,
    ) {
        viewModelScope.launch {
            _authError.value = null
            repository.createProfile(
                displayName = displayName,
                email = email,
                password = password,
                biometricEnabled = biometricEnabled,
                biometricPreference = biometricPreference,
            )
            _isUnlocked.value = true
        }
    }

    fun unlockWithBiometric() {
        _authError.value = null
        _isUnlocked.value = true
    }

    fun unlockWithPassword(password: String) {
        viewModelScope.launch {
            val ok = repository.verifyPassword(password)
            if (ok) {
                _authError.value = null
                _isUnlocked.value = true
            } else {
                _authError.value = "Parolă incorectă. Te rog să încerci din nou."
            }
        }
    }

    fun setAuthError(message: String?) {
        _authError.value = message
    }

    fun lockApp() {
        _authError.value = null
        _isUnlocked.value = false
    }

    fun updateProfileInfo(displayName: String, email: String) {
        viewModelScope.launch {
            repository.updateProfileInfo(displayName, email)
        }
    }

    fun updateBiometricSettings(enabled: Boolean, preference: BiometricPreference) {
        viewModelScope.launch {
            repository.updateBiometricSettings(enabled, preference)
        }
    }

    fun clearAllLocalData() {
        viewModelScope.launch {
            repository.clearAllLocalData()
            _chatMessages.value = emptyList()
        }
    }

    companion object {
        fun factory(
            repository: FinanceRepository,
            aiRepository: AiRepository,
        ): ViewModelProvider.Factory = object : ViewModelProvider.Factory {
            @Suppress("UNCHECKED_CAST")
            override fun <T : ViewModel> create(modelClass: Class<T>): T {
                return FinanceViewModel(repository, aiRepository) as T
            }
        }
    }
}
