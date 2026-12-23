package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.AddCard
import androidx.compose.material.icons.rounded.ArrowDownward
import androidx.compose.material.icons.rounded.ArrowUpward
import androidx.compose.material.icons.rounded.Restaurant
import androidx.compose.material.icons.rounded.ShoppingCart
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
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
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.model.FinanceTransaction
import com.example.model.TransactionCategory
import com.example.model.TransactionSource
import com.example.model.TransactionType
import com.example.model.WalletType
import com.example.ui.FinanceUiState
import com.example.ui.components.GroupedTransactionLedger
import com.example.ui.components.LuxuryCard
import com.example.ui.components.MonthSelectorRow
import com.example.ui.components.glassBorderStroke
import com.example.ui.theme.LocalFinanceColors
import com.example.util.formatAmount
import kotlin.math.roundToInt

@Composable
fun MealVouchersScreen(
    state: FinanceUiState,
    onBack: () -> Unit,
    onPreviousMonth: () -> Unit,
    onNextMonth: () -> Unit,
    onSaveTransaction: (FinanceTransaction) -> Unit,
    onOpenSpendSheet: () -> Unit,
    onEditTransaction: (FinanceTransaction) -> Unit,
    modifier: Modifier = Modifier,
) {
    BackHandler(onBack = onBack)

    val financeColors = LocalFinanceColors.current
    val currency = state.preferences.currency
    var showLoadDialog by remember { mutableStateOf(false) }

    val voucherStart = Color(0xFF7A4E0B)
    val voucherMid = Color(0xFFB57618)
    val voucherEnd = Color(0xFF3E2707)
    val voucherAccent = Color(0xFFFFD885)

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = 12.dp, bottom = 48.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Surface(
                    shape = CircleShape,
                    color = MaterialTheme.colorScheme.surface.copy(
                        alpha = if (financeColors.glass.enabled) financeColors.glass.cardSurfaceAlpha else 1f
                    ),
                    border = glassBorderStroke(),
                ) {
                    IconButton(
                        onClick = onBack,
                        modifier = Modifier.testTag("vouchers_back_button"),
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                            contentDescription = stringResource(R.string.cd_back),
                        )
                    }
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = stringResource(R.string.vouchers_title),
                        style = MaterialTheme.typography.headlineSmall,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        text = stringResource(R.string.vouchers_subtitle),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }

        item {
            MonthSelectorRow(
                monthLabel = state.selectedMonth.label,
                onPrevious = onPreviousMonth,
                onNext = onNextMonth,
            )
        }

        // Dedicated Meal Vouchers Amber/Gold Card
        item {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(28.dp))
                    .background(
                        Brush.linearGradient(
                            colors = listOf(voucherStart, voucherMid, voucherEnd),
                            start = Offset(0f, 0f),
                            end = Offset(900f, 650f),
                        )
                    )
                    .border(
                        width = 1.dp,
                        color = voucherAccent.copy(alpha = 0.55f),
                        shape = RoundedCornerShape(28.dp),
                    ),
            ) {
                Column(
                    modifier = Modifier.padding(22.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp),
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
                                imageVector = Icons.Rounded.Restaurant,
                                contentDescription = null,
                                tint = voucherAccent,
                                modifier = Modifier.size(20.dp),
                            )
                            Text(
                                text = stringResource(R.string.vouchers_balance_label),
                                style = MaterialTheme.typography.bodyMedium,
                                color = Color.White.copy(alpha = 0.88f),
                            )
                        }
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = Color.Black.copy(alpha = 0.28f),
                            border = BorderStroke(0.6.dp, voucherAccent.copy(alpha = 0.5f)),
                        ) {
                            Text(
                                text = "Separat de salariu",
                                style = MaterialTheme.typography.labelSmall,
                                color = voucherAccent,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                            )
                        }
                    }

                    Text(
                        text = formatAmount(state.voucherBalance, currency),
                        style = MaterialTheme.typography.displayMedium,
                        fontWeight = FontWeight.Bold,
                        color = Color.White,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.testTag("voucher_balance_value"),
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        VoucherMetricTile(
                            label = "Încărcat luna asta",
                            value = formatAmount(state.voucherMonthIncome, currency),
                            icon = Icons.Rounded.ArrowDownward,
                            accent = Color(0xFF9DF7C8),
                            modifier = Modifier.weight(1f),
                        )
                        VoucherMetricTile(
                            label = "Cheltuit luna asta",
                            value = formatAmount(state.voucherMonthExpenses, currency),
                            icon = Icons.Rounded.ArrowUpward,
                            accent = Color(0xFFFFC1B6),
                            modifier = Modifier.weight(1f),
                        )
                    }
                }
            }
        }

        // Action Buttons
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Button(
                    onClick = { showLoadDialog = true },
                    shape = RoundedCornerShape(16.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = voucherMid,
                        contentColor = Color.White,
                    ),
                    modifier = Modifier
                        .weight(1f)
                        .height(52.dp)
                        .testTag("voucher_load_button"),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.AddCard,
                        contentDescription = null,
                        modifier = Modifier.size(18.dp),
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = stringResource(R.string.vouchers_load_action),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }

                OutlinedButton(
                    onClick = onOpenSpendSheet,
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier
                        .weight(1f)
                        .height(52.dp)
                        .testTag("voucher_spend_button"),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.ShoppingCart,
                        contentDescription = null,
                        modifier = Modifier.size(18.dp),
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = stringResource(R.string.vouchers_spend_action),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }

        item {
            Text(
                text = "Istoric bonuri (${state.voucherMonthTransactions.size})",
                style = MaterialTheme.typography.titleLarge,
                color = MaterialTheme.colorScheme.onBackground,
            )
        }

        if (state.voucherMonthTransactions.isEmpty()) {
            item {
                LuxuryCard {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(28.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Restaurant,
                            contentDescription = null,
                            tint = voucherMid,
                            modifier = Modifier.size(40.dp),
                        )
                        Text(
                            text = stringResource(R.string.vouchers_empty),
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            textAlign = TextAlign.Center,
                        )
                        Text(
                            text = "Folosește „Încarcă bonuri” pentru a calcula rapid suma (tichete × zile lucrătoare) fără să se amestece cu salariul.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            textAlign = TextAlign.Center,
                        )
                    }
                }
            }
        } else {
            item {
                GroupedTransactionLedger(
                    transactions = state.voucherMonthTransactions,
                    currency = currency,
                    onTransactionClick = onEditTransaction,
                )
            }
        }
    }

    if (showLoadDialog) {
        LoadMealVouchersDialog(
            currency = currency,
            monthLabel = state.selectedMonth.label,
            onDismiss = { showLoadDialog = false },
            onConfirm = { amount, title, note ->
                onSaveTransaction(
                    FinanceTransaction(
                        id = 0,
                        title = title,
                        amount = amount,
                        type = TransactionType.INCOME,
                        category = TransactionCategory.OTHER_INCOME,
                        note = note,
                        timestamp = System.currentTimeMillis(),
                        isRecurring = false,
                        source = TransactionSource.MANUAL,
                        wallet = WalletType.MEAL_VOUCHERS,
                    )
                )
                showLoadDialog = false
            },
        )
    }
}

