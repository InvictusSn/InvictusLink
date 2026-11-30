package com.invictus.link

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.RadioButtonUnchecked
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material.icons.automirrored.outlined.MenuBook
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.FolderOpen
import androidx.compose.material.icons.outlined.GraphicEq
import androidx.compose.material.icons.outlined.Share
import androidx.compose.material.icons.rounded.ArrowUpward
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.Image
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import android.graphics.Bitmap
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import android.app.Activity
import android.content.res.Configuration
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private fun formatElapsed(totalSec: Int): String {
    val m = totalSec / 60
    val s = totalSec % 60
    return if (m > 0) "${m}m ${s}s" else "${s}s"
}

/** Voice hint: local AIs vs cloud vs Auto — Train D. */
private fun voiceModeHint(routingMode: String, providerType: String?): String {
    if (routingMode == "auto") return "Voice · auto"
    return when (providerType) {
        "ollama", "lmstudio", "custom" -> "Voice · local"
        else -> "Voice · cloud"
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(
    prompt: String,
    onPromptChange: (String) -> Unit,
    sending: Boolean,
    status: String,
    result: String,
    elapsedSec: Int,
    connectionOk: Boolean,
    projects: List<ProjectInfo>,
    selectedProjectId: String?,
    onProjectSelected: (String) -> Unit,
    onNewSession: () -> Unit,
    onRenameSession: (String, String) -> Unit,
    onDeleteSession: (String) -> Unit,
    history: List<PromptExchange>,
    onResend: (PromptExchange) -> Unit,
    onClearHistory: () -> Unit,
    onSend: () -> Unit,
    onStop: () -> Unit,
    onConnectFirst: () -> Unit,
    activeProviderLabel: String?,
    routingMode: String = "manual",
    routingNote: String? = null,
    grokCostUsd: Double? = null,
    showGrokCost: Boolean = false,
    attachments: List<PendingAttachment>,
    onAttachmentsChange: (List<PendingAttachment>) -> Unit,
    onAttachmentError: (String) -> Unit,
    templates: List<PromptTemplate>,
    onUseTemplate: (PromptTemplate) -> Unit,
    onSaveTemplate: (String, String) -> Unit,
    onDeleteTemplate: (PromptTemplate) -> Unit,
    sessionName: String,
    exportExchanges: List<PromptExchange>,
    exporting: Boolean,
    onExportToPc: (List<PromptExchange>) -> Unit,
    onExportShare: (List<PromptExchange>) -> Unit,
    promptQueue: List<QueuedPrompt> = emptyList(),
    onRemoveQueued: (String) -> Unit = {},
    onDictate: () -> Unit = {},
    dictating: Boolean = false,
    voiceMode: Boolean = false,
    onToggleVoiceMode: () -> Unit = {},
    activeProviderType: String? = null,
    generatedImageUrl: String? = null,
    onOpenGeneratedImage: () -> Unit = {},
    onDismissGeneratedImage: () -> Unit = {},
    fullscreenImageBitmap: Bitmap? = null,
    providers: List<AiProviderInfo> = emptyList(),
    routingBusy: Boolean = false,
    busyProviderIds: Set<String> = emptySet(),
    onToggleAutoRouting: (Boolean) -> Unit = {},
    onActivateProvider: (AiProviderInfo) -> Unit = {},
    pendingApprovalsCount: Int = 0,
    activePrompt: String? = null,
    onOpenApprovals: () -> Unit = {},
) {
    var showAttachmentSheet by remember { mutableStateOf(false) }
    var showTemplateSheet by remember { mutableStateOf(false) }
    var showProviderSwitcher by remember { mutableStateOf(false) }
    var showCreateTemplateDialog by remember { mutableStateOf(false) }
    var createTemplateInitialText by remember { mutableStateOf("") }
    var pendingDeleteTemplate by remember { mutableStateOf<PromptTemplate?>(null) }
    var pendingVariableTemplate by remember { mutableStateOf<PromptTemplate?>(null) }
    var showExportDialog by remember { mutableStateOf(false) }
    var showSessionSheet by remember { mutableStateOf(false) }
    var pendingDeleteSession by remember { mutableStateOf<ProjectInfo?>(null) }
    var pendingRenameSession by remember { mutableStateOf<ProjectInfo?>(null) }
    var showOverflowMenu by remember { mutableStateOf(false) }
    var showClearHistoryConfirm by remember { mutableStateOf(false) }
    val clipboard = LocalClipboardManager.current
    val view = LocalView.current
    val chatListState = rememberLazyListState()
    val streamingLive = sending && result.isNotBlank()
    val responseText = when {
        streamingLive -> result
        sending -> {
            val base = status.ifBlank { "Thinking" }
            "$base… ${formatElapsed(elapsedSec)}"
        }
        result.isNotBlank() -> result
        status.isNotBlank() && status != "Done" -> status
        else -> ""
    }
    // Plain status strings (elapsed timers, errors) shouldn't go through markdown.
    val renderAsMarkdown = streamingLive || (!sending && result.isNotBlank())
    val showStandaloneResult = !sending &&
        responseText.isNotBlank() &&
        history.lastOrNull()?.response?.trim() != responseText.trim()

    LaunchedEffect(history.size, sending, showStandaloneResult) {
        val total = history.size + (if (sending || showStandaloneResult) 1 else 0)
        if (total > 0) {
            chatListState.animateScrollToItem(total - 1)
        }
    }

    AttachmentPickerSheet(
        visible = showAttachmentSheet,
        remainingSlots = (10 - attachments.size).coerceAtLeast(1),
        onDismiss = { showAttachmentSheet = false },
        onPicked = { picked ->
            val combined = attachments + picked
            if (combined.size > 10) {
                onAttachmentError("Up to 10 attachments per prompt")
                onAttachmentsChange(combined.take(10))
            } else {
                onAttachmentsChange(combined)
            }
        },
        onError = onAttachmentError,
        onOpenTemplates = { showTemplateSheet = true },
        activeProviderLabel = activeProviderLabel,
    )

    TemplateLibrarySheet(
        visible = showTemplateSheet,
        templates = templates,
        currentPrompt = prompt,
        onDismiss = { showTemplateSheet = false },
        onUseTemplate = { template ->
            if (templateVariables(template.text).isEmpty()) {
                onPromptChange(template.text)
            } else {
                pendingVariableTemplate = template
            }
            onUseTemplate(template)
        },
        onAddTemplate = {
            createTemplateInitialText = ""
            showCreateTemplateDialog = true
        },
        onSaveCurrentAsTemplate = {
            createTemplateInitialText = prompt
            showCreateTemplateDialog = true
        },
        onRequestDelete = { template ->
            pendingDeleteTemplate = template
        },
    )

    ProviderSwitcherSheet(
        visible = showProviderSwitcher,
        providers = providers,
        routingMode = routingMode,
        routingBusy = routingBusy,
        busyProviderIds = busyProviderIds,
        onDismiss = { showProviderSwitcher = false },
        onToggleAutoRouting = onToggleAutoRouting,
        onActivateProvider = onActivateProvider,
    )

    if (showCreateTemplateDialog) {
        CreateTemplateDialog(
            initialText = createTemplateInitialText,
            onDismiss = { showCreateTemplateDialog = false },
            onSave = { title, text ->
                showCreateTemplateDialog = false
                onSaveTemplate(title, text)
            },
        )
    }

    pendingDeleteTemplate?.let { template ->
        AlertDialog(
            onDismissRequest = { pendingDeleteTemplate = null },
            containerColor = InvictusBrand.NavyElevated,
            title = {
                Text(
                    "Delete template?",
                    style = MaterialTheme.typography.titleMedium,
                    color = InvictusBrand.White,
                )
            },
            text = {
                Text(
                    "\"${template.title}\" will be removed from your library.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = InvictusBrand.Muted,
                )
            },
            confirmButton = {
                TextButton(onClick = {
                    pendingDeleteTemplate = null
                    onDeleteTemplate(template)
                }) {
                    Text("Delete", color = InvictusBrand.Error)
                }
            },
            dismissButton = {
                TextButton(onClick = { pendingDeleteTemplate = null }) {
                    Text("Cancel", color = InvictusBrand.Muted)
                }
            },
        )
    }

    pendingVariableTemplate?.let { template ->
        TemplateVariablesDialog(
            template = template,
            onDismiss = { pendingVariableTemplate = null },
            onInsert = { filled ->
                onPromptChange(filled)
                pendingVariableTemplate = null
            },
        )
    }

    ExportConversationDialog(
        visible = showExportDialog,
        exchanges = exportExchanges,
        sessionName = sessionName,
        exporting = exporting,
        onDismiss = { showExportDialog = false },
        onSaveToPc = { selected ->
            onExportToPc(selected)
            showExportDialog = false
        },
        onShare = { selected ->
            onExportShare(selected)
            showExportDialog = false
        },
    )

    pendingDeleteSession?.let { session ->
        AlertDialog(
            onDismissRequest = { pendingDeleteSession = null },
            containerColor = InvictusBrand.NavyElevated,
            title = {
                Text("Delete session?", style = MaterialTheme.typography.titleMedium, color = InvictusBrand.White)
            },
            text = {
                Text(
                    "\"${session.name}\" and its files on your PC will be removed.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = InvictusBrand.Muted,
                )
            },
            confirmButton = {
                TextButton(onClick = {
                    pendingDeleteSession = null
                    showSessionSheet = false
                    onDeleteSession(session.id)
                }) {
                    Text("Delete", color = InvictusBrand.Error)
                }
            },
            dismissButton = {
                TextButton(onClick = { pendingDeleteSession = null }) {
                    Text("Cancel", color = InvictusBrand.Muted)
                }
            },
        )
    }

    pendingRenameSession?.let { session ->
        RenameSessionDialog(
            initialName = session.name,
            onDismiss = { pendingRenameSession = null },
            onSave = { newName ->
                pendingRenameSession = null
                onRenameSession(session.id, newName)
            },
        )
    }

    if (showSessionSheet) {
        SessionManagerSheet(
            projects = projects,
            selectedProjectId = selectedProjectId,
            onDismiss = { showSessionSheet = false },
            onProjectSelected = { projectId ->
                showSessionSheet = false
                onProjectSelected(projectId)
            },
            onNewSession = {
                showSessionSheet = false
                onNewSession()
            },
            onRequestRename = { project ->
                showSessionSheet = false
                pendingRenameSession = project
            },
            onRequestDelete = { project ->
                showSessionSheet = false
                pendingDeleteSession = project
            },
        )
    }

    if (showClearHistoryConfirm) {
        AlertDialog(
            onDismissRequest = { showClearHistoryConfirm = false },
            containerColor = InvictusBrand.NavyElevated,
            title = {
                Text(
                    "Clear conversation history?",
                    style = MaterialTheme.typography.titleMedium,
                    color = InvictusBrand.White,
                )
            },
            text = {
                Text(
                    "This removes ${history.size} turn${if (history.size == 1) "" else "s"} from \"$sessionName\" on this phone. Files on your PC are kept.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = InvictusBrand.Muted,
                )
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        showClearHistoryConfirm = false
                        onClearHistory()
                    },
                ) {
                    Text("Clear", color = InvictusBrand.Error)
                }
            },
            dismissButton = {
                TextButton(onClick = { showClearHistoryConfirm = false }) {
                    Text("Cancel", color = InvictusBrand.Muted)
                }
            },
        )
    }

    val configuration = LocalConfiguration.current
    val isCompactHeight = configuration.orientation == Configuration.ORIENTATION_LANDSCAPE ||
        configuration.screenHeightDp < 480

    val providerPillLabel = when {
        !connectionOk -> "Disconnected"
        routingMode == "auto" && !routingNote.isNullOrBlank() -> "Auto · $routingNote"
        routingMode == "auto" -> "Auto"
        !activeProviderLabel.isNullOrBlank() -> activeProviderLabel
        else -> "Connected"
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding(),
    ) {
        // Single-row ~52dp Smart Top Bar (Session pill + Live Connection/Provider pill + Overflow menu)
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 52.dp)
                .padding(start = 12.dp, end = 4.dp, top = 4.dp, bottom = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            if (connectionOk) {
                SessionSelector(
                    modifier = Modifier.widthIn(max = 156.dp),
                    projects = projects,
                    selectedProjectId = selectedProjectId,
                    enabled = !sending,
                    onClick = { showSessionSheet = true },
                )
            }

            // Merged Live Connection + Provider Pill — gets all remaining space up to the overflow button
            Box(
                modifier = Modifier.weight(1f),
                contentAlignment = Alignment.CenterStart,
            ) {
                Row(
                    modifier = Modifier
                        .heightIn(min = 38.dp)
                        .clip(RoundedCornerShape(999.dp))
                        .background(InvictusBrand.Surface)
                        .border(
                            1.dp,
                            if (connectionOk) InvictusBrand.BorderSubtle else InvictusBrand.Warning.copy(alpha = 0.45f),
                            RoundedCornerShape(999.dp),
                        )
                        .clickable {
                            performTapHaptic(view)
                            if (connectionOk) {
                                showProviderSwitcher = true
                            } else {
                                onConnectFirst()
                            }
                        }
                        .padding(horizontal = 11.dp, vertical = 7.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(8.dp)
                            .clip(CircleShape)
                            .background(if (connectionOk) InvictusBrand.Success else InvictusBrand.Warning),
                    )
                    Text(
                        text = providerPillLabel,
                        style = MaterialTheme.typography.labelMedium,
                        color = InvictusBrand.TextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f, fill = false),
                    )
                    if (connectionOk) {
                        Icon(
                            imageVector = Icons.Default.KeyboardArrowDown,
                            contentDescription = null,
                            tint = InvictusBrand.TextSecondary,
                            modifier = Modifier.size(16.dp),
                        )
                    }
                }
            }

            Box {
                IconButton(
                    onClick = {
                        performTapHaptic(view)
                        showOverflowMenu = true
                    },
                    modifier = Modifier.size(48.dp),
                ) {
                    Icon(
                        imageVector = Icons.Default.MoreVert,
                        contentDescription = "Conversation options",
                        tint = InvictusBrand.TextSecondary,
                        modifier = Modifier.size(21.dp),
                    )
                }
                DropdownMenu(
                    expanded = showOverflowMenu,
                    onDismissRequest = { showOverflowMenu = false },
                    modifier = Modifier.background(InvictusBrand.Elevated),
                ) {
                    DropdownMenuItem(
                        enabled = false,
                        onClick = {},
                        text = {
                            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                Text(
                                    text = sessionName,
                                    style = MaterialTheme.typography.labelLarge,
                                    color = InvictusBrand.TextPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                Text(
                                    text = "${history.size} turn${if (history.size == 1) "" else "s"} · ${if (connectionOk) "Connected" else "Disconnected"}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = InvictusBrand.TextSecondary,
                                )
                            }
                        },
                    )
                    HorizontalDivider(color = InvictusBrand.BorderSubtle)
                    if (exportExchanges.isNotEmpty()) {
                        DropdownMenuItem(
                            text = {
                                Text(
                                    "Export conversation…",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = InvictusBrand.TextPrimary,
                                )
                            },
                            leadingIcon = {
                                Icon(
                                    Icons.Outlined.Share,
                                    contentDescription = null,
                                    tint = InvictusBrand.TextSecondary,
                                    modifier = Modifier.size(18.dp),
                                )
                            },
                            onClick = {
                                showOverflowMenu = false
                                showExportDialog = true
                            },
                        )
                    }
                    DropdownMenuItem(
                        text = {
                            Text(
                                "Prompt library",
                                style = MaterialTheme.typography.bodyMedium,
                                color = InvictusBrand.TextPrimary,
                            )
                        },
                        leadingIcon = {
                            Icon(
                                Icons.AutoMirrored.Outlined.MenuBook,
                                contentDescription = null,
                                tint = InvictusBrand.TextSecondary,
                                modifier = Modifier.size(18.dp),
                            )
                        },
                        onClick = {
                            showOverflowMenu = false
                            showTemplateSheet = true
                        },
                    )
                    if (history.isNotEmpty()) {
                        DropdownMenuItem(
                            text = {
                                Text(
                                    "Clear history…",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = InvictusBrand.Error,
                                )
                            },
                            leadingIcon = {
                                Icon(
                                    Icons.Outlined.DeleteOutline,
                                    contentDescription = null,
                                    tint = InvictusBrand.Error,
                                    modifier = Modifier.size(18.dp),
                                )
                            },
                            onClick = {
                                showOverflowMenu = false
                                showClearHistoryConfirm = true
                            },
                        )
                    }
                }
            }
        }

        if (!connectionOk) {
            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                contentAlignment = Alignment.Center,
            ) {
                EmptyStateCard(
                    title = "Connect to your PC",
                    message = "Turn on WireGuard, then open Link to pair with your PC bridge.",
                    actionLabel = "Go to Link",
                    onAction = onConnectFirst,
                )
            }
        } else {
            if (pendingApprovalsCount > 0) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 4.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(InvictusBrand.Warning.copy(alpha = if (InvictusBrand.IsDark) 0.14f else 0.10f))
                        .border(1.dp, InvictusBrand.Warning.copy(alpha = 0.36f), RoundedCornerShape(12.dp))
                        .clickable {
                            performTapHaptic(view)
                            onOpenApprovals()
                        }
                        .padding(horizontal = 14.dp, vertical = 8.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = if (pendingApprovalsCount == 1) {
                            "1 task awaiting approval"
                        } else {
                            "$pendingApprovalsCount tasks awaiting approval"
                        },
                        style = MaterialTheme.typography.labelLarge,
                        color = InvictusBrand.Warning,
                        modifier = Modifier.weight(1f),
                    )
                    Text(
                        text = "Review →",
                        style = MaterialTheme.typography.labelLarge,
                        color = InvictusBrand.Warning,
                    )
                }
            }

            // Full-bleed Pure Canvas chat area
            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth(),
            ) {
                if (history.isEmpty() && !sending && responseText.isBlank()) {
                    // Empty state directly on the open canvas with the Invictus IV-Orbit emblem
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(horizontal = 24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center,
                    ) {
                        Box(
                            modifier = Modifier
                                .size(if (isCompactHeight) 48.dp else 64.dp)
                                .clip(RoundedCornerShape(if (isCompactHeight) 14.dp else 18.dp))
                                .background(
                                    InvictusBrand.Accent.copy(
                                        alpha = if (InvictusBrand.IsDark) 0.12f else 0.09f,
                                    ),
                                )
                                .border(
                                    1.dp,
                                    InvictusBrand.Accent.copy(alpha = 0.24f),
                                    RoundedCornerShape(if (isCompactHeight) 14.dp else 18.dp),
                                ),
                            contentAlignment = Alignment.Center,
                        ) {
                            Image(
                                painter = painterResource(R.drawable.invictus_watermark),
                                contentDescription = "Invictus Link",
                                colorFilter = ColorFilter.tint(InvictusBrand.Accent),
                                contentScale = ContentScale.Fit,
                                modifier = Modifier.size(if (isCompactHeight) 32.dp else 46.dp),
                            )
                        }
                        Spacer(Modifier.height(if (isCompactHeight) 10.dp else 16.dp))
                        Text(
                            text = homeGreeting(),
                            style = MaterialTheme.typography.titleMedium,
                            color = InvictusBrand.TextPrimary,
                            textAlign = TextAlign.Center,
                        )
                        Spacer(Modifier.height(4.dp))
                        val readyLabel = when {
                            routingMode == "auto" -> "Connected · Auto routing ready"
                            !activeProviderLabel.isNullOrBlank() -> "Connected · $activeProviderLabel ready"
                            else -> "Connected · PC agent ready"
                        }
                        Text(
                            text = readyLabel,
                            style = MaterialTheme.typography.bodySmall,
                            color = InvictusBrand.TextSecondary,
                            textAlign = TextAlign.Center,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        if (!isCompactHeight) {
                            Spacer(Modifier.height(18.dp))
                            Row(
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                CanvasStarterPill(
                                    icon = Icons.AutoMirrored.Outlined.MenuBook,
                                    label = "Prompt library",
                                    onClick = { showTemplateSheet = true },
                                )
                                CanvasStarterPill(
                                    icon = Icons.Default.Add,
                                    label = "New session",
                                    onClick = { showSessionSheet = true },
                                )
                            }
                        }
                    }
                } else {
                    LazyColumn(
                        state = chatListState,
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                        verticalArrangement = Arrangement.spacedBy(16.dp),
                    ) {
                        itemsIndexed(
                            items = history,
                            key = { idx, ex -> "${ex.taskId ?: ex.timestampMs}-$idx" },
                        ) { idx, exchange ->
                            val isLatest = idx == history.lastIndex && !sending
                            ConversationTurnItem(
                                exchange = exchange,
                                providerLabel = activeProviderLabel,
                                sending = sending,
                                costLabel = if (isLatest && showGrokCost && grokCostUsd != null) {
                                    formatGrokCostUsd(grokCostUsd)
                                } else {
                                    null
                                },
                                onCopy = {
                                    performTapHaptic(view)
                                    clipboard.setText(AnnotatedString(exchange.response))
                                },
                                onResend = { onResend(exchange) },
                            )
                        }

                        if (sending) {
                            item(key = "live-streaming-turn") {
                                Column(
                                    modifier = Modifier.fillMaxWidth(),
                                    verticalArrangement = Arrangement.spacedBy(10.dp),
                                ) {
                                    if (!activePrompt.isNullOrBlank()) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.End,
                                        ) {
                                            Box(
                                                modifier = Modifier
                                                    .widthIn(max = 310.dp)
                                                    .clip(RoundedCornerShape(18.dp, 18.dp, 6.dp, 18.dp))
                                                    .background(InvictusBrand.Elevated)
                                                    .border(
                                                        1.dp,
                                                        InvictusBrand.BorderSubtle,
                                                        RoundedCornerShape(18.dp, 18.dp, 6.dp, 18.dp),
                                                    )
                                                    .padding(horizontal = 14.dp, vertical = 10.dp),
                                            ) {
                                                Text(
                                                    text = activePrompt,
                                                    style = MaterialTheme.typography.bodyMedium,
                                                    color = InvictusBrand.TextPrimary,
                                                )
                                            }
                                        }
                                    }
                                    Column(
                                        modifier = Modifier.fillMaxWidth(),
                                        verticalArrangement = Arrangement.spacedBy(8.dp),
                                    ) {
                                        InvictusCardEdgePulse(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .clip(RoundedCornerShape(2.dp)),
                                        )
                                        Text(
                                            text = "${activeProviderLabel ?: "Assistant"} · live ${formatElapsed(elapsedSec)}",
                                            style = MaterialTheme.typography.titleSmall,
                                            color = InvictusBrand.Accent,
                                        )
                                        if (elapsedSec >= 540) {
                                            Text(
                                                "Long task — the bridge stops waiting at 10 minutes.",
                                                style = MaterialTheme.typography.bodySmall,
                                                color = InvictusBrand.Warning,
                                            )
                                        }
                                        val phaseNote = status.trim().takeIf {
                                            it.isNotEmpty() &&
                                                !it.equals("Running", ignoreCase = true) &&
                                                !it.equals("Sending", ignoreCase = true) &&
                                                !it.equals("Thinking", ignoreCase = true)
                                        }
                                        if (result.isNotBlank()) {
                                            Text(
                                                text = result,
                                                modifier = Modifier.fillMaxWidth(),
                                                style = MaterialTheme.typography.bodyMedium,
                                                color = InvictusBrand.TextPrimary,
                                            )
                                        } else if (phaseNote != null) {
                                            Text(
                                                text = phaseNote,
                                                modifier = Modifier.fillMaxWidth(),
                                                style = MaterialTheme.typography.bodySmall,
                                                color = InvictusBrand.TextSecondary,
                                            )
                                        }
                                    }
                                }
                            }
                        } else if (showStandaloneResult) {
                            item(key = "standalone-result") {
                                Column(
                                    modifier = Modifier.fillMaxWidth(),
                                    verticalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    Text(
                                        text = activeProviderLabel ?: "Assistant",
                                        style = MaterialTheme.typography.labelMedium,
                                        color = InvictusBrand.TextSecondary,
                                    )
                                    if (renderAsMarkdown) {
                                        MarkdownText(responseText, modifier = Modifier.fillMaxWidth())
                                    } else {
                                        Text(
                                            responseText,
                                            style = MaterialTheme.typography.bodyMedium,
                                            color = InvictusBrand.TextPrimary,
                                        )
                                    }
                                    if (renderAsMarkdown) {
                                        IconButton(
                                            onClick = {
                                                performTapHaptic(view)
                                                clipboard.setText(AnnotatedString(responseText))
                                            },
                                            modifier = Modifier.size(48.dp),
                                        ) {
                                            Icon(
                                                Icons.Default.ContentCopy,
                                                contentDescription = "Copy response",
                                                tint = InvictusBrand.TextTertiary,
                                                modifier = Modifier.size(18.dp),
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            if (promptQueue.isNotEmpty()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState())
                        .padding(horizontal = 14.dp, vertical = 4.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    promptQueue.forEach { item ->
                        Row(
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .background(InvictusBrand.Surface)
                                .border(1.dp, InvictusBrand.BorderSubtle, RoundedCornerShape(10.dp))
                                .padding(start = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(2.dp),
                        ) {
                            Text(
                                item.text.take(36) + if (item.text.length > 36) "…" else "",
                                style = MaterialTheme.typography.labelSmall,
                                color = InvictusBrand.TextPrimary,
                            )
                            IconButton(
                                onClick = { onRemoveQueued(item.id) },
                                modifier = Modifier.size(48.dp),
                            ) {
                                Icon(
                                    Icons.Default.Close,
                                    contentDescription = "Remove from queue",
                                    tint = InvictusBrand.TextSecondary,
                                    modifier = Modifier.size(16.dp),
                                )
                            }
                        }
                    }
                }
            }

            if (!generatedImageUrl.isNullOrBlank()) {
                Box(modifier = Modifier.padding(horizontal = 14.dp)) {
                    TextButton(onClick = onOpenGeneratedImage) {
                        Text("View generated image", color = InvictusBrand.Accent)
                    }
                }
            }

            HomePromptComposer(
                prompt = prompt,
                onPromptChange = onPromptChange,
                sending = sending,
                connectionOk = connectionOk,
                attachments = attachments,
                onAttachmentsChange = onAttachmentsChange,
                onAttachClick = { showAttachmentSheet = true },
                onDictate = onDictate,
                dictating = dictating,
                voiceMode = voiceMode,
                onToggleVoiceMode = onToggleVoiceMode,
                voiceHint = if (voiceMode) voiceModeHint(routingMode, activeProviderType) else null,
                onSend = onSend,
                onStop = onStop,
                compact = isCompactHeight,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(
                        start = 12.dp,
                        end = 12.dp,
                        top = 4.dp,
                        bottom = if (isCompactHeight) 6.dp else 10.dp,
                    ),
            )
        }

        if (fullscreenImageBitmap != null) {
            Dialog(
                onDismissRequest = onDismissGeneratedImage,
                properties = DialogProperties(usePlatformDefaultWidth = false),
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color.Black.copy(alpha = 0.94f))
                        .clickable { onDismissGeneratedImage() },
                ) {
                    Image(
                        bitmap = fullscreenImageBitmap.asImageBitmap(),
                        contentDescription = "Generated image",
                        contentScale = ContentScale.Fit,
                        modifier = Modifier
                            .fillMaxWidth()
                            .fillMaxHeight(0.9f)
                            .align(Alignment.Center)
                            .padding(16.dp),
                    )
                    IconButton(
                        onClick = onDismissGeneratedImage,
                        modifier = Modifier
                            .align(Alignment.TopEnd)
                            .padding(12.dp),
                    ) {
                        Icon(Icons.Default.Close, contentDescription = "Close", tint = Color.White)
                    }
                }
            }
        }
    }
}

@Composable
private fun CanvasStarterPill(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    onClick: () -> Unit,
) {
    val view = LocalView.current
    Row(
        modifier = Modifier
            .heightIn(min = 42.dp)
            .clip(RoundedCornerShape(999.dp))
            .background(InvictusBrand.Surface)
            .border(1.dp, InvictusBrand.BorderSubtle, RoundedCornerShape(999.dp))
            .clickable {
                performTapHaptic(view)
                onClick()
            }
            .padding(horizontal = 14.dp, vertical = 9.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(7.dp),
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = InvictusBrand.Accent,
            modifier = Modifier.size(16.dp),
        )
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
            color = InvictusBrand.TextPrimary,
            maxLines = 1,
        )
    }
}

private enum class ComposerPrimaryAction { Stop, Send, Voice }

@Composable
private fun HomePromptComposer(
    prompt: String,
    onPromptChange: (String) -> Unit,
    sending: Boolean,
    connectionOk: Boolean,
    attachments: List<PendingAttachment>,
    onAttachmentsChange: (List<PendingAttachment>) -> Unit,
    onAttachClick: () -> Unit,
    onDictate: () -> Unit,
    dictating: Boolean,
    voiceMode: Boolean,
    onToggleVoiceMode: () -> Unit,
    voiceHint: String? = null,
    onSend: () -> Unit,
    onStop: () -> Unit,
    compact: Boolean = false,
    modifier: Modifier = Modifier,
) {
    val view = LocalView.current
    val interactionSource = remember { MutableInteractionSource() }
    val isFocused by interactionSource.collectIsFocusedAsState()
    val hasPayload = prompt.isNotBlank() || attachments.isNotEmpty()
    val primaryAction = when {
        sending -> ComposerPrimaryAction.Stop
        hasPayload -> ComposerPrimaryAction.Send
        else -> ComposerPrimaryAction.Voice
    }
    val pillShape = RoundedCornerShape(26.dp)
    val borderColor = if (isFocused) {
        InvictusBrand.Accent.copy(alpha = 0.65f)
    } else {
        InvictusBrand.BorderStrong
    }

    Column(
        modifier = modifier,
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        if (voiceMode && !voiceHint.isNullOrBlank()) {
            Row(
                modifier = Modifier.padding(start = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Box(
                    modifier = Modifier
                        .size(6.dp)
                        .clip(CircleShape)
                        .background(InvictusBrand.Accent),
                )
                Text(
                    text = voiceHint,
                    style = MaterialTheme.typography.labelSmall,
                    color = InvictusBrand.TextSecondary,
                )
            }
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(pillShape)
                .background(InvictusBrand.Surface)
                .border(1.dp, borderColor, pillShape)
                .animateContentSize(animationSpec = spring(stiffness = Spring.StiffnessMediumLow))
                .padding(horizontal = 4.dp, vertical = 4.dp),
        ) {
            if (attachments.isNotEmpty()) {
                AttachmentChipsRow(
                    attachments = attachments,
                    uploading = sending,
                    onRemove = { removed ->
                        onAttachmentsChange(attachments.filterNot { it === removed })
                    },
                    modifier = Modifier.padding(start = 8.dp, end = 8.dp, top = 6.dp, bottom = 4.dp),
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.Bottom,
            ) {
                // Left: universal '+' circular icon button (40dp visual inside 48dp touch target)
                Box(
                    modifier = Modifier
                        .size(48.dp)
                        .clip(CircleShape)
                        .clickable(enabled = connectionOk) {
                            performTapHaptic(view)
                            onAttachClick()
                        },
                    contentAlignment = Alignment.Center,
                ) {
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .clip(CircleShape)
                            .background(InvictusBrand.Elevated)
                            .border(1.dp, InvictusBrand.BorderSubtle, CircleShape),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = Icons.Default.Add,
                            contentDescription = "Add to prompt",
                            tint = if (connectionOk) InvictusBrand.TextPrimary else InvictusBrand.TextTertiary,
                            modifier = Modifier.size(20.dp),
                        )
                    }
                }

                // Center: auto-expanding single-line -> 6-line text field
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .heightIn(min = 48.dp)
                        .padding(horizontal = 6.dp, vertical = 13.dp),
                    contentAlignment = Alignment.CenterStart,
                ) {
                    BasicTextField(
                        value = prompt,
                        onValueChange = onPromptChange,
                        enabled = connectionOk,
                        minLines = 1,
                        maxLines = if (compact) 3 else 6,
                        interactionSource = interactionSource,
                        cursorBrush = SolidColor(InvictusBrand.Accent),
                        textStyle = MaterialTheme.typography.bodyMedium.copy(
                            color = InvictusBrand.TextPrimary,
                        ),
                        modifier = Modifier.fillMaxWidth(),
                        decorationBox = { innerTextField ->
                            if (prompt.isEmpty()) {
                                Text(
                                    text = when {
                                        dictating -> "Listening…"
                                        voiceMode -> "Voice on…"
                                        sending -> "Queue another message…"
                                        else -> "Ask Invictus…"
                                    },
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = InvictusBrand.TextTertiary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                            innerTextField()
                        },
                    )
                }

                // Right-1: compact Dictate Mic button (44x48dp touch target)
                ComposerMicButton(
                    dictating = dictating,
                    enabled = connectionOk,
                    onClick = {
                        performTapHaptic(view)
                        onDictate()
                    },
                )

                // Right-2: State-morphing primary action circle (Voice -> Send -> Stop)
                Box(
                    modifier = Modifier
                        .size(48.dp)
                        .clip(CircleShape)
                        .clickable(enabled = connectionOk || sending) {
                            performConfirmHaptic(view)
                            when (primaryAction) {
                                ComposerPrimaryAction.Stop -> onStop()
                                ComposerPrimaryAction.Send -> onSend()
                                ComposerPrimaryAction.Voice -> onToggleVoiceMode()
                            }
                        },
                    contentAlignment = Alignment.Center,
                ) {
                    val circleBg = when {
                        primaryAction == ComposerPrimaryAction.Stop -> InvictusBrand.Error
                        primaryAction == ComposerPrimaryAction.Send -> InvictusBrand.Accent
                        voiceMode -> InvictusBrand.Accent
                        else -> InvictusBrand.Accent.copy(alpha = if (InvictusBrand.IsDark) 0.88f else 0.92f)
                    }
                    val ringModifier = if (primaryAction == ComposerPrimaryAction.Voice && voiceMode) {
                        Modifier.border(2.dp, InvictusBrand.OnAccent.copy(alpha = 0.65f), CircleShape)
                    } else {
                        Modifier
                    }
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .clip(CircleShape)
                            .background(circleBg)
                            .then(ringModifier),
                        contentAlignment = Alignment.Center,
                    ) {
                        AnimatedContent(
                            targetState = primaryAction,
                            transitionSpec = { fadeIn(tween(140)) togetherWith fadeOut(tween(110)) },
                            label = "composerPrimaryAction",
                        ) { action ->
                            when (action) {
                                ComposerPrimaryAction.Stop -> Icon(
                                    imageVector = Icons.Filled.Stop,
                                    contentDescription = "Stop agent",
                                    tint = InvictusBrand.OnAccent,
                                    modifier = Modifier.size(20.dp),
                                )
                                ComposerPrimaryAction.Send -> Icon(
                                    imageVector = Icons.Rounded.ArrowUpward,
                                    contentDescription = "Send to PC",
                                    tint = InvictusBrand.OnAccent,
                                    modifier = Modifier.size(21.dp),
                                )
                                ComposerPrimaryAction.Voice -> Icon(
                                    imageVector = Icons.Outlined.GraphicEq,
                                    contentDescription = if (voiceMode) "Voice mode on" else "Voice mode",
                                    tint = InvictusBrand.OnAccent,
                                    modifier = Modifier.size(20.dp),
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ComposerMicButton(
    dictating: Boolean,
    enabled: Boolean,
    onClick: () -> Unit,
) {
    val pulseAlpha = if (dictating) {
        val transition = rememberInfiniteTransition(label = "micPulse")
        val value by transition.animateFloat(
            initialValue = 0.35f,
            targetValue = 1f,
            animationSpec = infiniteRepeatable(
                animation = tween(700),
                repeatMode = RepeatMode.Reverse,
            ),
            label = "micPulseAlpha",
        )
        value
    } else {
        0f
    }

    Box(
        modifier = Modifier
            .size(width = 44.dp, height = 48.dp)
            .clip(CircleShape)
            .clickable(enabled = enabled, onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Box(
            modifier = Modifier
                .size(38.dp)
                .clip(CircleShape)
                .background(
                    if (dictating) InvictusBrand.Accent.copy(alpha = 0.14f + 0.18f * pulseAlpha)
                    else Color.Transparent,
                )
                .then(
                    if (dictating) {
                        Modifier.border(
                            1.5.dp,
                            InvictusBrand.Accent.copy(alpha = 0.45f + 0.45f * pulseAlpha),
                            CircleShape,
                        )
                    } else {
                        Modifier
                    },
                ),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = Icons.Default.Mic,
                contentDescription = if (dictating) "Stop dictating" else "Dictate",
                tint = when {
                    !enabled -> InvictusBrand.TextTertiary.copy(alpha = 0.5f)
                    dictating -> InvictusBrand.Accent
                    else -> InvictusBrand.TextSecondary
                },
                modifier = Modifier.size(20.dp),
            )
        }
    }
}

@Composable
private fun SessionSelector(
    projects: List<ProjectInfo>,
    selectedProjectId: String?,
    enabled: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val selected = projects.firstOrNull { it.id == selectedProjectId } ?: projects.firstOrNull()
    val label = selected?.name ?: "No session"
    val view = LocalView.current

    Row(
        modifier = modifier
            .heightIn(min = 38.dp)
            .clip(RoundedCornerShape(999.dp))
            .background(InvictusBrand.Surface)
            .border(1.dp, InvictusBrand.BorderSubtle, RoundedCornerShape(999.dp))
            .clickable(enabled = enabled) {
                performTapHaptic(view)
                onClick()
            }
            .padding(horizontal = 11.dp, vertical = 7.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(5.dp),
    ) {
        Icon(
            Icons.Outlined.FolderOpen,
            contentDescription = null,
            tint = InvictusBrand.Accent,
            modifier = Modifier.size(15.dp),
        )
        Text(
            label,
            style = MaterialTheme.typography.labelMedium,
            color = InvictusBrand.TextPrimary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f, fill = false),
        )
        Icon(
            imageVector = Icons.Default.KeyboardArrowDown,
            contentDescription = null,
            tint = InvictusBrand.TextSecondary,
            modifier = Modifier.size(16.dp),
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun SessionManagerSheet(
    projects: List<ProjectInfo>,
    selectedProjectId: String?,
    onDismiss: () -> Unit,
    onProjectSelected: (String) -> Unit,
    onNewSession: () -> Unit,
    onRequestRename: (ProjectInfo) -> Unit,
    onRequestDelete: (ProjectInfo) -> Unit,
) {
    val selected = projects.firstOrNull { it.id == selectedProjectId } ?: projects.firstOrNull()
    val view = LocalView.current
    val sheetState = rememberModalBottomSheetState()
    val sheetContext = LocalContext.current
    DisposableEffect(Unit) {
        val window = (sheetContext as? Activity)?.window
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
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(InvictusBrand.NavyElevated),
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Text(
                    "Sessions",
                    style = MaterialTheme.typography.titleMedium,
                    color = InvictusBrand.White,
                    modifier = Modifier.padding(vertical = 10.dp),
                )
                Text(
                    "Each session is a separate workspace on your PC.",
                    style = MaterialTheme.typography.bodySmall,
                    color = InvictusBrand.Muted,
                    modifier = Modifier.padding(bottom = 6.dp),
                )
                SessionSheetActionRow(
                    icon = Icons.Default.Add,
                    title = "New session",
                    subtitle = "Start a fresh workspace folder",
                    accent = true,
                ) {
                    performTapHaptic(view)
                    onNewSession()
                }
                if (projects.isNotEmpty()) {
                    HorizontalDivider(
                        color = InvictusBrand.Hairline,
                        modifier = Modifier.padding(vertical = 8.dp),
                    )
                    projects.forEach { project ->
                        SessionSheetRow(
                            project = project,
                            selected = project.id == selected?.id,
                            onSelect = {
                                performTapHaptic(view)
                                onProjectSelected(project.id)
                            },
                            onRename = {
                                performTapHaptic(view)
                                onRequestRename(project)
                            },
                            onDelete = {
                                performTapHaptic(view)
                                onRequestDelete(project)
                            },
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun SessionSheetActionRow(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    title: String,
    subtitle: String,
    accent: Boolean = false,
    onClick: () -> Unit,
) {
    val view = LocalView.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(
                if (accent) InvictusBrand.Accent.copy(alpha = 0.08f) else Color.Transparent,
            )
            .border(
                1.dp,
                if (accent) InvictusBrand.Accent.copy(alpha = 0.28f) else Color.Transparent,
                RoundedCornerShape(14.dp),
            )
            .clickable {
                performTapHaptic(view)
                onClick()
            }
            .padding(horizontal = 12.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Box(
            modifier = Modifier
                .size(40.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(InvictusBrand.NavySurface)
                .border(1.dp, InvictusBrand.Hairline, RoundedCornerShape(12.dp)),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                icon,
                contentDescription = null,
                tint = if (accent) InvictusBrand.Accent else InvictusBrand.White,
                modifier = Modifier.size(20.dp),
            )
        }
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(title, style = MaterialTheme.typography.bodyLarge, color = InvictusBrand.White)
            Text(subtitle, style = MaterialTheme.typography.bodySmall, color = InvictusBrand.Muted)
        }
    }
}

@Composable
private fun SessionSheetRow(
    project: ProjectInfo,
    selected: Boolean,
    onSelect: () -> Unit,
    onRename: () -> Unit,
    onDelete: () -> Unit,
) {
    val view = LocalView.current
    val shape = RoundedCornerShape(14.dp)
    val borderColor =
        if (selected) InvictusBrand.Accent.copy(alpha = 0.45f) else InvictusBrand.Hairline
    val background =
        if (selected) InvictusBrand.Accent.copy(alpha = 0.07f) else InvictusBrand.NavySurface

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 4.dp)
            .clip(shape)
            .background(background)
            .border(1.dp, borderColor, shape)
            .clickable {
                performTapHaptic(view)
                onSelect()
            }
            .padding(start = 12.dp, end = 4.dp, top = 10.dp, bottom = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            imageVector = if (selected) Icons.Default.CheckCircle else Icons.Default.RadioButtonUnchecked,
            contentDescription = null,
            tint = if (selected) InvictusBrand.Success else InvictusBrand.Muted.copy(alpha = 0.5f),
            modifier = Modifier.size(20.dp),
        )
        Column(
            modifier = Modifier
                .weight(1f)
                .padding(horizontal = 10.dp),
            verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            Text(
                project.name,
                style = MaterialTheme.typography.bodyLarge,
                color = InvictusBrand.White,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                project.id,
                style = MaterialTheme.typography.labelSmall,
                color = InvictusBrand.Muted.copy(alpha = 0.7f),
            )
        }
        IconButton(
            onClick = onRename,
            modifier = Modifier.size(36.dp),
        ) {
            Icon(
                Icons.Outlined.Edit,
                contentDescription = "Rename session",
                tint = InvictusBrand.Muted,
                modifier = Modifier.size(18.dp),
            )
        }
        IconButton(
            onClick = onDelete,
            modifier = Modifier.size(36.dp),
        ) {
            Icon(
                Icons.Outlined.DeleteOutline,
                contentDescription = "Delete session",
                tint = InvictusBrand.Muted,
                modifier = Modifier.size(18.dp),
            )
        }
    }
}

@Composable
private fun RenameSessionDialog(
    initialName: String,
    onDismiss: () -> Unit,
    onSave: (String) -> Unit,
) {
    var name by remember(initialName) { mutableStateOf(initialName) }
    val trimmed = name.trim()
    val canSave = trimmed.isNotBlank() && trimmed != initialName.trim()

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = InvictusBrand.NavyElevated,
        title = {
            Text("Rename session", style = MaterialTheme.typography.titleLarge, color = InvictusBrand.White)
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(
                    "Choose a name you'll recognize on the Home screen.",
                    style = MaterialTheme.typography.bodySmall,
                    color = InvictusBrand.Muted,
                )
                InvictusTextField(
                    value = name,
                    onValueChange = { if (it.length <= 120) name = it },
                    label = "Session name",
                    placeholder = "e.g. Link polish, Weekend project",
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                    keyboardActions = KeyboardActions(
                        onDone = {
                            if (canSave) onSave(trimmed)
                        },
                    ),
                )
            }
        },
        confirmButton = {
            TextButton(
                onClick = { onSave(trimmed) },
                enabled = canSave,
            ) {
                Text("Save", color = if (canSave) InvictusBrand.Accent else InvictusBrand.Muted)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel", color = InvictusBrand.Muted)
            }
        },
    )
}

@Composable
private fun ConversationTurnItem(
    exchange: PromptExchange,
    providerLabel: String?,
    sending: Boolean,
    costLabel: String?,
    onCopy: () -> Unit,
    onResend: () -> Unit,
) {
    val time = remember(exchange.timestampMs) {
        SimpleDateFormat("h:mm a", Locale.US).format(Date(exchange.timestampMs))
    }
    val userBubbleShape = RoundedCornerShape(18.dp, 18.dp, 6.dp, 18.dp)
    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        // User message: compact right-aligned pill/bubble
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.End,
        ) {
            Box(
                modifier = Modifier
                    .widthIn(max = 310.dp)
                    .clip(userBubbleShape)
                    .background(InvictusBrand.Elevated)
                    .border(1.dp, InvictusBrand.BorderSubtle, userBubbleShape)
                    .padding(horizontal = 14.dp, vertical = 10.dp),
            ) {
                Text(
                    text = exchange.prompt,
                    style = MaterialTheme.typography.bodyMedium,
                    color = InvictusBrand.TextPrimary,
                )
            }
        }

        // Assistant message: full-width borderless prose directly on the canvas
        Column(
            modifier = Modifier.fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Box(
                    modifier = Modifier
                        .size(6.dp)
                        .clip(CircleShape)
                        .background(if (exchange.ok) InvictusBrand.Success else InvictusBrand.Error),
                )
                val headerMeta = buildString {
                    append(if (exchange.ok) (providerLabel?.takeIf { it.isNotBlank() } ?: "Assistant") else "Failed")
                    append(" · ")
                    append(time)
                    if (!costLabel.isNullOrBlank()) {
                        append(" · ")
                        append(costLabel)
                    }
                }
                Text(
                    text = headerMeta,
                    style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Medium),
                    color = if (exchange.ok) InvictusBrand.TextTertiary else InvictusBrand.Error,
                )
            }

            if (exchange.response.isBlank()) {
                Text(
                    "(No output)",
                    style = MaterialTheme.typography.bodySmall,
                    color = InvictusBrand.TextSecondary,
                )
            } else {
                MarkdownText(exchange.response, modifier = Modifier.fillMaxWidth())
            }

            // Quiet Copy / Resend icon actions below response (48dp touch targets)
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(2.dp),
            ) {
                if (exchange.response.isNotBlank()) {
                    IconButton(
                        onClick = onCopy,
                        modifier = Modifier.size(48.dp),
                    ) {
                        Icon(
                            Icons.Default.ContentCopy,
                            contentDescription = "Copy reply",
                            tint = InvictusBrand.TextTertiary,
                            modifier = Modifier.size(17.dp),
                        )
                    }
                }
                IconButton(
                    onClick = onResend,
                    enabled = !sending,
                    modifier = Modifier.size(48.dp),
                ) {
                    Icon(
                        Icons.Default.Refresh,
                        contentDescription = "Resend prompt",
                        tint = if (sending) InvictusBrand.TextTertiary.copy(alpha = 0.4f) else InvictusBrand.TextTertiary,
                        modifier = Modifier.size(18.dp),
                    )
                }
            }
        }
    }
}


private fun homeGreeting(): String {
    val hour = java.util.Calendar.getInstance().get(java.util.Calendar.HOUR_OF_DAY)
    return when (hour) {
        in 5..11 -> "Good morning"
        in 12..16 -> "Good afternoon"
        in 17..21 -> "Good evening"
        else -> "Working late"
    }
}
