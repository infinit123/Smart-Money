package com.example.ui.screens

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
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
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.Flag
import androidx.compose.material.icons.rounded.Lightbulb
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.TextButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.model.AdvisorChatMessage
import com.example.model.AiInsight
import com.example.model.InsightSeverity
import com.example.ui.AiUiState
import com.example.ui.components.HealthScoreGauge
import com.example.ui.components.LiveAiBadge
import com.example.ui.components.LuxuryCard
import com.example.ui.theme.LocalFinanceColors

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AiAdvisorScreen(
    monthLabel: String,
    currency: String,
    monthlyGoal: String,
    aiState: AiUiState,
    chatMessages: List<AdvisorChatMessage>,
    isChatSending: Boolean,
    onRefreshAnalysis: () -> Unit,
    onSaveMonthlyGoal: (String, Boolean) -> Unit,
    onAskQuestion: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val financeColors = LocalFinanceColors.current
    var questionInput by remember { mutableStateOf("") }

    val quickPrompts = listOf(
        stringResource(R.string.ai_prompt_top_spending),
        stringResource(R.string.ai_prompt_save_15),
        stringResource(R.string.ai_prompt_budget_check),
        stringResource(R.string.ai_prompt_3month_plan),
    )

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = 12.dp, bottom = 132.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        // Editorial Luxury AI Hero Banner
        item {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(166.dp)
                    .clip(RoundedCornerShape(28.dp))
                    .border(
                        width = 1.dp,
                        brush = Brush.linearGradient(
                            colors = listOf(
                                financeColors.gold.copy(alpha = 0.55f),
                                Color.White.copy(alpha = 0.14f),
                                Color.Transparent,
                            )
                        ),
                        shape = RoundedCornerShape(28.dp),
                    ),
            ) {
                Image(
                    painter = painterResource(id = R.drawable.img_ai_advisor_banner),
                    contentDescription = stringResource(R.string.cd_ai_banner),
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize(),
                )
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.horizontalGradient(
                                colors = listOf(
                                    Color.Black.copy(alpha = 0.72f),
                                    Color.Black.copy(alpha = 0.22f),
                                )
                            )
                        )
                )
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(22.dp),
                    verticalArrangement = Arrangement.SpaceBetween,
                ) {
                    LiveAiBadge()
                    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            text = stringResource(R.string.ai_title),
                            style = MaterialTheme.typography.headlineMedium,
                            color = Color.White,
                            fontWeight = FontWeight.Bold,
                        )
                        Text(
                            text = "${stringResource(R.string.ai_subtitle)} • $monthLabel",
                            style = MaterialTheme.typography.bodySmall,
                            color = Color.White.copy(alpha = 0.86f),
                        )
                    }
                }
            }
        }

        // Live Analysis State
        when (aiState) {
            is AiUiState.Loading -> {
                item {
                    LuxuryCard {
                        Row(
                            modifier = Modifier.padding(22.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(14.dp),
                        ) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(28.dp),
                                strokeWidth = 2.8.dp,
                                color = financeColors.gold,
                            )
                            Column {
                                Text(
                                    text = "Gemini analizează finanțele…",
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.Bold,
                                )
                                Text(
                                    text = "Calculăm indicele și recomandările personalizate.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        }
                    }
                }
            }

            is AiUiState.Error -> {
                item {
                    LuxuryCard(
                        containerColor = MaterialTheme.colorScheme.errorContainer,
                        borderColor = MaterialTheme.colorScheme.error.copy(alpha = 0.35f),
                    ) {
                        Column(
                            modifier = Modifier.padding(18.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.ErrorOutline,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.error,
                                )
                                Text(
                                    text = "Analiza Gemini nu a putut fi finalizată",
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.onErrorContainer,
                                )
                            }
                            Text(
                                text = aiState.message,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onErrorContainer,
                            )
                            FilledTonalButton(
                                onClick = onRefreshAnalysis,
                                modifier = Modifier.testTag("retry_ai_button"),
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Refresh,
                                    contentDescription = null,
                                    modifier = Modifier.size(16.dp),
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(stringResource(R.string.action_retry))
                            }
                        }
                    }
                }
            }

            is AiUiState.Success -> {
                val result = aiState.result
                item {
                    LuxuryCard(borderColor = financeColors.gold.copy(alpha = 0.35f)) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(18.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(16.dp),
                        ) {
                            HealthScoreGauge(score = result.healthScore)
                            Column(
                                modifier = Modifier.weight(1f),
                                verticalArrangement = Arrangement.spacedBy(4.dp),
                            ) {
                                Text(
                                    text = stringResource(R.string.ai_health_score_title),
                                    style = MaterialTheme.typography.labelSmall,
                                    color = financeColors.gold,
                                    fontWeight = FontWeight.Bold,
                                )
                                Text(
                                    text = result.headline,
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold,
                                )
                                Text(
                                    text = result.summary,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        }
                    }
                }

                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = stringResource(R.string.ai_recommendations_title),
                            style = MaterialTheme.typography.titleLarge,
                            color = MaterialTheme.colorScheme.onBackground,
                        )
                        FilledTonalButton(
                            onClick = onRefreshAnalysis,
                            modifier = Modifier.testTag("refresh_ai_button"),
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Refresh,
                                contentDescription = null,
                                modifier = Modifier.size(16.dp),
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(stringResource(R.string.action_reanalyze))
                        }
                    }
                }

                items(result.insights, key = { it.id }) { insight ->
                    AiInsightCard(insight = insight)
                }
            }
        }

        // Monthly AI Objective Card
        item {
            MonthlyAiGoalCard(
                monthLabel = monthLabel,
                currency = currency,
                monthlyGoal = monthlyGoal,
                isChatSending = isChatSending,
                onSaveGoal = onSaveMonthlyGoal,
            )
        }

        // Live Streaming Chat Section
        item {
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = stringResource(R.string.ai_chat_title),
                style = MaterialTheme.typography.titleLarge,
                color = MaterialTheme.colorScheme.onBackground,
            )
        }

        item {
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                quickPrompts.forEach { prompt ->
                    AssistChip(
                        onClick = { onAskQuestion(prompt) },
                        enabled = !isChatSending,
                        shape = RoundedCornerShape(999.dp),
                        label = { Text(prompt) },
                        leadingIcon = {
                            Icon(
                                imageVector = Icons.Rounded.AutoAwesome,
                                contentDescription = null,
                                tint = financeColors.gold,
                                modifier = Modifier.size(16.dp),
                            )
                        },
                    )
                }
            }
        }

        if (chatMessages.isEmpty()) {
            item {
                LuxuryCard(containerColor = MaterialTheme.colorScheme.surfaceContainerLow) {
                    Row(
                        modifier = Modifier.padding(16.dp),
                        verticalAlignment = Alignment.Top,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.AutoAwesome,
                            contentDescription = null,
                            tint = financeColors.gold,
                            modifier = Modifier.size(20.dp),
                        )
                        Text(
                            text = stringResource(R.string.ai_chat_empty_hint),
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
        } else {
            items(chatMessages, key = { it.id }) { msg ->
                ChatBubble(message = msg)
            }
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                OutlinedTextField(
                    value = questionInput,
                    onValueChange = { questionInput = it },
                    placeholder = { Text(stringResource(R.string.ai_chat_placeholder)) },
                    singleLine = true,
                    shape = RoundedCornerShape(999.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        unfocusedContainerColor = MaterialTheme.colorScheme.surface,
                        focusedContainerColor = MaterialTheme.colorScheme.surface,
                        unfocusedBorderColor = financeColors.hairlineBorder,
                    ),
                    modifier = Modifier
                        .weight(1f)
                        .testTag("ai_question_input"),
                )
                FilledIconButton(
                    onClick = {
                        if (questionInput.isNotBlank()) {
                            onAskQuestion(questionInput)
                            questionInput = ""
                        }
                    },
                    enabled = questionInput.isNotBlank() && !isChatSending,
                    colors = IconButtonDefaults.filledIconButtonColors(
                        containerColor = MaterialTheme.colorScheme.primary,
                        contentColor = MaterialTheme.colorScheme.onPrimary,
                    ),
                    modifier = Modifier
                        .size(50.dp)
                        .testTag("ai_send_button"),
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Rounded.Send,
                        contentDescription = stringResource(R.string.action_send),
                    )
                }
            }
        }
    }
}

