package com.invictus.link

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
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
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** Catalog of provider types the user can add from the phone. */
data class ProviderCatalogEntry(
    val type: String,
    val label: String,
    val tagline: String,
    val brandColor: Color,
    val brandColorLight: Color,
    val monogram: String,
    val needsKey: Boolean,
    val needsBaseUrl: Boolean,
    val defaultBaseUrl: String,
    val modelHint: String,
    val isLocal: Boolean,
    val supportsVision: Boolean = false,
) {
    val resolvedBrandColor: Color
        get() = if (InvictusBrand.IsDark) brandColor else brandColorLight
}

val ProviderCatalog = listOf(
    ProviderCatalogEntry(
        type = "cursor", label = "Cursor", tagline = "Full coding agent on your PC",
        brandColor = Color(0xFFB4BCD0), brandColorLight = Color(0xFF334155), monogram = "C",
        needsKey = true, needsBaseUrl = false, defaultBaseUrl = "",
        modelHint = "composer-2.5", isLocal = false, supportsVision = false,
    ),
    ProviderCatalogEntry(
        type = "openai", label = "OpenAI", tagline = "GPT models",
        brandColor = Color(0xFF10A37F), brandColorLight = Color(0xFF0E7A53), monogram = "O",
        needsKey = true, needsBaseUrl = false, defaultBaseUrl = "",
        modelHint = "gpt-4o-mini", isLocal = false, supportsVision = true,
    ),
    ProviderCatalogEntry(
        type = "anthropic", label = "Claude", tagline = "Anthropic models",
        brandColor = Color(0xFFD97757), brandColorLight = Color(0xFFA9552C), monogram = "A",
        needsKey = true, needsBaseUrl = false, defaultBaseUrl = "",
        modelHint = "claude-sonnet-4-5", isLocal = false, supportsVision = true,
    ),
    ProviderCatalogEntry(
        type = "xai", label = "xAI", tagline = "Grok — grok-latest tracks xAI's newest model",
        brandColor = Color(0xFFE8EAED), brandColorLight = Color(0xFF111827), monogram = "X",
        needsKey = true, needsBaseUrl = false, defaultBaseUrl = "",
        modelHint = "grok-latest", isLocal = false, supportsVision = true,
    ),
    ProviderCatalogEntry(
        type = "google", label = "Gemini", tagline = "Google models",
        brandColor = Color(0xFF4285F4), brandColorLight = Color(0xFF1D4ED8), monogram = "G",
        needsKey = true, needsBaseUrl = false, defaultBaseUrl = "",
        modelHint = "gemini-2.5-flash", isLocal = false, supportsVision = true,
    ),
    ProviderCatalogEntry(
        type = "ollama", label = "Ollama", tagline = "Local models on your PC",
        brandColor = Color(0xFF8B9EF0), brandColorLight = Color(0xFF4338CA), monogram = "OL",
        needsKey = false, needsBaseUrl = true, defaultBaseUrl = "http://127.0.0.1:11434",
        modelHint = "llama3.2", isLocal = true, supportsVision = false,
    ),
    ProviderCatalogEntry(
        type = "lmstudio", label = "LM Studio", tagline = "Local models on your PC",
        brandColor = Color(0xFFA78BFA), brandColorLight = Color(0xFF6D28D9), monogram = "LM",
        needsKey = false, needsBaseUrl = true, defaultBaseUrl = "http://127.0.0.1:1234",
        modelHint = "loaded model name", isLocal = true, supportsVision = false,
    ),
    ProviderCatalogEntry(
        type = "custom", label = "Custom", tagline = "Any OpenAI-compatible server",
        brandColor = Color(0xFF9BA3B5), brandColorLight = Color(0xFF475569), monogram = "+",
        needsKey = false, needsBaseUrl = true, defaultBaseUrl = "",
        modelHint = "model id", isLocal = true, supportsVision = false,
    ),
)

fun catalogEntryFor(type: String): ProviderCatalogEntry =
    ProviderCatalog.firstOrNull { it.type == type } ?: ProviderCatalog.last()

@Composable
private fun CatalogFilterChip(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
) {
    val view = LocalView.current
    Text(
        label,
        style = MaterialTheme.typography.labelMedium,
        color = if (selected) InvictusBrand.White else InvictusBrand.Muted,
        modifier = Modifier
            .clip(RoundedCornerShape(12.dp))
            .background(
                if (selected) InvictusBrand.Accent.copy(alpha = 0.18f)
                else InvictusBrand.NavySurface,
            )
            .border(
                1.dp,
                if (selected) InvictusBrand.Accent.copy(alpha = 0.45f) else InvictusBrand.Hairline,
                RoundedCornerShape(12.dp),
            )
            .clickable {
                performTapHaptic(view)
                onClick()
            }
            .padding(horizontal = 12.dp, vertical = 6.dp),
    )
}

