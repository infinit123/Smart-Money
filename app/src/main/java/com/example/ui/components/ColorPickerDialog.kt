package com.example.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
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
import com.example.ui.theme.parseHexColorOrNull
import com.example.ui.theme.toHexString

@Composable
fun CustomAccentColorDialog(
    initialHex: String?,
    fallbackColor: Color,
    onDismiss: () -> Unit,
    onConfirm: (String) -> Unit,
) {
    val startColor = parseHexColorOrNull(initialHex) ?: fallbackColor
    val initialHsl = remember { colorToHsl(startColor) }

    var hue by remember { mutableFloatStateOf(initialHsl[0]) }
    var saturation by remember { mutableFloatStateOf(initialHsl[1].coerceIn(0.25f, 1f)) }
    var lightness by remember { mutableFloatStateOf(initialHsl[2].coerceIn(0.25f, 0.78f)) }
    val previewColor = Color.hsl(hue, saturation, lightness)
    var hexInput by remember { mutableStateOf(previewColor.toHexString()) }

    val hueGradient = remember {
        Brush.horizontalGradient(
            listOf(
                Color.hsl(0f, 0.85f, 0.55f),
                Color.hsl(60f, 0.85f, 0.55f),
                Color.hsl(120f, 0.85f, 0.50f),
                Color.hsl(180f, 0.85f, 0.50f),
                Color.hsl(240f, 0.85f, 0.60f),
                Color.hsl(300f, 0.85f, 0.55f),
                Color.hsl(360f, 0.85f, 0.55f),
            )
        )
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = MaterialTheme.colorScheme.surface,
        title = { Text(stringResource(R.string.personalization_custom_picker_title)) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                // Live preview swatch row
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(56.dp)
                            .clip(CircleShape)
                            .background(previewColor)
                            .border(2.dp, Color.White.copy(alpha = 0.5f), CircleShape),
                    )
                    OutlinedTextField(
                        value = hexInput,
                        onValueChange = { raw ->
                            hexInput = raw.uppercase().take(7)
                            val parsed = parseHexColorOrNull(hexInput)
                            if (parsed != null) {
                                val hsl = colorToHsl(parsed)
                                hue = hsl[0]
                                saturation = hsl[1].coerceIn(0.15f, 1f)
                                lightness = hsl[2].coerceIn(0.20f, 0.85f)
                            }
                        },
                        label = { Text(stringResource(R.string.personalization_hex_label)) },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.weight(1f).testTag("custom_hex_input"),
                    )
                }

                // Hue spectrum bar + slider
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(
                        text = stringResource(R.string.personalization_hue_label),
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(12.dp)
                            .clip(RoundedCornerShape(999.dp))
                            .background(hueGradient),
                    )
                    Slider(
                        value = hue,
                        onValueChange = {
                            hue = it
                            hexInput = Color.hsl(hue, saturation, lightness).toHexString()
                        },
                        valueRange = 0f..360f,
                        colors = SliderDefaults.colors(
                            thumbColor = previewColor,
                            activeTrackColor = Color.Transparent,
                            inactiveTrackColor = Color.Transparent,
                        ),
                    )
                }

                // Saturation slider
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = stringResource(R.string.personalization_saturation_label),
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Slider(
                        value = saturation,
                        onValueChange = {
                            saturation = it
                            hexInput = Color.hsl(hue, saturation, lightness).toHexString()
                        },
                        valueRange = 0.2f..1f,
                        colors = SliderDefaults.colors(
                            thumbColor = previewColor,
                            activeTrackColor = previewColor,
                        ),
                    )
                }

                // Controlled lightness slider for guaranteed legibility
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = stringResource(R.string.personalization_lightness_label),
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Slider(
                        value = lightness,
                        onValueChange = {
                            lightness = it
                            hexInput = Color.hsl(hue, saturation, lightness).toHexString()
                        },
                        valueRange = 0.25f..0.78f,
                        colors = SliderDefaults.colors(
                            thumbColor = previewColor,
                            activeTrackColor = previewColor,
                        ),
                    )
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    onConfirm(previewColor.toHexString())
                    onDismiss()
                },
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.testTag("confirm_custom_color_button"),
            ) {
                Text(stringResource(R.string.action_save), fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text(stringResource(R.string.action_cancel))
            }
        },
    )
}

private fun colorToHsl(color: Color): FloatArray {
    val r = color.red
    val g = color.green
    val b = color.blue
    val max = maxOf(r, g, b)
    val min = minOf(r, g, b)
    val delta = max - min
    val l = (max + min) / 2f

    val s = if (delta == 0f) 0f else delta / (1f - kotlin.math.abs(2f * l - 1f))
    val h = when {
        delta == 0f -> 0f
        max == r -> 60f * (((g - b) / delta) % 6f)
        max == g -> 60f * (((b - r) / delta) + 2f)
        else -> 60f * (((r - g) / delta) + 4f)
    }.let { if (it < 0f) it + 360f else it }

    return floatArrayOf(h, s.coerceIn(0f, 1f), l.coerceIn(0f, 1f))
}
