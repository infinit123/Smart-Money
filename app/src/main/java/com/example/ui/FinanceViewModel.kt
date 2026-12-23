package com.example.ui

import android.graphics.Bitmap
import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.example.data.ai.AiRepository
import com.example.data.backup.UnifiedBackupCodec
import com.example.data.local.MonthlyGoalStore
import com.example.data.repository.FinanceRepository
import com.example.data.sync.FirestoreSyncRepository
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
import com.example.model.ParsedDraftTransaction
import com.example.model.RecurringRule
import com.example.model.SavingsGoal
import com.example.model.SyncStatus
import com.example.model.ThemeMode
import com.example.model.TransactionCategory
import com.example.model.TransactionFilter
import com.example.model.TransactionSource
import com.example.model.TransactionType
import com.example.model.UserPreferences
import com.example.model.UserProfile
import com.example.model.WalletType
import com.example.util.formatAmount
import com.example.util.formatShortDate
import com.example.util.isInMonth
import com.example.util.monthYearLabel
import com.example.util.shortMonthLabel
import com.google.firebase.Firebase
import com.google.firebase.auth.auth
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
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
import kotlinx.coroutines.withContext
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
    val monthKey: String get() = "%04d-%02d".format(year, monthIndex + 1)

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

private data class FilterCriteria(
    val query: String,
    val typeFilter: TransactionFilter,
    val categoryFilter: TransactionCategory?,
    val walletFilter: WalletType?,
)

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
    // Separate Meal Vouchers (Bonuri de masă) wallet state
    val voucherTransactions: List<FinanceTransaction> = emptyList(),
    val voucherMonthTransactions: List<FinanceTransaction> = emptyList(),
    val voucherBalance: Double = 0.0,
    val voucherMonthIncome: Double = 0.0,
    val voucherMonthExpenses: Double = 0.0,
    // Recurring rules & savings goals
    val recurringRules: List<RecurringRule> = emptyList(),
    val savingsGoals: List<SavingsGoal> = emptyList(),
    // Transactions tab filters
    val searchQuery: String = "",
    val selectedFilter: TransactionFilter = TransactionFilter.ALL,
    val selectedCategoryFilter: TransactionCategory? = null,
    val selectedWalletFilter: WalletType? = null,
    val filteredTransactions: List<FinanceTransaction> = emptyList(),
    val filteredIncome: Double = 0.0,
    val filteredExpenses: Double = 0.0,
    val activeMonthlyGoal: String = "",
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
            monthlyGoal = activeMonthlyGoal,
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
    private val syncRepository: FirestoreSyncRepository? = null,
    private val monthlyGoalStore: MonthlyGoalStore? = null,
) : ViewModel() {

    private val _monthlyAiGoals = MutableStateFlow(monthlyGoalStore?.getAll().orEmpty())

    private val _selectedMonth = MutableStateFlow(MonthPeriod.current())
    private val _searchQuery = MutableStateFlow("")
    private val _selectedFilter = MutableStateFlow(TransactionFilter.ALL)
    private val _selectedCategoryFilter = MutableStateFlow<TransactionCategory?>(null)
    private val _selectedWalletFilter = MutableStateFlow<WalletType?>(null)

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

    private val _syncStatus = MutableStateFlow<SyncStatus>(SyncStatus.LocalOnly)
    val syncStatus: StateFlow<SyncStatus> = _syncStatus.asStateFlow()

    private val _googleEmail = MutableStateFlow<String?>(currentFirebaseEmail())
    val googleEmail: StateFlow<String?> = _googleEmail.asStateFlow()

    private val _upcomingReminders = MutableStateFlow<List<RecurringRule>>(emptyList())
    val upcomingReminders: StateFlow<List<RecurringRule>> = _upcomingReminders.asStateFlow()

    private val _draftPreviewList = MutableStateFlow<List<ParsedDraftTransaction>>(emptyList())
    val draftPreviewList: StateFlow<List<ParsedDraftTransaction>> = _draftPreviewList.asStateFlow()

    private val _isCaptureBusy = MutableStateFlow(false)
    val isCaptureBusy: StateFlow<Boolean> = _isCaptureBusy.asStateFlow()

    private val _captureError = MutableStateFlow<String?>(null)
    val captureError: StateFlow<String?> = _captureError.asStateFlow()

    private val _statusMessage = MutableStateFlow<String?>(null)
    val statusMessage: StateFlow<String?> = _statusMessage.asStateFlow()

    private var recurringProcessedThisSession = false

    private val filterFlow = combine(
        _searchQuery,
        _selectedFilter,
        _selectedCategoryFilter,
        _selectedWalletFilter,
    ) { q, f, c, w -> FilterCriteria(q, f, c, w) }

    private val extrasFlow = combine(
        repository.recurringRules,
        repository.savingsGoals,
        filterFlow,
    ) { rules, goals, filters -> Triple(rules, goals, filters) }

    val uiState: StateFlow<FinanceUiState> = combine(
        combine(
            repository.allTransactions,
            repository.categoryBudgetLimits,
            repository.userPreferences,
            _selectedMonth,
        ) { allTx, budgetLimits, prefs, month -> BaseStateData(allTx, budgetLimits, prefs, month) },
        extrasFlow,
        _monthlyAiGoals,
    ) { base, extras, monthlyGoals ->
        val allTx = base.allTx
        val budgetLimits = base.budgetLimits
        val prefs = base.prefs
        val month = base.month
        val (rules, goals, filters) = extras
        val (query, typeFilter, categoryFilter, walletFilter) = filters
        val activeGoal = monthlyGoals[month.monthKey].orEmpty()

        // Strictly isolate Main (salary) wallet from Meal Vouchers (Bonuri de masă)
        val mainTx = allTx.filter { it.wallet == WalletType.MAIN }
        val voucherTx = allTx.filter { it.wallet == WalletType.MEAL_VOUCHERS }

        val monthTx = mainTx.filter { isInMonth(it.timestamp, month.year, month.monthIndex) }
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
            val periodTx = mainTx.filter { isInMonth(it.timestamp, period.year, period.monthIndex) }
            MonthlyComparison(
                monthLabel = shortMonthLabel(period.monthIndex),
                year = period.year,
                monthIndex = period.monthIndex,
                income = periodTx.filter { it.type == TransactionType.INCOME }.sumOf { it.amount },
                expense = periodTx.filter { it.type == TransactionType.EXPENSE }.sumOf { it.amount },
            )
        }

        // Separate Meal Vouchers calculations (cumulative balance across all loaded vouchers)
        val voucherTotalIncome = voucherTx.filter { it.type == TransactionType.INCOME }.sumOf { it.amount }
        val voucherTotalExpenses = voucherTx.filter { it.type == TransactionType.EXPENSE }.sumOf { it.amount }
        val voucherMonthTx = voucherTx.filter { isInMonth(it.timestamp, month.year, month.monthIndex) }
        val voucherMonthIncome = voucherMonthTx.filter { it.type == TransactionType.INCOME }.sumOf { it.amount }
        val voucherMonthExpenses = voucherMonthTx.filter { it.type == TransactionType.EXPENSE }.sumOf { it.amount }

        val normalizedQuery = query.trim().lowercase()
        val filtered = allTx.filter { tx ->
            val matchesWallet = walletFilter == null || tx.wallet == walletFilter
            val matchesType = when (typeFilter) {
                TransactionFilter.ALL -> true
                TransactionFilter.EXPENSE -> tx.type == TransactionType.EXPENSE
                TransactionFilter.INCOME -> tx.type == TransactionType.INCOME
            }
            val matchesCategory = categoryFilter == null || tx.category == categoryFilter
            val matchesQuery = normalizedQuery.isEmpty() ||
                tx.title.lowercase().contains(normalizedQuery) ||
                tx.note.lowercase().contains(normalizedQuery) ||
                tx.category.label.lowercase().contains(normalizedQuery) ||
                tx.wallet.label.lowercase().contains(normalizedQuery)
            matchesWallet && matchesType && matchesCategory && matchesQuery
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
            voucherTransactions = voucherTx,
            voucherMonthTransactions = voucherMonthTx,
            voucherBalance = voucherTotalIncome - voucherTotalExpenses,
            voucherMonthIncome = voucherMonthIncome,
            voucherMonthExpenses = voucherMonthExpenses,
            recurringRules = rules,
            savingsGoals = goals,
            searchQuery = query,
            selectedFilter = typeFilter,
            selectedCategoryFilter = categoryFilter,
            selectedWalletFilter = walletFilter,
            filteredTransactions = filtered,
            filteredIncome = filtered.filter { it.type == TransactionType.INCOME }.sumOf { it.amount },
            filteredExpenses = filtered.filter { it.type == TransactionType.EXPENSE }.sumOf { it.amount },
            activeMonthlyGoal = activeGoal,
        )
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5000),
        initialValue = FinanceUiState(),
    )

    init {
        viewModelScope.launch {
            repository.userProfile.collect { profile ->
                _userProfile.value = profile
                _isProfileLoaded.value = true
            }
        }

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

        viewModelScope.launch {
            _isUnlocked.collect { unlocked ->
                if (unlocked && !recurringProcessedThisSession) {
                    recurringProcessedThisSession = true
                    runRecurringCheck()
                    if (currentFirebaseEmail() != null) {
                        _googleEmail.value = currentFirebaseEmail()
                        syncNow(silent = true)
                    }
                }
            }
        }
    }

    private fun currentFirebaseEmail(): String? = try {
        Firebase.auth.currentUser?.email
    } catch (_: Exception) {
        null
    }

    private fun isSignedInToGoogle(): Boolean = try {
        Firebase.auth.currentUser != null && syncRepository != null
    } catch (_: Exception) {
        false
    }

    private suspend fun runRecurringCheck() {
        try {
            val reminders = repository.processDueRecurringRules()
            _upcomingReminders.value = reminders
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w(TAG, "Recurring check failed", e)
        }
    }

    fun consumeStatusMessage() {
        _statusMessage.value = null
    }

    fun clearCaptureError() {
        _captureError.value = null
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
                    "Configurarea Firebase lipsește din acest APK."
                raw.contains("App Check token is invalid", ignoreCase = true) ->
                    "Verificarea Firebase App Check a eșuat. Verifică conexiunea la internet."
                raw.isNotBlank() -> raw
                else -> "Nu am putut conecta serviciul Gemini AI. Verifică conexiunea."
            }
            _aiState.value = AiUiState.Error(friendly)
        }
    }

    fun refreshAiAnalysis() {
        viewModelScope.launch { analyzeState(uiState.value) }
    }

    fun setMonthlyAiGoal(goal: String, askPlanInChat: Boolean = false) {
        val month = _selectedMonth.value
        val trimmed = goal.trim().take(300)
        val updatedMap = monthlyGoalStore?.setGoal(month.monthKey, trimmed)
            ?: _monthlyAiGoals.value.toMutableMap().apply {
                if (trimmed.isEmpty()) remove(month.monthKey) else put(month.monthKey, trimmed)
            }
        _monthlyAiGoals.value = updatedMap
        if (trimmed.isEmpty()) {
            _statusMessage.value = "Obiectivul pentru ${month.label} a fost eliminat."
            return
        }
        _statusMessage.value = "Obiectivul pentru ${month.label} a fost salvat pentru Gemini AI."
        if (askPlanInChat) {
            askAdvisor(
                "Mi-am setat obiectivul pentru ${month.label}: „$trimmed”. " +
                    "Fă-mi un plan concret săptămână cu săptămână bazat pe cifrele mele reale."
            )
        }
    }

    private fun detectMonthlyGoalFromChat(text: String): String? {
        val patterns = listOf(
            Regex("""(?i)(?:obiectivul\s+meu(?:\s+pentru|\s+pe)?\s+(?:luna\s+asta|aceast[ăa]\s+lun[ăa]|luna\s+aceasta)\s*(?:este|:|-)\s*)(.+)"""),
            Regex("""(?i)(?:obiectiv\s+(?:luna\s+asta|lunar)\s*(?:este|:|-)\s*)(.+)"""),
            Regex("""(?i)(?:ținta\s+mea|tinta\s+mea)(?:\s+pentru|\s+pe)?\s+(?:luna\s+asta|luna\s+aceasta)\s*(?:este|:|-)\s*(.+)"""),
            Regex("""(?i)(?:luna\s+asta|luna\s+aceasta)\s+(?:vreau\s+s[ăa]|mi-am\s+propus\s+s[ăa])\s+(.+)"""),
        )
        for (regex in patterns) {
            val match = regex.find(text.trim()) ?: continue
            val extracted = match.groupValues.getOrNull(1)?.trim().orEmpty()
                .trimEnd('.', '!', '?')
                .take(300)
            if (extracted.length >= 4) return extracted
        }
        return null
    }

    fun askAdvisor(question: String) {
        val trimmed = question.trim()
        if (trimmed.isEmpty() || _isChatSending.value) return

        // Automatically capture monthly goal when user shares it naturally in chat
        val detectedGoal = detectMonthlyGoalFromChat(trimmed)
        if (detectedGoal != null) {
            val month = _selectedMonth.value
            val updatedMap = monthlyGoalStore?.setGoal(month.monthKey, detectedGoal)
                ?: (_monthlyAiGoals.value + (month.monthKey to detectedGoal))
            _monthlyAiGoals.value = updatedMap
            _statusMessage.value = "Am salvat obiectivul tău pentru ${month.label}!"
        }

        val historySnapshot = _chatMessages.value.filter { !it.isError && !it.isStreaming }
        val userMessage = AdvisorChatMessage(UUID.randomUUID().toString(), trimmed, true)
        val botMessageId = UUID.randomUUID().toString()
        val streamingPlaceholder = AdvisorChatMessage(botMessageId, "", false, isStreaming = true)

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
                        if (msg.id == botMessageId) msg.copy(text = accumulated, isStreaming = true) else msg
                    }
                }
                _chatMessages.value = _chatMessages.value.map { msg ->
                    if (msg.id == botMessageId) msg.copy(isStreaming = false) else msg
                }
            } catch (e: TimeoutCancellationException) {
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

    // Navigation / filters
    fun previousMonth() { _selectedMonth.value = _selectedMonth.value.shift(-1) }
    fun nextMonth() { _selectedMonth.value = _selectedMonth.value.shift(1) }
    fun updateSearchQuery(query: String) { _searchQuery.value = query }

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

    fun updateWalletFilter(wallet: WalletType?) {
        _selectedWalletFilter.value = wallet
    }

    fun clearFilters() {
        _searchQuery.value = ""
        _selectedFilter.value = TransactionFilter.ALL
        _selectedCategoryFilter.value = null
        _selectedWalletFilter.value = null
    }

    // Transactions CRUD
    fun saveTransaction(transaction: FinanceTransaction) {
        viewModelScope.launch {
            val saved = transaction.copy(
                syncId = transaction.syncId.ifBlank { UUID.randomUUID().toString() },
                updatedAt = System.currentTimeMillis(),
            )
            if (saved.id == 0L) {
                repository.saveTransaction(saved)
            } else {
                repository.updateTransaction(saved)
            }
            if (isSignedInToGoogle()) {
                syncRepository?.pushTransaction(saved)
            }
        }
    }

    fun deleteTransaction(id: Long) {
        viewModelScope.launch {
            val target = uiState.value.allTransactions.firstOrNull { it.id == id }
            repository.deleteTransaction(id)
            if (target != null && isSignedInToGoogle()) {
                syncRepository?.pushTransaction(
                    target.copy(deletedAt = System.currentTimeMillis(), updatedAt = System.currentTimeMillis())
                )
            }
        }
    }

    // Recurring Rules & Savings Goals
    fun upsertRecurringRule(rule: RecurringRule) {
        viewModelScope.launch {
            val updated = rule.copy(updatedAt = System.currentTimeMillis(), deletedAt = null)
            repository.upsertRecurringRule(updated)
            runRecurringCheck()
            if (isSignedInToGoogle()) {
                syncRepository?.pushRecurringRule(updated)
            }
            _statusMessage.value = "Plata recurentă „${updated.title}” a fost salvată."
        }
    }

    fun deleteRecurringRule(syncId: String) {
        viewModelScope.launch {
            val existing = uiState.value.recurringRules.firstOrNull { it.syncId == syncId }
            repository.deleteRecurringRule(syncId)
            runRecurringCheck()
            if (existing != null && isSignedInToGoogle()) {
                syncRepository?.pushRecurringRule(
                    existing.copy(deletedAt = System.currentTimeMillis(), updatedAt = System.currentTimeMillis())
                )
            }
        }
    }

    fun upsertSavingsGoal(goal: SavingsGoal) {
        viewModelScope.launch {
            val updated = goal.copy(updatedAt = System.currentTimeMillis(), deletedAt = null)
            repository.upsertSavingsGoal(updated)
            if (isSignedInToGoogle()) {
                syncRepository?.pushSavingsGoal(updated)
            }
            _statusMessage.value = "Obiectivul „${updated.title}” a fost salvat."
        }
    }

    fun contributeToGoal(goal: SavingsGoal, amount: Double) {
        if (amount <= 0.0) return
        val updated = goal.copy(
            currentAmount = (goal.currentAmount + amount).coerceAtLeast(0.0),
            updatedAt = System.currentTimeMillis(),
        )
        upsertSavingsGoal(updated)
    }

    fun deleteSavingsGoal(syncId: String) {
        viewModelScope.launch {
            val existing = uiState.value.savingsGoals.firstOrNull { it.syncId == syncId }
            repository.deleteSavingsGoal(syncId)
            if (existing != null && isSignedInToGoogle()) {
                syncRepository?.pushSavingsGoal(
                    existing.copy(deletedAt = System.currentTimeMillis(), updatedAt = System.currentTimeMillis())
                )
            }
        }
    }

    // Smart Capture (Receipt Photo, CSV, Voice/NL)
    fun scanReceipt(bitmap: Bitmap) {
        viewModelScope.launch {
            _isCaptureBusy.value = true
            _captureError.value = null
            try {
                val draft = aiRepository.extractReceiptTransaction(bitmap, uiState.value.preferences.currency)
                val existingFp = uiState.value.allTransactions.map {
                    UnifiedBackupCodec.fingerprint(it.title, it.amount, it.timestamp)
                }.toSet()
                val isDup = existingFp.contains(UnifiedBackupCodec.fingerprint(draft.title, draft.amount, draft.timestamp))
                _draftPreviewList.value = listOf(draft.copy(isDuplicate = isDup, selected = !isDup))
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.e(TAG, "Receipt scan failed", e)
                _captureError.value = e.localizedMessage ?: "Nu am putut analiza bonul. Încearcă o poză mai clară."
            } finally {
                _isCaptureBusy.value = false
            }
        }
    }

    fun parseVoiceOrText(input: String) {
        val trimmed = input.trim()
        if (trimmed.isEmpty()) return
        viewModelScope.launch {
            _isCaptureBusy.value = true
            _captureError.value = null
            try {
                val draft = aiRepository.parseNaturalLanguageExpense(trimmed, uiState.value.preferences.currency)
                _draftPreviewList.value = listOf(draft)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.e(TAG, "NL parse failed", e)
                _captureError.value = e.localizedMessage ?: "Nu am putut interpreta textul. Încearcă din nou."
            } finally {
                _isCaptureBusy.value = false
            }
        }
    }

    fun parseCsvImport(csvText: String) {
        viewModelScope.launch {
            _isCaptureBusy.value = true
            _captureError.value = null
            try {
                val parsed = withContext(Dispatchers.Default) {
                    UnifiedBackupCodec.parseCsvBankStatement(csvText, uiState.value.allTransactions)
                }
                if (parsed.isEmpty()) {
                    _captureError.value = "Nu am găsit tranzacții valide în fișierul CSV."
                    return@launch
                }
                val refined = try {
                    aiRepository.categorizeBatch(parsed)
                } catch (e: CancellationException) {
                    throw e
                } catch (e: Exception) {
                    Log.w(TAG, "AI CSV categorization fallback to heuristic", e)
                    parsed
                }
                _draftPreviewList.value = refined
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.e(TAG, "CSV parse failed", e)
                _captureError.value = e.localizedMessage ?: "Eroare la citirea extrasului CSV."
            } finally {
                _isCaptureBusy.value = false
            }
        }
    }

    fun updateDraftSelection(tempId: String, selected: Boolean) {
        _draftPreviewList.value = _draftPreviewList.value.map {
            if (it.tempId == tempId) it.copy(selected = selected) else it
        }
    }

    fun updateDraftWallet(tempId: String, wallet: WalletType) {
        _draftPreviewList.value = _draftPreviewList.value.map {
            if (it.tempId == tempId) it.copy(wallet = wallet) else it
        }
    }

    fun updateDraftCategory(tempId: String, category: TransactionCategory) {
        _draftPreviewList.value = _draftPreviewList.value.map {
            if (it.tempId == tempId) it.copy(category = category) else it
        }
    }

    fun clearDrafts() {
        _draftPreviewList.value = emptyList()
        _captureError.value = null
    }

    fun commitSelectedDrafts() {
        val selected = _draftPreviewList.value.filter { it.selected && it.amount > 0.0 && it.title.isNotBlank() }
        if (selected.isEmpty()) {
            _draftPreviewList.value = emptyList()
            return
        }
        viewModelScope.launch {
            val now = System.currentTimeMillis()
            val txs = selected.map { draft ->
                FinanceTransaction(
                    id = 0,
                    title = draft.title.trim(),
                    amount = draft.amount,
                    type = draft.type,
                    category = draft.category,
                    note = draft.note.trim(),
                    timestamp = draft.timestamp,
                    isRecurring = false,
                    syncId = UUID.randomUUID().toString(),
                    source = draft.source,
                    updatedAt = now,
                    wallet = draft.wallet,
                )
            }
            repository.saveTransactionsBatch(txs)
            _draftPreviewList.value = emptyList()
            _statusMessage.value = "Au fost salvate ${txs.size} tranzacții."
            if (isSignedInToGoogle()) {
                syncNow(silent = true)
            }
        }
    }

    // Cloud Sync & Unified Backup v2
    fun onGoogleAuthSuccess() {
        _googleEmail.value = currentFirebaseEmail()
        syncNow(silent = false)
    }

    fun onGoogleSignedOut() {
        _googleEmail.value = null
        _syncStatus.value = SyncStatus.LocalOnly
        _statusMessage.value = "Te-ai deconectat din contul Google. Datele locale rămân pe telefon."
    }

    fun syncNow(silent: Boolean = false) {
        val repo = syncRepository ?: run {
            _syncStatus.value = SyncStatus.LocalOnly
            return
        }
        val email = currentFirebaseEmail()
        if (email == null) {
            _syncStatus.value = SyncStatus.LocalOnly
            if (!silent) _statusMessage.value = "Conectează-te cu Google pentru sincronizare cloud."
            return
        }
        viewModelScope.launch {
            _syncStatus.value = SyncStatus.Syncing
            val localBundle = repository.buildSyncBundle()
            val result = repo.syncWithCloud(localBundle)
            result.onSuccess { merged ->
                repository.applySyncBundle(merged)
                _googleEmail.value = email
                _syncStatus.value = SyncStatus.Synced(System.currentTimeMillis(), email)
                if (!silent) _statusMessage.value = "Sincronizare cloud completă."
            }.onFailure { err ->
                Log.e(TAG, "Cloud sync failed", err)
                val msg = err.localizedMessage ?: "Sincronizarea a eșuat."
                _syncStatus.value = SyncStatus.Error(msg)
                if (!silent) _statusMessage.value = msg
            }
        }
    }

    suspend fun exportBackupJson(): String =
        repository.exportUnifiedBackupJson(_monthlyAiGoals.value)

    fun importBackupJson(jsonText: String, replaceExisting: Boolean) {
        viewModelScope.launch {
            try {
                val payload = withContext(Dispatchers.Default) {
                    UnifiedBackupCodec.parseJson(jsonText)
                }
                val count = repository.importUnifiedBackup(payload, replaceExisting)
                if (payload.monthlyAiGoals.isNotEmpty() || replaceExisting) {
                    val updated = monthlyGoalStore?.mergeOrReplace(payload.monthlyAiGoals, replaceExisting)
                        ?: if (replaceExisting) payload.monthlyAiGoals else (_monthlyAiGoals.value + payload.monthlyAiGoals)
                    _monthlyAiGoals.value = updated
                }
                runRecurringCheck()
                _statusMessage.value = if (replaceExisting) {
                    "Backup restaurat: $count tranzacții."
                } else {
                    "Backup îmbinat: $count tranzacții noi adăugate."
                }
                if (isSignedInToGoogle()) {
                    syncNow(silent = true)
                }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.e(TAG, "Backup import failed", e)
                _statusMessage.value = "Fișier backup invalid: ${e.localizedMessage ?: "format nerecunoscut"}"
            }
        }
    }

    // Budgets & Preferences
    fun setCategoryBudget(category: TransactionCategory, limit: Double) {
        viewModelScope.launch {
            repository.setCategoryBudget(category, limit)
            if (isSignedInToGoogle()) syncRepository?.pushCategoryBudget(category, limit)
        }
    }

    private fun savePreferencesAndPush(newPrefs: UserPreferences) {
        viewModelScope.launch {
            repository.updatePreferences(newPrefs)
            if (isSignedInToGoogle()) syncRepository?.pushPreferences(newPrefs)
        }
    }

    fun updateMonthlyBudget(budget: Double) {
        if (budget <= 0.0) return
        savePreferencesAndPush(uiState.value.preferences.copy(monthlyBudget = budget))
    }

    fun updateCurrency(currency: String) {
        savePreferencesAndPush(uiState.value.preferences.copy(currency = currency))
    }

    fun updateThemeMode(themeMode: ThemeMode) {
        savePreferencesAndPush(uiState.value.preferences.copy(themeMode = themeMode))
    }

    fun selectAccentPalette(palette: AccentPalette) {
        savePreferencesAndPush(
            uiState.value.preferences.copy(
                accentPalette = palette,
                customAccentHex = if (palette == AccentPalette.CUSTOM) uiState.value.preferences.customAccentHex else null,
            )
        )
    }

    fun setCustomAccentHex(hex: String) {
        savePreferencesAndPush(
            uiState.value.preferences.copy(accentPalette = AccentPalette.CUSTOM, customAccentHex = hex)
        )
    }

    fun selectHeroCardStyle(style: HeroCardStyle) {
        savePreferencesAndPush(uiState.value.preferences.copy(heroCardStyle = style))
    }

    fun setLiquidGlassEnabled(enabled: Boolean) {
        savePreferencesAndPush(uiState.value.preferences.copy(liquidGlassEnabled = enabled))
    }

    fun setGlassIntensity(intensity: Float) {
        savePreferencesAndPush(uiState.value.preferences.copy(glassIntensity = intensity.coerceIn(0.2f, 1f)))
    }

    fun resetAppearance() {
        savePreferencesAndPush(
            uiState.value.preferences.copy(
                themeMode = ThemeMode.DARK,
                accentPalette = AccentPalette.EMERALD,
                customAccentHex = null,
                heroCardStyle = HeroCardStyle.EMERALD,
                liquidGlassEnabled = true,
                glassIntensity = 0.65f,
            )
        )
    }

    // Local Profile / PIN / Biometrics
    fun createProfile(
        displayName: String,
        email: String,
        password: String,
        biometricEnabled: Boolean,
        biometricPreference: BiometricPreference,
    ) {
        viewModelScope.launch {
            _authError.value = null
            repository.createProfile(displayName, email, password, biometricEnabled, biometricPreference)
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

    fun setAuthError(message: String?) { _authError.value = message }
    fun lockApp() {
        _authError.value = null
        _isUnlocked.value = false
    }

    fun updateProfileInfo(displayName: String, email: String) {
        viewModelScope.launch { repository.updateProfileInfo(displayName, email) }
    }

    fun updateBiometricSettings(enabled: Boolean, preference: BiometricPreference) {
        viewModelScope.launch { repository.updateBiometricSettings(enabled, preference) }
    }

    fun clearAllLocalData() {
        viewModelScope.launch {
            repository.clearAllLocalData()
            monthlyGoalStore?.clearAll()
            _monthlyAiGoals.value = emptyMap()
            _chatMessages.value = emptyList()
            _upcomingReminders.value = emptyList()
        }
    }

    companion object {
        fun factory(
            repository: FinanceRepository,
            aiRepository: AiRepository,
            syncRepository: FirestoreSyncRepository? = null,
            monthlyGoalStore: MonthlyGoalStore? = null,
        ): ViewModelProvider.Factory = object : ViewModelProvider.Factory {
            @Suppress("UNCHECKED_CAST")
            override fun <T : ViewModel> create(modelClass: Class<T>): T {
                return FinanceViewModel(repository, aiRepository, syncRepository, monthlyGoalStore) as T
            }
        }
    }
}

private data class BaseStateData(
    val allTx: List<FinanceTransaction>,
    val budgetLimits: Map<TransactionCategory, Double>,
    val prefs: UserPreferences,
    val month: MonthPeriod,
)