@Composable
private fun ProviderMonogram(entry: ProviderCatalogEntry, size: Int = 40) {
    val tint = entry.resolvedBrandColor
    Box(
        modifier = Modifier
            .size(size.dp)
            .clip(RoundedCornerShape((size * 0.3).dp))
            .background(
                Brush.linearGradient(
                    listOf(
                        tint.copy(alpha = if (InvictusBrand.IsDark) 0.28f else 0.14f),
                        tint.copy(alpha = if (InvictusBrand.IsDark) 0.10f else 0.06f),
                    ),
                ),
            )
            .border(
                1.dp,
                tint.copy(alpha = 0.35f),
                RoundedCornerShape((size * 0.3).dp),
            ),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            entry.monogram,
            style = MaterialTheme.typography.titleMedium.copy(
                fontWeight = FontWeight.Bold,
                fontSize = (size * 0.4).sp,
            ),
            color = tint,
        )
    }
}

@Composable
private fun CapabilityPill(label: String, tint: Color = InvictusBrand.TextSecondary) {
    Text(
        text = label,
        style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
        color = tint,
        maxLines = 1,
        modifier = Modifier
            .clip(RoundedCornerShape(6.dp))
            .background(tint.copy(alpha = if (InvictusBrand.IsDark) 0.13f else 0.10f))
            .border(1.dp, tint.copy(alpha = 0.25f), RoundedCornerShape(6.dp))
            .padding(horizontal = 6.dp, vertical = 2.dp),
    )
}

/**
 * "AI Providers" section for the Settings screen — shows which APIs are
 * connected (never the keys), which one is live, and lets the user switch.
 */
@Composable
fun AiProvidersSection(
    providers: List<AiProviderInfo>,
    pinnedProviderIds: Set<String>,
    loading: Boolean,
    busyProviderIds: Set<String>,
    testingProviderIds: Set<String> = emptySet(),
    providerHealth: Map<String, ProviderTestResult> = emptyMap(),
    routingMode: String,
    routingBusy: Boolean,
    onToggleAutoRouting: (Boolean) -> Unit,
    lanDiscoverEnabled: Boolean,
    lanDiscoverBusy: Boolean,
    onToggleLanDiscover: (Boolean) -> Unit,
    onActivate: (AiProviderInfo) -> Unit,
    onTest: (AiProviderInfo) -> Unit = {},
    onEdit: (AiProviderInfo) -> Unit = {},
    onDelete: (AiProviderInfo) -> Unit,
    onTogglePin: (AiProviderInfo) -> Unit,
    onAddProvider: () -> Unit,
    onRefresh: () -> Unit,
    isPaired: Boolean,
) {
    var pendingDelete by remember { mutableStateOf<AiProviderInfo?>(null) }
    val view = LocalView.current

    pendingDelete?.let { provider ->
        AlertDialog(
            onDismissRequest = { pendingDelete = null },
            title = { Text("Remove ${provider.label}?") },
            text = {
                Text(
                    "The API key is deleted from your PC bridge. You can reconnect it anytime.",
                    style = MaterialTheme.typography.bodyMedium,
                )
            },
            confirmButton = {
                TextButton(onClick = {
                    pendingDelete = null
                    onDelete(provider)
                }) { Text("Remove", color = InvictusBrand.Error) }
            },
            dismissButton = {
                TextButton(onClick = { pendingDelete = null }) { Text("Cancel") }
            },
        )
    }

    InvictusCard {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top,
            ) {
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(2.dp),
                ) {
                    Text("AI Providers", style = MaterialTheme.typography.titleSmall, color = InvictusBrand.White)
                    Text(
                        "Keys stay on your PC — never on this phone",
                        style = MaterialTheme.typography.labelSmall,
                        color = InvictusBrand.Muted,
                    )
                }
                InvictusRefreshAction(loading = loading, onRefresh = onRefresh)
            }

            when {
                !isPaired -> Text(
                    "Pair with your PC on the Connection tab to manage AI providers.",
                    style = MaterialTheme.typography.bodySmall,
                    color = InvictusBrand.Muted,
                )
                providers.isEmpty() && !loading -> Text(
                    "No providers connected yet. Add one to choose which AI answers your prompts.",
                    style = MaterialTheme.typography.bodySmall,
                    color = InvictusBrand.Muted,
                )
                else -> Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    val autoOn = routingMode == "auto"
                    providers.forEach { provider ->
                        ProviderRow(
                            provider = provider,
                            pinned = pinnedProviderIds.contains(provider.id),
                            busy = busyProviderIds.contains(provider.id),
                            testing = testingProviderIds.contains(provider.id),
                            health = providerHealth[provider.id],
                            showActive = !autoOn,
                            onActivate = {
                                performTapHaptic(view)
                                onActivate(provider)
                            },
                            onTest = {
                                performTapHaptic(view)
                                onTest(provider)
                            },
                            onEdit = {
                                performTapHaptic(view)
                                onEdit(provider)
                            },
                            onDelete = { pendingDelete = provider },
                            onTogglePin = {
                                performTapHaptic(view)
                                onTogglePin(provider)
                            },
                        )
                    }
                }
            }

            if (isPaired) {
                // Order locked: connected providers → LAN discover → Auto → Connect.
                SettingsToggleRow(
                    title = "Find local AIs on LAN",
                    subtitle = "Master switch — also available as Find on LAN inside Connect a provider",
                    checked = lanDiscoverEnabled,
                    enabled = !lanDiscoverBusy,
                    onCheckedChange = onToggleLanDiscover,
                )
                val autoOn = routingMode == "auto"
                SettingsToggleRow(
                    title = "Auto",
                    subtitle = "Auto mode routes to connected AIs based on your prompt",
                    checked = autoOn,
                    enabled = !routingBusy,
                    highlighted = autoOn,
                    onCheckedChange = onToggleAutoRouting,
                )
                InvictusSecondaryButton(
                    onClick = onAddProvider,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(8.dp))
                    Text("Connect a provider")
                }
            }
        }
    }
}

