package com.example.ui.components

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.rounded.Repeat
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.model.FinanceTransaction
import com.example.model.TransactionSource
import com.example.model.TransactionType
import com.example.model.WalletType
import com.example.ui.theme.LocalFinanceColors
import com.example.util.formatAmount
import com.example.util.formatShortDate

/**
 * Signature Private Banking card surface with crisp hairline border and subtle depth.
 */
@Composable
fun LuxuryCard(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = 24.dp,
    containerColor: Color = MaterialTheme.colorScheme.surface,
    borderColor: Color? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    val financeColors = LocalFinanceColors.current
    val glass = financeColors.glass
    val resolvedColor = if (glass.enabled) {
        containerColor.copy(alpha = (containerColor.alpha * glass.cardSurfaceAlpha).coerceIn(0.32f, 0.96f))
    } else {
        containerColor
    }
    val sheenBrush = glassSheenBrush()

    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(cornerRadius),
        color = resolvedColor,
        border = glassBorderStroke(tintOverride = borderColor),
        tonalElevation = 0.dp,
    ) {
        Column(
            modifier = Modifier.background(sheenBrush),
            content = content,
        )
    }
}

@Composable
fun MonthSelectorRow(
    monthLabel: String,
    onPrevious: () -> Unit,
    onNext: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val financeColors = LocalFinanceColors.current
    val glass = financeColors.glass
    val bgColor = if (glass.enabled) {
        MaterialTheme.colorScheme.surface.copy(alpha = glass.cardSurfaceAlpha)
    } else {
        MaterialTheme.colorScheme.surface
    }
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(999.dp),
        color = bgColor,
        border = glassBorderStroke(),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(glassSheenBrush())
                .padding(horizontal = 4.dp, vertical = 2.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            IconButton(
                onClick = onPrevious,
                modifier = Modifier.testTag("prev_month_button"),
            ) {
                Icon(
                    imageVector = Icons.AutoMirrored.Rounded.KeyboardArrowLeft,
                    contentDescription = stringResource(R.string.action_prev_month),
                    tint = MaterialTheme.colorScheme.onSurface,
                )
            }
            Text(
                text = monthLabel,
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onSurface,
                fontWeight = FontWeight.SemiBold,
            )
            IconButton(
                onClick = onNext,
                modifier = Modifier.testTag("next_month_button"),
            ) {
                Icon(
                    imageVector = Icons.AutoMirrored.Rounded.KeyboardArrowRight,
                    contentDescription = stringResource(R.string.action_next_month),
                    tint = MaterialTheme.colorScheme.onSurface,
                )
            }
        }
    }
}

@Composable
fun QuickActionOrb(
    icon: ImageVector,
    label: String,
    accentColor: Color,
    containerColor: Color,
    onClick: () -> Unit,
    testTag: String,
    modifier: Modifier = Modifier,
) {
    val financeColors = LocalFinanceColors.current
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(18.dp))
            .clickable(onClick = onClick)
            .padding(vertical = 6.dp, horizontal = 2.dp)
            .testTag(testTag),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Box(
            modifier = Modifier
                .size(54.dp)
                .clip(CircleShape)
                .background(containerColor)
                .border(0.8.dp, financeColors.hairlineBorder, CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = icon,
                contentDescription = label,
                tint = accentColor,
                modifier = Modifier.size(24.dp),
            )
        }
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.onSurface,
            fontWeight = FontWeight.Medium,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
fun GroupedTransactionLedger(
    transactions: List<FinanceTransaction>,
    currency: String,
    onTransactionClick: (FinanceTransaction) -> Unit,
    modifier: Modifier = Modifier,
) {
    val financeColors = LocalFinanceColors.current
    LuxuryCard(
        modifier = modifier,
        cornerRadius = 24.dp,
    ) {
        transactions.forEachIndexed { index, tx ->
            TransactionLedgerRow(
                transaction = tx,
                currency = currency,
                onClick = { onTransactionClick(tx) },
            )
            if (index < transactions.lastIndex) {
                HorizontalDivider(
                    modifier = Modifier.padding(start = 70.dp, end = 16.dp),
                    thickness = 0.6.dp,
                    color = financeColors.hairlineBorder,
                )
            }
        }
    }
}

