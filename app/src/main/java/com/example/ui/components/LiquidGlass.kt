package com.example.ui.components

import android.os.Build
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.example.ui.theme.LocalFinanceColors

/**
 * Full-screen ambient background for Liquid Glass mode.
 * Applies soft organic blurred radial orbs strictly behind UI content so text stays razor sharp.
 */
@Composable
fun AmbientGlassBackground(
    modifier: Modifier = Modifier,
    content: @Composable BoxScope.() -> Unit,
) {
    val financeColors = LocalFinanceColors.current
    val glass = financeColors.glass
    val baseBg = MaterialTheme.colorScheme.background
    val orbPrimary = MaterialTheme.colorScheme.primary
    val orbSecondary = financeColors.accentSecondary
    val orbTertiary = financeColors.heroMid

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(baseBg),
    ) {
        if (glass.enabled) {
            val transition = rememberInfiniteTransition(label = "ambient_drift")
            val drift by transition.animateFloat(
                initialValue = 0f,
                targetValue = 1f,
                animationSpec = infiniteRepeatable(
                    animation = tween(durationMillis = 11000, easing = LinearEasing),
                    repeatMode = RepeatMode.Reverse,
                ),
                label = "orb_drift",
            )

            val blurModifier = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                Modifier.blur((16 + glass.intensity * 26).dp)
            } else {
                Modifier
            }

            Canvas(
                modifier = Modifier
                    .fillMaxSize()
                    .then(blurModifier),
            ) {
                val w = size.width
                val h = size.height
                val alphaScale = glass.ambientAlpha

                // Top-left primary luminous orb
                val orb1Center = Offset(
                    x = w * (0.14f + 0.14f * drift),
                    y = h * (0.10f + 0.06f * drift),
                )
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(
                            orbPrimary.copy(alpha = alphaScale * 0.85f),
                            orbPrimary.copy(alpha = 0f),
                        ),
                        center = orb1Center,
                        radius = w * 0.72f,
                    ),
                    radius = w * 0.72f,
                    center = orb1Center,
                )

                // Top-right warm secondary/gold reflection
                val orb2Center = Offset(
                    x = w * (0.90f - 0.12f * drift),
                    y = h * (0.28f + 0.08f * drift),
                )
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(
                            orbSecondary.copy(alpha = alphaScale * 0.65f),
                            orbSecondary.copy(alpha = 0f),
                        ),
                        center = orb2Center,
                        radius = w * 0.64f,
                    ),
                    radius = w * 0.64f,
                    center = orb2Center,
                )

                // Lower-center emerald/hero deep depth orb
                val orb3Center = Offset(
                    x = w * (0.42f + 0.16f * (1f - drift)),
                    y = h * (0.76f - 0.08f * drift),
                )
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(
                            orbTertiary.copy(alpha = alphaScale * 0.75f),
                            orbTertiary.copy(alpha = 0f),
                        ),
                        center = orb3Center,
                        radius = w * 0.80f,
                    ),
                    radius = w * 0.80f,
                    center = orb3Center,
                )
            }
        }

        content()
    }
}

@Composable
fun glassBorderStroke(
    tintOverride: Color? = null,
): BorderStroke {
    val financeColors = LocalFinanceColors.current
    val glass = financeColors.glass
    if (!glass.enabled) {
        return BorderStroke(0.8.dp, tintOverride ?: financeColors.hairlineBorder)
    }

    val topRim = (tintOverride ?: Color.White).copy(
        alpha = if (tintOverride != null) glass.rimTopAlpha.coerceAtLeast(0.32f) else glass.rimTopAlpha
    )
    val bottomRim = (tintOverride ?: Color.White).copy(alpha = glass.rimBottomAlpha)

    return BorderStroke(
        width = 0.9.dp,
        brush = Brush.verticalGradient(colors = listOf(topRim, bottomRim)),
    )
}

@Composable
fun glassSheenBrush(): Brush {
    val financeColors = LocalFinanceColors.current
    val glass = financeColors.glass
    if (!glass.enabled) {
        return Brush.verticalGradient(listOf(Color.Transparent, Color.Transparent))
    }
    return Brush.verticalGradient(
        colors = listOf(
            Color.White.copy(alpha = glass.sheenAlpha),
            Color.White.copy(alpha = glass.sheenAlpha * 0.25f),
            Color.Transparent,
        )
    )
}
