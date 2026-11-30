package com.invictus.link

import android.view.HapticFeedbackConstants
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.RadioButtonUnchecked
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

object InvictusDimens {
    val pageHorizontal = 24.dp
    val pageVertical = 20.dp
    val cardRadius = 16.dp
    val inputRadius = 16.dp
    val chipRadius = 12.dp
    val sectionGap = 20.dp
    val itemGap = 14.dp
    val cardPadding = 16.dp
}

enum class StatusTone { Neutral, Success, Warning, Error, Active }

@Composable
fun Modifier.invictusScreenPadding(): Modifier = padding(
    horizontal = InvictusDimens.pageHorizontal,
    vertical = InvictusDimens.pageVertical,
)

fun Modifier.invictusCardSurface(
    background: Color = InvictusBrand.Surface,
    borderColor: Color = InvictusBrand.BorderSubtle,
): Modifier {
    val shape = RoundedCornerShape(InvictusBrand.CardRadiusDp.dp)
    return this
        .clip(shape)
        .background(background)
        .border(1.dp, borderColor, shape)
}

fun performConfirmHaptic(view: android.view.View) {
    view.performHapticFeedback(HapticFeedbackConstants.CONFIRM)
}

fun performTapHaptic(view: android.view.View) {
    view.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
}

@Composable
fun InvictusCard(
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    val base = Modifier
        .fillMaxWidth()
        .invictusCardSurface()
    val cardModifier = if (onClick != null) {
        base.clickable(onClick = onClick)
    } else {
        base
    }
    Column(
        modifier = cardModifier.then(modifier).padding(InvictusDimens.cardPadding),
        verticalArrangement = Arrangement.spacedBy(InvictusDimens.itemGap),
        content = content,
    )
}

@Composable
fun InvictusSectionHeader(
    title: String,
    subtitle: String? = null,
    modifier: Modifier = Modifier,
) {
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(title, style = MaterialTheme.typography.titleLarge, color = InvictusBrand.White)
        if (subtitle != null) {
            Text(subtitle, style = MaterialTheme.typography.bodySmall, color = InvictusBrand.Muted)
        }
    }
}

@Composable
fun InvictusStatusChip(
    label: String,
    tone: StatusTone,
    modifier: Modifier = Modifier,
    showDot: Boolean = true,
    onClick: (() -> Unit)? = null,
) {
    val (bg, fg, dot) = when (tone) {
        StatusTone.Success -> Triple(
            InvictusBrand.Success.copy(alpha = 0.12f),
            InvictusBrand.Success,
            InvictusBrand.Success,
        )
        StatusTone.Warning -> Triple(
            InvictusBrand.Warning.copy(alpha = 0.12f),
            InvictusBrand.Warning,
            InvictusBrand.Warning,
        )
        StatusTone.Error -> Triple(
            InvictusBrand.Error.copy(alpha = 0.12f),
            InvictusBrand.Error,
            InvictusBrand.Error,
        )
        StatusTone.Active -> Triple(
            InvictusBrand.Accent.copy(alpha = 0.16f),
            InvictusBrand.Accent,
            InvictusBrand.Accent,
        )
        StatusTone.Neutral -> Triple(
            InvictusBrand.NavyElevated,
            InvictusBrand.Muted,
            InvictusBrand.Muted,
        )
    }
    val view = LocalView.current
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(InvictusDimens.chipRadius))
            .background(bg)
            .border(1.dp, fg.copy(alpha = 0.25f), RoundedCornerShape(InvictusDimens.chipRadius))
            .then(
                if (onClick != null) {
                    Modifier.clickable {
                        performTapHaptic(view)
                        onClick()
                    }
                } else {
                    Modifier
                },
            )
            .padding(horizontal = 12.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        if (showDot) {
            Box(
                modifier = Modifier
                    .size(8.dp)
                    .clip(CircleShape)
                    .background(dot),
            )
        }
        Text(label, style = MaterialTheme.typography.labelMedium, color = fg)
    }
}

@Composable
fun InvictusChecklistRow(label: String, done: Boolean) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Icon(
            imageVector = if (done) Icons.Default.CheckCircle else Icons.Default.RadioButtonUnchecked,
            contentDescription = null,
            tint = if (done) InvictusBrand.Success else InvictusBrand.TextTertiary,
            modifier = Modifier.size(20.dp),
        )
        Text(
            label,
            style = MaterialTheme.typography.bodyMedium,
            color = if (done) InvictusBrand.White else InvictusBrand.Muted,
        )
    }
}