@Composable
private fun SettingsToggleRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    enabled: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    highlighted: Boolean = false,
) {
    val view = LocalView.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(
                if (highlighted) InvictusBrand.Accent.copy(alpha = 0.08f)
                else InvictusBrand.NavySurface,
            )
            .border(
                1.dp,
                if (highlighted) InvictusBrand.Accent.copy(alpha = 0.35f) else InvictusBrand.Hairline,
                RoundedCornerShape(12.dp),
            )
            .padding(horizontal = 12.dp, vertical = 10.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            Text(title, style = MaterialTheme.typography.titleSmall, color = InvictusBrand.White)
            Text(subtitle, style = MaterialTheme.typography.labelSmall, color = InvictusBrand.Muted)
        }
        Switch(
            checked = checked,
            onCheckedChange = {
                if (enabled) {
                    performTapHaptic(view)
                    onCheckedChange(it)
                }
            },
            enabled = enabled,
            colors = SwitchDefaults.colors(
                checkedThumbColor = InvictusBrand.OnAccent,
                checkedTrackColor = InvictusBrand.Accent,
                uncheckedThumbColor = InvictusBrand.Muted,
                uncheckedTrackColor = InvictusBrand.Hairline,
                disabledCheckedThumbColor = InvictusBrand.OnAccent.copy(alpha = 0.7f),
                disabledCheckedTrackColor = InvictusBrand.Accent.copy(alpha = 0.6f),
                disabledUncheckedThumbColor = InvictusBrand.Muted.copy(alpha = 0.7f),
                disabledUncheckedTrackColor = InvictusBrand.Hairline,
            ),
        )
    }
}

