package com.example.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.unit.dp
import com.example.model.AccentPalette
import com.example.model.HeroCardStyle
import com.example.model.UserPreferences

@Immutable
data class GlassConfig(
    val enabled: Boolean = true,
    val intensity: Float = 0.65f,
    val cardSurfaceAlpha: Float = 0.72f,
    val dockSurfaceAlpha: Float = 0.78f,
    val sheenAlpha: Float = 0.14f,
    val rimTopAlpha: Float = 0.36f,
    val rimBottomAlpha: Float = 0.10f,
    val ambientAlpha: Float = 0.38f,
)

@Immutable
data class HeroCardPalette(
    val start: Color,
    val mid: Color,
    val end: Color,
    val accent: Color,
    val shimmer: Color,
)

@Immutable
data class FinanceColors(
    val income: Color,
    val incomeContainer: Color,
    val expense: Color,
    val expenseContainer: Color,
    val warning: Color,
    val gold: Color,
    val heroStart: Color,
    val heroMid: Color,
    val heroEnd: Color,
    val heroPalette: HeroCardPalette,
    val hairlineBorder: Color,
    val dockSurface: Color,
    val isDark: Boolean,
    val glass: GlassConfig,
    val accentSecondary: Color,
)

private val DefaultHeroPalette = HeroCardPalette(
    start = HeroGradientStartDark,
    mid = HeroGradientMidDark,
    end = HeroGradientEndDark,
    accent = GoldAccentDark,
    shimmer = Color(0xFF6EF2BE),
)

val LocalFinanceColors = staticCompositionLocalOf {
    FinanceColors(
        income = IncomeGreenDark,
        incomeContainer = IncomeContainerDark,
        expense = ExpenseCoralDark,
        expenseContainer = ExpenseContainerDark,
        warning = WarningAmberDark,
        gold = GoldAccentDark,
        heroStart = HeroGradientStartDark,
        heroMid = HeroGradientMidDark,
        heroEnd = HeroGradientEndDark,
        heroPalette = DefaultHeroPalette,
        hairlineBorder = HairlineBorderDark,
        dockSurface = DockSurfaceDark,
        isDark = true,
        glass = GlassConfig(),
        accentSecondary = GoldAccentDark,
    )
}

fun parseHexColorOrNull(hex: String?): Color? {
    if (hex.isNullOrBlank()) return null
    val cleaned = hex.trim().removePrefix("#")
    if (cleaned.length != 6) return null
    return try {
        val value = cleaned.toLong(16) or 0xFF000000L
        Color(value)
    } catch (_: NumberFormatException) {
        null
    }
}

fun Color.toHexString(): String {
    val r = (red * 255f).toInt().coerceIn(0, 255)
    val g = (green * 255f).toInt().coerceIn(0, 255)
    val b = (blue * 255f).toInt().coerceIn(0, 255)
    return String.format("#%02X%02X%02X", r, g, b)
}

private fun contrastingOnColor(bg: Color): Color =
    if (bg.luminance() > 0.42f) Color(0xFF0E1412) else Color(0xFFFFFFFF)

private fun resolveHeroPalette(style: HeroCardStyle, darkTheme: Boolean): HeroCardPalette = when (style) {
    HeroCardStyle.EMERALD -> if (darkTheme) {
        HeroCardPalette(
            start = Color(0xFF042D20),
            mid = Color(0xFF084C36),
            end = Color(0xFF0F7354),
            accent = GoldAccentDark,
            shimmer = Color(0xFF6EF2BE),
        )
    } else {
        HeroCardPalette(
            start = Color(0xFF043C2B),
            mid = Color(0xFF075940),
            end = Color(0xFF0E7D5B),
            accent = GoldAccentDark,
            shimmer = Color(0xFF83F2C5),
        )
    }

    HeroCardStyle.OBSIDIAN -> HeroCardPalette(
        start = Color(0xFF0C1012),
        mid = Color(0xFF1D2428),
        end = Color(0xFF333E45),
        accent = Color(0xFFC8D6DE),
        shimmer = Color(0xFFEAF2F6),
    )

    HeroCardStyle.GOLD -> HeroCardPalette(
        start = Color(0xFF3B2806),
        mid = Color(0xFF6E4B0D),
        end = Color(0xFFAC7E22),
        accent = Color(0xFFFFE5A6),
        shimmer = Color(0xFFFFF0C7),
    )
}