@Composable
fun InvictusTextField(
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    label: String? = null,
    placeholder: String? = null,
    enabled: Boolean = true,
    readOnly: Boolean = false,
    singleLine: Boolean = true,
    minLines: Int = 1,
    maxLines: Int = if (singleLine) 1 else Int.MAX_VALUE,
    keyboardOptions: KeyboardOptions = KeyboardOptions.Default,
    keyboardActions: androidx.compose.foundation.text.KeyboardActions =
        androidx.compose.foundation.text.KeyboardActions.Default,
    visualTransformation: VisualTransformation = VisualTransformation.None,
    trailingIcon: @Composable (() -> Unit)? = null,
    transparentBackground: Boolean = false,
) {
    val containerColor = if (transparentBackground) Color.Transparent else InvictusBrand.NavySurface
    val interactionSource = remember { MutableInteractionSource() }
    val focused by interactionSource.collectIsFocusedAsState()
    val borderColor = when {
        transparentBackground -> Color.Transparent
        focused -> InvictusBrand.Accent.copy(alpha = 0.55f)
        else -> InvictusBrand.HairlineStrong
    }

    // The label lives outside the field (not Material's floating label) so it
    // never crowds the input border — small caps caption with clear breathing room.
    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        if (label != null) {
            Text(
                label.uppercase(),
                style = MaterialTheme.typography.labelSmall.copy(letterSpacing = 1.2.sp),
                color = if (focused) InvictusBrand.Accent else InvictusBrand.Muted,
                modifier = Modifier.padding(start = 4.dp),
            )
        }
        OutlinedTextField(
            value = value,
            onValueChange = onValueChange,
            modifier = Modifier
                .fillMaxWidth()
                .then(
                    if (transparentBackground) {
                        Modifier.defaultMinSize(minHeight = 44.dp)
                    } else {
                        Modifier.invictusCardSurface(
                            background = containerColor,
                            borderColor = borderColor,
                        )
                    },
                ),
            placeholder = placeholder?.let {
                { Text(it, color = InvictusBrand.TextTertiary) }
            },
            enabled = enabled,
            readOnly = readOnly,
            singleLine = singleLine,
            minLines = minLines,
            maxLines = maxLines,
            keyboardOptions = keyboardOptions,
            keyboardActions = keyboardActions,
            visualTransformation = visualTransformation,
            trailingIcon = trailingIcon,
            interactionSource = interactionSource,
            shape = RoundedCornerShape(InvictusDimens.inputRadius),
            colors = OutlinedTextFieldDefaults.colors(
                focusedBorderColor = Color.Transparent,
                unfocusedBorderColor = Color.Transparent,
                disabledBorderColor = Color.Transparent,
                focusedContainerColor = Color.Transparent,
                unfocusedContainerColor = Color.Transparent,
                disabledContainerColor = Color.Transparent,
                cursorColor = InvictusBrand.Accent,
                focusedTextColor = InvictusBrand.White,
                unfocusedTextColor = InvictusBrand.White,
                disabledTextColor = InvictusBrand.Muted,
            ),
        )
    }
}

@Composable
fun InvictusPrimaryButton(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    content: @Composable RowScope.() -> Unit,
) {
    val view = LocalView.current
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed && enabled) 0.97f else 1f,
        animationSpec = spring(stiffness = 800f),
        label = "buttonScale",
    )

    Button(
        onClick = {
            if (enabled) performConfirmHaptic(view)
            onClick()
        },
        modifier = modifier
            // graphicsLayer lambda animates on the draw pass only — no
            // per-frame recomposition, no press-stutter.
            .graphicsLayer {
                scaleX = scale
                scaleY = scale
            }
            .height(52.dp),
        enabled = enabled,
        shape = RoundedCornerShape(InvictusDimens.cardRadius),
        elevation = ButtonDefaults.buttonElevation(
            defaultElevation = 0.dp,
            pressedElevation = 0.dp,
        ),
        interactionSource = interactionSource,
        colors = invictusButtonColors(),
        content = content,
    )
}

@Composable
fun InvictusSecondaryButton(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    content: @Composable RowScope.() -> Unit,
) {
    OutlinedButton(
        onClick = onClick,
        modifier = modifier.height(48.dp),
        enabled = enabled,
        shape = RoundedCornerShape(InvictusDimens.cardRadius),
        border = androidx.compose.foundation.BorderStroke(1.dp, InvictusBrand.HairlineStrong),
        colors = invictusOutlinedButtonColors(),
        content = content,
    )
}

