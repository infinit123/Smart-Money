package com.example.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CalendarToday
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material3.Button
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.model.FinanceTransaction
import com.example.model.TransactionCategory
import com.example.model.TransactionSource
import com.example.model.TransactionType
import com.example.model.WalletType
import com.example.ui.theme.LocalFinanceColors
import com.example.util.formatDateHeader
import java.util.Calendar
import java.util.UUID

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun AddEditTransactionSheet(
    initialTransaction: FinanceTransaction?,
    initialType: TransactionType = TransactionType.EXPENSE,
    defaultWallet: WalletType = WalletType.MAIN,
    defaultTimestamp: Long,
    currency: String,
    onDismiss: () -> Unit,
    onSave: (FinanceTransaction) -> Unit,
    onDelete: ((Long) -> Unit)? = null,
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val isEditing = initialTransaction != null

    var type by remember { mutableStateOf(initialTransaction?.type ?: initialType) }
    var wallet by remember { mutableStateOf(initialTransaction?.wallet ?: defaultWallet) }
    var amountText by remember {
        mutableStateOf(
            initialTransaction?.amount?.let {
                if (it % 1.0 == 0.0) it.toLong().toString() else it.toString()
            }.orEmpty()
        )
    }
    var title by remember { mutableStateOf(initialTransaction?.title.orEmpty()) }
    var note by remember { mutableStateOf(initialTransaction?.note.orEmpty()) }
    var selectedCategory by remember {
        mutableStateOf(
            initialTransaction?.category ?: if (initialType == TransactionType.INCOME) {
                TransactionCategory.SALARY
            } else {
                TransactionCategory.FOOD
            }
        )
    }
    var timestamp by remember { mutableLongStateOf(initialTransaction?.timestamp ?: defaultTimestamp) }
    var isRecurring by remember { mutableStateOf(initialTransaction?.isRecurring ?: false) }
    var showDatePicker by remember { mutableStateOf(false) }
    var amountError by remember { mutableStateOf<String?>(null) }
    var titleError by remember { mutableStateOf<String?>(null) }

    val availableCategories = if (type == TransactionType.EXPENSE) {
        TransactionCategory.expenseCategories
    } else {
        TransactionCategory.incomeCategories
    }

    val amountErrMsg = stringResource(R.string.validation_amount_required)
    val titleErrMsg = stringResource(R.string.validation_title_required)

    val glass = LocalFinanceColors.current.glass
    val sheetBg = if (glass.enabled) {
        MaterialTheme.colorScheme.surface.copy(alpha = glass.cardSurfaceAlpha.coerceAtLeast(0.88f))
    } else {
        MaterialTheme.colorScheme.surface
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = sheetBg,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = stringResource(if (isEditing) R.string.sheet_edit_title else R.string.sheet_add_title),
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface,
                )
                if (isEditing && onDelete != null && initialTransaction != null) {
                    IconButton(
                        onClick = {
                            onDelete(initialTransaction.id)
                            onDismiss()
                        },
                        modifier = Modifier.testTag("sheet_delete_button"),
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.DeleteOutline,
                            contentDescription = stringResource(R.string.action_delete),
                            tint = MaterialTheme.colorScheme.error,
                        )
                    }
                }
            }

            // Type selector
            SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                TransactionType.entries.forEachIndexed { index, itemType ->
                    SegmentedButton(
                        selected = type == itemType,
                        onClick = {
                            type = itemType
                            if (selectedCategory.type != itemType) {
                                selectedCategory = if (itemType == TransactionType.EXPENSE) {
                                    TransactionCategory.FOOD
                                } else {
                                    TransactionCategory.SALARY
                                }
                            }
                        },
                        shape = SegmentedButtonDefaults.itemShape(
                            index = index,
                            count = TransactionType.entries.size,
                        ),
                        modifier = Modifier.testTag("type_segment_${itemType.name.lowercase()}"),
                    ) {
                        Text(itemType.label)
                    }
                }
            }

            // Wallet selector (Main salary vs Meal Vouchers)
            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                WalletType.entries.forEach { w ->
                    FilterChip(
                        selected = wallet == w,
                        onClick = { wallet = w },
                        label = { Text(w.label) },
                        modifier = Modifier.testTag("wallet_chip_${w.name.lowercase()}"),
                    )
                }
            }

            // Amount
            OutlinedTextField(
                value = amountText,
                onValueChange = { input ->
                    val cleaned = input.replace(',', '.')
                    if (cleaned.isEmpty() || cleaned.matches(Regex("^\\d*\\.?\\d{0,2}$"))) {
                        amountText = input
                        amountError = null
                    }
                },
                label = { Text("${stringResource(R.string.field_amount_label)} ($currency)") },
                textStyle = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                singleLine = true,
                isError = amountError != null,
                supportingText = amountError?.let { { Text(it) } },
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("amount_input"),
            )

            // Title
            OutlinedTextField(
                value = title,
                onValueChange = {
                    title = it
                    titleError = null
                },
                label = { Text(stringResource(R.string.field_title_label)) },
                placeholder = { Text(stringResource(R.string.field_title_placeholder)) },
                singleLine = true,
                isError = titleError != null,
                supportingText = titleError?.let { { Text(it) } },
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("title_input"),
            )

            // Category picker
            Text(
                text = stringResource(R.string.field_category_label),
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                availableCategories.forEach { category ->
                    val isSelected = selectedCategory == category
                    val bgColor = if (isSelected) {
                        category.color.copy(alpha = 0.16f)
                    } else {
                        MaterialTheme.colorScheme.surfaceContainerLow
                    }
                    val borderColor = if (isSelected) category.color else MaterialTheme.colorScheme.outlineVariant
                    Surface(
                        modifier = Modifier
                            .clip(RoundedCornerShape(14.dp))
                            .border(
                                width = if (isSelected) 1.5.dp else 1.dp,
                                color = borderColor,
                                shape = RoundedCornerShape(14.dp),
                            )
                            .clickable { selectedCategory = category }
                            .testTag("category_chip_${category.name.lowercase()}"),
                        shape = RoundedCornerShape(14.dp),
                        color = bgColor,
                    ) {
                        Row(
                            modifier = Modifier
                                .padding(horizontal = 12.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(22.dp)
                                    .clip(CircleShape)
                                    .background(category.color.copy(alpha = 0.2f)),
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(
                                    imageVector = category.icon,
                                    contentDescription = null,
                                    tint = category.color,
                                    modifier = Modifier.size(14.dp),
                                )
                            }
                            Text(
                                text = category.label,
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                color = MaterialTheme.colorScheme.onSurface,
                            )
                        }
                    }
                }
            }

            // Date selector row
            Text(
                text = stringResource(R.string.field_date_label),
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth(),
            ) {
                FilterChip(
                    selected = formatDateHeader(timestamp) == "Astăzi",
                    onClick = { timestamp = System.currentTimeMillis() },
                    label = { Text(stringResource(R.string.date_today)) },
                )
                FilterChip(
                    selected = formatDateHeader(timestamp) == "Ieri",
                    onClick = {
                        val cal = Calendar.getInstance().apply { add(Calendar.DAY_OF_YEAR, -1) }
                        timestamp = cal.timeInMillis
                    },
                    label = { Text(stringResource(R.string.date_yesterday)) },
                )
                FilterChip(
                    selected = formatDateHeader(timestamp) !in listOf("Astăzi", "Ieri"),
                    onClick = { showDatePicker = true },
                    label = {
                        Text(
                            if (formatDateHeader(timestamp) !in listOf("Astăzi", "Ieri")) {
                                formatDateHeader(timestamp)
                            } else {
                                stringResource(R.string.date_pick)
                            }
                        )
                    },
                    leadingIcon = {
                        Icon(
                            imageVector = Icons.Rounded.CalendarToday,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp),
                        )
                    },
                )
            }

            // Optional note
            OutlinedTextField(
                value = note,
                onValueChange = { note = it },
                label = { Text(stringResource(R.string.field_note_label)) },
                singleLine = false,
                maxLines = 2,
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("note_input"),
            )

            // Recurring switch
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(MaterialTheme.colorScheme.surfaceContainerLow)
                    .padding(horizontal = 14.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text(
                    text = stringResource(R.string.field_recurring_label),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurface,
                    modifier = Modifier.weight(1f),
                )
                Spacer(modifier = Modifier.width(8.dp))
                Switch(
                    checked = isRecurring,
                    onCheckedChange = { isRecurring = it },
                    modifier = Modifier.testTag("recurring_switch"),
                )
            }

            Spacer(modifier = Modifier.height(4.dp))

            // Save CTA
            Button(
                onClick = {
                    val parsedAmount = amountText.replace(',', '.').toDoubleOrNull()
                    var valid = true
                    if (parsedAmount == null || parsedAmount <= 0.0) {
                        amountError = amountErrMsg
                        valid = false
                    }
                    if (title.trim().isEmpty()) {
                        titleError = titleErrMsg
                        valid = false
                    }
                    if (valid && parsedAmount != null) {
                        onSave(
                            FinanceTransaction(
                                id = initialTransaction?.id ?: 0L,
                                title = title.trim(),
                                amount = parsedAmount,
                                type = type,
                                category = selectedCategory,
                                note = note.trim(),
                                timestamp = timestamp,
                                isRecurring = isRecurring,
                                syncId = initialTransaction?.syncId ?: UUID.randomUUID().toString(),
                                source = initialTransaction?.source ?: TransactionSource.MANUAL,
                                recurringRuleId = initialTransaction?.recurringRuleId,
                                updatedAt = System.currentTimeMillis(),
                                wallet = wallet,
                            )
                        )
                        onDismiss()
                    }
                },
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp)
                    .testTag("save_transaction_button"),
            ) {
                Text(
                    text = stringResource(R.string.action_save),
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                )
            }
        }
    }

    if (showDatePicker) {
        val datePickerState = rememberDatePickerState(initialSelectedDateMillis = timestamp)
        DatePickerDialog(
            onDismissRequest = { showDatePicker = false },
            confirmButton = {
                TextButton(
                    onClick = {
                        datePickerState.selectedDateMillis?.let { timestamp = it }
                        showDatePicker = false
                    }
                ) {
                    Text(stringResource(R.string.action_save))
                }
            },
            dismissButton = {
                TextButton(onClick = { showDatePicker = false }) {
                    Text(stringResource(R.string.action_cancel))
                }
            },
        ) {
            DatePicker(state = datePickerState)
        }
    }
}
