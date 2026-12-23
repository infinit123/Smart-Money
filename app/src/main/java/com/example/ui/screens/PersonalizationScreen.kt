package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.ColorLens
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.RestartAlt
import androidx.compose.material.icons.rounded.ShoppingBag
import androidx.compose.material.icons.rounded.WaterDrop
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.model.AccentPalette
import com.example.model.HeroCardStyle
import com.example.model.ThemeMode
import com.example.model.UserPreferences
import com.example.ui.components.CustomAccentColorDialog
import com.example.ui.components.LuxuryCard
import com.example.ui.components.glassBorderStroke
import com.example.ui.components.glassSheenBrush
import com.example.ui.theme.LocalFinanceColors
import com.example.ui.theme.parseHexColorOrNull
import kotlin.math.roundToInt

@Composable
fun PersonalizationScreen(
    preferences: UserPreferences,
    onBack: () -> Unit,
    onSelectThemeMode: (ThemeMode) -> Unit,
    onSelectPalette: (AccentPalette) -> Unit,
    onSetCustomAccentHex: (String) -> Unit,
    onSelectHeroCardStyle: (HeroCardStyle) -> Unit,
    onToggleLiquidGlass: (Boolean) -> Unit,
    onSetGlassIntensity: (Float) -> Unit,
    onResetAppearance: () -> Unit,
    modifier: Modifier = Modifier,
) {
    BackHandler(onBack = onBack)

    val financeColors = LocalFinanceColors.current
    var showColorPicker by remember { mutableStateOf(false) }
    var sliderIntensity by remember(preferences.glassIntensity) {
        mutableFloatStateOf(preferences.glassIntensity)
    }

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = 10.dp, bottom = 48.dp),
        verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
        // Top header with back navigation
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Surface(
                    shape = CircleShape,
                    color = if (financeColors.glass.enabled) {
                        MaterialTheme.colorScheme.surface.copy(alpha = financeColors.glass.cardSurfaceAlpha)
                    } else MaterialTheme.colorScheme.surface,
                    border = glassBorderStroke(),
                ) {
                    IconButton(
                        onClick = onBack,
                        modifier = Modifier.testTag("personalization_back_button"),
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                            contentDescription = stringResource(R.string.cd_back),
                        )
                    }
                }
                Column {
                    Text(
                        text = stringResource(R.string.personalization_title),
                        style = MaterialTheme.typography.headlineMedium,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        text = stringResource(R.string.personalization_subtitle),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }

        // Live Preview Stage
        item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = stringResource(R.string.personalization_preview_label),
                    style = MaterialTheme.typography.labelLarge,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(start = 4.dp),
                )
                LivePreviewStage(preferences = preferences)
            }
        }

        // Theme Mode
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = stringResource(R.string.personalization_theme_section),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                )
                SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                    ThemeMode.entries.forEachIndexed { index, mode ->
                        SegmentedButton(
                            selected = preferences.themeMode == mode,
                            onClick = { onSelectThemeMode(mode) },
                            shape = SegmentedButtonDefaults.itemShape(
                                index = index,
                                count = ThemeMode.entries.size,
                            ),
                            modifier = Modifier.testTag("theme_mode_${mode.name.lowercase()}"),
                        ) {
                            Text(mode.label)
                        }
                    }
                }
            }
        }

        // Curated Palettes + Free Custom Accent
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = stringResource(R.string.personalization_palette_section),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                )
                LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    items(AccentPalette.curated, key = { it.name }) { palette ->
                        val selected = preferences.accentPalette == palette
                        val pColor = Color(
                            if (financeColors.isDark) palette.primaryDarkHex else palette.primaryLightHex
                        )
                        val sColor = Color(palette.secondaryAccentHex)

                        Surface(
                            modifier = Modifier
                                .width(116.dp)
                                .clip(RoundedCornerShape(20.dp))
                                .clickable { onSelectPalette(palette) }
                                .testTag("palette_${palette.name.lowercase()}"),
                            shape = RoundedCornerShape(20.dp),
                            color = if (financeColors.glass.enabled) {
                                MaterialTheme.colorScheme.surface.copy(alpha = financeColors.glass.cardSurfaceAlpha)
                            } else MaterialTheme.colorScheme.surface,
                            border = if (selected) {
                                BorderStroke(1.8.dp, pColor)
                            } else glassBorderStroke(),
                        ) {
                            Column(
                                modifier = Modifier
                                    .background(glassSheenBrush())
                                    .padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Row(horizontalArrangement = Arrangement.spacedBy((-8).dp)) {
                                        Box(
                                            modifier = Modifier
                                                .size(26.dp)
                                                .clip(CircleShape)
                                                .background(pColor)
                                                .border(1.5.dp, Color.White.copy(alpha = 0.5f), CircleShape),
                                        )
                                        Box(
                                            modifier = Modifier
                                                .size(26.dp)
                                                .clip(CircleShape)
                                                .background(sColor)
                                                .border(1.5.dp, Color.White.copy(alpha = 0.5f), CircleShape),
                                        )
                                    }
                                    if (selected) {
                                        Icon(
                                            imageVector = Icons.Rounded.Check,
                                            contentDescription = null,
                                            tint = pColor,
                                            modifier = Modifier.size(16.dp),
                                        )
                                    }
                                }
                                Text(
                                    text = palette.label,
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                    maxLines = 1,
                                )
                            }
                        }
                    }

                    // Free custom accent button card
                    item(key = "custom_accent_card") {
                        val isCustom = preferences.accentPalette == AccentPalette.CUSTOM
                        val customColor = parseHexColorOrNull(preferences.customAccentHex)
                            ?: MaterialTheme.colorScheme.primary
                        Surface(
                            modifier = Modifier
                                .width(116.dp)
                                .clip(RoundedCornerShape(20.dp))
                                .clickable { showColorPicker = true }
                                .testTag("open_custom_color_picker"),
                            shape = RoundedCornerShape(20.dp),
                            color = if (financeColors.glass.enabled) {
                                MaterialTheme.colorScheme.surface.copy(alpha = financeColors.glass.cardSurfaceAlpha)
                            } else MaterialTheme.colorScheme.surface,
                            border = if (isCustom) {
                                BorderStroke(1.8.dp, customColor)
                            } else glassBorderStroke(),
                        ) {
                            Column(
                                modifier = Modifier
                                    .background(glassSheenBrush())
                                    .padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(26.dp)
                                            .clip(CircleShape)
                                            .background(
                                                Brush.sweepGradient(
                                                    listOf(
                                                        Color(0xFFFF6B6B),
                                                        Color(0xFFFFD93D),
                                                        Color(0xFF6BCB77),
                                                        Color(0xFF4D96FF),
                                                        Color(0xFFB983FF),
                                                        Color(0xFFFF6B6B),
                                                    )
                                                )
                                            ),
                                        contentAlignment = Alignment.Center,
                                    ) {
                                        Icon(
                                            imageVector = Icons.Rounded.ColorLens,
                                            contentDescription = null,
                                            tint = Color.White,
                                            modifier = Modifier.size(14.dp),
                                        )
                                    }
                                    if (isCustom) {
                                        Icon(
                                            imageVector = Icons.Rounded.Check,
                                            contentDescription = null,
                                            tint = customColor,
                                            modifier = Modifier.size(16.dp),
                                        )
                                    }
                                }
                                Text(
                                    text = stringResource(R.string.personalization_custom_accent),
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = if (isCustom) FontWeight.Bold else FontWeight.Medium,
                                    maxLines = 1,
                                )
                            }
                        }
                    }
                }
            }
        }

        // Hero Card Style Picker
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = stringResource(R.string.personalization_hero_style_section),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    HeroCardStyle.entries.forEach { style ->
                        val selected = preferences.heroCardStyle == style
                        val colors = when (style) {
                            HeroCardStyle.EMERALD -> listOf(Color(0xFF043022), Color(0xFF0E7A58))
                            HeroCardStyle.OBSIDIAN -> listOf(Color(0xFF0D1114), Color(0xFF333F46))
                            HeroCardStyle.GOLD -> listOf(Color(0xFF3F2B07), Color(0xFFAF8022))
                        }
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .height(86.dp)
                                .clip(RoundedCornerShape(20.dp))
                                .background(Brush.linearGradient(colors))
                                .border(
                                    width = if (selected) 2.dp else 0.8.dp,
                                    color = if (selected) Color.White else Color.White.copy(alpha = 0.2f),
                                    shape = RoundedCornerShape(20.dp),
                                )
                                .clickable { onSelectHeroCardStyle(style) }
                                .padding(12.dp)
                                .testTag("hero_style_${style.name.lowercase()}"),
                        ) {
                            if (selected) {
                                Box(
                                    modifier = Modifier
                                        .align(Alignment.TopEnd)
                                        .size(22.dp)
                                        .clip(CircleShape)
                                        .background(Color.White.copy(alpha = 0.22f)),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.Check,
                                        contentDescription = null,
                                        tint = Color.White,
                                        modifier = Modifier.size(14.dp),
                                    )
                                }
                            }
                            Text(
                                text = style.label,
                                style = MaterialTheme.typography.labelLarge,
                                color = Color.White,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.align(Alignment.BottomStart),
                            )
                        }
                    }
                }
            }
        }

        // Liquid Glass Controls
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = stringResource(R.string.personalization_glass_section),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                )
                LuxuryCard(cornerRadius = 24.dp) {
                    Column(
                        modifier = Modifier.padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(14.dp),
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                modifier = Modifier.weight(1f),
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(40.dp)
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(MaterialTheme.colorScheme.primaryContainer),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.WaterDrop,
                                        contentDescription = null,
                                        tint = MaterialTheme.colorScheme.primary,
                                    )
                                }
                                Column {
                                    Text(
                                        text = stringResource(R.string.personalization_glass_toggle),
                                        style = MaterialTheme.typography.titleSmall,
                                        fontWeight = FontWeight.Bold,
                                    )
                                    Text(
                                        text = stringResource(R.string.personalization_glass_toggle_desc),
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                            }
                            Spacer(modifier = Modifier.width(8.dp))
                            Switch(
                                checked = preferences.liquidGlassEnabled,
                                onCheckedChange = onToggleLiquidGlass,
                                modifier = Modifier.testTag("liquid_glass_switch"),
                            )
                        }

                        AnimatedVisibility(
                            visible = preferences.liquidGlassEnabled,
                            enter = fadeIn() + expandVertically(),
                            exit = fadeOut() + shrinkVertically(),
                        ) {
                            val intensityLabel = when {
                                sliderIntensity < 0.46f -> stringResource(R.string.personalization_glass_subtle)
                                sliderIntensity < 0.76f -> stringResource(R.string.personalization_glass_balanced)
                                else -> stringResource(R.string.personalization_glass_intense)
                            }
                            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                ) {
                                    Text(
                                        text = stringResource(R.string.personalization_glass_intensity),
                                        style = MaterialTheme.typography.labelLarge,
                                        color = MaterialTheme.colorScheme.onSurface,
                                    )
                                    Text(
                                        text = "$intensityLabel • ${(sliderIntensity * 100).roundToInt()}%",
                                        style = MaterialTheme.typography.labelMedium,
                                        color = MaterialTheme.colorScheme.primary,
                                        fontWeight = FontWeight.Bold,
                                    )
                                }
                                Slider(
                                    value = sliderIntensity,
                                    onValueChange = {
                                        sliderIntensity = it
                                        onSetGlassIntensity(it)
                                    },
                                    valueRange = 0.2f..1f,
                                    colors = SliderDefaults.colors(
                                        thumbColor = MaterialTheme.colorScheme.primary,
                                        activeTrackColor = MaterialTheme.colorScheme.primary,
                                    ),
                                    modifier = Modifier.testTag("glass_intensity_slider"),
                                )
                            }
                        }
                    }
                }
            }
        }

        // Reset button
        item {
            TextButton(
                onClick = onResetAppearance,
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("reset_appearance_button"),
            ) {
                Icon(
                    imageVector = Icons.Rounded.RestartAlt,
                    contentDescription = null,
                    modifier = Modifier.size(18.dp),
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(stringResource(R.string.personalization_reset))
            }
        }
    }

    if (showColorPicker) {
        CustomAccentColorDialog(
            initialHex = preferences.customAccentHex,
            fallbackColor = MaterialTheme.colorScheme.primary,
            onDismiss = { showColorPicker = false },
            onConfirm = onSetCustomAccentHex,
        )
    }
}

