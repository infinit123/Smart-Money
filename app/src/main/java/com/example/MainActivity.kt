package com.example

import android.os.Bundle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.Crossfade
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Analytics
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.ReceiptLong
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Analytics
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.ReceiptLong
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.data.ai.FirebaseAiRepository
import com.example.data.ai.configureAppCheck
import com.example.data.local.FinanceDatabase
import com.example.data.repository.FinanceRepository
import com.example.model.CategoryBudget
import com.example.model.FinanceTransaction
import com.example.model.ThemeMode
import com.example.model.TransactionType
import com.example.model.UserProfile
import com.example.ui.AppTab
import com.example.ui.FinanceViewModel
import com.example.ui.components.AddEditTransactionSheet
import com.example.ui.components.AmbientGlassBackground
import com.example.ui.components.EditCategoryBudgetDialog
import com.example.ui.components.EditMonthlyBudgetDialog
import com.example.ui.components.SettingsDialog
import com.example.ui.components.glassBorderStroke
import com.example.ui.components.glassSheenBrush
import com.example.ui.screens.AiAdvisorScreen
import com.example.ui.screens.AuthScreen
import com.example.ui.screens.DashboardScreen
import com.example.ui.screens.PersonalizationScreen
import com.example.ui.screens.StatsScreen
import com.example.ui.screens.TransactionsScreen
import com.example.ui.theme.BaniSmartTheme
import com.example.ui.theme.LocalFinanceColors
import com.example.util.defaultTimestampForMonth

private data class NavDestination(
    val tab: AppTab,
    val labelRes: Int,
    val selectedIcon: ImageVector,
    val unselectedIcon: ImageVector,
)

private val navDestinations = listOf(
    NavDestination(AppTab.DASHBOARD, R.string.nav_dashboard, Icons.Rounded.Home, Icons.Outlined.Home),
    NavDestination(AppTab.TRANSACTIONS, R.string.nav_transactions, Icons.Rounded.ReceiptLong, Icons.Outlined.ReceiptLong),
    NavDestination(AppTab.STATS, R.string.nav_stats, Icons.Rounded.Analytics, Icons.Outlined.Analytics),
    NavDestination(AppTab.ADVISOR, R.string.nav_advisor, Icons.Rounded.AutoAwesome, Icons.Outlined.AutoAwesome),
)

