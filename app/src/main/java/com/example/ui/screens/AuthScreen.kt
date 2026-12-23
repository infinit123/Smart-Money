package com.example.ui.screens

import android.util.Patterns
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.Email
import androidx.compose.material.icons.rounded.Face
import androidx.compose.material.icons.rounded.Fingerprint
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.fragment.app.FragmentActivity
import com.example.R
import com.example.model.BiometricPreference
import com.example.model.UserProfile
import com.example.ui.components.LuxuryCard
import com.example.ui.theme.LocalFinanceColors
import com.example.util.BiometricStatus
import com.example.util.SecurityHelper

@Composable
fun AuthScreen(
    profile: UserProfile?,
    activity: FragmentActivity,
    authError: String?,
    onClearError: () -> Unit,
    onCreateProfile: (
        displayName: String,
        email: String,
        password: String,
        biometricEnabled: Boolean,
        biometricPreference: BiometricPreference,
    ) -> Unit,
    onUnlockWithPassword: (String) -> Unit,
    onUnlockWithBiometric: () -> Unit,
    onBiometricError: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val biometricStatus = remember(context) { SecurityHelper.checkBiometricStatus(context) }

    Box(
        modifier = modifier
            .fillMaxSize()
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .imePadding(),
        contentAlignment = Alignment.Center,
    ) {
        AnimatedVisibility(
            visible = true,
            enter = fadeIn() + slideInVertically(initialOffsetY = { it / 16 }),
        ) {
            if (profile == null) {
                ProfileCreatorContent(
                    biometricStatus = biometricStatus,
                    onCreateProfile = onCreateProfile,
                )
            } else {
                LockScreenContent(
                    profile = profile,
                    activity = activity,
                    biometricStatus = biometricStatus,
                    authError = authError,
                    onClearError = onClearError,
                    onUnlockWithPassword = onUnlockWithPassword,
                    onUnlockWithBiometric = onUnlockWithBiometric,
                    onBiometricError = onBiometricError,
                )
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun ProfileCreatorContent(
    biometricStatus: BiometricStatus,
    onCreateProfile: (
        displayName: String,
        email: String,
        password: String,
        biometricEnabled: Boolean,
        biometricPreference: BiometricPreference,
    ) -> Unit,
) {
    val financeColors = LocalFinanceColors.current
    val hero = financeColors.heroPalette
    val biometricsAvailable = biometricStatus == BiometricStatus.AVAILABLE

    var fullName by rememberSaveable { mutableStateOf("") }
    var email by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }
    var confirmPassword by rememberSaveable { mutableStateOf("") }
    var passwordVisible by rememberSaveable { mutableStateOf(false) }
    var biometricEnabled by rememberSaveable { mutableStateOf(biometricsAvailable) }
    var biometricPref by rememberSaveable { mutableStateOf(BiometricPreference.ANY) }

    var nameError by remember { mutableStateOf<String?>(null) }
    var emailError by remember { mutableStateOf<String?>(null) }
    var passwordError by remember { mutableStateOf<String?>(null) }
    var confirmError by remember { mutableStateOf<String?>(null) }

    val errNameMsg = stringResource(R.string.auth_error_name)
    val errEmailMsg = stringResource(R.string.auth_error_email)
    val errPassShortMsg = stringResource(R.string.auth_error_password_short)
    val errPassMismatchMsg = stringResource(R.string.auth_error_password_mismatch)

    fun submit() {
        var valid = true
        if (fullName.trim().isEmpty()) {
            nameError = errNameMsg
            valid = false
        }
        val trimmedEmail = email.trim()
        if (trimmedEmail.isEmpty() || !Patterns.EMAIL_ADDRESS.matcher(trimmedEmail).matches()) {
            emailError = errEmailMsg
            valid = false
        }
        if (password.length < 4) {
            passwordError = errPassShortMsg
            valid = false
        }
        if (confirmPassword != password) {
            confirmError = errPassMismatchMsg
            valid = false
        }
        if (valid) {
            onCreateProfile(
                fullName.trim(),
                trimmedEmail,
                password,
                biometricEnabled && biometricsAvailable,
                biometricPref,
            )
        }
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .widthIn(max = 520.dp)
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 20.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
        // Brand emblem
        Box(
            modifier = Modifier
                .size(72.dp)
                .clip(RoundedCornerShape(24.dp))
                .background(
                    Brush.linearGradient(colors = listOf(hero.start, hero.mid, hero.end))
                )
                .border(1.2.dp, hero.accent.copy(alpha = 0.65f), RoundedCornerShape(24.dp)),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = Icons.Rounded.AccountBalanceWallet,
                contentDescription = stringResource(R.string.app_name),
                tint = hero.accent,
                modifier = Modifier.size(34.dp),
            )
        }

        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Text(
                text = stringResource(R.string.auth_create_title),
                style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onBackground,
                textAlign = TextAlign.Center,
            )
            Text(
                text = stringResource(R.string.auth_create_subtitle),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
            )
        }

        LuxuryCard(
            modifier = Modifier.fillMaxWidth(),
            cornerRadius = 28.dp,
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                OutlinedTextField(
                    value = fullName,
                    onValueChange = {
                        fullName = it
                        nameError = null
                    },
                    label = { Text(stringResource(R.string.auth_name_label)) },
                    placeholder = { Text(stringResource(R.string.auth_name_placeholder)) },
                    leadingIcon = {
                        Icon(imageVector = Icons.Rounded.Person, contentDescription = null)
                    },
                    isError = nameError != null,
                    supportingText = nameError?.let { { Text(it) } },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(
                        capitalization = KeyboardCapitalization.Words,
                        imeAction = ImeAction.Next,
                    ),
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("auth_name_input"),
                )

                OutlinedTextField(
                    value = email,
                    onValueChange = {
                        email = it
                        emailError = null
                    },
                    label = { Text(stringResource(R.string.auth_email_label)) },
                    placeholder = { Text(stringResource(R.string.auth_email_placeholder)) },
                    leadingIcon = {
                        Icon(imageVector = Icons.Rounded.Email, contentDescription = null)
                    },
                    isError = emailError != null,
                    supportingText = emailError?.let { { Text(it) } },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(
                        keyboardType = KeyboardType.Email,
                        imeAction = ImeAction.Next,
                    ),
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("auth_email_input"),
                )

                OutlinedTextField(
                    value = password,
                    onValueChange = {
                        password = it
                        passwordError = null
                    },
                    label = { Text(stringResource(R.string.auth_password_label)) },
                    leadingIcon = {
                        Icon(imageVector = Icons.Rounded.Lock, contentDescription = null)
                    },
                    trailingIcon = {
                        IconButton(onClick = { passwordVisible = !passwordVisible }) {
                            Icon(
                                imageVector = if (passwordVisible) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                contentDescription = null,
                            )
                        }
                    },
                    visualTransformation = if (passwordVisible) VisualTransformation.None else PasswordVisualTransformation(),
                    isError = passwordError != null,
                    supportingText = passwordError?.let { { Text(it) } },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(
                        keyboardType = KeyboardType.Password,
                        imeAction = ImeAction.Next,
                    ),
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("auth_password_input"),
                )

                OutlinedTextField(
                    value = confirmPassword,
                    onValueChange = {
                        confirmPassword = it
                        confirmError = null
                    },
                    label = { Text(stringResource(R.string.auth_confirm_password_label)) },
                    leadingIcon = {
                        Icon(imageVector = Icons.Rounded.Shield, contentDescription = null)
                    },
                    visualTransformation = if (passwordVisible) VisualTransformation.None else PasswordVisualTransformation(),
                    isError = confirmError != null,
                    supportingText = confirmError?.let { { Text(it) } },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(
                        keyboardType = KeyboardType.Password,
                        imeAction = ImeAction.Done,
                    ),
                    keyboardActions = KeyboardActions(onDone = { submit() }),
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("auth_confirm_password_input"),
                )

                // Biometric Setup Panel
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = MaterialTheme.colorScheme.surfaceContainerLow.copy(
                        alpha = if (financeColors.glass.enabled) 0.55f else 1f
                    ),
                    border = BorderStroke(0.8.dp, financeColors.hairlineBorder),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                                modifier = Modifier.weight(1f),
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Fingerprint,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.primary,
                                )
                                Text(
                                    text = stringResource(R.string.auth_biometric_toggle),
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.SemiBold,
                                )
                            }
                            Switch(
                                checked = biometricEnabled && biometricsAvailable,
                                enabled = biometricsAvailable,
                                onCheckedChange = { biometricEnabled = it },
                                modifier = Modifier.testTag("auth_biometric_switch"),
                            )
                        }

                        if (!biometricsAvailable) {
                            Text(
                                text = stringResource(R.string.auth_biometric_unavailable),
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        } else if (biometricEnabled) {
                            Text(
                                text = stringResource(R.string.auth_biometric_pref_label),
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalArrangement = Arrangement.spacedBy(4.dp),
                            ) {
                                BiometricPreference.entries.forEach { pref ->
                                    FilterChip(
                                        selected = biometricPref == pref,
                                        onClick = { biometricPref = pref },
                                        label = { Text(pref.label) },
                                        leadingIcon = {
                                            Icon(
                                                imageVector = pref.toIcon(),
                                                contentDescription = null,
                                                modifier = Modifier.size(16.dp),
                                            )
                                        },
                                        modifier = Modifier.testTag("auth_pref_${pref.name.lowercase()}"),
                                    )
                                }
                            }
                        }
                    }
                }

                Spacer(modifier = Modifier.height(2.dp))

                Button(
                    onClick = ::submit,
                    shape = RoundedCornerShape(18.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(54.dp)
                        .testTag("auth_create_profile_button"),
                ) {
                    Text(
                        text = stringResource(R.string.auth_create_cta),
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                    )
                }
            }
        }
    }
}

