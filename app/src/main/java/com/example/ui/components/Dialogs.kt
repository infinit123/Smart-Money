package com.example.ui.components

import android.util.Patterns
import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.rounded.CloudDone
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.CloudSync
import androidx.compose.material.icons.rounded.DeleteForever
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Face
import androidx.compose.material.icons.rounded.Fingerprint
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.Storage
import androidx.compose.material.icons.rounded.Upload
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.model.BiometricPreference
import com.example.model.SyncStatus
import com.example.model.ThemeMode
import com.example.model.TransactionCategory
import com.example.model.UserPreferences
import com.example.model.UserProfile
import com.example.ui.theme.LocalFinanceColors
import com.example.util.BiometricStatus
import com.example.util.SecurityHelper
import com.example.util.formatShortDate

@Composable
private fun dialogContainerColor(): Color {
    val glass = LocalFinanceColors.current.glass
    val base = MaterialTheme.colorScheme.surfaceContainerHigh
    return if (glass.enabled) base.copy(alpha = glass.cardSurfaceAlpha.coerceAtLeast(0.86f)) else base
}

@Composable
fun EditMonthlyBudgetDialog(
    currentBudget: Double,
    currency: String,
    onDismiss: () -> Unit,
    onSave: (Double) -> Unit,
) {
    var input by remember {
        mutableStateOf(if (currentBudget % 1.0 == 0.0) currentBudget.toLong().toString() else currentBudget.toString())
    }
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = dialogContainerColor(),
        title = { Text(stringResource(R.string.dashboard_monthly_budget)) },
        text = {
            OutlinedTextField(
                value = input,
                onValueChange = { if (it.isEmpty() || it.matches(Regex("^\\d*\\.?\\d{0,2}$"))) input = it },
                label = { Text(stringResource(R.string.stats_limit_label, currency)) },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth().testTag("monthly_budget_input"),
            )
        },
        confirmButton = {
            TextButton(
                onClick = {
                    val value = input.replace(',', '.').toDoubleOrNull()
                    if (value != null && value > 0.0) {
                        onSave(value)
                        onDismiss()
                    }
                },
                modifier = Modifier.testTag("save_monthly_budget_button"),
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

@Composable
fun EditCategoryBudgetDialog(
    category: TransactionCategory,
    currentLimit: Double,
    currency: String,
    onDismiss: () -> Unit,
    onSave: (Double) -> Unit,
) {
    var input by remember {
        mutableStateOf(
            if (currentLimit <= 0.0) ""
            else if (currentLimit % 1.0 == 0.0) currentLimit.toLong().toString()
            else currentLimit.toString()
        )
    }
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = dialogContainerColor(),
        title = { Text(stringResource(R.string.stats_edit_budget_title, category.label)) },
        text = {
            OutlinedTextField(
                value = input,
                onValueChange = { if (it.isEmpty() || it.matches(Regex("^\\d*\\.?\\d{0,2}$"))) input = it },
                label = { Text(stringResource(R.string.stats_limit_label, currency)) },
                placeholder = { Text("0 pentru eliminare") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth().testTag("category_budget_input"),
            )
        },
        confirmButton = {
            TextButton(
                onClick = {
                    val value = input.replace(',', '.').toDoubleOrNull() ?: 0.0
                    onSave(value.coerceAtLeast(0.0))
                    onDismiss()
                },
                modifier = Modifier.testTag("save_category_budget_button"),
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

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SettingsDialog(
    preferences: UserPreferences,
    userProfile: UserProfile?,
    googleEmail: String? = null,
    syncStatus: SyncStatus = SyncStatus.LocalOnly,
    onGoogleSignIn: () -> Unit = {},
    onGoogleSignOut: () -> Unit = {},
    onSyncNow: () -> Unit = {},
    onExportBackup: () -> Unit = {},
    onImportBackup: () -> Unit = {},
    onDismiss: () -> Unit,
    onOpenPersonalization: () -> Unit,
    onUpdateBudget: (Double) -> Unit,
    onUpdateCurrency: (String) -> Unit,
    onUpdateThemeMode: (ThemeMode) -> Unit,
    onUpdateProfileInfo: (displayName: String, email: String) -> Unit,
    onUpdateBiometric: (enabled: Boolean, preference: BiometricPreference) -> Unit,
    onLockApp: () -> Unit,
    onClearAllData: () -> Unit,
) {
    val context = LocalContext.current
    val financeColors = LocalFinanceColors.current
    val biometricAvailable = remember(context) {
        SecurityHelper.checkBiometricStatus(context) == BiometricStatus.AVAILABLE
    }

    var budgetText by remember(preferences.monthlyBudget) {
        mutableStateOf(
            if (preferences.monthlyBudget % 1.0 == 0.0) preferences.monthlyBudget.toLong().toString()
            else preferences.monthlyBudget.toString()
        )
    }
    var confirmClear by remember { mutableStateOf(false) }
    var showEditProfile by remember { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = dialogContainerColor(),
        title = { Text(stringResource(R.string.settings_title)) },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                // Dedicated Personalization Studio entry card
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = MaterialTheme.colorScheme.primaryContainer.copy(
                        alpha = if (financeColors.glass.enabled) 0.55f else 0.9f
                    ),
                    border = glassBorderStroke(MaterialTheme.colorScheme.primary.copy(alpha = 0.45f)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .clickable {
                            onDismiss()
                            onOpenPersonalization()
                        }
                        .testTag("settings_personalization_button"),
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        Box(
                            modifier = Modifier
                                .size(40.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(
                                    Brush.linearGradient(
                                        listOf(
                                            MaterialTheme.colorScheme.primary,
                                            financeColors.gold,
                                        )
                                    )
                                ),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Palette,
                                contentDescription = null,
                                tint = Color.White,
                                modifier = Modifier.size(20.dp),
                            )
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = stringResource(R.string.personalization_open_cta),
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onPrimaryContainer,
                            )
                            Text(
                                text = stringResource(R.string.personalization_open_desc),
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.8f),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                        Icon(
                            imageVector = Icons.AutoMirrored.Rounded.KeyboardArrowRight,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onPrimaryContainer,
                        )
                    }
                }

                // Profile & Security section
                if (userProfile != null) {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(
                            text = stringResource(R.string.settings_profile_section),
                            style = MaterialTheme.typography.labelLarge,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                        Surface(
                            shape = RoundedCornerShape(16.dp),
                            color = MaterialTheme.colorScheme.surfaceContainerLow.copy(
                                alpha = if (financeColors.glass.enabled) 0.55f else 1f
                            ),
                            border = BorderStroke(0.8.dp, financeColors.hairlineBorder),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Column(
                                modifier = Modifier.padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                                    modifier = Modifier.fillMaxWidth(),
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(40.dp)
                                            .clip(CircleShape)
                                            .background(
                                                Brush.linearGradient(
                                                    listOf(
                                                        financeColors.heroPalette.mid,
                                                        financeColors.heroPalette.end,
                                                    )
                                                )
                                            )
                                            .border(1.dp, financeColors.heroPalette.accent.copy(alpha = 0.6f), CircleShape),
                                        contentAlignment = Alignment.Center,
                                    ) {
                                        Text(
                                            text = userProfile.initials,
                                            style = MaterialTheme.typography.labelLarge,
                                            fontWeight = FontWeight.Bold,
                                            color = Color.White,
                                        )
                                    }
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = userProfile.displayName,
                                            style = MaterialTheme.typography.titleSmall,
                                            fontWeight = FontWeight.Bold,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                        Text(
                                            text = userProfile.email,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }
                                    IconButton(
                                        onClick = { showEditProfile = true },
                                        modifier = Modifier.testTag("settings_edit_profile_button"),
                                    ) {
                                        Icon(
                                            imageVector = Icons.Rounded.Edit,
                                            contentDescription = stringResource(R.string.settings_edit_profile),
                                            modifier = Modifier.size(18.dp),
                                        )
                                    }
                                }

                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                        modifier = Modifier.weight(1f),
                                    ) {
                                        Icon(
                                            imageVector = Icons.Rounded.Fingerprint,
                                            contentDescription = null,
                                            tint = MaterialTheme.colorScheme.primary,
                                            modifier = Modifier.size(18.dp),
                                        )
                                        Text(
                                            text = stringResource(R.string.auth_biometric_toggle),
                                            style = MaterialTheme.typography.bodyMedium,
                                            fontWeight = FontWeight.Medium,
                                        )
                                    }
                                    Switch(
                                        checked = userProfile.biometricEnabled && biometricAvailable,
                                        enabled = biometricAvailable,
                                        onCheckedChange = { enabled ->
                                            onUpdateBiometric(enabled, userProfile.biometricPreference)
                                        },
                                        modifier = Modifier.testTag("settings_biometric_switch"),
                                    )
                                }

                                if (biometricAvailable && userProfile.biometricEnabled) {
                                    FlowRow(
                                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                                        verticalArrangement = Arrangement.spacedBy(4.dp),
                                    ) {
                                        BiometricPreference.entries.forEach { pref ->
                                            FilterChip(
                                                selected = userProfile.biometricPreference == pref,
                                                onClick = { onUpdateBiometric(true, pref) },
                                                label = { Text(pref.label) },
                                                leadingIcon = {
                                                    Icon(
                                                        imageVector = when (pref) {
                                                            BiometricPreference.ANY -> Icons.Rounded.Shield
                                                            BiometricPreference.FINGERPRINT -> Icons.Rounded.Fingerprint
                                                            BiometricPreference.FACE -> Icons.Rounded.Face
                                                        },
                                                        contentDescription = null,
                                                        modifier = Modifier.size(15.dp),
                                                    )
                                                },
                                            )
                                        }
                                    }
                                } else if (!biometricAvailable) {
                                    Text(
                                        text = stringResource(R.string.auth_biometric_unavailable),
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }

                                OutlinedButton(
                                    onClick = {
                                        onDismiss()
                                        onLockApp()
                                    },
                                    shape = RoundedCornerShape(12.dp),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(48.dp)
                                        .testTag("settings_lock_app_button"),
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.Lock,
                                        contentDescription = null,
                                        modifier = Modifier.size(18.dp),
                                    )
                                    Text(
                                        text = stringResource(R.string.auth_lock_app),
                                        modifier = Modifier.padding(start = 8.dp),
                                    )
                                }
                            }
                        }
                    }
                }

                // Currency
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        text = stringResource(R.string.settings_currency_label),
                        style = MaterialTheme.typography.labelLarge,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("RON", "EUR", "USD").forEach { currency ->
                            FilterChip(
                                selected = preferences.currency == currency,
                                onClick = { onUpdateCurrency(currency) },
                                label = { Text(currency) },
                            )
                        }
                    }
                }

                // Budget
                OutlinedTextField(
                    value = budgetText,
                    onValueChange = { if (it.isEmpty() || it.matches(Regex("^\\d*\\.?\\d{0,2}$"))) budgetText = it },
                    label = { Text("${stringResource(R.string.settings_monthly_budget_label)} (${preferences.currency})") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth(),
                )

                // Theme
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        text = stringResource(R.string.settings_theme_label),
                        style = MaterialTheme.typography.labelLarge,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        ThemeMode.entries.forEach { mode ->
                            FilterChip(
                                selected = preferences.themeMode == mode,
                                onClick = { onUpdateThemeMode(mode) },
                                label = { Text(mode.label) },
                            )
                        }
                    }
                }

                // Cloud Sync & Unified Backup v2 section
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = stringResource(R.string.sync_section_title),
                        style = MaterialTheme.typography.labelLarge,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = MaterialTheme.colorScheme.surfaceContainerLow.copy(
                            alpha = if (financeColors.glass.enabled) 0.55f else 1f
                        ),
                        border = BorderStroke(0.8.dp, financeColors.hairlineBorder),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Column(
                            modifier = Modifier.padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                val syncIcon = when (syncStatus) {
                                    is SyncStatus.Synced -> Icons.Rounded.CloudDone
                                    is SyncStatus.Syncing -> Icons.Rounded.CloudSync
                                    is SyncStatus.Error -> Icons.Rounded.CloudOff
                                    is SyncStatus.LocalOnly -> Icons.Rounded.CloudOff
                                }
                                val syncTint = when (syncStatus) {
                                    is SyncStatus.Synced -> financeColors.income
                                    is SyncStatus.Syncing -> MaterialTheme.colorScheme.primary
                                    is SyncStatus.Error -> MaterialTheme.colorScheme.error
                                    is SyncStatus.LocalOnly -> MaterialTheme.colorScheme.onSurfaceVariant
                                }
                                Icon(syncIcon, contentDescription = null, tint = syncTint)
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = googleEmail ?: stringResource(R.string.sync_local_only),
                                        style = MaterialTheme.typography.titleSmall,
                                        fontWeight = FontWeight.SemiBold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    val subtitle = when (syncStatus) {
                                        is SyncStatus.Synced -> "Sincronizat • ${formatShortDate(syncStatus.lastSyncAt)}"
                                        is SyncStatus.Syncing -> "Se sincronizează…"
                                        is SyncStatus.Error -> syncStatus.message
                                        is SyncStatus.LocalOnly -> "Conectează Google pentru sincronizare Android ↔ iPhone"
                                    }
                                    Text(
                                        text = subtitle,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                            }

                            if (googleEmail == null) {
                                OutlinedButton(
                                    onClick = onGoogleSignIn,
                                    shape = RoundedCornerShape(12.dp),
                                    modifier = Modifier.fillMaxWidth().height(48.dp).testTag("settings_google_signin_button"),
                                ) {
                                    Icon(Icons.Rounded.CloudSync, contentDescription = null, modifier = Modifier.size(18.dp))
                                    Text(
                                        text = stringResource(R.string.sync_connect_google),
                                        modifier = Modifier.padding(start = 8.dp),
                                    )
                                }
                            } else {
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    OutlinedButton(
                                        onClick = onSyncNow,
                                        shape = RoundedCornerShape(12.dp),
                                        modifier = Modifier.weight(1f).height(48.dp).testTag("settings_sync_now_button"),
                                    ) {
                                        Text(stringResource(R.string.sync_now), maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    }
                                    TextButton(
                                        onClick = onGoogleSignOut,
                                        modifier = Modifier.height(48.dp).testTag("settings_google_signout_button"),
                                    ) {
                                        Text(stringResource(R.string.sync_sign_out))
                                    }
                                }
                            }

                            HorizontalDivider(thickness = 0.6.dp, color = financeColors.hairlineBorder)

                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedButton(
                                    onClick = { onDismiss(); onExportBackup() },
                                    shape = RoundedCornerShape(12.dp),
                                    modifier = Modifier.weight(1f).height(48.dp).testTag("settings_export_backup_button"),
                                ) {
                                    Icon(Icons.Rounded.Download, contentDescription = null, modifier = Modifier.size(16.dp))
                                    Text("Export", modifier = Modifier.padding(start = 6.dp), maxLines = 1)
                                }
                                OutlinedButton(
                                    onClick = { onDismiss(); onImportBackup() },
                                    shape = RoundedCornerShape(12.dp),
                                    modifier = Modifier.weight(1f).height(48.dp).testTag("settings_import_backup_button"),
                                ) {
                                    Icon(Icons.Rounded.Upload, contentDescription = null, modifier = Modifier.size(16.dp))
                                    Text("Import", modifier = Modifier.padding(start = 6.dp), maxLines = 1)
                                }
                            }
                            Text(
                                text = "Backup JSON v2 compatibil 1:1 cu varianta iPhone (PWA).",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                }

                // Local storage badge
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = MaterialTheme.colorScheme.surfaceContainerLow.copy(
                        alpha = if (financeColors.glass.enabled) 0.55f else 1f
                    ),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Row(
                        modifier = Modifier.padding(10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Storage,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.primary,
                        )
                        Text(
                            text = stringResource(R.string.settings_storage_info),
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }

                HorizontalDivider()

                TextButton(
                    onClick = { confirmClear = true },
                    colors = ButtonDefaults.textButtonColors(contentColor = MaterialTheme.colorScheme.error),
                    modifier = Modifier.fillMaxWidth().testTag("settings_clear_data_button"),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.DeleteForever,
                        contentDescription = null,
                    )
                    Spacer(modifier = Modifier.height(0.dp))
                    Text(
                        text = stringResource(R.string.settings_clear_data),
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.padding(start = 6.dp),
                    )
                }
            }
        },
        confirmButton = {
            TextButton(
                onClick = {
                    val value = budgetText.replace(',', '.').toDoubleOrNull()
                    if (value != null && value > 0.0) {
                        onUpdateBudget(value)
                    }
                    onDismiss()
                }
            ) {
                Text(stringResource(R.string.action_save))
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text(stringResource(R.string.action_close))
            }
        },
    )

    if (showEditProfile && userProfile != null) {
        EditProfileDialog(
            profile = userProfile,
            onDismiss = { showEditProfile = false },
            onSave = { name, mail ->
                onUpdateProfileInfo(name, mail)
                showEditProfile = false
            },
        )
    }

    if (confirmClear) {
        AlertDialog(
            onDismissRequest = { confirmClear = false },
            containerColor = dialogContainerColor(),
            title = { Text(stringResource(R.string.settings_clear_confirm_title)) },
            text = { Text(stringResource(R.string.settings_clear_confirm_message)) },
            confirmButton = {
                TextButton(
                    onClick = {
                        onClearAllData()
                        confirmClear = false
                        onDismiss()
                    },
                    colors = ButtonDefaults.textButtonColors(contentColor = MaterialTheme.colorScheme.error),
                ) {
                    Text(stringResource(R.string.action_delete))
                }
            },
            dismissButton = {
                TextButton(onClick = { confirmClear = false }) {
                    Text(stringResource(R.string.action_cancel))
                }
            },
        )
    }
}

