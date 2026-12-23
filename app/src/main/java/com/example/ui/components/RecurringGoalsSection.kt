package com.example.ui.components

import androidx.compose.foundation.background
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
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Flag
import androidx.compose.material.icons.rounded.Repeat
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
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
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.model.RecurringFrequency
import com.example.model.RecurringRule
import com.example.model.SavingsGoal
import com.example.model.TransactionCategory
import com.example.model.TransactionType
import com.example.ui.theme.LocalFinanceColors
import com.example.util.formatAmount
import com.example.util.formatShortDate
import java.util.Calendar
import java.util.UUID

@Composable
fun RecurringGoalsSection(
    recurringRules: List<RecurringRule>,
    savingsGoals: List<SavingsGoal>,
    currency: String,
    onUpsertRule: (RecurringRule) -> Unit,
    onDeleteRule: (String) -> Unit,
    onUpsertGoal: (SavingsGoal) -> Unit,
    onContributeGoal: (SavingsGoal, Double) -> Unit,
    onDeleteGoal: (String) -> Unit,
    onRequestNotificationPermission: () -> Unit = {},
) {
    val financeColors = LocalFinanceColors.current
    var showAddRule by remember { mutableStateOf(false) }
    var showAddGoal by remember { mutableStateOf(false) }
    var contributeTarget by remember { mutableStateOf<SavingsGoal?>(null) }

    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        // Recurring Payments Section
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = stringResource(R.string.recurring_section_title),
                    style = MaterialTheme.typography.titleLarge,
                    color = MaterialTheme.colorScheme.onBackground,
                )
                TextButton(
                    onClick = { showAddRule = true },
                    modifier = Modifier.testTag("add_recurring_rule_button"),
                ) {
                    Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(4.dp))
                    Text("Adaugă")
                }
            }

            if (recurringRules.isEmpty()) {
                LuxuryCard(cornerRadius = 20.dp) {
                    Row(
                        modifier = Modifier.padding(16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        Box(
                            modifier = Modifier
                                .size(40.dp)
                                .clip(CircleShape)
                                .background(financeColors.gold.copy(alpha = 0.16f)),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(Icons.Rounded.Repeat, contentDescription = null, tint = financeColors.gold)
                        }
                        Text(
                            text = "Adaugă chiria, abonamentele sau salariul pentru înregistrare automată și alerte înainte de scadență.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.weight(1f),
                        )
                    }
                }
            } else {
                recurringRules.forEach { rule ->
                    LuxuryCard(cornerRadius = 18.dp) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(40.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(rule.category.color.copy(alpha = 0.16f)),
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(rule.category.icon, contentDescription = null, tint = rule.category.color, modifier = Modifier.size(20.dp))
                            }
                            Spacer(modifier = Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = rule.title,
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                Text(
                                    text = "${rule.frequency.label} • Scadent: ${formatShortDate(rule.nextDueAt)}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                            Text(
                                text = (if (rule.type == TransactionType.INCOME) "+" else "-") + formatAmount(rule.amount, currency),
                                style = MaterialTheme.typography.labelLarge,
                                fontWeight = FontWeight.Bold,
                                color = if (rule.type == TransactionType.INCOME) financeColors.income else MaterialTheme.colorScheme.onSurface,
                            )
                            IconButton(onClick = { onDeleteRule(rule.syncId) }) {
                                Icon(
                                    Icons.Rounded.DeleteOutline,
                                    contentDescription = "Șterge plata recurentă",
                                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.size(18.dp),
                                )
                            }
                        }
                    }
                }
            }
        }

        // Savings Goals Section
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = stringResource(R.string.goals_section_title),
                    style = MaterialTheme.typography.titleLarge,
                    color = MaterialTheme.colorScheme.onBackground,
                )
                TextButton(
                    onClick = { showAddGoal = true },
                    modifier = Modifier.testTag("add_savings_goal_button"),
                ) {
                    Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(4.dp))
                    Text("Obiectiv nou")
                }
            }

            if (savingsGoals.isEmpty()) {
                LuxuryCard(cornerRadius = 20.dp) {
                    Row(
                        modifier = Modifier.padding(16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        Box(
                            modifier = Modifier
                                .size(40.dp)
                                .clip(CircleShape)
                                .background(MaterialTheme.colorScheme.primary.copy(alpha = 0.16f)),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(Icons.Rounded.Flag, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                        }
                        Text(
                            text = "Setează obiective de economisire (ex. Fond de urgență, Vacanță) și urmărește progresul lunar.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.weight(1f),
                        )
                    }
                }
            } else {
                savingsGoals.forEach { goal ->
                    LuxuryCard(cornerRadius = 20.dp) {
                        Column(
                            modifier = Modifier.padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = goal.title,
                                        style = MaterialTheme.typography.titleSmall,
                                        fontWeight = FontWeight.Bold,
                                    )
                                    Text(
                                        text = "${formatAmount(goal.currentAmount, currency)} / ${formatAmount(goal.targetAmount, currency)}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                                Text(
                                    text = "${(goal.progress * 100).toInt()}%",
                                    style = MaterialTheme.typography.labelLarge,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.primary,
                                )
                                IconButton(onClick = { onDeleteGoal(goal.syncId) }) {
                                    Icon(
                                        Icons.Rounded.DeleteOutline,
                                        contentDescription = "Șterge obiectivul",
                                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                        modifier = Modifier.size(18.dp),
                                    )
                                }
                            }
                            LinearProgressIndicator(
                                progress = { goal.progress },
                                color = MaterialTheme.colorScheme.primary,
                                trackColor = MaterialTheme.colorScheme.surfaceVariant,
                                strokeCap = StrokeCap.Round,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(8.dp)
                                    .clip(RoundedCornerShape(999.dp)),
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                FilterChip(
                                    selected = false,
                                    onClick = { onContributeGoal(goal, 100.0) },
                                    label = { Text("+100 $currency") },
                                )
                                FilterChip(
                                    selected = false,
                                    onClick = { onContributeGoal(goal, 500.0) },
                                    label = { Text("+500 $currency") },
                                )
                                FilterChip(
                                    selected = false,
                                    onClick = { contributeTarget = goal },
                                    label = { Text("Altă sumă") },
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    if (showAddRule) {
        AddRecurringRuleDialog(
            currency = currency,
            onDismiss = { showAddRule = false },
            onSave = { rule ->
                onUpsertRule(rule)
                if (rule.remindDaysBefore > 0) onRequestNotificationPermission()
                showAddRule = false
            },
        )
    }

    if (showAddGoal) {
        AddSavingsGoalDialog(
            currency = currency,
            onDismiss = { showAddGoal = false },
            onSave = { goal ->
                onUpsertGoal(goal)
                showAddGoal = false
            },
        )
    }

    contributeTarget?.let { goal ->
        var amt by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { contributeTarget = null },
            title = { Text("Contribuie la „${goal.title}”") },
            text = {
                OutlinedTextField(
                    value = amt,
                    onValueChange = { if (it.isEmpty() || it.matches(Regex("^\\d*[.,]?\\d{0,2}$"))) amt = it },
                    label = { Text("Sumă ($currency)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        val v = amt.replace(',', '.').toDoubleOrNull() ?: 0.0
                        if (v > 0.0) onContributeGoal(goal, v)
                        contributeTarget = null
                    },
                ) { Text(stringResource(R.string.action_save)) }
            },
            dismissButton = {
                TextButton(onClick = { contributeTarget = null }) { Text(stringResource(R.string.action_cancel)) }
            },
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun AddRecurringRuleDialog(
    currency: String,
    onDismiss: () -> Unit,
    onSave: (RecurringRule) -> Unit,
) {
    var title by remember { mutableStateOf("") }
    var amount by remember { mutableStateOf("") }
    var type by remember { mutableStateOf(TransactionType.EXPENSE) }
    var frequency by remember { mutableStateOf(RecurringFrequency.MONTHLY) }
    var dayText by remember { mutableStateOf("1") }
    var autoCreate by remember { mutableStateOf(true) }
    var remindDaysText by remember { mutableStateOf("2") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Plată recurentă nouă") },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    TransactionType.entries.forEach { t ->
                        FilterChip(selected = type == t, onClick = { type = t }, label = { Text(t.label) })
                    }
                }
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text("Descriere (ex. Chirie, Netflix)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = amount,
                    onValueChange = { if (it.isEmpty() || it.matches(Regex("^\\d*[.,]?\\d{0,2}$"))) amount = it },
                    label = { Text("Sumă ($currency)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    RecurringFrequency.entries.forEach { f ->
                        FilterChip(selected = frequency == f, onClick = { frequency = f }, label = { Text(f.label) })
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = dayText,
                        onValueChange = { if (it.isEmpty() || it.matches(Regex("^\\d{0,2}$"))) dayText = it },
                        label = { Text("Zi din lună") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.weight(1f),
                    )
                    OutlinedTextField(
                        value = remindDaysText,
                        onValueChange = { if (it.isEmpty() || it.matches(Regex("^\\d{0,2}$"))) remindDaysText = it },
                        label = { Text("Alertă (zile)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.weight(1f),
                    )
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("Adaugă automat la scadență", style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
                    Switch(checked = autoCreate, onCheckedChange = { autoCreate = it })
                }
            }
        },
        confirmButton = {
            TextButton(
                onClick = {
                    val amt = amount.replace(',', '.').toDoubleOrNull() ?: 0.0
                    if (title.isBlank() || amt <= 0.0) return@TextButton
                    val day = (dayText.toIntOrNull() ?: 1).coerceIn(1, 31)
                    val remind = (remindDaysText.toIntOrNull() ?: 2).coerceIn(0, 30)
                    val cal = Calendar.getInstance()
                    val maxDay = cal.getActualMaximum(Calendar.DAY_OF_MONTH)
                    val targetDay = day.coerceAtMost(maxDay)
                    if (cal.get(Calendar.DAY_OF_MONTH) > targetDay) {
                        cal.add(Calendar.MONTH, 1)
                    }
                    cal.set(Calendar.DAY_OF_MONTH, targetDay.coerceAtMost(cal.getActualMaximum(Calendar.DAY_OF_MONTH)))
                    cal.set(Calendar.HOUR_OF_DAY, 9)
                    cal.set(Calendar.MINUTE, 0)
                    cal.set(Calendar.SECOND, 0)
                    val cat = if (type == TransactionType.INCOME) TransactionCategory.SALARY else TransactionCategory.HOUSING
                    onSave(
                        RecurringRule(
                            syncId = UUID.randomUUID().toString(),
                            title = title.trim(),
                            amount = amt,
                            type = type,
                            category = cat,
                            frequency = frequency,
                            dayOfMonth = day,
                            nextDueAt = cal.timeInMillis,
                            autoCreate = autoCreate,
                            remindDaysBefore = remind,
                            active = true,
                        )
                    )
                },
            ) { Text(stringResource(R.string.action_save)) }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text(stringResource(R.string.action_cancel)) } },
    )
}

@Composable
private fun AddSavingsGoalDialog(
    currency: String,
    onDismiss: () -> Unit,
    onSave: (SavingsGoal) -> Unit,
) {
    var title by remember { mutableStateOf("") }
    var target by remember { mutableStateOf("") }
    var current by remember { mutableStateOf("0") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Obiectiv de economisire") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text("Nume (ex. Vacanță, Fond urgență)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = target,
                    onValueChange = { if (it.isEmpty() || it.matches(Regex("^\\d*[.,]?\\d{0,2}$"))) target = it },
                    label = { Text("Țintă ($currency)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = current,
                    onValueChange = { if (it.isEmpty() || it.matches(Regex("^\\d*[.,]?\\d{0,2}$"))) current = it },
                    label = { Text("Sumă strânsă deja ($currency)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        },
        confirmButton = {
            TextButton(
                onClick = {
                    val t = target.replace(',', '.').toDoubleOrNull() ?: 0.0
                    val c = current.replace(',', '.').toDoubleOrNull() ?: 0.0
                    if (title.isBlank() || t <= 0.0) return@TextButton
                    onSave(
                        SavingsGoal(
                            syncId = UUID.randomUUID().toString(),
                            title = title.trim(),
                            targetAmount = t,
                            currentAmount = c.coerceAtLeast(0.0),
                        )
                    )
                },
            ) { Text(stringResource(R.string.action_save)) }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text(stringResource(R.string.action_cancel)) } },
    )
}