/** Circular accent send button anchored inside the prompt box. Becomes a stop button while sending. */
@Composable
fun InvictusSendButton(
    onSend: () -> Unit,
    onStop: () -> Unit,
    enabled: Boolean,
    sending: Boolean,
    modifier: Modifier = Modifier,
) {
    val view = LocalView.current
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed && (enabled || sending)) 0.92f else 1f,
        animationSpec = spring(stiffness = 800f),
        label = "sendScale",
    )
    val active = if (sending) sending else enabled
    Box(
        modifier = modifier
            .graphicsLayer {
                scaleX = scale
                scaleY = scale
            }
            .size(46.dp)
            .clip(CircleShape)
            .background(
                if (active) InvictusBrand.Accent
                else InvictusBrand.Accent.copy(alpha = 0.35f),
            )
            .clickable(
                interactionSource = interactionSource,
                indication = null,
                enabled = active,
            ) {
                performConfirmHaptic(view)
                if (sending) onStop() else onSend()
            },
        contentAlignment = Alignment.Center,
    ) {
        if (sending) {
            Icon(
                Icons.Filled.Stop,
                contentDescription = "Stop agent",
                tint = InvictusBrand.OnAccent,
                modifier = Modifier.size(22.dp),
            )
        } else {
            Icon(
                Icons.AutoMirrored.Filled.Send,
                contentDescription = "Send to PC",
                tint = InvictusBrand.OnAccent.copy(alpha = if (enabled) 1f else 0.7f),
                modifier = Modifier.size(20.dp),
            )
        }
    }
}

/** Small circular outline icon button (attach, secondary actions). */
@Composable
fun InvictusRoundIconButton(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    contentDescription: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    highlighted: Boolean = false,
    pulsing: Boolean = false,
) {
    if (pulsing) {
        InvictusRoundIconButtonPulsing(
            icon = icon,
            contentDescription = contentDescription,
            onClick = onClick,
            modifier = modifier,
            enabled = enabled,
            highlighted = highlighted,
        )
    } else {
        InvictusRoundIconButtonCore(
            icon = icon,
            contentDescription = contentDescription,
            onClick = onClick,
            modifier = modifier,
            enabled = enabled,
            highlighted = highlighted,
            ringAlpha = if (highlighted) 0.7f else 1f,
            fillAlpha = if (highlighted) 0.22f else 0f,
            borderWidth = if (highlighted) 2.dp else 1.dp,
        )
    }
}

@Composable
private fun InvictusRoundIconButtonPulsing(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    contentDescription: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    @Suppress("UNUSED_PARAMETER") highlighted: Boolean = false,
) {
    val transition = rememberInfiniteTransition(label = "iconPulse")
    val pulseAlpha by transition.animateFloat(
        initialValue = 0.35f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(750),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "iconPulseAlpha",
    )
    InvictusRoundIconButtonCore(
        icon = icon,
        contentDescription = contentDescription,
        onClick = onClick,
        modifier = modifier,
        enabled = enabled,
        highlighted = true,
        ringAlpha = 0.35f + (0.55f * pulseAlpha),
        fillAlpha = 0.12f + (0.22f * pulseAlpha),
        borderWidth = 2.dp,
    )
}

@Composable
private fun InvictusRoundIconButtonCore(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    contentDescription: String,
    onClick: () -> Unit,
    modifier: Modifier,
    enabled: Boolean,
    highlighted: Boolean,
    ringAlpha: Float,
    fillAlpha: Float,
    borderWidth: androidx.compose.ui.unit.Dp,
) {
    val view = LocalView.current
    Box(
        modifier = modifier
            .size(40.dp)
            .clip(CircleShape)
            .background(
                if (highlighted || fillAlpha > 0f) InvictusBrand.Accent.copy(alpha = fillAlpha.coerceAtLeast(0.08f))
                else InvictusBrand.NavyElevated,
            )
            .border(
                width = borderWidth,
                color = when {
                    highlighted || fillAlpha > 0f -> InvictusBrand.Accent.copy(alpha = ringAlpha)
                    else -> InvictusBrand.HairlineStrong
                },
                shape = CircleShape,
            )
            .clickable(enabled = enabled) {
                performTapHaptic(view)
                onClick()
            },
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            icon,
            contentDescription = contentDescription,
            tint = when {
                !enabled -> InvictusBrand.Muted.copy(alpha = 0.5f)
                highlighted || fillAlpha > 0f -> InvictusBrand.Accent
                else -> InvictusBrand.White
            },
            modifier = Modifier.size(20.dp),
        )
    }
}

@Composable
fun InvictusTextButton(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    content: @Composable RowScope.() -> Unit,
) {
    TextButton(
        onClick = onClick,
        modifier = modifier,
        enabled = enabled,
        content = content,
    )
}