@Composable
private fun ProviderRow(
    provider: AiProviderInfo,
    pinned: Boolean,
    busy: Boolean,
    testing: Boolean = false,
    health: ProviderTestResult? = null,
    showActive: Boolean = true,
    onActivate: () -> Unit,
    onTest: () -> Unit = {},
    onEdit: () -> Unit = {},
    onDelete: () -> Unit,
    onTogglePin: () -> Unit,
) {
    val entry = catalogEntryFor(provider.type)
    val brandTint = entry.resolvedBrandColor
    val shape = RoundedCornerShape(14.dp)
    val highlighted = provider.isActive && showActive
    val borderColor =
        if (highlighted) brandTint.copy(alpha = 0.45f) else InvictusBrand.Hairline
    val background =
        if (highlighted) brandTint.copy(alpha = if (InvictusBrand.IsDark) 0.08f else 0.06f) else InvictusBrand.NavySurface
    val view = LocalView.current

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(background)
            .border(1.dp, borderColor, shape)
            .clickable(enabled = !busy && !highlighted, onClick = onActivate)
            .padding(horizontal = 10.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(48.dp)
                    .clip(CircleShape)
                    .clickable {
                        performTapHaptic(view)
                        onTogglePin()
                    },
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = if (pinned) Icons.Filled.Favorite else Icons.Outlined.FavoriteBorder,
                    contentDescription = if (pinned) "Unpin ${provider.label}" else "Pin ${provider.label} to top",
                    tint = if (pinned) InvictusBrand.Accent else InvictusBrand.TextTertiary,
                    modifier = Modifier.size(19.dp),
                )
            }
            ProviderMonogram(entry, size = 36)
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(2.dp),
            ) {
                Text(
                    provider.label,
                    style = MaterialTheme.typography.titleSmall,
                    color = InvictusBrand.White,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                val subtitle = buildString {
                    append(provider.model.ifBlank { entry.modelHint })
                    if (provider.maskedKey.isNotBlank()) append(" · ${provider.maskedKey}")
                }
                Text(
                    subtitle,
                    style = MaterialTheme.typography.labelSmall,
                    color = InvictusBrand.Muted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            // Fixed-size trailing slot: spinner overlays label so row never reflows.
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier.width(64.dp),
            ) {
                val labelAlpha = if (busy) 0f else 1f
                when {
                    provider.isActive && showActive -> Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(5.dp),
                        modifier = Modifier
                            .alpha(labelAlpha)
                            .clip(RoundedCornerShape(999.dp))
                            .background(InvictusBrand.Success.copy(alpha = 0.14f))
                            .padding(horizontal = 10.dp, vertical = 5.dp),
                    ) {
                        Box(
                            modifier = Modifier
                                .size(6.dp)
                                .clip(CircleShape)
                                .background(InvictusBrand.Success),
                        )
                        Text(
                            "In use",
                            style = MaterialTheme.typography.labelSmall,
                            color = InvictusBrand.Success,
                        )
                    }
                    else -> Text(
                        "Use",
                        style = MaterialTheme.typography.labelMedium,
                        color = InvictusBrand.Accent,
                        modifier = Modifier.alpha(labelAlpha),
                    )
                }
                if (busy) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(18.dp),
                        strokeWidth = 2.dp,
                        color = InvictusBrand.Accent,
                    )
                }
            }
        }

        // Capability tags + real health status + Test / Edit / Remove controls (all >= 48dp touch targets)
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(start = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Row(
                modifier = Modifier
                    .weight(1f)
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (provider.kind == "agent") {
                    CapabilityPill("Coding Agent · PC Files", InvictusBrand.AccentSecondary)
                } else {
                    CapabilityPill("Chat", InvictusBrand.TextSecondary)
                }
                if (entry.supportsVision) {
                    CapabilityPill("Vision", InvictusBrand.Accent)
                }
                if (provider.isLocal) {
                    CapabilityPill("Local", InvictusBrand.Success)
                }
                if (health != null) {
                    CapabilityPill(
                        label = if (health.ok) "Healthy" else "Check failed",
                        tint = if (health.ok) InvictusBrand.Success else InvictusBrand.Error,
                    )
                }
            }

            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier
                        .size(width = 56.dp, height = 48.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .clickable(enabled = !testing && !busy, onClick = onTest),
                    contentAlignment = Alignment.Center,
                ) {
                    if (testing) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(15.dp),
                            strokeWidth = 2.dp,
                            color = InvictusBrand.Accent,
                        )
                    } else {
                        Text(
                            "Test",
                            style = MaterialTheme.typography.labelMedium,
                            color = InvictusBrand.Accent,
                        )
                    }
                }
                if (!provider.isBuiltIn) {
                    IconButton(
                        onClick = onEdit,
                        enabled = !busy,
                        modifier = Modifier.size(48.dp),
                    ) {
                        Icon(
                            Icons.Outlined.Edit,
                            contentDescription = "Edit ${provider.label}",
                            tint = InvictusBrand.TextSecondary,
                            modifier = Modifier.size(18.dp),
                        )
                    }
                    IconButton(
                        onClick = onDelete,
                        enabled = !busy,
                        modifier = Modifier.size(48.dp),
                    ) {
                        Icon(
                            Icons.Default.Close,
                            contentDescription = "Remove ${provider.label}",
                            tint = InvictusBrand.TextTertiary,
                            modifier = Modifier.size(18.dp),
                        )
                    }
                }
            }
        }

        if (health != null && !health.ok && health.detail.isNotBlank()) {
            Text(
                health.detail,
                style = MaterialTheme.typography.labelSmall,
                color = InvictusBrand.Error,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.padding(horizontal = 6.dp),
            )
        }
    }
}

/**
 * Full-card dialog for connecting a new provider: pick the service, enter the
 * key (or server URL for local agents), optional model override.
 *
 * [lanDiscoverEnabled] is the same persisted Settings master — Find on LAN in
 * this dialog mirrors it and starts/stops the bridge scan for dialog lifetime.
 */