@Composable
private fun EditProfileDialog(
    profile: UserProfile,
    onDismiss: () -> Unit,
    onSave: (String, String) -> Unit,
) {
    var name by remember { mutableStateOf(profile.displayName) }
    var email by remember { mutableStateOf(profile.email) }
    var nameError by remember { mutableStateOf<String?>(null) }
    var emailError by remember { mutableStateOf<String?>(null) }
    val errName = stringResource(R.string.auth_error_name)
    val errEmail = stringResource(R.string.auth_error_email)

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = dialogContainerColor(),
        title = { Text(stringResource(R.string.settings_edit_profile)) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                OutlinedTextField(
                    value = name,
                    onValueChange = {
                        name = it
                        nameError = null
                    },
                    label = { Text(stringResource(R.string.auth_name_label)) },
                    isError = nameError != null,
                    supportingText = nameError?.let { { Text(it) } },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().testTag("edit_profile_name_input"),
                )
                OutlinedTextField(
                    value = email,
                    onValueChange = {
                        email = it
                        emailError = null
                    },
                    label = { Text(stringResource(R.string.auth_email_label)) },
                    isError = emailError != null,
                    supportingText = emailError?.let { { Text(it) } },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().testTag("edit_profile_email_input"),
                )
            }
        },
        confirmButton = {
            TextButton(
                onClick = {
                    val trimmedName = name.trim()
                    val trimmedEmail = email.trim()
                    var valid = true
                    if (trimmedName.isEmpty()) {
                        nameError = errName
                        valid = false
                    }
                    if (trimmedEmail.isEmpty() || !Patterns.EMAIL_ADDRESS.matcher(trimmedEmail).matches()) {
                        emailError = errEmail
                        valid = false
                    }
                    if (valid) onSave(trimmedName, trimmedEmail)
                },
                modifier = Modifier.testTag("save_profile_button"),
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