private fun buildGlassConfig(enabled: Boolean, intensity: Float, darkTheme: Boolean): GlassConfig {
    if (!enabled) {
        return GlassConfig(
            enabled = false,
            intensity = 0f,
            cardSurfaceAlpha = 1f,
            dockSurfaceAlpha = 1f,
            sheenAlpha = 0f,
            rimTopAlpha = 0f,
            rimBottomAlpha = 0f,
            ambientAlpha = 0f,
        )
    }
    val t = intensity.coerceIn(0.2f, 1f)
    return if (darkTheme) {
        GlassConfig(
            enabled = true,
            intensity = t,
            // Keeps financial numbers crisp and legible even at 100% glass intensity
            cardSurfaceAlpha = lerp(0.88f, 0.50f, t),
            dockSurfaceAlpha = lerp(0.92f, 0.58f, t),
            sheenAlpha = lerp(0.06f, 0.22f, t),
            rimTopAlpha = lerp(0.18f, 0.48f, t),
            rimBottomAlpha = lerp(0.05f, 0.14f, t),
            ambientAlpha = lerp(0.18f, 0.55f, t),
        )
    } else {
        GlassConfig(
            enabled = true,
            intensity = t,
            cardSurfaceAlpha = lerp(0.92f, 0.62f, t),
            dockSurfaceAlpha = lerp(0.95f, 0.68f, t),
            sheenAlpha = lerp(0.16f, 0.42f, t),
            rimTopAlpha = lerp(0.45f, 0.92f, t),
            rimBottomAlpha = lerp(0.12f, 0.28f, t),
            ambientAlpha = lerp(0.14f, 0.42f, t),
        )
    }
}

private fun lerp(start: Float, stop: Float, fraction: Float): Float =
    start + (stop - start) * fraction