@Composable
private fun LivePreviewStage(preferences: UserPreferences) {
    val financeColors = LocalFinanceColors.current
    val hero = financeColors.heroPalette

    LuxuryCard(
        cornerRadius = 26.dp,
        borderColor = MaterialTheme.colorScheme.primary.copy(alpha = 0.28f),
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            // Mini Hero Balance Card
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(20.dp))
                    .background(Brush.linearGradient(listOf(hero.start, hero.mid, hero.end)))
                    .border(0.9.dp, hero.accent.copy(alpha = 0.45f), RoundedCornerShape(20.dp))
                    .padding(16.dp),
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = "Sold disponibil",
                            style = MaterialTheme.typography.labelSmall,
                            color = Color.White.copy(alpha = 0.78f),
                        )
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = Color.Black.copy(alpha = 0.22f),
                        ) {
                            Text(
                                text = "Smart Money",
                                style = MaterialTheme.typography.labelSmall,
                                color = hero.accent,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                            )
                        }
                    }
                    Text(
                        text = "12.450 ${preferences.currency}",
                        style = MaterialTheme.typography.headlineMedium,
                        color = Color.White,
                        fontWeight = FontWeight.Bold,
                    )
                }
            }

            // Mini Ledger Row
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(
                        MaterialTheme.colorScheme.surfaceContainerLow.copy(
                            alpha = if (financeColors.glass.enabled) financeColors.glass.cardSurfaceAlpha else 1f
                        )
                    )
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(
                    modifier = Modifier
                        .size(34.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(MaterialTheme.colorScheme.primaryContainer),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = Icons.Rounded.ShoppingBag,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(18.dp),
                    )
                }
                Spacer(modifier = Modifier.width(10.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Cumpărături",
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        text = if (preferences.liquidGlassEnabled) "Liquid Glass activ" else "Mod clasic opac",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                Text(
                    text = "-185 ${preferences.currency}",
                    style = MaterialTheme.typography.labelLarge,
                    fontWeight = FontWeight.Bold,
                )
            }

            // Mini Floating Dock preview
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(999.dp),
                color = MaterialTheme.colorScheme.surface.copy(
                    alpha = if (financeColors.glass.enabled) financeColors.glass.dockSurfaceAlpha else 1f
                ),
                border = glassBorderStroke(),
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(glassSheenBrush())
                        .padding(horizontal = 14.dp, vertical = 8.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Home,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(18.dp),
                    )
                    Icon(
                        imageVector = Icons.Rounded.ReceiptLong,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(18.dp),
                    )
                    Box(
                        modifier = Modifier
                            .size(30.dp)
                            .clip(CircleShape)
                            .background(Brush.linearGradient(listOf(hero.mid, MaterialTheme.colorScheme.primary))),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Add,
                            contentDescription = null,
                            tint = Color.White,
                            modifier = Modifier.size(16.dp),
                        )
                    }
                    Icon(
                        imageVector = Icons.Rounded.AutoAwesome,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(18.dp),
                    )
                }
            }
        }
    }
}