@Composable
private fun AiInsightCard(insight: AiInsight) {
    val financeColors = LocalFinanceColors.current
    val (accent, container, icon) = when (insight.severity) {
        InsightSeverity.POSITIVE -> Triple(
            financeColors.income,
            financeColors.incomeContainer,
            Icons.Rounded.CheckCircle,
        )
        InsightSeverity.WARNING -> Triple(
            financeColors.expense,
            financeColors.expenseContainer,
            Icons.Rounded.WarningAmber,
        )
        InsightSeverity.TIP -> Triple(
            financeColors.gold,
            MaterialTheme.colorScheme.tertiaryContainer,
            Icons.Rounded.Lightbulb,
        )
        InsightSeverity.INFO -> Triple(
            MaterialTheme.colorScheme.primary,
            MaterialTheme.colorScheme.primaryContainer,
            Icons.Rounded.AutoAwesome,
        )
    }

    LuxuryCard(cornerRadius = 22.dp) {
        Row(
            modifier = Modifier.padding(16.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.Top,
        ) {
            Box(
                modifier = Modifier
                    .size(42.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(container),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = accent,
                    modifier = Modifier.size(21.dp),
                )
            }
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Text(
                    text = insight.title,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface,
                )
                Text(
                    text = insight.description,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = container,
                ) {
                    Text(
                        text = insight.impactLabel,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        color = accent,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                    )
                }
            }
        }
    }
}