class MainActivity : FragmentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // STEP 1: Configure Firebase App Check with launch intent before UI, ViewModels, or Firebase calls
        configureAppCheck(this, intent)

        enableEdgeToEdge()

        val database = FinanceDatabase.getInstance(applicationContext)
        val repository = FinanceRepository(database.financeDao())
        val aiRepository = FirebaseAiRepository()

        setContent {
            val viewModel: FinanceViewModel = viewModel(
                factory = FinanceViewModel.factory(repository, aiRepository),
            )
            val uiState by viewModel.uiState.collectAsStateWithLifecycle()
            val aiState by viewModel.aiState.collectAsStateWithLifecycle()
            val chatMessages by viewModel.chatMessages.collectAsStateWithLifecycle()
            val isChatSending by viewModel.isChatSending.collectAsStateWithLifecycle()
            val userProfile by viewModel.userProfile.collectAsStateWithLifecycle()
            val isProfileLoaded by viewModel.isProfileLoaded.collectAsStateWithLifecycle()
            val isUnlocked by viewModel.isUnlocked.collectAsStateWithLifecycle()
            val authError by viewModel.authError.collectAsStateWithLifecycle()

            val systemDark = isSystemInDarkTheme()
            val useDarkTheme = when (uiState.preferences.themeMode) {
                ThemeMode.SYSTEM -> systemDark
                ThemeMode.LIGHT -> false
                ThemeMode.DARK -> true
            }

            BaniSmartTheme(
                darkTheme = useDarkTheme,
                preferences = uiState.preferences,
            ) {
                AmbientGlassBackground {
                    when {
                        !isProfileLoaded -> {
                            Box(
                                modifier = Modifier.fillMaxSize(),
                                contentAlignment = Alignment.Center,
                            ) {
                                CircularProgressIndicator(
                                    color = MaterialTheme.colorScheme.primary,
                                    strokeWidth = 3.dp,
                                )
                            }
                        }

                        !isUnlocked -> {
                            AuthScreen(
                                profile = userProfile,
                                activity = this@MainActivity,
                                authError = authError,
                                onClearError = { viewModel.setAuthError(null) },
                                onCreateProfile = viewModel::createProfile,
                                onUnlockWithPassword = viewModel::unlockWithPassword,
                                onUnlockWithBiometric = viewModel::unlockWithBiometric,
                                onBiometricError = { msg -> viewModel.setAuthError(msg) },
                            )
                        }

                        else -> {
                            SmartMoneyApp(
                                viewModel = viewModel,
                                uiState = uiState,
                                userProfile = userProfile,
                                aiState = aiState,
                                chatMessages = chatMessages,
                                isChatSending = isChatSending,
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SmartMoneyApp(
    viewModel: FinanceViewModel,
    uiState: com.example.ui.FinanceUiState,
    userProfile: UserProfile?,
    aiState: com.example.ui.AiUiState,
    chatMessages: List<com.example.model.AdvisorChatMessage>,
    isChatSending: Boolean,
) {
    var currentTab by remember { mutableStateOf(AppTab.DASHBOARD) }
    var showPersonalization by remember { mutableStateOf(false) }
    var showTransactionSheet by remember { mutableStateOf(false) }
    var editingTransaction by remember { mutableStateOf<FinanceTransaction?>(null) }
    var newTransactionType by remember { mutableStateOf(TransactionType.EXPENSE) }
    var pendingDeleteTransaction by remember { mutableStateOf<FinanceTransaction?>(null) }
    var showEditMonthlyBudget by remember { mutableStateOf(false) }
    var editingCategoryBudget by remember { mutableStateOf<CategoryBudget?>(null) }
    var showSettings by remember { mutableStateOf(false) }

    if (showPersonalization) {
        Scaffold(
            modifier = Modifier.fillMaxSize(),
            containerColor = Color.Transparent,
            contentWindowInsets = WindowInsets.safeDrawing,
        ) { innerPadding ->
            PersonalizationScreen(
                preferences = uiState.preferences,
                onBack = { showPersonalization = false },
                onSelectThemeMode = viewModel::updateThemeMode,
                onSelectPalette = viewModel::selectAccentPalette,
                onSetCustomAccentHex = viewModel::setCustomAccentHex,
                onSelectHeroCardStyle = viewModel::selectHeroCardStyle,
                onToggleLiquidGlass = viewModel::setLiquidGlassEnabled,
                onSetGlassIntensity = viewModel::setGlassIntensity,
                onResetAppearance = viewModel::resetAppearance,
                modifier = Modifier.padding(innerPadding),
            )
        }
        return
    }

    BackHandler(enabled = currentTab != AppTab.DASHBOARD) {
        currentTab = AppTab.DASHBOARD
    }

    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val useNavRail = maxWidth >= 600.dp
        val financeColors = LocalFinanceColors.current

        Scaffold(
            modifier = Modifier.fillMaxSize(),
            containerColor = Color.Transparent,
            contentWindowInsets = WindowInsets.safeDrawing,
            floatingActionButton = {
                if (useNavRail) {
                    FloatingActionButton(
                        onClick = {
                            editingTransaction = null
                            newTransactionType = TransactionType.EXPENSE
                            showTransactionSheet = true
                        },
                        shape = RoundedCornerShape(18.dp),
                        containerColor = MaterialTheme.colorScheme.primary,
                        contentColor = MaterialTheme.colorScheme.onPrimary,
                        modifier = Modifier.testTag("add_transaction_fab"),
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Add,
                            contentDescription = stringResource(R.string.action_add_transaction),
                        )
                    }
                }
            },
        ) { innerPadding ->
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding),
            ) {
                Row(modifier = Modifier.fillMaxSize()) {
                    if (useNavRail) {
                        val railBg = if (financeColors.glass.enabled) {
                            MaterialTheme.colorScheme.surface.copy(alpha = financeColors.glass.dockSurfaceAlpha)
                        } else {
                            MaterialTheme.colorScheme.surface
                        }
                        NavigationRail(
                            containerColor = railBg,
                            modifier = Modifier.windowInsetsPadding(WindowInsets.navigationBars),
                        ) {
                            Spacer(modifier = Modifier.weight(0.15f))
                            navDestinations.forEach { destination ->
                                val selected = currentTab == destination.tab
                                NavigationRailItem(
                                    selected = selected,
                                    onClick = { currentTab = destination.tab },
                                    icon = {
                                        Icon(
                                            imageVector = if (selected) destination.selectedIcon else destination.unselectedIcon,
                                            contentDescription = stringResource(destination.labelRes),
                                        )
                                    },
                                    label = { Text(stringResource(destination.labelRes)) },
                                    modifier = Modifier.testTag("rail_${destination.tab.route}"),
                                )
                            }
                            Spacer(modifier = Modifier.weight(1f))
                        }
                    }

                    Box(
                        modifier = Modifier.fillMaxSize(),
                        contentAlignment = Alignment.TopCenter,
                    ) {
                        Crossfade(
                            targetState = currentTab,
                            label = "tab_crossfade",
                            modifier = Modifier
                                .fillMaxSize()
                                .widthIn(max = if (useNavRail) 760.dp else 600.dp),
                        ) { tab ->
                            when (tab) {
                                AppTab.DASHBOARD -> DashboardScreen(
                                    state = uiState,
                                    aiState = aiState,
                                    userProfile = userProfile,
                                    onPreviousMonth = viewModel::previousMonth,
                                    onNextMonth = viewModel::nextMonth,
                                    onAddTransaction = { type ->
                                        editingTransaction = null
                                        newTransactionType = type
                                        showTransactionSheet = true
                                    },
                                    onEditTransaction = { tx ->
                                        editingTransaction = tx
                                        showTransactionSheet = true
                                    },
                                    onEditBudget = { showEditMonthlyBudget = true },
                                    onOpenPersonalization = { showPersonalization = true },
                                    onOpenSettings = { showSettings = true },
                                    onNavigateToTransactions = { currentTab = AppTab.TRANSACTIONS },
                                    onNavigateToStats = { currentTab = AppTab.STATS },
                                    onNavigateToAdvisor = { currentTab = AppTab.ADVISOR },
                                )

                                AppTab.TRANSACTIONS -> TransactionsScreen(
                                    state = uiState,
                                    onSearchQueryChange = viewModel::updateSearchQuery,
                                    onFilterChange = viewModel::updateFilter,
                                    onCategoryFilterChange = viewModel::updateCategoryFilter,
                                    onClearFilters = viewModel::clearFilters,
                                    onEditTransaction = { tx ->
                                        editingTransaction = tx
                                        showTransactionSheet = true
                                    },
                                )

                                AppTab.STATS -> StatsScreen(
                                    state = uiState,
                                    onPreviousMonth = viewModel::previousMonth,
                                    onNextMonth = viewModel::nextMonth,
                                    onEditCategoryBudget = { budget ->
                                        editingCategoryBudget = budget
                                    },
                                )

                                AppTab.ADVISOR -> AiAdvisorScreen(
                                    monthLabel = uiState.selectedMonth.label,
                                    aiState = aiState,
                                    chatMessages = chatMessages,
                                    isChatSending = isChatSending,
                                    onRefreshAnalysis = viewModel::refreshAiAnalysis,
                                    onAskQuestion = viewModel::askAdvisor,
                                )
                            }
                        }
                    }
                }

                // Floating Luxury Capsule Bottom Navigation Dock (compact screens)
                if (!useNavRail) {
                    FloatingNavigationDock(
                        currentTab = currentTab,
                        onSelectTab = { currentTab = it },
                        onAddClick = {
                            editingTransaction = null
                            newTransactionType = TransactionType.EXPENSE
                            showTransactionSheet = true
                        },
                        modifier = Modifier
                            .align(Alignment.BottomCenter)
                            .navigationBarsPadding()
                            .padding(horizontal = 16.dp, vertical = 10.dp),
                    )
                }
            }
        }
    }

    if (showTransactionSheet) {
        val defaultTs = defaultTimestampForMonth(
            uiState.selectedMonth.year,
            uiState.selectedMonth.monthIndex,
        )
        AddEditTransactionSheet(
            initialTransaction = editingTransaction,
            initialType = newTransactionType,
            defaultTimestamp = defaultTs,
            currency = uiState.preferences.currency,
            onDismiss = {
                showTransactionSheet = false
                editingTransaction = null
            },
            onSave = viewModel::saveTransaction,
            onDelete = { id ->
                val target = uiState.allTransactions.firstOrNull { it.id == id }
                if (target != null) {
                    pendingDeleteTransaction = target
                } else {
                    viewModel.deleteTransaction(id)
                }
            },
        )
    }

    pendingDeleteTransaction?.let { target ->
        val glass = LocalFinanceColors.current.glass
        val dialogBg = if (glass.enabled) {
            MaterialTheme.colorScheme.surfaceContainerHigh.copy(alpha = glass.cardSurfaceAlpha.coerceAtLeast(0.86f))
        } else {
            MaterialTheme.colorScheme.surfaceContainerHigh
        }
        AlertDialog(
            onDismissRequest = { pendingDeleteTransaction = null },
            containerColor = dialogBg,
            title = { Text(stringResource(R.string.transactions_delete_title)) },
            text = { Text(stringResource(R.string.transactions_delete_message, target.title)) },
            confirmButton = {
                TextButton(
                    onClick = {
                        viewModel.deleteTransaction(target.id)
                        pendingDeleteTransaction = null
                    },
                    colors = ButtonDefaults.textButtonColors(contentColor = MaterialTheme.colorScheme.error),
                ) {
                    Text(stringResource(R.string.action_delete))
                }
            },
            dismissButton = {
                TextButton(onClick = { pendingDeleteTransaction = null }) {
                    Text(stringResource(R.string.action_cancel))
                }
            },
        )
    }

    if (showEditMonthlyBudget) {
        EditMonthlyBudgetDialog(
            currentBudget = uiState.preferences.monthlyBudget,
            currency = uiState.preferences.currency,
            onDismiss = { showEditMonthlyBudget = false },
            onSave = viewModel::updateMonthlyBudget,
        )
    }

    editingCategoryBudget?.let { budget ->
        EditCategoryBudgetDialog(
            category = budget.category,
            currentLimit = budget.monthlyLimit,
            currency = uiState.preferences.currency,
            onDismiss = { editingCategoryBudget = null },
            onSave = { limit ->
                viewModel.setCategoryBudget(budget.category, limit)
            },
        )
    }

    if (showSettings) {
        SettingsDialog(
            preferences = uiState.preferences,
            userProfile = userProfile,
            onDismiss = { showSettings = false },
            onOpenPersonalization = { showPersonalization = true },
            onUpdateBudget = viewModel::updateMonthlyBudget,
            onUpdateCurrency = viewModel::updateCurrency,
            onUpdateThemeMode = viewModel::updateThemeMode,
            onUpdateProfileInfo = viewModel::updateProfileInfo,
            onUpdateBiometric = viewModel::updateBiometricSettings,
            onLockApp = viewModel::lockApp,
            onClearAllData = viewModel::clearAllLocalData,
        )
    }
}

@Composable
private fun FloatingNavigationDock(
    currentTab: AppTab,
    onSelectTab: (AppTab) -> Unit,
    onAddClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val financeColors = LocalFinanceColors.current
    val glass = financeColors.glass
    val dockColor = if (glass.enabled) {
        financeColors.dockSurface.copy(alpha = glass.dockSurfaceAlpha)
    } else {
        financeColors.dockSurface
    }

    Surface(
        modifier = modifier
            .fillMaxWidth()
            .widthIn(max = 460.dp),
        shape = RoundedCornerShape(32.dp),
        color = dockColor,
        border = glassBorderStroke(),
        shadowElevation = if (glass.enabled) 10.dp else 14.dp,
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(glassSheenBrush())
                .padding(horizontal = 8.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            DockNavItem(
                destination = navDestinations[0],
                selected = currentTab == navDestinations[0].tab,
                onClick = { onSelectTab(navDestinations[0].tab) },
                modifier = Modifier.weight(1f),
            )
            DockNavItem(
                destination = navDestinations[1],
                selected = currentTab == navDestinations[1].tab,
                onClick = { onSelectTab(navDestinations[1].tab) },
                modifier = Modifier.weight(1f),
            )

            // Center Metallic Quick Add Orb harmonized with active hero/accent palette
            Box(
                modifier = Modifier
                    .padding(horizontal = 6.dp)
                    .size(52.dp)
                    .clip(CircleShape)
                    .background(
                        Brush.linearGradient(
                            colors = listOf(
                                financeColors.heroPalette.mid,
                                MaterialTheme.colorScheme.primary,
                            )
                        )
                    )
                    .border(
                        width = 0.8.dp,
                        color = financeColors.heroPalette.accent.copy(alpha = 0.5f),
                        shape = CircleShape,
                    )
                    .clickable(onClick = onAddClick)
                    .testTag("add_transaction_fab"),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = Icons.Rounded.Add,
                    contentDescription = stringResource(R.string.action_add_transaction),
                    tint = Color.White,
                    modifier = Modifier.size(28.dp),
                )
            }

            DockNavItem(
                destination = navDestinations[2],
                selected = currentTab == navDestinations[2].tab,
                onClick = { onSelectTab(navDestinations[2].tab) },
                modifier = Modifier.weight(1f),
            )
            DockNavItem(
                destination = navDestinations[3],
                selected = currentTab == navDestinations[3].tab,
                onClick = { onSelectTab(navDestinations[3].tab) },
                modifier = Modifier.weight(1f),
            )
        }
    }
}

@Composable
private fun DockNavItem(
    destination: NavDestination,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val activeColor = MaterialTheme.colorScheme.primary
    val inactiveColor = MaterialTheme.colorScheme.onSurfaceVariant

    Column(
        modifier = modifier
            .clip(RoundedCornerShape(22.dp))
            .background(
                if (selected) activeColor.copy(alpha = 0.14f) else Color.Transparent
            )
            .clickable(onClick = onClick)
            .padding(vertical = 7.dp, horizontal = 4.dp)
            .testTag("nav_${destination.tab.route}"),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        Icon(
            imageVector = if (selected) destination.selectedIcon else destination.unselectedIcon,
            contentDescription = stringResource(destination.labelRes),
            tint = if (selected) activeColor else inactiveColor,
            modifier = Modifier.size(22.dp),
        )
        Text(
            text = stringResource(destination.labelRes),
            style = MaterialTheme.typography.labelSmall,
            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
            color = if (selected) activeColor else inactiveColor,
            maxLines = 1,
        )
    }
}
