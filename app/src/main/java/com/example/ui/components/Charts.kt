package com.example.ui.components

import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.model.CategoryStat
import com.example.model.MonthlyComparison
import com.example.model.TransactionCategory
import com.example.ui.theme.LocalFinanceColors
import com.example.util.formatAmount
import com.example.util.formatCompactAmount

@Composable
fun DonutExpenseChart(
    stats: List<CategoryStat>,
    totalExpenses: Double,
    currency: String,
    selectedCategory: TransactionCategory?,
    modifier: Modifier = Modifier,
) {
    val trackColor = MaterialTheme.colorScheme.surfaceVariant
    val selectedStat = stats.firstOrNull { it.category == selectedCategory }

    Box(
        modifier = modifier.size(228.dp),
        contentAlignment = Alignment.Center,
    ) {
        Canvas(modifier = Modifier.fillMaxSize().padding(14.dp)) {
            val baseStroke = 24.dp.toPx()
            val selectedStroke = 30.dp.toPx()
            val diameter = minOf(size.width, size.height) - selectedStroke
            val topLeft = Offset(
                (size.width - diameter) / 2f,
                (size.height - diameter) / 2f,
            )
            val arcSize = Size(diameter, diameter)

            // Subtle inner architectural ring
            drawCircle(
                color = trackColor.copy(alpha = 0.45f),
                radius = diameter / 2f - selectedStroke * 0.72f,
                style = Stroke(width = 1.dp.toPx()),
            )

            if (stats.isEmpty() || totalExpenses <= 0.0) {
                drawArc(
                    color = trackColor,
                    startAngle = 0f,
                    sweepAngle = 360f,
                    useCenter = false,
                    topLeft = topLeft,
                    size = arcSize,
                    style = Stroke(width = baseStroke, cap = StrokeCap.Butt),
                )
            } else {
                var startAngle = -90f
                val gap = if (stats.size > 1) 3.2f else 0f
                stats.forEach { stat ->
                    val sweep = (stat.percentage * 360f - gap).coerceAtLeast(1.8f)
                    val isSelected = selectedCategory == stat.category
                    val strokeWidth = if (isSelected) selectedStroke else baseStroke
                    val alpha = if (selectedCategory == null || isSelected) 1f else 0.28f

                    if (isSelected) {
                        // Subtle halo glow behind selected slice
                        drawArc(
                            color = stat.category.color.copy(alpha = 0.25f),
                            startAngle = startAngle,
                            sweepAngle = sweep,
                            useCenter = false,
                            topLeft = topLeft,
                            size = arcSize,
                            style = Stroke(width = selectedStroke + 10.dp.toPx(), cap = StrokeCap.Butt),
                        )
                    }

                    drawArc(
                        color = stat.category.color.copy(alpha = alpha),
                        startAngle = startAngle,
                        sweepAngle = sweep,
                        useCenter = false,
                        topLeft = topLeft,
                        size = arcSize,
                        style = Stroke(width = strokeWidth, cap = StrokeCap.Butt),
                    )
                    startAngle += stat.percentage * 360f
                }
            }
        }

        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(
                text = selectedStat?.category?.label ?: "Total cheltuieli",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Spacer(modifier = Modifier.height(3.dp))
            Text(
                text = formatAmount(selectedStat?.amount ?: totalExpenses, currency),
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onSurface,
            )
            if (selectedStat != null) {
                Text(
                    text = "${(selectedStat.percentage * 100).toInt()}% din total",
                    style = MaterialTheme.typography.labelSmall,
                    color = selectedStat.category.color,
                    fontWeight = FontWeight.SemiBold,
                )
            }
        }
    }
}