/**
 * "Refresh" action for card headers. The button stays mounted (hidden, not
 * removed) while loading, with the spinner overlaid in the same slot — the
 * header never changes size, so surrounding text can't shift or flicker.
 */
@Composable
fun InvictusRefreshAction(
    loading: Boolean,
    onRefresh: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(modifier = modifier, contentAlignment = Alignment.Center) {
        InvictusTextButton(
            onClick = onRefresh,
            enabled = !loading,
            modifier = Modifier.alpha(if (loading) 0f else 1f),
        ) {
            Text("Refresh", color = InvictusBrand.Muted, style = MaterialTheme.typography.labelMedium)
        }
        if (loading) {
            CircularProgressIndicator(
                modifier = Modifier.size(18.dp),
                strokeWidth = 2.dp,
                color = InvictusBrand.Accent,
            )
        }
    }
}

@Composable
fun InvictusCardEdgePulse(modifier: Modifier = Modifier) {
    val transition = rememberInfiniteTransition(label = "cardEdgePulse")
    val alpha by transition.animateFloat(
        initialValue = 0.35f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(900),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "cardEdgeAlpha",
    )
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(2.dp)
            .background(InvictusBrand.Accent.copy(alpha = alpha)),
    )
}

@Composable
fun InvictusSkeletonBlock(
    height: Dp,
    modifier: Modifier = Modifier,
) {
    val transition = rememberInfiniteTransition(label = "skeleton")
    val alpha by transition.animateFloat(
        initialValue = 0.45f,
        targetValue = 0.75f,
        animationSpec = infiniteRepeatable(
            animation = tween(1100),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "skeletonAlpha",
    )
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(height)
            .alpha(alpha)
            .clip(RoundedCornerShape(InvictusDimens.cardRadius))
            .background(InvictusBrand.NavyElevated)
            .border(1.dp, InvictusBrand.Hairline, RoundedCornerShape(InvictusDimens.cardRadius)),
    )
}

@Composable
fun InvictusBottomBar(
    currentTab: BottomTab,
    onTabSelected: (BottomTab) -> Unit,
    pendingCount: Int,
) {
    val view = LocalView.current

    Surface(
        color = InvictusBrand.Sidebar,
        shadowElevation = if (InvictusBrand.IsDark) 8.dp else 4.dp,
        tonalElevation = 0.dp,
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(1.dp)
                    .background(InvictusBrand.BorderSubtle),
            )
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .height(60.dp)
                    .padding(horizontal = 6.dp),
                horizontalArrangement = Arrangement.SpaceEvenly,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                BottomTab.entries.forEach { tab ->
                    val selected = currentTab == tab
                    val badgeCount = if (tab == BottomTab.Activity) pendingCount else 0
                    val itemTint = if (selected) InvictusBrand.Accent else InvictusBrand.TextSecondary

                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxHeight()
                            .clip(RoundedCornerShape(InvictusDimens.cardRadius))
                            .clickable {
                                performTapHaptic(view)
                                onTabSelected(tab)
                            }
                            .padding(vertical = 4.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center,
                    ) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .background(
                                    if (selected) InvictusBrand.Accent.copy(alpha = if (InvictusBrand.IsDark) 0.18f else 0.12f)
                                    else Color.Transparent,
                                )
                                .padding(horizontal = 16.dp, vertical = 3.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            if (badgeCount > 0) {
                                BadgedBox(
                                    badge = {
                                        Badge(
                                            containerColor = InvictusBrand.Warning,
                                            contentColor = Color(0xFF14110F),
                                        ) { Text("$badgeCount") }
                                    },
                                ) {
                                    Icon(
                                        imageVector = if (selected) tab.selectedIcon else tab.icon,
                                        contentDescription = tab.label,
                                        tint = itemTint,
                                        modifier = Modifier.size(21.dp),
                                    )
                                }
                            } else {
                                Icon(
                                    imageVector = if (selected) tab.selectedIcon else tab.icon,
                                    contentDescription = tab.label,
                                    tint = itemTint,
                                    modifier = Modifier.size(21.dp),
                                )
                            }
                        }
                        Text(
                            text = tab.label,
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontSize = 11.sp,
                                fontWeight = if (selected) {
                                    androidx.compose.ui.text.font.FontWeight.SemiBold
                                } else {
                                    androidx.compose.ui.text.font.FontWeight.Medium
                                },
                            ),
                            color = itemTint,
                            maxLines = 1,
                        )
                    }
                }
            }
        }
    }
}
