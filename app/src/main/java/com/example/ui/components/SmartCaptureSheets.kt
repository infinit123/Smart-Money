package com.example.ui.components

import android.app.Activity
import android.content.Intent
import android.speech.RecognizerIntent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.EditNote
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.Restaurant
import androidx.compose.material.icons.rounded.UploadFile
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.model.ParsedDraftTransaction
import com.example.model.TransactionType
import com.example.model.WalletType
import com.example.ui.theme.LocalFinanceColors
import com.example.util.formatAmount
import com.example.util.formatShortDate
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun QuickAddLauncherSheet(
    onDismiss: () -> Unit,
    onManualAdd: () -> Unit,
    onScanReceipt: () -> Unit,
    onImportCsv: () -> Unit,
    onVoiceCapture: () -> Unit,
    onOpenMealVouchers: () -> Unit,
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val glass = LocalFinanceColors.current.glass
    val sheetBg = if (glass.enabled) {
        MaterialTheme.colorScheme.surface.copy(alpha = glass.cardSurfaceAlpha.coerceAtLeast(0.9f))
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
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Text(
                text = stringResource(R.string.capture_sheet_title),
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold,
            )
            Text(
                text = "Alege cel mai rapid mod de a înregistra o tranzacție.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Spacer(modifier = Modifier.height(4.dp))

            CaptureOptionRow(
                icon = Icons.Rounded.EditNote,
                title = stringResource(R.string.capture_manual),
                subtitle = "Introdu suma, categoria și portofelul",
                tint = MaterialTheme.colorScheme.primary,
                onClick = { onDismiss(); onManualAdd() },
                testTag = "quick_add_manual",
            )
            CaptureOptionRow(
                icon = Icons.Rounded.CameraAlt,
                title = stringResource(R.string.capture_receipt),
                subtitle = "Gemini citește suma, comerciantul și categoria",
                tint = LocalFinanceColors.current.gold,
                onClick = { onDismiss(); onScanReceipt() },
                testTag = "quick_add_receipt",
            )
            CaptureOptionRow(
                icon = Icons.Rounded.Mic,
                title = stringResource(R.string.capture_voice),
                subtitle = "Ex: „Am plătit 45 lei la cafea ieri”",
                tint = Color(0xFF34A853),
                onClick = { onDismiss(); onVoiceCapture() },
                testTag = "quick_add_voice",
            )
            CaptureOptionRow(
                icon = Icons.Rounded.UploadFile,
                title = stringResource(R.string.capture_csv),
                subtitle = "Importă extras bancar cu detectare duplicate",
                tint = Color(0xFF4285F4),
                onClick = { onDismiss(); onImportCsv() },
                testTag = "quick_add_csv",
            )
            CaptureOptionRow(
                icon = Icons.Rounded.Restaurant,
                title = stringResource(R.string.vouchers_title),
                subtitle = "Deschide portofelul separat de bonuri de masă",
                tint = Color(0xFFD68D1F),
                onClick = { onDismiss(); onOpenMealVouchers() },
                testTag = "quick_add_vouchers",
            )
        }
    }
}