@Composable
private fun VoucherMetricTile(
    label: String,
    value: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    accent: Color,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(16.dp),
        color = Color.Black.copy(alpha = 0.24f),
        border = BorderStroke(0.6.dp, Color.White.copy(alpha = 0.14f)),
    ) {
        Row(
            modifier = Modifier.padding(11.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(28.dp)
                    .clip(CircleShape)
                    .background(accent.copy(alpha = 0.18f)),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = accent,
                    modifier = Modifier.size(15.dp),
                )
            }
            Column {
                Text(
                    text = label,
                    style = MaterialTheme.typography.labelSmall,
                    color = Color.White.copy(alpha = 0.78f),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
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

@Composable
private fun LoadMealVouchersDialog(
    currency: String,
    monthLabel: String,
    onDismiss: () -> Unit,
    onConfirm: (amount: Double, title: String, note: String) -> Unit,
) {
    var useCalculator by remember { mutableStateOf(true) }
    var ticketValueText by remember { mutableStateOf("40") }
    var workingDaysText by remember { mutableStateOf("21") }
    var directAmountText by remember { mutableStateOf("") }
    var titleText by remember { mutableStateOf("Bonuri de masă • $monthLabel") }

    val computedAmount = if (useCalculator) {
        val valPerDay = ticketValueText.replace(',', '.').toDoubleOrNull() ?: 0.0
        val days = workingDaysText.toIntOrNull() ?: 0
        (valPerDay * days).coerceAtLeast(0.0)
    } else {
        (directAmountText.replace(',', '.').toDoubleOrNull() ?: 0.0).coerceAtLeast(0.0)
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.vouchers_calculator_title)) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(
                        selected = useCalculator,
                        onClick = { useCalculator = true },
                        label = { Text("Calculator") },
                    )
                    FilterChip(
                        selected = !useCalculator,
                        onClick = { useCalculator = false },
                        label = { Text("Sumă directă") },
                    )
                }

                if (useCalculator) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = ticketValueText,
                            onValueChange = { if (it.isEmpty() || it.matches(Regex("^\\d*[.,]?\\d{0,2}$"))) ticketValueText = it },
                            label = { Text(stringResource(R.string.vouchers_value_per_day)) },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                            singleLine = true,
                            modifier = Modifier.weight(1f).testTag("voucher_ticket_value_input"),
                        )
                        OutlinedTextField(
                            value = workingDaysText,
                            onValueChange = { if (it.isEmpty() || it.matches(Regex("^\\d{0,2}$"))) workingDaysText = it },
                            label = { Text(stringResource(R.string.vouchers_working_days)) },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            singleLine = true,
                            modifier = Modifier.weight(1f).testTag("voucher_working_days_input"),
                        )
                    }
                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.6f),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text(
                            text = "Total încărcare: ${formatAmount(computedAmount, currency)}",
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(12.dp),
                        )
                    }
                } else {
                    OutlinedTextField(
                        value = directAmountText,
                        onValueChange = { if (it.isEmpty() || it.matches(Regex("^\\d*[.,]?\\d{0,2}$"))) directAmountText = it },
                        label = { Text("Sumă ($currency)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("voucher_direct_amount_input"),
                    )
                }

                OutlinedTextField(
                    value = titleText,
                    onValueChange = { titleText = it },
                    label = { Text("Descriere") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        },
        confirmButton = {
            TextButton(
                enabled = computedAmount > 0.0,
                onClick = {
                    val note = if (useCalculator) {
                        val valPerDay = ticketValueText.replace(',', '.').toDoubleOrNull() ?: 0.0
                        val days = workingDaysText.toIntOrNull() ?: 0
                        "$days zile × ${((valPerDay * 100).roundToInt() / 100.0)} $currency"
                    } else "Încărcare directă card bonuri"
                    onConfirm(computedAmount, titleText.trim().ifBlank { "Bonuri de masă" }, note)
                },
                modifier = Modifier.testTag("voucher_confirm_load_button"),
            ) {
                Text(stringResource(R.string.action_save))
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text(stringResource(R.string.action_cancel))
            }
        },
    )
}