@Composable
fun AddProviderDialog(
    connecting: Boolean,
    statusMessage: String,
    lanDiscoverEnabled: Boolean,
    lanDiscoverBusy: Boolean,
    discoverScanning: Boolean,
    discoverResults: List<DiscoveredLocalServer>,
    discoverError: String?,
    onToggleLanDiscover: (Boolean) -> Unit,
    onConnect: (type: String, apiKey: String, baseUrl: String, model: String) -> Unit,
    onDismiss: () -> Unit,
) {
    var localOnly by remember { mutableStateOf(false) }
    var selected by remember { mutableStateOf(ProviderCatalog[1]) } // OpenAI default
    var apiKey by remember { mutableStateOf("") }
    var baseUrl by remember { mutableStateOf("") }
    var model by remember { mutableStateOf("") }
    val view = LocalView.current

    val visibleCatalog = remember(localOnly) {
        if (localOnly) ProviderCatalog.filter { it.isLocal } else ProviderCatalog
    }

    val canConnect = !connecting &&
        (!selected.needsKey || apiKey.isNotBlank()) &&
        (selected.type != "custom" || baseUrl.isNotBlank())

    val showDiscover =
        lanDiscoverEnabled && (selected.type == "ollama" || selected.type == "lmstudio" || selected.needsBaseUrl)

    AlertDialog(
        onDismissRequest = { if (!connecting) onDismiss() },
        containerColor = InvictusBrand.NavyElevated,
        title = {
            Text("Connect a provider", style = MaterialTheme.typography.titleLarge, color = InvictusBrand.White)
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    CatalogFilterChip(
                        label = "All",
                        selected = !localOnly,
                        onClick = { localOnly = false },
                    )
                    CatalogFilterChip(
                        label = "Local",
                        selected = localOnly,
                        onClick = {
                            localOnly = true
                            if (!selected.isLocal) {
                                val firstLocal = ProviderCatalog.first { it.isLocal }
                                selected = firstLocal
                                baseUrl = firstLocal.defaultBaseUrl
                            }
                        },
                    )
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    visibleCatalog.forEach { entry ->
                        val isSelected = entry.type == selected.type
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(5.dp),
                            modifier = Modifier
                                .clip(RoundedCornerShape(12.dp))
                                .background(
                                    if (isSelected) entry.resolvedBrandColor.copy(alpha = 0.12f)
                                    else Color.Transparent,
                                )
                                .border(
                                    1.dp,
                                    if (isSelected) entry.resolvedBrandColor.copy(alpha = 0.5f)
                                    else InvictusBrand.Hairline,
                                    RoundedCornerShape(12.dp),
                                )
                                .clickable {
                                    selected = entry
                                    baseUrl = entry.defaultBaseUrl
                                }
                                .padding(horizontal = 10.dp, vertical = 8.dp),
                        ) {
                            ProviderMonogram(entry, size = 34)
                            Text(
                                entry.label,
                                style = MaterialTheme.typography.labelSmall,
                                color = if (isSelected) InvictusBrand.White else InvictusBrand.Muted,
                            )
                        }
                    }
                }

                Text(
                    selected.tagline,
                    style = MaterialTheme.typography.bodySmall,
                    color = InvictusBrand.Muted,
                )
                HorizontalDivider(color = InvictusBrand.Hairline)

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(
                            if (lanDiscoverEnabled) InvictusBrand.Accent.copy(alpha = 0.08f)
                            else InvictusBrand.NavySurface,
                        )
                        .border(
                            1.dp,
                            if (lanDiscoverEnabled) InvictusBrand.Accent.copy(alpha = 0.35f)
                            else InvictusBrand.Hairline,
                            RoundedCornerShape(12.dp),
                        )
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(2.dp),
                    ) {
                        Text(
                            "Find on LAN",
                            style = MaterialTheme.typography.titleSmall,
                            color = InvictusBrand.White,
                        )
                        Text(
                            "Scan for Ollama / LM Studio from this PC",
                            style = MaterialTheme.typography.labelSmall,
                            color = InvictusBrand.Muted,
                        )
                    }
                    Switch(
                        checked = lanDiscoverEnabled,
                        onCheckedChange = {
                            if (!lanDiscoverBusy) {
                                performTapHaptic(view)
                                onToggleLanDiscover(it)
                            }
                        },
                        enabled = !lanDiscoverBusy && !connecting,
                        colors = SwitchDefaults.colors(
                            checkedThumbColor = InvictusBrand.OnAccent,
                            checkedTrackColor = InvictusBrand.Accent,
                            uncheckedThumbColor = InvictusBrand.Muted,
                            uncheckedTrackColor = InvictusBrand.Hairline,
                            disabledCheckedThumbColor = InvictusBrand.OnAccent.copy(alpha = 0.7f),
                            disabledCheckedTrackColor = InvictusBrand.Accent.copy(alpha = 0.6f),
                            disabledUncheckedThumbColor = InvictusBrand.Muted.copy(alpha = 0.7f),
                            disabledUncheckedTrackColor = InvictusBrand.Hairline,
                        ),
                    )
                }

                if (showDiscover) {
                    val filtered = discoverResults.filter {
                        selected.type == "custom" || it.type == selected.type ||
                            (selected.type != "ollama" && selected.type != "lmstudio")
                    }
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Text(
                                "Found on your network",
                                style = MaterialTheme.typography.labelMedium,
                                color = InvictusBrand.White,
                            )
                            if (discoverScanning) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(14.dp),
                                    strokeWidth = 2.dp,
                                    color = InvictusBrand.Accent,
                                )
                            }
                        }
                        when {
                            filtered.isNotEmpty() -> filtered.forEach { hit ->
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(InvictusBrand.NavySurface)
                                        .border(1.dp, InvictusBrand.Hairline, RoundedCornerShape(10.dp))
                                        .clickable {
                                            val entry = ProviderCatalog.find { it.type == hit.type }
                                            if (entry != null) selected = entry
                                            baseUrl = hit.baseUrl
                                        }
                                        .padding(horizontal = 12.dp, vertical = 10.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(hit.label, style = MaterialTheme.typography.bodySmall, color = InvictusBrand.White)
                                        Text(hit.baseUrl, style = MaterialTheme.typography.labelSmall, color = InvictusBrand.Muted)
                                    }
                                    Text("Use", style = MaterialTheme.typography.labelSmall, color = InvictusBrand.Accent)
                                }
                            }
                            !discoverScanning -> Text(
                                discoverError
                                    ?: "Nothing found — enter URL manually (VPN / Tailscale may hide LAN hosts).",
                                style = MaterialTheme.typography.labelSmall,
                                color = InvictusBrand.Muted,
                            )
                            else -> Text(
                                "Scanning localhost, then LAN…",
                                style = MaterialTheme.typography.labelSmall,
                                color = InvictusBrand.Muted,
                            )
                        }
                    }
                }

                if (selected.needsKey) {
                    var showApiKey by remember(selected.type) { mutableStateOf(false) }
                    InvictusTextField(
                        value = apiKey,
                        onValueChange = { apiKey = it },
                        label = "API key",
                        placeholder = "Paste your ${selected.label} API key",
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Password,
                            autoCorrect = false,
                        ),
                        visualTransformation = if (showApiKey) VisualTransformation.None else PasswordVisualTransformation(),
                        enabled = !connecting,
                        trailingIcon = {
                            IconButton(onClick = { showApiKey = !showApiKey }) {
                                Icon(
                                    imageVector = if (showApiKey) Icons.Filled.VisibilityOff else Icons.Filled.Visibility,
                                    contentDescription = if (showApiKey) "Hide API key" else "Show API key",
                                    tint = InvictusBrand.TextSecondary,
                                )
                            }
                        },
                    )
                    Text(
                        "Sent once over your private VPN and stored on your PC — never on this phone.",
                        style = MaterialTheme.typography.labelSmall,
                        color = InvictusBrand.Muted,
                    )
                }
                if (selected.needsBaseUrl) {
                    InvictusTextField(
                        value = baseUrl,
                        onValueChange = { baseUrl = it },
                        label = "Server URL",
                        placeholder = selected.defaultBaseUrl.ifBlank { "http://127.0.0.1:8080" },
                        enabled = !connecting,
                    )
                    Text(
                        when (selected.type) {
                            "ollama" ->
                                "Ollama's default API on your PC (port 11434). Only change this if Ollama runs on another port or machine."
                            "lmstudio" ->
                                "LM Studio's local server (port 1234) when \"Start server\" is on in LM Studio."
                            else -> "Address of the local AI server as seen from your PC."
                        },
                        style = MaterialTheme.typography.labelSmall,
                        color = InvictusBrand.Muted,
                    )
                }
                InvictusTextField(
                    value = model,
                    onValueChange = { model = it },
                    label = "Model (optional)",
                    placeholder = selected.modelHint,
                    enabled = !connecting,
                )

                AnimatedVisibility(
                    visible = statusMessage.isNotBlank(),
                    enter = fadeIn() + expandVertically(),
                    exit = fadeOut() + shrinkVertically(),
                ) {
                    Text(
                        statusMessage,
                        style = MaterialTheme.typography.bodySmall,
                        color = if (statusMessage.startsWith("Could not") || statusMessage.contains("failed", true)) {
                            InvictusBrand.Error
                        } else {
                            InvictusBrand.Muted
                        },
                    )
                }
            }
        },
        confirmButton = {
            InvictusPrimaryButton(
                onClick = { onConnect(selected.type, apiKey.trim(), baseUrl.trim(), model.trim()) },
                enabled = canConnect,
            ) {
                if (connecting) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(16.dp),
                        strokeWidth = 2.dp,
                        color = InvictusBrand.OnAccent,
                    )
                    Spacer(Modifier.width(8.dp))
                }
                Text(if (connecting) "Connecting…" else "Connect")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss, enabled = !connecting) {
                Text("Cancel", color = InvictusBrand.Muted)
            }
        },
    )
}