@Composable
fun TransactionLedgerRow(
    transaction: FinanceTransaction,
    currency: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val financeColors = LocalFinanceColors.current
    val isIncome = transaction.type == TransactionType.INCOME
    val amountColor = if (isIncome) financeColors.income else MaterialTheme.colorScheme.onSurface
    val amountPrefix = if (isIncome) "+" else "-"

    Row(
        modifier = modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 14.dp)
            .testTag("transaction_item_card_${transaction.id}"),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            modifier = Modifier
                .size(44.dp)
                .clip(RoundedCornerShape(14.dp))
                .background(transaction.category.color.copy(alpha = 0.14f))
                .border(0.6.dp, transaction.category.color.copy(alpha = 0.25f), RoundedCornerShape(14.dp)),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = transaction.category.icon,
                contentDescription = null,
                tint = transaction.category.color,
                modifier = Modifier.size(21.dp),
            )
        }
        Spacer(modifier = Modifier.width(12.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = transaction.title,
                style = MaterialTheme.typography.titleSmall,
                color = MaterialTheme.colorScheme.onSurface,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Spacer(modifier = Modifier.height(2.dp))
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(5.dp),
            ) {
                Text(
                    text = "${transaction.category.label} • ${formatShortDate(transaction.timestamp)}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                if (transaction.isRecurring) {
                    Icon(
                        imageVector = Icons.Rounded.Repeat,
                        contentDescription = stringResource(R.string.transactions_recurring_badge),
                        tint = financeColors.gold,
                        modifier = Modifier.size(13.dp),
                    )
                }
                if (transaction.wallet == WalletType.MEAL_VOUCHERS) {
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = Color(0xFFD68D1F).copy(alpha = 0.18f),
                    ) {
                        Text(
                            text = "Bonuri",
                            style = MaterialTheme.typography.labelSmall,
                            color = Color(0xFFD68D1F),
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.dp),
                        )
                    }
                } else if (transaction.source != TransactionSource.MANUAL && transaction.source != TransactionSource.RECURRING) {
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = MaterialTheme.colorScheme.primary.copy(alpha = 0.12f),
                    ) {
                        Text(
                            text = when (transaction.source) {
                                TransactionSource.RECEIPT -> "Bon AI"
                                TransactionSource.CSV -> "CSV"
                                TransactionSource.VOICE -> "Voce"
                                else -> ""
                            },
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.primary,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.dp),
                        )
                    }
                }
            }
        }
        Spacer(modifier = Modifier.width(8.dp))
        Text(
            text = "$amountPrefix${formatAmount(transaction.amount, currency)}",
            style = MaterialTheme.typography.titleSmall,
            fontWeight = FontWeight.Bold,
            color = amountColor,
        )
    }
}

@Composable
fun LiveAiBadge(
    label: String = stringResource(R.string.ai_live_badge),
    modifier: Modifier = Modifier,
) {
    val financeColors = LocalFinanceColors.current
    val pulseTransition = rememberInfiniteTransition(label = "live_pulse")
    val pulseAlpha by pulseTransition.animateFloat(
        initialValue = 0.4f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1000),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "pulse_alpha",
    )

    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(999.dp),
        color = if (financeColors.isDark) {
            MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.85f)
        } else {
            MaterialTheme.colorScheme.primaryContainer
        },
        border = BorderStroke(0.8.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.35f)),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(7.dp)
                    .alpha(pulseAlpha)
                    .clip(CircleShape)
                    .background(MaterialTheme.colorScheme.primary),
            )
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onPrimaryContainer,
                fontWeight = FontWeight.Bold,
            )
        }
    }
}