@Composable
private fun CaptureOptionRow(
    icon: ImageVector,
    title: String,
    subtitle: String,
    tint: Color,
    onClick: () -> Unit,
    testTag: String,
) {
    val financeColors = LocalFinanceColors.current
    Surface(
        shape = RoundedCornerShape(18.dp),
        color = MaterialTheme.colorScheme.surfaceContainerLow.copy(
            alpha = if (financeColors.glass.enabled) 0.65f else 1f
        ),
        border = BorderStroke(0.8.dp, financeColors.hairlineBorder),
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .clickable(onClick = onClick)
            .testTag(testTag),
    ) {
        Row(
            modifier = Modifier.padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(44.dp)
                    .clip(CircleShape)
                    .background(tint.copy(alpha = 0.16f)),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = tint,
                    modifier = Modifier.size(22.dp),
                )
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                )
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

@Composable
fun VoiceOrTextCaptureDialog(
    isBusy: Boolean,
    errorText: String?,
    onDismiss: () -> Unit,
    onSubmit: (String) -> Unit,
) {
    var input by remember { mutableStateOf("") }
    var micNotice by remember { mutableStateOf<String?>(null) }

    val speechLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult(),
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            val matches = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
            val spoken = matches?.firstOrNull().orEmpty()
            if (spoken.isNotBlank()) {
                input = spoken
                micNotice = null
            }
        }
    }

    AlertDialog(
        onDismissRequest = { if (!isBusy) onDismiss() },
        title = {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Icon(Icons.Rounded.AutoAwesome, contentDescription = null, tint = LocalFinanceColors.current.gold)
                Text(stringResource(R.string.capture_voice))
            }
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "Scrie sau dictează natural — Gemini extrage suma, categoria și portofelul (inclusiv bonuri de masă).",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                OutlinedTextField(
                    value = input,
                    onValueChange = { input = it },
                    placeholder = { Text(stringResource(R.string.capture_voice_hint)) },
                    minLines = 2,
                    maxLines = 4,
                    shape = RoundedCornerShape(14.dp),
                    trailingIcon = {
                        IconButton(
                            onClick = {
                                try {
                                    val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                                        putExtra(
                                            RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                                            RecognizerIntent.LANGUAGE_MODEL_FREE_FORM,
                                        )
                                        putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale("ro", "RO").toLanguageTag())
                                        putExtra(RecognizerIntent.EXTRA_PROMPT, "Spune tranzacția…")
                                    }
                                    speechLauncher.launch(intent)
                                } catch (_: Exception) {
                                    micNotice = "Dictarea vocală nu este disponibilă. Poți scrie direct mai jos."
                                }
                            },
                            modifier = Modifier.testTag("voice_mic_button"),
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Mic,
                                contentDescription = "Pornește microfonul",
                                tint = MaterialTheme.colorScheme.primary,
                            )
                        }
                    },
                    modifier = Modifier.fillMaxWidth().testTag("voice_text_input"),
                )
                micNotice?.let {
                    Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                errorText?.let {
                    Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error)
                }
                if (isBusy) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp)
                        Text("Gemini interpretează…", style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        },
        confirmButton = {
            TextButton(
                enabled = !isBusy && input.trim().length >= 3,
                onClick = { onSubmit(input.trim()) },
                modifier = Modifier.testTag("voice_submit_button"),
            ) {
                Text("Analizează")
            }
        },
        dismissButton = {
            TextButton(enabled = !isBusy, onClick = onDismiss) {
                Text(stringResource(R.string.action_cancel))
            }
        },
    )
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun DraftPreviewSheet(
    drafts: List<ParsedDraftTransaction>,
    currency: String,
    onToggleSelect: (String, Boolean) -> Unit,
    onChangeWallet: (String, WalletType) -> Unit,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val selectedCount = drafts.count { it.selected }
    val financeColors = LocalFinanceColors.current

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 18.dp)
                .padding(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text(
                text = "Previzualizare import (${drafts.size})",
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold,
            )
            Text(
                text = "Verifică datele și portofelul înainte de salvare. Duplicatele probabile sunt debifate automat.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )

            LazyColumn(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 360.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                items(drafts, key = { it.tempId }) { draft ->
                    val amountPrefix = if (draft.type == TransactionType.INCOME) "+" else "-"
                    val amountColor = if (draft.type == TransactionType.INCOME) {
                        financeColors.income
                    } else MaterialTheme.colorScheme.onSurface

                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = MaterialTheme.colorScheme.surfaceContainerLow,
                        border = BorderStroke(
                            width = 0.8.dp,
                            color = if (draft.isDuplicate) financeColors.warning.copy(alpha = 0.6f)
                            else financeColors.hairlineBorder,
                        ),
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 10.dp, vertical = 8.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Checkbox(
                                    checked = draft.selected,
                                    onCheckedChange = { onToggleSelect(draft.tempId, it) },
                                )
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = draft.title,
                                        style = MaterialTheme.typography.titleSmall,
                                        fontWeight = FontWeight.SemiBold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    Text(
                                        text = "${draft.category.label} • ${formatShortDate(draft.timestamp)}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = "$amountPrefix${formatAmount(draft.amount, currency)}",
                                    style = MaterialTheme.typography.labelLarge,
                                    fontWeight = FontWeight.Bold,
                                    color = amountColor,
                                )
                            }
                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                verticalArrangement = Arrangement.spacedBy(4.dp),
                                modifier = Modifier.padding(start = 10.dp),
                            ) {
                                if (draft.isDuplicate) {
                                    Surface(
                                        shape = RoundedCornerShape(999.dp),
                                        color = financeColors.warning.copy(alpha = 0.2f),
                                    ) {
                                        Text(
                                            text = "Posibil duplicat",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = financeColors.warning,
                                            fontWeight = FontWeight.Bold,
                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                                        )
                                    }
                                }
                                WalletType.entries.forEach { w ->
                                    FilterChip(
                                        selected = draft.wallet == w,
                                        onClick = { onChangeWallet(draft.tempId, w) },
                                        label = {
                                            Text(
                                                if (w == WalletType.MAIN) "Principal" else "Bonuri",
                                                style = MaterialTheme.typography.labelSmall,
                                            )
                                        },
                                    )
                                }
                            }
                        }
                    }
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                OutlinedButton(
                    onClick = onDismiss,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.weight(1f).height(48.dp),
                ) {
                    Text(stringResource(R.string.action_cancel))
                }
                Button(
                    onClick = onConfirm,
                    enabled = selectedCount > 0,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.weight(1f).height(48.dp).testTag("draft_confirm_import_button"),
                ) {
                    Text("Salvează ($selectedCount)")
                }
            }
        }
    }
}
