package com.example.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.model.FinanceTransaction
import com.example.model.TransactionCategory
import com.example.model.TransactionFilter
import com.example.model.TransactionType
import com.example.model.WalletType
import com.example.ui.FinanceUiState
import com.example.ui.components.GroupedTransactionLedger
import com.example.ui.components.LuxuryCard
import com.example.ui.theme.LocalFinanceColors
import com.example.util.dayBucketKey
import com.example.util.formatAmount
import com.example.util.formatDateHeader

@Composable
fun TransactionsScreen(
    state: FinanceUiState,
    onSearchQueryChange: (String) -> Unit,
    onFilterChange: (TransactionFilter) -> Unit,
    onCategoryFilterChange: (TransactionCategory?) -> Unit,
    onWalletFilterChange: (WalletType?) -> Unit = {},
    onClearFilters: () -> Unit,
    onEditTransaction: (FinanceTransaction) -> Unit,
    modifier: Modifier = Modifier,
) {
    val financeColors = LocalFinanceColors.current
    val currency = state.preferences.currency

    val categoryOptions = when (state.selectedFilter) {
        TransactionFilter.EXPENSE -> TransactionCategory.expenseCategories
        TransactionFilter.INCOME -> TransactionCategory.incomeCategories
        TransactionFilter.ALL -> TransactionCategory.entries
    }

    val groupedTransactions = state.filteredTransactions
        .groupBy { dayBucketKey(it.timestamp) }
        .entries
        .sortedByDescending { it.key }

    val hasActiveFilters = state.searchQuery.isNotBlank() ||
        state.selectedFilter != TransactionFilter.ALL ||
        state.selectedCategoryFilter != null ||
        state.selectedWalletFilter != null

    val cashflowTotal = (state.filteredIncome + state.filteredExpenses).coerceAtLeast(1.0)
    val incomeRatio = (state.filteredIncome / cashflowTotal).toFloat().coerceIn(0f, 1f)

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = 12.dp, bottom = 120.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = stringResource(R.string.transactions_title),
                    style = MaterialTheme.typography.headlineLarge,
                    color = MaterialTheme.colorScheme.onBackground,
                )
                if (hasActiveFilters) {
                    TextButton(
                        onClick = onClearFilters,
                        modifier = Modifier.testTag("clear_filters_button"),
                    ) {
                        Text(stringResource(R.string.action_clear_filters))
                    }
                }
            }
        }

        // Sleek Pill Search
        item {
            OutlinedTextField(
                value = state.searchQuery,
                onValueChange = onSearchQueryChange,
                placeholder = { Text(stringResource(R.string.transactions_search_hint)) },
                leadingIcon = {
                    Icon(
                        imageVector = Icons.Rounded.Search,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                },
                trailingIcon = {
                    if (state.searchQuery.isNotEmpty()) {
                        IconButton(onClick = { onSearchQueryChange("") }) {
                            Icon(
                                imageVector = Icons.Rounded.Close,
                                contentDescription = stringResource(R.string.action_close),
                            )
                        }
                    }
                },
                singleLine = true,
                shape = RoundedCornerShape(999.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    unfocusedContainerColor = MaterialTheme.colorScheme.surface,
                    focusedContainerColor = MaterialTheme.colorScheme.surface,
                    unfocusedBorderColor = financeColors.hairlineBorder,
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("transactions_search_input"),
            )
        }

        // Wallet Filter Chips (Main salary vs Meal Vouchers)
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(
                    selected = state.selectedWalletFilter == null,
                    onClick = { onWalletFilterChange(null) },
                    label = { Text("Toate") },
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.testTag("wallet_filter_all"),
                )
                FilterChip(
                    selected = state.selectedWalletFilter == WalletType.MAIN,
                    onClick = { onWalletFilterChange(WalletType.MAIN) },
                    label = { Text("Principal") },
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.testTag("wallet_filter_main"),
                )
                FilterChip(
                    selected = state.selectedWalletFilter == WalletType.MEAL_VOUCHERS,
                    onClick = { onWalletFilterChange(WalletType.MEAL_VOUCHERS) },
                    label = { Text("Bonuri") },
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.testTag("wallet_filter_vouchers"),
                )
            }
        }

        // Type Filter Chips
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                TransactionFilter.entries.forEach { filter ->
                    FilterChip(
                        selected = state.selectedFilter == filter,
                        onClick = { onFilterChange(filter) },
                        label = { Text(filter.label) },
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier.testTag("filter_chip_${filter.name.lowercase()}"),
                    )
                }
            }
        }

        // Category Chips
        item {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(categoryOptions, key = { it.name }) { category ->
                    FilterChip(
                        selected = state.selectedCategoryFilter == category,
                        onClick = { onCategoryFilterChange(category) },
                        label = { Text(category.label) },
                        shape = RoundedCornerShape(999.dp),
                        leadingIcon = {
                            Icon(
                                imageVector = category.icon,
                                contentDescription = null,
                                tint = category.color,
                                modifier = Modifier.size(16.dp),
                            )
                        },
                    )
                }
            }
        }

        // Cashflow Summary Card with ratio bar
        item {
            LuxuryCard {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        SummaryMiniColumn(
                            label = stringResource(R.string.dashboard_income),
                            value = formatAmount(state.filteredIncome, currency),
                            color = financeColors.income,
                        )
                        SummaryMiniColumn(
                            label = stringResource(R.string.dashboard_expenses),
                            value = formatAmount(state.filteredExpenses, currency),
                            color = financeColors.expense,
                        )
                        SummaryMiniColumn(
                            label = stringResource(R.string.transactions_net_balance),
                            value = formatAmount(state.filteredIncome - state.filteredExpenses, currency),
                            color = MaterialTheme.colorScheme.onSurface,
                            alignEnd = true,
                        )
                    }
                    if (state.filteredTransactions.isNotEmpty()) {
                        LinearProgressIndicator(
                            progress = { incomeRatio },
                            color = financeColors.income,
                            trackColor = financeColors.expense.copy(alpha = 0.65f),
                            strokeCap = StrokeCap.Round,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(6.dp)
                                .clip(RoundedCornerShape(999.dp)),
                        )
                    }
                }
            }
        }

        if (groupedTransactions.isEmpty()) {
            item {
                LuxuryCard {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(32.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.ReceiptLong,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(44.dp),
                        )
                        Text(
                            text = stringResource(R.string.transactions_empty_title),
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            textAlign = TextAlign.Center,
                        )
                        Text(
                            text = stringResource(R.string.transactions_empty_message),
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            textAlign = TextAlign.Center,
                        )
                    }
                }
            }
        } else {
            groupedTransactions.forEach { (dayKey, itemsForDay) ->
                val dayNet = itemsForDay.sumOf {
                    if (it.type == TransactionType.INCOME) it.amount else -it.amount
                }
                val dayPrefix = if (dayNet > 0) "+" else ""

                item(key = "group_$dayKey") {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 4.dp, vertical = 2.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = formatDateHeader(dayKey),
                                style = MaterialTheme.typography.labelLarge,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                fontWeight = FontWeight.SemiBold,
                            )
                            Text(
                                text = "$dayPrefix${formatAmount(dayNet, currency)}",
                                style = MaterialTheme.typography.labelMedium,
                                color = if (dayNet >= 0) financeColors.income else MaterialTheme.colorScheme.onSurfaceVariant,
                                fontWeight = FontWeight.SemiBold,
                            )
                        }
                        GroupedTransactionLedger(
                            transactions = itemsForDay,
                            currency = currency,
                            onTransactionClick = onEditTransaction,
                        )
                    }
                }
            }
        }

        item { Spacer(modifier = Modifier.height(8.dp)) }
    }
}

@Composable
private fun SummaryMiniColumn(
    label: String,
    value: String,
    color: androidx.compose.ui.graphics.Color,
    alignEnd: Boolean = false,
) {
    Column(horizontalAlignment = if (alignEnd) Alignment.End else Alignment.Start) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Text(
            text = value,
            style = MaterialTheme.typography.labelLarge,
            fontWeight = FontWeight.Bold,
            color = color,
        )
    }
}
