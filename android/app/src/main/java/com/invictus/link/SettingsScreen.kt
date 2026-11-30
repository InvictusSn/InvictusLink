package com.invictus.link

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.BugReport
import androidx.compose.material.icons.outlined.Build
import androidx.compose.material.icons.outlined.Info
import androidx.compose.material.icons.outlined.Psychology
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private enum class SettingsCategory(val title: String) {
    Providers("AI Providers & Routing"),
    Identity("Assistant Identity"),
    UpdatesAbout("App Updates & About"),
    DeveloperHost("Developer & Host Tools"),
}

private enum class IdentityTab(val label: String) {
    Instructions("Standing Instructions"),
    Memory("Durable Memory"),
}

@Composable
fun SettingsScreen(
    paletteId: InvictusPaletteId = InvictusPaletteId.Meridian,
    themeMode: InvictusThemeMode = InvictusThemeMode.Dark,
    onPaletteChange: (InvictusPaletteId) -> Unit = {},
    onThemeModeChange: (InvictusThemeMode) -> Unit = {},
    versionName: String,
    updateStatus: String,
    updateAvailable: Boolean,
    checkingUpdate: Boolean,
    installingUpdate: Boolean,
    buildingUpdate: Boolean,
    backingUp: Boolean,
    buildStatus: String,
    onCheckUpdate: () -> Unit,
    onInstallUpdate: () -> Unit,
    onPublishUpdate: () -> Unit,
    onArchiveVersion: () -> Unit,
    providers: List<AiProviderInfo>,
    pinnedProviderIds: Set<String>,
    loadingProviders: Boolean,
    busyProviderIds: Set<String>,
    testingProviderIds: Set<String> = emptySet(),
    providerHealth: Map<String, ProviderTestResult> = emptyMap(),
    routingMode: String,
    routingBusy: Boolean,
    onToggleAutoRouting: (Boolean) -> Unit,
    lanDiscoverEnabled: Boolean,
    lanDiscoverBusy: Boolean,
    onToggleLanDiscover: (Boolean) -> Unit,
    isPaired: Boolean,
    onActivateProvider: (AiProviderInfo) -> Unit,
    onTestProvider: (AiProviderInfo) -> Unit = {},
    onEditProvider: (AiProviderInfo) -> Unit = {},
    onDeleteProvider: (AiProviderInfo) -> Unit,
    onTogglePinProvider: (AiProviderInfo) -> Unit,
    onRefreshProviders: () -> Unit,
    onAddProviderRequest: () -> Unit,
    rules: List<LinkRule>,
    loadingRules: Boolean,
    busyRuleIds: Set<String>,
    addingRule: Boolean,
    onRefreshRules: () -> Unit,
    onAddRule: (scope: String, targetId: String?, title: String, text: String, vaultNotes: List<String>) -> Unit,
    onToggleRule: (LinkRule, Boolean) -> Unit,
    onDeleteRule: (LinkRule) -> Unit,
    memoryEntries: List<AssistantMemoryEntry>,
    loadingMemory: Boolean,
    addingMemory: Boolean,
    activeProviderType: String?,
    onRefreshMemory: () -> Unit,
    onAddMemory: (providerKey: String, text: String) -> Unit,
    onDeleteMemory: (AssistantMemoryEntry) -> Unit,
    onClearMemory: (providerKey: String) -> Unit,
    projects: List<ProjectInfo>,
    crashLog: String?,
    sendingCrashLog: Boolean,
    onSendCrashLog: () -> Unit,
    onClearCrashLog: () -> Unit,
) {
    var activeCategory by remember { mutableStateOf<SettingsCategory?>(null) }
    var identityTab by remember { mutableStateOf(IdentityTab.Instructions) }
    val view = LocalView.current

    BackHandler(enabled = activeCategory != null) {
        activeCategory = null
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .invictusScreenPadding(),
        verticalArrangement = Arrangement.spacedBy(InvictusDimens.itemGap),
    ) {
        if (activeCategory == null) {
            InvictusSectionHeader(
                title = "Settings",
                subtitle = "Appearance, providers, identity, and host tools",
            )

            // Category 1: Appearance (inline selector)
            AppearanceSettingsCard(
                paletteId = paletteId,
                themeMode = themeMode,
                onPaletteChange = onPaletteChange,
                onThemeModeChange = onThemeModeChange,
            )

            val activeProvider = providers.firstOrNull { it.isActive }
            val providersSummary = buildString {
                append("${providers.size} connected")
                if (routingMode == "auto") {
                    append(" · Smart Auto")
                } else if (activeProvider != null) {
                    append(" · ${activeProvider.label}")
                }
            }
            val enabledRulesCount = rules.count { it.enabled }
            val identitySummary =
                "$enabledRulesCount active rule${if (enabledRulesCount == 1) "" else "s"} · ${memoryEntries.size} memor${if (memoryEntries.size == 1) "y" else "ies"}"
            val updatesSummary =
                if (updateAvailable) "v$versionName · Update available" else "v$versionName · Check for updates"
            val crashCount = remember(crashLog) { if (crashLog == null) 0 else countCrashes(crashLog) }
            val devSummary = if (crashCount > 0) {
                "Remote APK Build · $crashCount crash report${if (crashCount == 1) "" else "s"}"
            } else {
                "Remote APK Build, Archive, Crash Diagnostics"
            }

            // Categories 2..5: Drill-down rows
            InvictusCard {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    SettingsCategoryRow(
                        icon = Icons.Outlined.AutoAwesome,
                        title = SettingsCategory.Providers.title,
                        subtitle = providersSummary,
                        onClick = {
                            performTapHaptic(view)
                            activeCategory = SettingsCategory.Providers
                        },
                    )
                    HorizontalDivider(color = InvictusBrand.Hairline)
                    SettingsCategoryRow(
                        icon = Icons.Outlined.Psychology,
                        title = SettingsCategory.Identity.title,
                        subtitle = identitySummary,
                        onClick = {
                            performTapHaptic(view)
                            activeCategory = SettingsCategory.Identity
                        },
                    )
                    HorizontalDivider(color = InvictusBrand.Hairline)
                    SettingsCategoryRow(
                        icon = Icons.Outlined.Info,
                        title = SettingsCategory.UpdatesAbout.title,
                        subtitle = updatesSummary,
                        badge = if (updateAvailable) "New" else null,
                        badgeTone = StatusTone.Active,
                        onClick = {
                            performTapHaptic(view)
                            activeCategory = SettingsCategory.UpdatesAbout
                        },
                    )
                    HorizontalDivider(color = InvictusBrand.Hairline)
                    SettingsCategoryRow(
                        icon = Icons.Outlined.Build,
                        title = SettingsCategory.DeveloperHost.title,
                        subtitle = devSummary,
                        badge = if (crashCount > 0) "$crashCount" else null,
                        badgeTone = StatusTone.Error,
                        onClick = {
                            performTapHaptic(view)
                            activeCategory = SettingsCategory.DeveloperHost
                        },
                    )
                }
            }
        } else {
            // Subscreen Back Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                IconButton(
                    onClick = {
                        performTapHaptic(view)
                        activeCategory = null
                    },
                    modifier = Modifier.size(48.dp),
                ) {
                    Icon(
                        Icons.AutoMirrored.Filled.ArrowBack,
                        contentDescription = "Back to Settings",
                        tint = InvictusBrand.White,
                    )
                }
                Text(
                    text = activeCategory!!.title,
                    style = MaterialTheme.typography.titleLarge,
                    color = InvictusBrand.White,
                )
            }

            when (activeCategory!!) {
                SettingsCategory.Providers -> {
                    AiProvidersSection(
                        providers = providers,
                        pinnedProviderIds = pinnedProviderIds,
                        loading = loadingProviders,
                        busyProviderIds = busyProviderIds,
                        testingProviderIds = testingProviderIds,
                        providerHealth = providerHealth,
                        routingMode = routingMode,
                        routingBusy = routingBusy,
                        onToggleAutoRouting = onToggleAutoRouting,
                        lanDiscoverEnabled = lanDiscoverEnabled,
                        lanDiscoverBusy = lanDiscoverBusy,
                        onToggleLanDiscover = onToggleLanDiscover,
                        onActivate = onActivateProvider,
                        onTest = onTestProvider,
                        onEdit = onEditProvider,
                        onDelete = onDeleteProvider,
                        onTogglePin = onTogglePinProvider,
                        onAddProvider = onAddProviderRequest,
                        onRefresh = onRefreshProviders,
                        isPaired = isPaired,
                    )
                }

                SettingsCategory.Identity -> {
                    // Tabbed Assistant Identity (Standing Instructions | Durable Memory)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(InvictusBrand.NavySurface)
                            .border(1.dp, InvictusBrand.Hairline, RoundedCornerShape(12.dp))
                            .padding(4.dp),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        IdentityTab.entries.forEach { tab ->
                            val selected = identityTab == tab
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .height(44.dp)
                                    .clip(RoundedCornerShape(9.dp))
                                    .background(if (selected) InvictusBrand.Accent else Color.Transparent)
                                    .clickable {
                                        performTapHaptic(view)
                                        identityTab = tab
                                    },
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(
                                    text = tab.label,
                                    style = MaterialTheme.typography.labelMedium.copy(
                                        fontWeight = FontWeight.SemiBold,
                                    ),
                                    color = if (selected) InvictusBrand.OnAccent else InvictusBrand.TextSecondary,
                                    maxLines = 1,
                                )
                            }
                        }
                    }

                    if (identityTab == IdentityTab.Instructions) {
                        RulesSection(
                            rules = rules,
                            loading = loadingRules,
                            busyRuleIds = busyRuleIds,
                            isPaired = isPaired,
                            projects = projects,
                            onRefresh = onRefreshRules,
                            onAddRule = onAddRule,
                            addingRule = addingRule,
                            onToggleRule = onToggleRule,
                            onDeleteRule = onDeleteRule,
                        )
                    } else {
                        MemorySection(
                            entries = memoryEntries,
                            loading = loadingMemory,
                            isPaired = isPaired,
                            activeProviderType = activeProviderType,
                            adding = addingMemory,
                            onRefresh = onRefreshMemory,
                            onAdd = onAddMemory,
                            onDelete = onDeleteMemory,
                            onClear = onClearMemory,
                        )
                    }
                }

                SettingsCategory.UpdatesAbout -> {
                    SettingsSection(title = "About & updates") {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(14.dp),
                        ) {
                            Image(
                                painter = painterResource(R.drawable.invictus_launcher),
                                contentDescription = null,
                                modifier = Modifier
                                    .size(46.dp)
                                    .clip(RoundedCornerShape(12.dp)),
                                contentScale = ContentScale.Crop,
                            )
                            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                Text(
                                    "Invictus Link",
                                    style = MaterialTheme.typography.titleMedium,
                                    color = InvictusBrand.White,
                                )
                                Text(
                                    "Version $versionName",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = InvictusBrand.Muted,
                                )
                            }
                        }
                        HorizontalDivider(color = InvictusBrand.Hairline)
                        Text(updateStatus, style = MaterialTheme.typography.bodySmall, color = InvictusBrand.Muted)
                        InvictusPrimaryButton(
                            onClick = onCheckUpdate,
                            enabled = !checkingUpdate,
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text(if (checkingUpdate) "Checking…" else "Check for update")
                        }
                        if (updateAvailable) {
                            Text(
                                "Opens the Android installer — tap Install on that screen, then reopen the app.",
                                style = MaterialTheme.typography.bodySmall,
                                color = InvictusBrand.Muted,
                            )
                            InvictusSecondaryButton(
                                onClick = onInstallUpdate,
                                enabled = !installingUpdate,
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text(if (installingUpdate) "Installing…" else "Install update")
                            }
                        }
                    }
                }

                SettingsCategory.DeveloperHost -> {
                    SettingsSection(title = "Customize & publish") {
                        Text(
                            "Build a new APK on your PC and publish it for everyone on your network.",
                            style = MaterialTheme.typography.bodySmall,
                            color = InvictusBrand.Muted,
                        )
                        InvictusPrimaryButton(
                            onClick = onPublishUpdate,
                            enabled = !buildingUpdate,
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text(if (buildingUpdate) "Publishing…" else "Publish update")
                        }
                        if (buildStatus.isNotBlank()) {
                            Text(buildStatus, style = MaterialTheme.typography.bodySmall, color = InvictusBrand.Muted)
                        }
                        InvictusSecondaryButton(
                            onClick = onArchiveVersion,
                            enabled = !backingUp,
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text(if (backingUp) "Archiving…" else "Archive current version")
                        }
                        Text(
                            "Saves the current APK and update manifest on your PC before you publish changes.",
                            style = MaterialTheme.typography.bodySmall,
                            color = InvictusBrand.Muted,
                        )
                    }
                    SettingsSection(title = "Diagnostics") {
                        if (crashLog == null) {
                            Text(
                                "No crashes recorded. If the app ever crashes, a report is saved here automatically.",
                                style = MaterialTheme.typography.bodySmall,
                                color = InvictusBrand.Muted,
                            )
                        } else {
                            val crashCount = remember(crashLog) { countCrashes(crashLog) }
                            val latestStamp = remember(crashLog) { latestCrashTimestamp(crashLog) }
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                Icon(
                                    Icons.Outlined.BugReport,
                                    contentDescription = null,
                                    tint = InvictusBrand.Error,
                                    modifier = Modifier.size(20.dp),
                                )
                                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                    Text(
                                        if (crashCount == 1) "1 crash recorded" else "$crashCount crashes recorded",
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = InvictusBrand.White,
                                    )
                                    if (latestStamp != null) {
                                        Text(
                                            "Latest: $latestStamp",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = InvictusBrand.Muted,
                                        )
                                    }
                                }
                            }
                            var showCrashDetails by remember { mutableStateOf(false) }
                            TextButton(onClick = { showCrashDetails = !showCrashDetails }) {
                                Text(
                                    if (showCrashDetails) "Hide details" else "View details",
                                    color = InvictusBrand.Accent,
                                )
                            }
                            if (showCrashDetails) {
                                Text(
                                    crashLog.take(4000),
                                    style = MaterialTheme.typography.bodySmall.copy(
                                        fontFamily = FontFamily.Monospace,
                                        fontSize = 10.sp,
                                    ),
                                    color = InvictusBrand.Muted,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .heightIn(max = 260.dp)
                                        .verticalScroll(rememberScrollState()),
                                )
                            }
                            InvictusPrimaryButton(
                                onClick = onSendCrashLog,
                                enabled = !sendingCrashLog && isPaired,
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text(if (sendingCrashLog) "Sending…" else "Send crash log to PC")
                            }
                            if (!isPaired) {
                                Text(
                                    "Pair with your PC to send the crash log through the bridge.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = InvictusBrand.Muted,
                                )
                            }
                            InvictusSecondaryButton(
                                onClick = onClearCrashLog,
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text("Clear crash log")
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SettingsCategoryRow(
    icon: ImageVector,
    title: String,
    subtitle: String,
    badge: String? = null,
    badgeTone: StatusTone = StatusTone.Active,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 56.dp)
            .clip(RoundedCornerShape(10.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 4.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Box(
            modifier = Modifier
                .size(36.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(InvictusBrand.Elevated),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = InvictusBrand.Accent,
                modifier = Modifier.size(18.dp),
            )
        }
        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleSmall,
                color = InvictusBrand.White,
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = InvictusBrand.Muted,
            )
        }
        if (!badge.isNullOrBlank()) {
            InvictusStatusChip(label = badge, tone = badgeTone, showDot = false)
        }
        Icon(
            imageVector = Icons.AutoMirrored.Filled.KeyboardArrowRight,
            contentDescription = null,
            tint = InvictusBrand.TextTertiary,
            modifier = Modifier.size(20.dp),
        )
    }
}