@Composable
fun EditProviderDialog(
    provider: AiProviderInfo,
    saving: Boolean,
    errorMessage: String,
    onSave: (label: String, model: String, baseUrl: String?, apiKey: String?) -> Unit,
    onDismiss: () -> Unit,
) {
    val entry = catalogEntryFor(provider.type)
    var label by remember(provider.id) { mutableStateOf(provider.label) }
    var model by remember(provider.id) { mutableStateOf(provider.model) }
    var baseUrl by remember(provider.id) { mutableStateOf(provider.baseUrl.orEmpty()) }
    var newApiKey by remember(provider.id) { mutableStateOf("") }
    var showNewKey by remember(provider.id) { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = { if (!saving) onDismiss() },
        containerColor = InvictusBrand.NavyElevated,
        title = {
            Text(
                "Edit ${provider.label}",
                style = MaterialTheme.typography.titleLarge,
                color = InvictusBrand.White,
            )
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                InvictusTextField(
                    value = label,
                    onValueChange = { label = it },
                    label = "Label",
                    placeholder = entry.label,
                    enabled = !saving,
                )
                InvictusTextField(
                    value = model,
                    onValueChange = { model = it },
                    label = "Model",
                    placeholder = entry.modelHint,
                    enabled = !saving,
                )
                if (entry.needsBaseUrl) {
                    InvictusTextField(
                        value = baseUrl,
                        onValueChange = { baseUrl = it },
                        label = "Server URL",
                        placeholder = entry.defaultBaseUrl.ifBlank { "http://127.0.0.1:8080" },
                        enabled = !saving,
                    )
                }
                if (entry.needsKey || provider.type == "custom") {
                    InvictusTextField(
                        value = newApiKey,
                        onValueChange = { newApiKey = it },
                        label = "Rotate API key (optional)",
                        placeholder = if (provider.maskedKey.isNotBlank()) "Saved: ${provider.maskedKey}" else "Paste new API key",
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Password,
                            autoCorrect = false,
                        ),
                        visualTransformation = if (showNewKey) VisualTransformation.None else PasswordVisualTransformation(),
                        enabled = !saving,
                        trailingIcon = {
                            IconButton(onClick = { showNewKey = !showNewKey }) {
                                Icon(
                                    imageVector = if (showNewKey) Icons.Filled.VisibilityOff else Icons.Filled.Visibility,
                                    contentDescription = if (showNewKey) "Hide API key" else "Show API key",
                                    tint = InvictusBrand.TextSecondary,
                                )
                            }
                        },
                    )
                    Text(
                        "Leave blank to keep the existing key on your PC.",
                        style = MaterialTheme.typography.labelSmall,
                        color = InvictusBrand.TextTertiary,
                    )
                }
                if (errorMessage.isNotBlank()) {
                    Text(
                        errorMessage,
                        style = MaterialTheme.typography.bodySmall,
                        color = InvictusBrand.Error,
                    )
                }
            }
        },
        confirmButton = {
            InvictusPrimaryButton(
                onClick = {
                    onSave(
                        label.trim().ifBlank { provider.label },
                        model.trim(),
                        if (entry.needsBaseUrl) baseUrl.trim() else null,
                        newApiKey.trim().takeIf { it.isNotBlank() },
                    )
                },
                enabled = !saving && label.isNotBlank(),
            ) {
                if (saving) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(16.dp),
                        strokeWidth = 2.dp,
                        color = InvictusBrand.OnAccent,
                    )
                    Spacer(Modifier.width(8.dp))
                }
                Text(if (saving) "Saving…" else "Save")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss, enabled = !saving) {
                Text("Cancel", color = InvictusBrand.Muted)
            }
        },
    )
}