@Composable
fun IncomeExpenseBarChart(
    comparisons: List<MonthlyComparison>,
    modifier: Modifier = Modifier,
) {
    val financeColors = LocalFinanceColors.current
    val gridColor = MaterialTheme.colorScheme.outlineVariant
    val maxValue = comparisons.maxOfOrNull { maxOf(it.income, it.expense) }?.coerceAtLeast(1.0) ?: 1.0

    Column(modifier = modifier.fillMaxWidth()) {
        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(188.dp)
                .padding(horizontal = 4.dp),
        ) {
            val h = size.height
            val w = size.width
            val dashEffect = PathEffect.dashPathEffect(floatArrayOf(10f, 10f), 0f)

            listOf(0.25f, 0.5f, 0.75f, 1f).forEach { fraction ->
                val y = h * (1f - fraction)
                drawLine(
                    color = gridColor.copy(alpha = 0.7f),
                    start = Offset(0f, y),
                    end = Offset(w, y),
                    strokeWidth = 1.dp.toPx(),
                    pathEffect = if (fraction == 1f) null else dashEffect,
                )
            }

            if (comparisons.isEmpty()) return@Canvas
            val slotWidth = w / comparisons.size
            val barWidth = (slotWidth * 0.28f).coerceAtMost(18.dp.toPx())
            val barGap = 4.dp.toPx()

            comparisons.forEachIndexed { index, item ->
                val centerX = slotWidth * index + slotWidth / 2f
                val incomeHeight = ((item.income / maxValue) * (h - 10.dp.toPx())).toFloat().coerceAtLeast(
                    if (item.income > 0) 6.dp.toPx() else 0f
                )
                val expenseHeight = ((item.expense / maxValue) * (h - 10.dp.toPx())).toFloat().coerceAtLeast(
                    if (item.expense > 0) 6.dp.toPx() else 0f
                )

                if (incomeHeight > 0f) {
                    val topY = h - incomeHeight
                    drawRoundRect(
                        brush = Brush.verticalGradient(
                            colors = listOf(financeColors.income, financeColors.income.copy(alpha = 0.55f)),
                            startY = topY,
                            endY = h,
                        ),
                        topLeft = Offset(centerX - barWidth - barGap / 2f, topY),
                        size = Size(barWidth, incomeHeight),
                        cornerRadius = CornerRadius(6.dp.toPx(), 6.dp.toPx()),
                    )
                }
                if (expenseHeight > 0f) {
                    val topY = h - expenseHeight
                    drawRoundRect(
                        brush = Brush.verticalGradient(
                            colors = listOf(financeColors.expense, financeColors.expense.copy(alpha = 0.55f)),
                            startY = topY,
                            endY = h,
                        ),
                        topLeft = Offset(centerX + barGap / 2f, topY),
                        size = Size(barWidth, expenseHeight),
                        cornerRadius = CornerRadius(6.dp.toPx(), 6.dp.toPx()),
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(10.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceAround,
        ) {
            comparisons.forEach { item ->
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        text = item.monthLabel,
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Text(
                        text = if (item.income == 0.0 && item.expense == 0.0) "—" else formatCompactAmount(item.income - item.expense),
                        style = MaterialTheme.typography.labelSmall,
                        color = when {
                            item.income == 0.0 && item.expense == 0.0 -> MaterialTheme.colorScheme.onSurfaceVariant
                            item.income >= item.expense -> financeColors.income
                            else -> financeColors.expense
                        },
                        fontWeight = FontWeight.SemiBold,
                    )
                }
            }
        }
    }
}

@Composable
fun HealthScoreGauge(
    score: Int,
    modifier: Modifier = Modifier,
) {
    val financeColors = LocalFinanceColors.current
    val animatedProgress by animateFloatAsState(
        targetValue = (score.coerceIn(0, 100)) / 100f,
        animationSpec = spring(stiffness = Spring.StiffnessLow),
        label = "health_score_anim",
    )
    val trackColor = MaterialTheme.colorScheme.surfaceVariant
    val activeBrush = when {
        score >= 78 -> Brush.sweepGradient(listOf(financeColors.income, financeColors.gold))
        score >= 55 -> Brush.sweepGradient(listOf(financeColors.warning, financeColors.gold))
        else -> Brush.sweepGradient(listOf(financeColors.expense, financeColors.warning))
    }

    Box(
        modifier = modifier.size(102.dp),
        contentAlignment = Alignment.Center,
    ) {
        Canvas(modifier = Modifier.fillMaxSize().padding(6.dp)) {
            val stroke = 10.dp.toPx()
            val arcSize = Size(size.width - stroke, size.height - stroke)
            val topLeft = Offset(stroke / 2f, stroke / 2f)

            drawArc(
                color = trackColor,
                startAngle = 135f,
                sweepAngle = 270f,
                useCenter = false,
                topLeft = topLeft,
                size = arcSize,
                style = Stroke(width = stroke, cap = StrokeCap.Round),
            )
            drawArc(
                brush = activeBrush,
                startAngle = 135f,
                sweepAngle = 270f * animatedProgress,
                useCenter = false,
                topLeft = topLeft,
                size = arcSize,
                style = Stroke(width = stroke, cap = StrokeCap.Round),
            )
        }
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(
                text = "$score",
                style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onSurface,
            )
            Text(
                text = "INDICE",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

@Composable
fun MiniHealthRing(
    score: Int,
    modifier: Modifier = Modifier,
) {
    val financeColors = LocalFinanceColors.current
    val animatedProgress by animateFloatAsState(
        targetValue = (score.coerceIn(0, 100)) / 100f,
        animationSpec = spring(stiffness = Spring.StiffnessLow),
        label = "mini_health_anim",
    )
    val trackColor = MaterialTheme.colorScheme.surfaceVariant
    val activeColor = when {
        score >= 78 -> financeColors.income
        score >= 55 -> financeColors.gold
        else -> financeColors.expense
    }

    Box(
        modifier = modifier.size(48.dp),
        contentAlignment = Alignment.Center,
    ) {
        Canvas(modifier = Modifier.fillMaxSize().padding(3.dp)) {
            val stroke = 5.dp.toPx()
            val arcSize = Size(size.width - stroke, size.height - stroke)
            val topLeft = Offset(stroke / 2f, stroke / 2f)
            drawArc(
                color = trackColor,
                startAngle = -90f,
                sweepAngle = 360f,
                useCenter = false,
                topLeft = topLeft,
                size = arcSize,
                style = Stroke(width = stroke, cap = StrokeCap.Round),
            )
            drawArc(
                color = activeColor,
                startAngle = -90f,
                sweepAngle = 360f * animatedProgress,
                useCenter = false,
                topLeft = topLeft,
                size = arcSize,
                style = Stroke(width = stroke, cap = StrokeCap.Round),
            )
        }
        Text(
            text = "$score",
            style = MaterialTheme.typography.labelLarge,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.onSurface,
        )
    }
}