@Composable
private fun AppearanceSettingsCard(
    paletteId: InvictusPaletteId,
    themeMode: InvictusThemeMode,
    onPaletteChange: (InvictusPaletteId) -> Unit,
    onThemeModeChange: (InvictusThemeMode) -> Unit,
) {
    val view = LocalView.current
    InvictusCard {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text("Appearance", style = MaterialTheme.typography.titleSmall, color = InvictusBrand.White)
                Text(
                    "Choose a color palette and explicit Dark or Light mode",
                    style = MaterialTheme.typography.labelSmall,
                    color = InvictusBrand.Muted,
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                InvictusPaletteId.entries.forEach { option ->
                    val selected = paletteId == option
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(
                                if (selected) InvictusBrand.Accent.copy(alpha = if (InvictusBrand.IsDark) 0.18f else 0.12f)
                                else InvictusBrand.Elevated,
                            )
                            .border(
                                width = if (selected) 1.5.dp else 1.dp,
                                color = if (selected) InvictusBrand.Accent else InvictusBrand.BorderSubtle,
                                shape = RoundedCornerShape(10.dp),
                            )
                            .clickable {
                                performTapHaptic(view)
                                onPaletteChange(option)
                            },
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(
                            text = option.shortName,
                            style = MaterialTheme.typography.labelMedium.copy(
                                fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium,
                            ),
                            color = if (selected) InvictusBrand.Accent else InvictusBrand.TextPrimary,
                            maxLines = 1,
                        )
                    }
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                InvictusThemeMode.entries.forEach { option ->
                    val selected = themeMode == option
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(
                                if (selected) InvictusBrand.Accent else InvictusBrand.Elevated,
                            )
                            .border(
                                width = 1.dp,
                                color = if (selected) Color.Transparent else InvictusBrand.BorderSubtle,
                                shape = RoundedCornerShape(10.dp),
                            )
                            .clickable {
                                performTapHaptic(view)
                                onThemeModeChange(option)
                            },
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(
                            text = "${option.displayName} Mode",
                            style = MaterialTheme.typography.labelMedium.copy(
                                fontWeight = FontWeight.SemiBold,
                            ),
                            color = if (selected) InvictusBrand.OnAccent else InvictusBrand.TextPrimary,
                            maxLines = 1,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun SettingsSection(title: String, content: @Composable () -> Unit) {
    InvictusCard {
        Text(title, style = MaterialTheme.typography.titleSmall, color = InvictusBrand.White)
        content()
    }
}