@Composable
private fun ChatBubble(message: AdvisorChatMessage) {
    val financeColors = LocalFinanceColors.current
    val cursorTransition = rememberInfiniteTransition(label = "stream_cursor")
    val cursorAlpha by cursorTransition.animateFloat(
        initialValue = 0.25f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(550), RepeatMode.Reverse),
        label = "cursor_alpha",
    )

    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = if (message.isUser) Arrangement.End else Arrangement.Start,
    ) {
        Surface(
            shape = RoundedCornerShape(
                topStart = 20.dp,
                topEnd = 20.dp,
                bottomStart = if (message.isUser) 20.dp else 6.dp,
                bottomEnd = if (message.isUser) 6.dp else 20.dp,
            ),
            color = when {
                message.isUser -> MaterialTheme.colorScheme.primary
                message.isError -> MaterialTheme.colorScheme.errorContainer
                else -> MaterialTheme.colorScheme.surface
            },
            border = if (!message.isUser && !message.isError) {
                BorderStroke(0.8.dp, financeColors.hairlineBorder)
            } else null,
            modifier = Modifier.padding(
                start = if (message.isUser) 48.dp else 0.dp,
                end = if (message.isUser) 0.dp else 32.dp,
            ),
        ) {
            Column(modifier = Modifier.padding(horizontal = 15.dp, vertical = 11.dp)) {
                if (message.text.isEmpty() && message.isStreaming) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(14.dp),
                            strokeWidth = 2.dp,
                            color = financeColors.gold,
                        )
                        Text(
                            text = "Gemini scrie…",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                } else {
                    Text(
                        text = if (message.isStreaming) "${message.text} ▍" else message.text,
                        style = MaterialTheme.typography.bodyMedium,
                        color = when {
                            message.isUser -> MaterialTheme.colorScheme.onPrimary
                            message.isError -> MaterialTheme.colorScheme.onErrorContainer
                            else -> MaterialTheme.colorScheme.onSurface
                        },
                        modifier = if (message.isStreaming && message.text.length < 3) {
                            Modifier.alpha(cursorAlpha)
                        } else Modifier,
                    )
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun MonthlyAiGoalCard(
    monthLabel: String,
    currency: String,
    monthlyGoal: String,
    isChatSending: Boolean,
    onSaveGoal: (String, Boolean) -> Unit,
) {
    val financeColors = LocalFinanceColors.current
    var isEditing by remember(monthLabel, monthlyGoal) { mutableStateOf(false) }
    var draftGoal by remember(monthLabel, monthlyGoal) { mutableStateOf(monthlyGoal) }

    val presets = remember(currency) {
        listOf(
            "Economisesc 1.000 $currency",
            "Rămân sub bugetul lunar",
            "Reduc mâncarea în oraș cu 30%",
            "Fără cumpărături impulsive",
        )
    }

    LuxuryCard(
        cornerRadius = 24.dp,
        borderColor = financeColors.gold.copy(alpha = if (monthlyGoal.isNotBlank()) 0.52f else 0.28f),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Box(
                    modifier = Modifier
                        .size(38.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(financeColors.gold.copy(alpha = 0.16f)),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Flag,
                        contentDescription = null,
                        tint = financeColors.gold,
                        modifier = Modifier.size(20.dp),
                    )
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = stringResource(R.string.ai_monthly_goal_title, monthLabel),
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                    )
                    if (monthlyGoal.isNotBlank() && !isEditing) {
                        Text(
                            text = stringResource(R.string.ai_monthly_goal_active_badge),
                            style = MaterialTheme.typography.labelSmall,
                            color = financeColors.gold,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                }
                if (monthlyGoal.isNotBlank() && !isEditing) {
                    IconButton(
                        onClick = {
                            draftGoal = monthlyGoal
                            isEditing = true
                        },
                        modifier = Modifier.testTag("edit_monthly_goal_button"),
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Edit,
                            contentDescription = stringResource(R.string.action_edit),
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    IconButton(
                        onClick = { onSaveGoal("", false) },
                        modifier = Modifier.testTag("clear_monthly_goal_button"),
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Close,
                            contentDescription = stringResource(R.string.action_delete),
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }

            if (monthlyGoal.isBlank() && !isEditing) {
                Text(
                    text = stringResource(R.string.ai_monthly_goal_empty),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    presets.forEach { preset ->
                        AssistChip(
                            onClick = { onSaveGoal(preset, true) },
                            enabled = !isChatSending,
                            label = { Text(preset, style = MaterialTheme.typography.labelSmall) },
                            shape = RoundedCornerShape(999.dp),
                        )
                    }
                }
                FilledTonalButton(
                    onClick = {
                        draftGoal = ""
                        isEditing = true
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("open_monthly_goal_editor_button"),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Flag,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp),
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(stringResource(R.string.ai_monthly_goal_set_cta))
                }
            } else if (isEditing) {
                OutlinedTextField(
                    value = draftGoal,
                    onValueChange = { if (it.length <= 300) draftGoal = it },
                    placeholder = { Text(stringResource(R.string.ai_monthly_goal_placeholder)) },
                    minLines = 2,
                    maxLines = 3,
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("monthly_goal_input"),
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.End,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    TextButton(onClick = { isEditing = false }) {
                        Text(stringResource(R.string.action_cancel))
                    }
                    Spacer(modifier = Modifier.width(6.dp))
                    FilledTonalButton(
                        onClick = {
                            onSaveGoal(draftGoal, false)
                            isEditing = false
                        },
                        enabled = draftGoal.isNotBlank(),
                        modifier = Modifier.testTag("save_monthly_goal_only_button"),
                    ) {
                        Text(stringResource(R.string.action_save))
                    }
                    Spacer(modifier = Modifier.width(6.dp))
                    Button(
                        onClick = {
                            onSaveGoal(draftGoal, true)
                            isEditing = false
                        },
                        enabled = draftGoal.isNotBlank() && !isChatSending,
                        modifier = Modifier.testTag("save_monthly_goal_plan_button"),
                    ) {
                        Text(stringResource(R.string.ai_monthly_goal_plan_cta))
                    }
                }
            } else {
                Text(
                    text = "„$monthlyGoal”",
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = FontWeight.Medium,
                    color = MaterialTheme.colorScheme.onSurface,
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilledTonalButton(
                        onClick = { onSaveGoal(monthlyGoal, true) },
                        enabled = !isChatSending,
                        modifier = Modifier.testTag("ask_ai_goal_plan_button"),
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.AutoAwesome,
                            contentDescription = null,
                            tint = financeColors.gold,
                            modifier = Modifier.size(16.dp),
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Fă-mi plan în chat")
                    }
                }
            }
        }
    }
}

