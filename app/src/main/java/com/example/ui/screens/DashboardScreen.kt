package com.example.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.fadeIn
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.ArrowDownward
import androidx.compose.material.icons.rounded.ArrowUpward
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.PieChart
import androidx.compose.material.icons.rounded.Restaurant
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.model.FinanceTransaction
import com.example.model.RecurringRule
import com.example.model.TransactionType
import com.example.model.UserProfile
import com.example.ui.AiUiState
import com.example.ui.FinanceUiState
import com.example.ui.components.GroupedTransactionLedger
import com.example.ui.components.LiveAiBadge
import com.example.ui.components.LuxuryCard
import com.example.ui.components.MiniHealthRing
import com.example.ui.components.MonthSelectorRow
import com.example.ui.components.QuickActionOrb
import com.example.ui.components.glassBorderStroke
import com.example.ui.theme.LocalFinanceColors
import com.example.util.formatAmount

@Composable
fun DashboardScreen(
    state: FinanceUiState,
    aiState: AiUiState,
    userProfile: UserProfile? = null,
    upcomingReminders: List<RecurringRule> = emptyList(),
    onPreviousMonth: () -> Unit,
    onNextMonth: () -> Unit,
    onAddTransaction: (TransactionType) -> Unit,
    onEditTransaction: (FinanceTransaction) -> Unit,
    onEditBudget: () -> Unit,
    onOpenPersonalization: () -> Unit,
    onOpenSettings: () -> Unit,
    onOpenMealVouchers: () -> Unit = {},
    onNavigateToTransactions: () -> Unit,
    onNavigateToStats: () -> Unit,
    onNavigateToAdvisor: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val financeColors = LocalFinanceColors.current
    val currency = state.preferences.currency
    var balanceHidden by rememberSaveable { mutableStateOf(false) }

    val budget = state.preferences.monthlyBudget
    val budgetRatio = if (budget > 0.0) (state.totalExpenses / budget).toFloat() else 0f
    val animatedBudgetProgress by animateFloatAsState(
        targetValue = budgetRatio.coerceIn(0f, 1f),
        animationSpec = spring(stiffness = Spring.StiffnessLow),
        label = "monthly_budget_progress",
    )
    val isBudgetExceeded = budget > 0.0 && state.totalExpenses > budget
    val isBudgetWarning = budget > 0.0 && !isBudgetExceeded && budgetRatio >= 0.8f

    val recentTransactions = state.monthTransactions.take(5)

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = 12.dp, bottom = 120.dp),
        verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
        // Executive Header
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier.weight(1f),
                ) {
                    Box(
                        modifier = Modifier
                            .size(44.dp)
                            .clip(CircleShape)
                            .background(
                                Brush.linearGradient(
                                    colors = listOf(financeColors.heroPalette.mid, financeColors.heroPalette.accent.copy(alpha = 0.85f))
                                )
                            )
                            .border(1.dp, financeColors.heroPalette.accent.copy(alpha = 0.55f), CircleShape),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(
                            text = userProfile?.initials ?: "SM",
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold,
                            color = Color.White,
                        )
                    }
                    Column {
                        Text(
                            text = if (userProfile != null) "Bună, ${userProfile.firstName}" else stringResource(R.string.dashboard_greeting),
                            style = MaterialTheme.typography.headlineSmall,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onBackground,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Text(
                            text = stringResource(R.string.dashboard_subtitle),
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    val btnSurfaceColor = if (financeColors.glass.enabled) {
                        MaterialTheme.colorScheme.surface.copy(alpha = financeColors.glass.cardSurfaceAlpha)
                    } else {
                        MaterialTheme.colorScheme.surface
                    }
                    Surface(
                        shape = CircleShape,
                        color = btnSurfaceColor,
                        border = glassBorderStroke(),
                    ) {
                        IconButton(
                            onClick = onOpenPersonalization,
                            modifier = Modifier.testTag("personalization_button"),
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Palette,
                                contentDescription = stringResource(R.string.cd_personalization),
                                tint = MaterialTheme.colorScheme.primary,
                                modifier = Modifier.size(20.dp),
                            )
                        }
                    }
                    Surface(
                        shape = CircleShape,
                        color = btnSurfaceColor,
                        border = glassBorderStroke(),
                    ) {
                        IconButton(
                            onClick = onOpenSettings,
                            modifier = Modifier.testTag("settings_button"),
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Tune,
                                contentDescription = stringResource(R.string.action_settings),
                                tint = MaterialTheme.colorScheme.onSurface,
                                modifier = Modifier.size(20.dp),
                            )
                        }
                    }
                }
            }
        }

        // Month selector capsule
        item {
            MonthSelectorRow(
                monthLabel = state.selectedMonth.label,
                onPrevious = onPreviousMonth,
                onNext = onNextMonth,
            )
        }

        // Private Wealth Metallic Hero Card (Emerald / Obsidian / Gold)
        item {
            val hero = financeColors.heroPalette
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(30.dp))
                    .background(
                        Brush.linearGradient(
                            colors = listOf(
                                hero.start,
                                hero.mid,
                                hero.end,
                            ),
                            start = Offset(0f, 0f),
                            end = Offset(900f, 700f),
                        )
                    )
                    .border(
                        width = 1.dp,
                        brush = Brush.linearGradient(
                            colors = listOf(
                                hero.accent.copy(alpha = 0.6f),
                                Color.White.copy(alpha = 0.16f),
                                Color.Transparent,
                            )
                        ),
                        shape = RoundedCornerShape(30.dp),
                    ),
            ) {
                // Fine editorial wave curves drawn via Canvas
                Canvas(modifier = Modifier.matchParentSize()) {
                    val w = size.width
                    val h = size.height
                    drawCircle(
                        brush = Brush.radialGradient(
                            colors = listOf(
                                hero.accent.copy(alpha = 0.24f),
                                Color.Transparent,
                            ),
                            center = Offset(w * 0.92f, h * 0.1f),
                            radius = w * 0.55f,
                        ),
                        radius = w * 0.55f,
                        center = Offset(w * 0.92f, h * 0.1f),
                    )
                    val wavePath = Path().apply {
                        moveTo(0f, h * 0.72f)
                        cubicTo(w * 0.28f, h * 0.55f, w * 0.65f, h * 0.88f, w, h * 0.62f)
                    }
                    drawPath(
                        path = wavePath,
                        color = hero.shimmer.copy(alpha = 0.12f),
                        style = Stroke(width = 1.5.dp.toPx()),
                    )
                    val wavePath2 = Path().apply {
                        moveTo(0f, h * 0.84f)
                        cubicTo(w * 0.32f, h * 0.66f, w * 0.7f, h * 0.96f, w, h * 0.74f)
                    }
                    drawPath(
                        path = wavePath2,
                        color = hero.accent.copy(alpha = 0.22f),
                        style = Stroke(width = 1.dp.toPx()),
                    )
                }

                Column(
                    modifier = Modifier.padding(22.dp),
                    verticalArrangement = Arrangement.spacedBy(18.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            Text(
                                text = stringResource(R.string.dashboard_available_balance),
                                style = MaterialTheme.typography.bodyMedium,
                                color = Color.White.copy(alpha = 0.82f),
                            )
                            IconButton(
                                onClick = { balanceHidden = !balanceHidden },
                                modifier = Modifier.testTag("toggle_balance_visibility"),
                            ) {
                                Icon(
                                    imageVector = if (balanceHidden) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                    contentDescription = stringResource(R.string.cd_toggle_balance),
                                    tint = Color.White.copy(alpha = 0.82f),
                                    modifier = Modifier.size(18.dp),
                                )
                            }
                        }
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = Color.Black.copy(alpha = 0.24f),
                            border = BorderStroke(0.6.dp, financeColors.heroPalette.accent.copy(alpha = 0.55f)),
                        ) {
                            Text(
                                text = "${state.savingsRatePercent}% economisit",
                                style = MaterialTheme.typography.labelSmall,
                                color = financeColors.heroPalette.accent,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                            )
                        }
                    }

                    Text(
                        text = if (balanceHidden) "•••••• $currency" else formatAmount(state.balance, currency),
                        style = MaterialTheme.typography.displayLarge,
                        color = Color.White,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.testTag("balance_value"),
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        HeroMetricTile(
                            label = stringResource(R.string.dashboard_income),
                            value = if (balanceHidden) "••••" else formatAmount(state.totalIncome, currency),
                            icon = Icons.Rounded.ArrowDownward,
                            accentColor = Color(0xFF6EF2BE),
                            modifier = Modifier.weight(1f),
                        )
                        HeroMetricTile(
                            label = stringResource(R.string.dashboard_expenses),
                            value = if (balanceHidden) "••••" else formatAmount(state.totalExpenses, currency),
                            icon = Icons.Rounded.ArrowUpward,
                            accentColor = Color(0xFFFFAEA8),
                            modifier = Modifier.weight(1f),
                        )
                    }
                }
            }
        }

        // Separate Meal Vouchers (Bonuri de masă) wallet card — strictly isolated from salary balance
        item {
            LuxuryCard(
                modifier = Modifier
                    .clip(RoundedCornerShape(22.dp))
                    .clickable(onClick = onOpenMealVouchers)
                    .testTag("dashboard_meal_vouchers_card"),
                cornerRadius = 22.dp,
                borderColor = Color(0xFFD68D1F).copy(alpha = 0.45f),
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(
                            Brush.horizontalGradient(
                                colors = listOf(
                                    Color(0xFFD68D1F).copy(alpha = if (financeColors.isDark) 0.18f else 0.14f),
                                    Color.Transparent,
                                )
                            )
                        )
                        .padding(horizontal = 16.dp, vertical = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(42.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(Color(0xFFD68D1F).copy(alpha = 0.2f)),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Restaurant,
                            contentDescription = null,
                            tint = Color(0xFFD68D1F),
                            modifier = Modifier.size(22.dp),
                        )
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = stringResource(R.string.vouchers_title),
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold,
                        )
                        Text(
                            text = "Portofel separat de salariu",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        Text(
                            text = if (balanceHidden) "••••" else formatAmount(state.voucherBalance, currency),
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold,
                            color = Color(0xFFD68D1F),
                        )
                        Icon(
                            imageVector = Icons.AutoMirrored.Rounded.ArrowForward,
                            contentDescription = "Deschide bonuri de masă",
                            tint = Color(0xFFD68D1F),
                            modifier = Modifier.size(16.dp),
                        )
                    }
                }
            }
        }

        // Upcoming Recurring Payment Reminder Banner
        if (upcomingReminders.isNotEmpty()) {
            item {
                val first = upcomingReminders.first()
                LuxuryCard(
                    modifier = Modifier
                        .clip(RoundedCornerShape(18.dp))
                        .clickable(onClick = onNavigateToStats),
                    cornerRadius = 18.dp,
                    borderColor = financeColors.warning.copy(alpha = 0.45f),
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.NotificationsActive,
                            contentDescription = null,
                            tint = financeColors.warning,
                            modifier = Modifier.size(20.dp),
                        )
                        Text(
                            text = if (upcomingReminders.size == 1) {
                                "Plată apropiată: ${first.title} (${formatAmount(first.amount, currency)})"
                            } else {
                                "${upcomingReminders.size} plăți recurente scadente în curând (${first.title}…)"
                            },
                            style = MaterialTheme.typography.bodySmall,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.weight(1f),
                        )
                    }
                }
            }
        }

        // Luxury Quick Action Orbs
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                QuickActionOrb(
                    icon = Icons.Rounded.ArrowUpward,
                    label = stringResource(R.string.dashboard_quick_expense),
                    accentColor = financeColors.expense,
                    containerColor = financeColors.expenseContainer,
                    onClick = { onAddTransaction(TransactionType.EXPENSE) },
                    testTag = "quick_add_expense",
                    modifier = Modifier.weight(1f),
                )
                QuickActionOrb(
                    icon = Icons.Rounded.ArrowDownward,
                    label = stringResource(R.string.dashboard_quick_income),
                    accentColor = financeColors.income,
                    containerColor = financeColors.incomeContainer,
                    onClick = { onAddTransaction(TransactionType.INCOME) },
                    testTag = "quick_add_income",
                    modifier = Modifier.weight(1f),
                )
                QuickActionOrb(
                    icon = Icons.Rounded.PieChart,
                    label = stringResource(R.string.dashboard_quick_budgets),
                    accentColor = MaterialTheme.colorScheme.primary,
                    containerColor = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.7f),
                    onClick = onNavigateToStats,
                    testTag = "quick_budgets",
                    modifier = Modifier.weight(1f),
                )
                QuickActionOrb(
                    icon = Icons.Rounded.AutoAwesome,
                    label = stringResource(R.string.dashboard_quick_ai),
                    accentColor = financeColors.gold,
                    containerColor = MaterialTheme.colorScheme.tertiaryContainer,
                    onClick = onNavigateToAdvisor,
                    testTag = "quick_ai_advisor",
                    modifier = Modifier.weight(1f),
                )
            }
        }

        // Gemini Live AI Financial Pulse Card
        item {
            LuxuryCard(
                modifier = Modifier
                    .clip(RoundedCornerShape(24.dp))
                    .clickable(onClick = onNavigateToAdvisor)
                    .testTag("dashboard_ai_card"),
                borderColor = financeColors.gold.copy(alpha = 0.35f),
            ) {
                Column(
                    modifier = Modifier
                        .background(
                            Brush.horizontalGradient(
                                colors = listOf(
                                    MaterialTheme.colorScheme.tertiaryContainer.copy(alpha = if (financeColors.isDark) 0.45f else 0.5f),
                                    Color.Transparent,
                                )
                            )
                        )
                        .padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.AutoAwesome,
                                contentDescription = null,
                                tint = financeColors.gold,
                                modifier = Modifier.size(18.dp),
                            )
                            Text(
                                text = stringResource(R.string.dashboard_ai_card_title),
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold,
                            )
                        }
                        LiveAiBadge()
                    }

                    when (aiState) {
                        is AiUiState.Loading -> {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                            ) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(22.dp),
                                    strokeWidth = 2.5.dp,
                                    color = financeColors.gold,
                                )
                                Text(
                                    text = "Gemini analizează istoricul și bugetul tău…",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        }

                        is AiUiState.Error -> {
                            Text(
                                text = aiState.message,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.error,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }

                        is AiUiState.Success -> {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(14.dp),
                            ) {
                                MiniHealthRing(score = aiState.result.healthScore)
                                Column(
                                    modifier = Modifier.weight(1f),
                                    verticalArrangement = Arrangement.spacedBy(3.dp),
                                ) {
                                    Text(
                                        text = aiState.result.headline,
                                        style = MaterialTheme.typography.titleSmall,
                                        fontWeight = FontWeight.Bold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    Text(
                                        text = aiState.result.insights.firstOrNull()?.description
                                            ?: aiState.result.summary,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                            }
                        }
                    }

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        Text(
                            text = stringResource(R.string.dashboard_ai_card_cta),
                            style = MaterialTheme.typography.labelLarge,
                            color = financeColors.gold,
                        )
                        Icon(
                            imageVector = Icons.AutoMirrored.Rounded.ArrowForward,
                            contentDescription = null,
                            tint = financeColors.gold,
                            modifier = Modifier.size(16.dp),
                        )
                    }
                }
            }
        }

        // Monthly Budget & Daily Allowance Card
        item {
            val barColor = when {
                isBudgetExceeded -> financeColors.expense
                isBudgetWarning -> financeColors.warning
                else -> MaterialTheme.colorScheme.primary
            }

            LuxuryCard {
                Column(
                    modifier = Modifier.padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                text = stringResource(R.string.dashboard_monthly_budget),
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold,
                            )
                            Text(
                                text = if (isBudgetExceeded) {
                                    stringResource(
                                        R.string.dashboard_budget_exceeded,
                                        formatAmount(state.totalExpenses - budget, currency),
                                    )
                                } else {
                                    stringResource(
                                        R.string.dashboard_budget_remaining,
                                        formatAmount((budget - state.totalExpenses).coerceAtLeast(0.0), currency),
                                    )
                                },
                                style = MaterialTheme.typography.bodySmall,
                                color = if (isBudgetExceeded) financeColors.expense else MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            if (!isBudgetExceeded) {
                                Surface(
                                    shape = RoundedCornerShape(999.dp),
                                    color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.7f),
                                ) {
                                    Text(
                                        text = stringResource(
                                            R.string.dashboard_daily_allowance,
                                            formatAmount(state.dailyAllowance, currency),
                                        ),
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = FontWeight.SemiBold,
                                        color = MaterialTheme.colorScheme.onPrimaryContainer,
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                                    )
                                }
                            }
                            IconButton(
                                onClick = onEditBudget,
                                modifier = Modifier.testTag("edit_budget_button"),
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Edit,
                                    contentDescription = stringResource(R.string.cd_budget_edit),
                                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.size(18.dp),
                                )
                            }
                        }
                    }

                    LinearProgressIndicator(
                        progress = { animatedBudgetProgress },
                        color = barColor,
                        trackColor = MaterialTheme.colorScheme.surfaceVariant,
                        strokeCap = StrokeCap.Round,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(10.dp)
                            .clip(RoundedCornerShape(999.dp)),
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Text(
                            text = "${formatAmount(state.totalExpenses, currency)} (${(budgetRatio * 100).toInt()}%)",
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            color = barColor,
                        )
                        Text(
                            text = stringResource(R.string.dashboard_budget_of, formatAmount(budget, currency)),
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
        }

        // Top Spending Categories horizontal strip
        if (state.expenseStats.isNotEmpty()) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = stringResource(R.string.dashboard_top_categories),
                        style = MaterialTheme.typography.titleLarge,
                        color = MaterialTheme.colorScheme.onBackground,
                    )
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        items(state.expenseStats.take(5), key = { it.category.name }) { stat ->
                            Surface(
                                shape = RoundedCornerShape(20.dp),
                                color = if (financeColors.glass.enabled) {
                                    MaterialTheme.colorScheme.surface.copy(alpha = financeColors.glass.cardSurfaceAlpha)
                                } else {
                                    MaterialTheme.colorScheme.surface
                                },
                                border = glassBorderStroke(),
                                modifier = Modifier
                                    .width(142.dp)
                                    .clip(RoundedCornerShape(20.dp))
                                    .clickable(onClick = onNavigateToStats),
                            ) {
                                Column(
                                    modifier = Modifier.padding(14.dp),
                                    verticalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .size(34.dp)
                                                .clip(RoundedCornerShape(10.dp))
                                                .background(stat.category.color.copy(alpha = 0.16f)),
                                            contentAlignment = Alignment.Center,
                                        ) {
                                            Icon(
                                                imageVector = stat.category.icon,
                                                contentDescription = null,
                                                tint = stat.category.color,
                                                modifier = Modifier.size(18.dp),
                                            )
                                        }
                                        Text(
                                            text = "${(stat.percentage * 100).toInt()}%",
                                            style = MaterialTheme.typography.labelSmall,
                                            fontWeight = FontWeight.Bold,
                                            color = stat.category.color,
                                        )
                                    }
                                    Column {
                                        Text(
                                            text = stat.category.label,
                                            style = MaterialTheme.typography.labelMedium,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                        Text(
                                            text = formatAmount(stat.amount, currency),
                                            style = MaterialTheme.typography.titleSmall,
                                            fontWeight = FontWeight.Bold,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }
                                    LinearProgressIndicator(
                                        progress = { stat.percentage.coerceIn(0f, 1f) },
                                        color = stat.category.color,
                                        trackColor = MaterialTheme.colorScheme.surfaceVariant,
                                        strokeCap = StrokeCap.Round,
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .height(4.dp)
                                            .clip(RoundedCornerShape(999.dp)),
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // Recent Activity header + ledger
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = stringResource(R.string.dashboard_recent_transactions),
                    style = MaterialTheme.typography.titleLarge,
                    color = MaterialTheme.colorScheme.onBackground,
                )
                if (state.allTransactions.isNotEmpty()) {
                    TextButton(
                        onClick = onNavigateToTransactions,
                        modifier = Modifier.testTag("see_all_transactions_button"),
                    ) {
                        Text(stringResource(R.string.action_see_all))
                    }
                }
            }
        }

        if (recentTransactions.isEmpty()) {
            item {
                AnimatedVisibility(visible = true, enter = fadeIn()) {
                    LuxuryCard {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(26.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            Image(
                                painter = painterResource(id = R.drawable.img_empty_wallet),
                                contentDescription = stringResource(R.string.cd_empty_wallet),
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .size(144.dp)
                                    .clip(RoundedCornerShape(24.dp)),
                            )
                            Text(
                                text = stringResource(R.string.dashboard_empty_title),
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold,
                                textAlign = TextAlign.Center,
                            )
                            Text(
                                text = stringResource(R.string.dashboard_empty_message),
                                style = MaterialTheme.typography.bodyMedium,
                                textAlign = TextAlign.Center,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                            Button(
                                onClick = { onAddTransaction(TransactionType.EXPENSE) },
                                shape = RoundedCornerShape(16.dp),
                                modifier = Modifier
                                    .height(48.dp)
                                    .testTag("empty_add_transaction_button"),
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Add,
                                    contentDescription = null,
                                    modifier = Modifier.size(18.dp),
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(stringResource(R.string.dashboard_empty_cta))
                            }
                        }
                    }
                }
            }
        } else {
            item {
                GroupedTransactionLedger(
                    transactions = recentTransactions,
                    currency = currency,
                    onTransactionClick = onEditTransaction,
                )
            }
        }
    }
}

@Composable
private fun HeroMetricTile(
    label: String,
    value: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    accentColor: Color,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(18.dp),
        color = Color.Black.copy(alpha = 0.2f),
        border = BorderStroke(0.6.dp, Color.White.copy(alpha = 0.14f)),
    ) {
        Row(
            modifier = Modifier.padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(9.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(30.dp)
                    .clip(CircleShape)
                    .background(accentColor.copy(alpha = 0.18f)),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = accentColor,
                    modifier = Modifier.size(16.dp),
                )
            }
            Column {
                Text(
                    text = label,
                    style = MaterialTheme.typography.labelSmall,
                    color = Color.White.copy(alpha = 0.72f),
                )
                Text(
                    text = value,
                    style = MaterialTheme.typography.labelLarge,
                    color = Color.White,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}