@Composable
private fun LockScreenContent(
    profile: UserProfile,
    activity: FragmentActivity,
    biometricStatus: BiometricStatus,
    authError: String?,
    onClearError: () -> Unit,
    onUnlockWithPassword: (String) -> Unit,
    onUnlockWithBiometric: () -> Unit,
    onBiometricError: (String) -> Unit,
) {
    val financeColors = LocalFinanceColors.current
    val hero = financeColors.heroPalette
    val canUseBiometrics = profile.biometricEnabled && biometricStatus == BiometricStatus.AVAILABLE

    var password by remember { mutableStateOf("") }
    var passwordVisible by remember { mutableStateOf(false) }
    var autoPromptLaunched by rememberSaveable { mutableStateOf(false) }

    val promptTitle = stringResource(R.string.auth_prompt_title)
    val promptSubtitle = stringResource(
        when (profile.biometricPreference) {
            BiometricPreference.ANY -> R.string.auth_prompt_subtitle_any
            BiometricPreference.FINGERPRINT -> R.string.auth_prompt_subtitle_fingerprint
            BiometricPreference.FACE -> R.string.auth_prompt_subtitle_face
        }
    )
    val promptNegative = stringResource(R.string.auth_prompt_negative)

    fun triggerBiometric() {
        onClearError()
        SecurityHelper.launchBiometricPrompt(
            activity = activity,
            title = promptTitle,
            subtitle = promptSubtitle,
            negativeButtonText = promptNegative,
            onSuccess = onUnlockWithBiometric,
            onError = onBiometricError,
        )
    }

    LaunchedEffect(canUseBiometrics) {
        if (canUseBiometrics && !autoPromptLaunched) {
            autoPromptLaunched = true
            triggerBiometric()
        }
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .widthIn(max = 460.dp)
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 22.dp, vertical = 24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(20.dp),
    ) {
        // Metallic monogram ring
        Box(
            modifier = Modifier
                .size(88.dp)
                .clip(CircleShape)
                .background(
                    Brush.linearGradient(colors = listOf(hero.start, hero.mid, hero.end))
                )
                .border(2.dp, hero.accent.copy(alpha = 0.72f), CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                text = profile.initials,
                style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.Bold,
                color = Color.White,
            )
        }

        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Text(
                text = "${stringResource(R.string.auth_login_title)}, ${profile.firstName}",
                style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onBackground,
                textAlign = TextAlign.Center,
            )
            Surface(
                shape = RoundedCornerShape(999.dp),
                color = MaterialTheme.colorScheme.surfaceContainerLow.copy(
                    alpha = if (financeColors.glass.enabled) 0.65f else 1f
                ),
                border = BorderStroke(0.7.dp, financeColors.hairlineBorder),
            ) {
                Text(
                    text = profile.email,
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 6.dp),
                )
            }
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = stringResource(R.string.auth_login_subtitle),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
            )
        }

        LuxuryCard(
            modifier = Modifier.fillMaxWidth(),
            cornerRadius = 28.dp,
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                if (canUseBiometrics) {
                    Button(
                        onClick = ::triggerBiometric,
                        shape = RoundedCornerShape(18.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = MaterialTheme.colorScheme.primary,
                            contentColor = MaterialTheme.colorScheme.onPrimary,
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(54.dp)
                            .testTag("auth_biometric_login_button"),
                    ) {
                        Icon(
                            imageVector = profile.biometricPreference.toIcon(),
                            contentDescription = null,
                            modifier = Modifier.size(22.dp),
                        )
                        Spacer(modifier = Modifier.width(10.dp))
                        Text(
                            text = stringResource(
                                when (profile.biometricPreference) {
                                    BiometricPreference.ANY -> R.string.auth_biometric_cta_any
                                    BiometricPreference.FINGERPRINT -> R.string.auth_biometric_cta_fingerprint
                                    BiometricPreference.FACE -> R.string.auth_biometric_cta_face
                                }
                            ),
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold,
                        )
                    }
                } else if (profile.biometricEnabled && biometricStatus != BiometricStatus.AVAILABLE) {
                    Text(
                        text = stringResource(R.string.auth_biometric_unavailable),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.fillMaxWidth(),
                    )
                }

                OutlinedTextField(
                    value = password,
                    onValueChange = {
                        password = it
                        if (authError != null) onClearError()
                    },
                    label = { Text(stringResource(R.string.auth_password_label)) },
                    leadingIcon = {
                        Icon(imageVector = Icons.Rounded.Lock, contentDescription = null)
                    },
                    trailingIcon = {
                        IconButton(onClick = { passwordVisible = !passwordVisible }) {
                            Icon(
                                imageVector = if (passwordVisible) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                contentDescription = null,
                            )
                        }
                    },
                    visualTransformation = if (passwordVisible) VisualTransformation.None else PasswordVisualTransformation(),
                    isError = authError != null,
                    supportingText = authError?.let { { Text(it) } },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(
                        keyboardType = KeyboardType.Password,
                        imeAction = ImeAction.Done,
                    ),
                    keyboardActions = KeyboardActions(
                        onDone = {
                            if (password.isNotEmpty()) onUnlockWithPassword(password)
                        }
                    ),
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("auth_login_password_input"),
                )

                val loginModifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp)
                    .testTag("auth_login_button")

                if (canUseBiometrics) {
                    OutlinedButton(
                        onClick = {
                            if (password.isNotEmpty()) onUnlockWithPassword(password)
                        },
                        enabled = password.isNotEmpty(),
                        shape = RoundedCornerShape(16.dp),
                        modifier = loginModifier,
                    ) {
                        Text(
                            text = stringResource(R.string.auth_login_cta),
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold,
                        )
                    }
                } else {
                    Button(
                        onClick = {
                            if (password.isNotEmpty()) onUnlockWithPassword(password)
                        },
                        enabled = password.isNotEmpty(),
                        shape = RoundedCornerShape(16.dp),
                        modifier = loginModifier,
                    ) {
                        Text(
                            text = stringResource(R.string.auth_login_cta),
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold,
                        )
                    }
                }
            }
        }
    }
}

private fun BiometricPreference.toIcon(): ImageVector = when (this) {
    BiometricPreference.ANY -> Icons.Rounded.Shield
    BiometricPreference.FINGERPRINT -> Icons.Rounded.Fingerprint
    BiometricPreference.FACE -> Icons.Rounded.Face
}