val AppShapes = Shapes(
    small = RoundedCornerShape(10.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(22.dp),
    extraLarge = RoundedCornerShape(28.dp),
)

@Composable
fun BaniSmartTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    preferences: UserPreferences = UserPreferences(),
    content: @Composable () -> Unit,
) {
    val palette = preferences.accentPalette
    val customColor = if (palette == AccentPalette.CUSTOM) {
        parseHexColorOrNull(preferences.customAccentHex)
    } else null

    val primaryColor = customColor ?: Color(
        if (darkTheme) palette.primaryDarkHex else palette.primaryLightHex
    )
    val onPrimaryColor = contrastingOnColor(primaryColor)
    val secondaryAccent = if (customColor != null) {
        lerp(customColor, Color(0xFFEAC26E), 0.35f)
    } else {
        Color(palette.secondaryAccentHex)
    }

    val primaryContainer = if (darkTheme) {
        lerp(Color(0xFF101715), primaryColor, 0.28f)
    } else {
        lerp(Color(0xFFFFFFFF), primaryColor, 0.16f)
    }
    val onPrimaryContainer = if (darkTheme) {
        lerp(Color.White, primaryColor, 0.35f)
    } else {
        lerp(Color(0xFF0E1412), primaryColor, 0.55f)
    }

    val tertiaryColor = if (darkTheme) {
        lerp(secondaryAccent, AmberDarkTertiary, 0.4f)
    } else {
        lerp(secondaryAccent, AmberTertiary, 0.55f)
    }
    val tertiaryContainer = if (darkTheme) {
        lerp(Color(0xFF141816), tertiaryColor, 0.24f)
    } else {
        lerp(Color(0xFFFFFFFF), tertiaryColor, 0.16f)
    }
    val onTertiaryContainer = if (darkTheme) {
        lerp(Color.White, tertiaryColor, 0.35f)
    } else {
        lerp(Color(0xFF2B1D00), tertiaryColor, 0.4f)
    }

    val colorScheme = if (darkTheme) {
        darkColorScheme(
            primary = primaryColor,
            onPrimary = onPrimaryColor,
            primaryContainer = primaryContainer,
            onPrimaryContainer = onPrimaryContainer,
            secondary = lerp(primaryColor, Color(0xFFCDE3DC), 0.45f),
            onSecondary = JadeDarkOnSecondary,
            secondaryContainer = lerp(Color(0xFF131B19), primaryColor, 0.20f),
            onSecondaryContainer = JadeDarkOnSecondaryContainer,
            tertiary = tertiaryColor,
            onTertiary = contrastingOnColor(tertiaryColor),
            tertiaryContainer = tertiaryContainer,
            onTertiaryContainer = onTertiaryContainer,
            error = CoralDarkError,
            onError = CoralDarkOnError,
            errorContainer = CoralDarkErrorContainer,
            onErrorContainer = CoralDarkOnErrorContainer,
            background = ObsidianBackground,
            onBackground = IvoryOnBackground,
            surface = ObsidianSurface,
            onSurface = IvoryOnBackground,
            surfaceVariant = ObsidianSurfaceVariant,
            onSurfaceVariant = MistOnSurfaceVariant,
            outline = ObsidianOutline,
            outlineVariant = ObsidianOutlineVariant,
            surfaceContainerLowest = SurfaceContainerLowestDark,
            surfaceContainerLow = SurfaceContainerLowDark,
            surfaceContainer = SurfaceContainerDark,
            surfaceContainerHigh = SurfaceContainerHighDark,
        )
    } else {
        lightColorScheme(
            primary = primaryColor,
            onPrimary = onPrimaryColor,
            primaryContainer = primaryContainer,
            onPrimaryContainer = onPrimaryContainer,
            secondary = lerp(primaryColor, Color(0xFF45665C), 0.4f),
            onSecondary = Color.White,
            secondaryContainer = lerp(Color(0xFFF3F4F0), primaryColor, 0.12f),
            onSecondaryContainer = CharcoalOnBackground,
            tertiary = tertiaryColor,
            onTertiary = contrastingOnColor(tertiaryColor),
            tertiaryContainer = tertiaryContainer,
            onTertiaryContainer = onTertiaryContainer,
            error = CoralError,
            onError = CoralOnError,
            errorContainer = CoralErrorContainer,
            onErrorContainer = CoralOnErrorContainer,
            background = IvoryBackground,
            onBackground = CharcoalOnBackground,
            surface = PureWhiteSurface,
            onSurface = CharcoalOnBackground,
            surfaceVariant = SageSurfaceVariant,
            onSurfaceVariant = SlateOnSurfaceVariant,
            outline = SoftOutline,
            outlineVariant = SoftOutlineVariant,
            surfaceContainerLowest = SurfaceContainerLowestLight,
            surfaceContainerLow = SurfaceContainerLowLight,
            surfaceContainer = SurfaceContainerLight,
            surfaceContainerHigh = SurfaceContainerHighLight,
        )
    }

    val heroPalette = resolveHeroPalette(preferences.heroCardStyle, darkTheme)
    val glassConfig = buildGlassConfig(
        enabled = preferences.liquidGlassEnabled,
        intensity = preferences.glassIntensity,
        darkTheme = darkTheme,
    )

    val financeColors = if (darkTheme) {
        FinanceColors(
            income = IncomeGreenDark,
            incomeContainer = IncomeContainerDark,
            expense = ExpenseCoralDark,
            expenseContainer = ExpenseContainerDark,
            warning = WarningAmberDark,
            gold = tertiaryColor,
            heroStart = heroPalette.start,
            heroMid = heroPalette.mid,
            heroEnd = heroPalette.end,
            heroPalette = heroPalette,
            hairlineBorder = HairlineBorderDark,
            dockSurface = DockSurfaceDark,
            isDark = true,
            glass = glassConfig,
            accentSecondary = secondaryAccent,
        )
    } else {
        FinanceColors(
            income = IncomeGreenLight,
            incomeContainer = IncomeContainerLight,
            expense = ExpenseCoralLight,
            expenseContainer = ExpenseContainerLight,
            warning = WarningAmberLight,
            gold = tertiaryColor,
            heroStart = heroPalette.start,
            heroMid = heroPalette.mid,
            heroEnd = heroPalette.end,
            heroPalette = heroPalette,
            hairlineBorder = HairlineBorderLight,
            dockSurface = DockSurfaceLight,
            isDark = false,
            glass = glassConfig,
            accentSecondary = secondaryAccent,
        )
    }

    CompositionLocalProvider(LocalFinanceColors provides financeColors) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = AppTypography,
            shapes = AppShapes,
            content = content,
        )
    }
}
