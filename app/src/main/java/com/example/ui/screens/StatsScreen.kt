package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.model.CategoryBudget
import com.example.model.RecurringRule
import com.example.model.SavingsGoal
import com.example.model.TransactionCategory
import com.example.ui.FinanceUiState
import com.example.ui.components.DonutExpenseChart
import com.example.ui.components.IncomeExpenseBarChart
import com.example.ui.components.LuxuryCard
import com.example.ui.components.MonthSelectorRow
import com.example.ui.components.RecurringGoalsSection
import com.example.ui.theme.LocalFinanceColors
import com.example.util.formatAmount

@Composable
fun StatsScreen(
    state: FinanceUiState,
    onPreviousMonth: () -> Unit,
    onNextMonth: () -> Unit,
    onEditCategoryBudget: (CategoryBudget) -> Unit,
    onUpsertRecurringRule: (RecurringRule) -> Unit = {},
    onDeleteRecurringRule: (String) -> Unit = {},
    onUpsertSavingsGoal: (SavingsGoal) -> Unit = {},
    onContributeGoal: (SavingsGoal, Double) -> Unit = { _, _ -> },
    onDeleteSavingsGoal: (String) -> Unit = {},
    onRequestNotificationPermission: () -> Unit = {},
    modifier: Modifier = Modifier,
) {
    val financeColors = LocalFinanceColors.current
    val currency = state.preferences.currency
    var selectedCategory by remember(state.selectedMonth) { mutableStateOf<TransactionCategory?>(null) }

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = 12.dp, bottom = 120.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        item {
            Text(
                text = stringResource(R.string.stats_title),
                style = MaterialTheme.typography.headlineLarge,
                color = MaterialTheme.colorScheme.onBackground,
            )
        }

        item {
            MonthSelectorRow(
                monthLabel = state.selectedMonth.label,
                onPrevious = onPreviousMonth,
                onNext = onNextMonth,
            )
        }

        // Donut chart luxury card
        item {
            LuxuryCard {
                Column(
                    modifier = Modifier.padding(20.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = stringResource(R.string.stats_category_breakdown),
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                        )
                        if (state.expenseStats.isNotEmpty()) {
                            Text(
                                text = stringResource(R.string.stats_tap_hint),
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }

                    DonutExpenseChart(
                        stats = state.expenseStats,
                        totalExpenses = state.totalExpenses,
                        currency = currency,
                        selectedCategory = selectedCategory,
                    )

                    if (state.expenseStats.isEmpty()) {
                        Text(
                            text = stringResource(R.string.stats_no_expenses),
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    } else {
                        Column(
                            modifier = Modifier.fillMaxWidth(),
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            state.expenseStats.forEach { stat ->
                                val isSelected = selectedCategory == stat.category
                                Surface(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(14.dp))
                                        .clickable {
                                            selectedCategory = if (isSelected) null else stat.category
                                        },
                                    shape = RoundedCornerShape(14.dp),
                                    color = if (isSelected) {
                                        stat.category.color.copy(alpha = 0.14f)
                                    } else {
                                        MaterialTheme.colorScheme.surfaceContainerLow
                                    },
                                    border = if (isSelected) {
                                        BorderStroke(1.dp, stat.category.color.copy(alpha = 0.5f))
                                    } else null,
                                ) {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(horizontal = 12.dp, vertical = 11.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .size(11.dp)
                                                .clip(CircleShape)
                                                .background(stat.category.color),
                                        )
                                        Spacer(modifier = Modifier.width(10.dp))
                                        Text(
                                            text = stat.category.label,
                                            style = MaterialTheme.typography.bodyMedium,
                                            fontWeight = FontWeight.Medium,
                                            modifier = Modifier.weight(1f),
                                        )
                                        Text(
                                            text = "${(stat.percentage * 100).toInt()}%",
                                            style = MaterialTheme.typography.labelMedium,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        )
                                        Spacer(modifier = Modifier.width(12.dp))
                                        Text(
                                            text = formatAmount(stat.amount, currency),
                                            style = MaterialTheme.typography.labelLarge,
                                            fontWeight = FontWeight.Bold,
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // 6-Month Cashflow Bar Chart
        item {
            LuxuryCard {
                Column(
                    modifier = Modifier.padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Text(
                        text = stringResource(R.string.stats_income_vs_expense),
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                        LegendDot(
                            color = financeColors.income,
                            label = stringResource(R.string.dashboard_income),
                        )
                        LegendDot(
                            color = financeColors.expense,
                            label = stringResource(R.string.dashboard_expenses),
                        )
                    }
                    IncomeExpenseBarChart(comparisons = state.monthlyComparisons)
                }
            }
        }

        // Category Budgets section
        item {
            Text(
                text = stringResource(R.string.stats_category_budgets),
                style = MaterialTheme.typography.titleLarge,
                color = MaterialTheme.colorScheme.onBackground,
            )
        }

        items(state.categoryBudgets, key = { it.category.name }) { budget ->
            val hasLimit = budget.monthlyLimit > 0.0
            val barColor = when {
                budget.isExceeded -> financeColors.expense
                hasLimit && budget.progress >= 0.8f -> financeColors.warning
                else -> budget.category.color
            }
            val statusText = when {
                !hasLimit -> null
                budget.isExceeded -> stringResource(R.string.stats_status_exceeded)
                budget.progress >= 0.8f -> stringResource(R.string.stats_status_warning)
                else -> stringResource(R.string.stats_status_ok)
            }
            val statusBg = when {
                budget.isExceeded -> financeColors.expenseContainer
                budget.progress >= 0.8f -> MaterialTheme.colorScheme.tertiaryContainer
                else -> financeColors.incomeContainer
            }
            val statusFg = when {
                budget.isExceeded -> financeColors.expense
                budget.progress >= 0.8f -> financeColors.gold
                else -> financeColors.income
            }

            LuxuryCard(
                modifier = Modifier
                    .clip(RoundedCornerShape(20.dp))
                    .clickable { onEditCategoryBudget(budget) }
                    .testTag("category_budget_card_${budget.category.name.lowercase()}"),
                cornerRadius = 20.dp,
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Box(
                            modifier = Modifier
                                .size(40.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(budget.category.color.copy(alpha = 0.14f)),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                imageVector = budget.category.icon,
                                contentDescription = null,
                                tint = budget.category.color,
                                modifier = Modifier.size(20.dp),
                            )
                        }
                        Spacer(modifier = Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = budget.category.label,
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.SemiBold,
                            )
                            Text(
                                text = if (hasLimit) {
                                    "${formatAmount(budget.spent, currency)} / ${formatAmount(budget.monthlyLimit, currency)}"
                                } else {
                                    "${formatAmount(budget.spent, currency)} • ${stringResource(R.string.stats_set_budget)}"
                                },
                                style = MaterialTheme.typography.bodySmall,
                                color = if (budget.isExceeded) financeColors.expense else MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        if (statusText != null) {
                            Surface(
                                shape = RoundedCornerShape(999.dp),
                                color = statusBg,
                            ) {
                                Text(
                                    text = statusText,
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = statusFg,
                                    modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                                )
                            }
                            Spacer(modifier = Modifier.width(8.dp))
                        }
                        Icon(
                            imageVector = Icons.Rounded.Edit,
                            contentDescription = stringResource(R.string.stats_set_budget),
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(18.dp),
                        )
                    }

                    if (hasLimit) {
                        LinearProgressIndicator(
                            progress = { budget.progress.coerceIn(0f, 1f) },
                            color = barColor,
                            trackColor = MaterialTheme.colorScheme.surfaceVariant,
                            strokeCap = StrokeCap.Round,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(8.dp)
                                .clip(RoundedCornerShape(999.dp)),
                        )
                    }
                }
            }
        }

        // Recurring Payments & Savings Goals
        item {
            Spacer(modifier = Modifier.height(6.dp))
            RecurringGoalsSection(
                recurringRules = state.recurringRules,
                savingsGoals = state.savingsGoals,
                currency = currency,
                onUpsertRule = onUpsertRecurringRule,
                onDeleteRule = onDeleteRecurringRule,
                onUpsertGoal = onUpsertSavingsGoal,
                onContributeGoal = onContributeGoal,
                onDeleteGoal = onDeleteSavingsGoal,
                onRequestNotificationPermission = onRequestNotificationPermission,
            )
        }
    }
}

@Composable
private fun LegendDot(
    color: androidx.compose.ui.graphics.Color,
    label: String,
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Box(
            modifier = Modifier
                .size(10.dp)
                .clip(CircleShape)
                .background(color),
        )
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}