/**
 * Home quick-switch sheet — pick a provider or toggle Auto without leaving Home.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProviderSwitcherSheet(
    visible: Boolean,
    providers: List<AiProviderInfo>,
    routingMode: String,
    routingBusy: Boolean,
    busyProviderIds: Set<String>,
    onDismiss: () -> Unit,
    onToggleAutoRouting: (Boolean) -> Unit,
    onActivateProvider: (AiProviderInfo) -> Unit,
) {
    if (!visible) return
    val view = LocalView.current
    val sheetState = rememberModalBottomSheetState()
    val sheetContext = LocalContext.current
    val autoOn = routingMode == "auto"

    DisposableEffect(Unit) {
        val window = (sheetContext as? android.app.Activity)?.window
        val previousNavColor = window?.navigationBarColor
        window?.navigationBarColor = InvictusBrand.NavyElevated.toArgb()
        onDispose {
            if (window != null && previousNavColor != null) {
                window.navigationBarColor = previousNavColor
            }
        }
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = InvictusBrand.NavyElevated,
        dragHandle = {
            Box(
                modifier = Modifier
                    .padding(top = 12.dp, bottom = 4.dp)
                    .size(width = 36.dp, height = 4.dp)
                    .clip(RoundedCornerShape(2.dp))
                    .background(InvictusBrand.HairlineStrong),
            )
        },
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(horizontal = 20.dp)
                .padding(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Text(
                "AI provider",
                style = MaterialTheme.typography.titleMedium,
                color = InvictusBrand.White,
                modifier = Modifier.padding(top = 6.dp),
            )
            Text(
                "Switch models without leaving Home. Auto routes each prompt for you.",
                style = MaterialTheme.typography.bodySmall,
                color = InvictusBrand.Muted,
            )

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(
                        if (autoOn) InvictusBrand.Accent.copy(alpha = 0.08f)
                        else InvictusBrand.NavySurface,
                    )
                    .border(
                        1.dp,
                        if (autoOn) InvictusBrand.Accent.copy(alpha = 0.35f) else InvictusBrand.Hairline,
                        RoundedCornerShape(12.dp),
                    )
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(2.dp),
                ) {
                    Text("Auto", style = MaterialTheme.typography.titleSmall, color = InvictusBrand.White)
                    Text(
                        "Route each prompt to a connected AI",
                        style = MaterialTheme.typography.labelSmall,
                        color = InvictusBrand.Muted,
                    )
                }
                Switch(
                    checked = autoOn,
                    onCheckedChange = {
                        if (!routingBusy) {
                            performTapHaptic(view)
                            onToggleAutoRouting(it)
                        }
                    },
                    enabled = !routingBusy,
                    colors = SwitchDefaults.colors(
                        checkedThumbColor = InvictusBrand.White,
                        checkedTrackColor = InvictusBrand.Accent,
                        uncheckedThumbColor = InvictusBrand.Muted,
                        uncheckedTrackColor = InvictusBrand.Hairline,
                        disabledCheckedThumbColor = InvictusBrand.White.copy(alpha = 0.7f),
                        disabledCheckedTrackColor = InvictusBrand.Accent.copy(alpha = 0.6f),
                        disabledUncheckedThumbColor = InvictusBrand.Muted.copy(alpha = 0.7f),
                        disabledUncheckedTrackColor = InvictusBrand.Hairline,
                    ),
                )
            }

            HorizontalDivider(color = InvictusBrand.Hairline)

            if (providers.isEmpty()) {
                Text(
                    "No providers connected yet. Add one in Settings.",
                    style = MaterialTheme.typography.bodySmall,
                    color = InvictusBrand.Muted,
                )
            } else {
                providers.forEach { provider ->
                    val entry = catalogEntryFor(provider.type)
                    val busy = busyProviderIds.contains(provider.id)
                    val highlighted = provider.isActive && !autoOn
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(56.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(
                                if (highlighted) entry.resolvedBrandColor.copy(alpha = 0.08f)
                                else InvictusBrand.NavySurface,
                            )
                            .border(
                                1.dp,
                                if (highlighted) entry.resolvedBrandColor.copy(alpha = 0.45f)
                                else InvictusBrand.Hairline,
                                RoundedCornerShape(12.dp),
                            )
                            .clickable(enabled = !busy) {
                                performTapHaptic(view)
                                onActivateProvider(provider)
                                onDismiss()
                            }
                            .padding(horizontal = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        ProviderMonogram(entry, size = 32)
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                provider.label,
                                style = MaterialTheme.typography.titleSmall,
                                color = InvictusBrand.White,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                provider.model.ifBlank { provider.type },
                                style = MaterialTheme.typography.labelSmall,
                                color = InvictusBrand.Muted,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                        when {
                            busy -> CircularProgressIndicator(
                                modifier = Modifier.size(18.dp),
                                strokeWidth = 2.dp,
                                color = InvictusBrand.Accent,
                            )
                            highlighted -> Text(
                                "In use",
                                style = MaterialTheme.typography.labelSmall,
                                color = InvictusBrand.Success,
                            )
                            autoOn -> Text(
                                "Manual",
                                style = MaterialTheme.typography.labelSmall,
                                color = InvictusBrand.Muted,
                            )
                            else -> Text(
                                "Use",
                                style = MaterialTheme.typography.labelMedium,
                                color = InvictusBrand.Accent,
                            )
                        }
                    }
                }
            }
        }
    }
}
