package com.invictus.link

import android.content.Context
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private const val PREF_SETUP_COMPLETE = "setup_complete"

@Composable
fun InvictusLinkScreen() {
    val context = LocalContext.current
    val vm = rememberLinkViewModel()
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    var currentAppVersionCode by vm.currentAppVersionCodeState
    var displayedVersionName by vm.displayedVersionNameState
    val prefs = remember(context) { context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE) }
    var resumeTick by vm.resumeTickState
    var isForeground by vm.isForegroundState

    val lifecycleOwner = LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner, context) {
        val observer = LifecycleEventObserver { _, event ->
            when (event) {
                Lifecycle.Event.ON_START -> {
                    LinkAppVisibility.isInForeground = true
                    isForeground = true
                }
                Lifecycle.Event.ON_STOP -> {
                    LinkAppVisibility.isInForeground = false
                    isForeground = false
                }
                Lifecycle.Event.ON_RESUME -> {
                    currentAppVersionCode = getAppVersionCode(context)
                    displayedVersionName = getAppVersionName(context)
                    resumeTick++
                }
                else -> Unit
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    var paletteId by vm.paletteIdState
    var themeMode by vm.themeModeState
    var currentTab by vm.currentTabState
    var activitySection by vm.activitySectionState
    var logFilter by vm.logFilterState
    var bridgeBaseUrl by vm.bridgeBaseUrlState
    var pairingCode by vm.pairingCodeState
    var session by vm.sessionState
    var prompt by vm.promptState
    var activePrompt by vm.activePromptState
    var status by vm.statusState
    var result by vm.resultState
    var sending by vm.sendingState
    var elapsedSec by vm.elapsedSecState
    var promptHistory by vm.promptHistoryState
    var projects by vm.projectsState
    var selectedProjectId by vm.selectedProjectIdState
    var checkingUpdate by vm.checkingUpdateState
    var updateAvailable by vm.updateAvailableState
    var updateStatus by vm.updateStatusState
    var updateUrl by vm.updateUrlState
    var updateSha256 by vm.updateSha256State
    var installingUpdate by vm.installingUpdateState
    var buildingUpdate by vm.buildingUpdateState
    var backingUp by vm.backingUpState
    var buildStatus by vm.buildStatusState
    var pairingInProgress by vm.pairingInProgressState
    var workflowLog by vm.workflowLogState
    var bridgeActivity by vm.bridgeActivityState
    var loadingBridgeActivity by vm.loadingBridgeActivityState
    var pendingApprovals by vm.pendingApprovalsState
    var knownApprovalIds by vm.knownApprovalIdsState
    var loadingPendingApprovals by vm.loadingPendingApprovalsState
    var approvingTaskIds by vm.approvingTaskIdsState
    var denyingTaskIds by vm.denyingTaskIdsState
    var digestInfo by vm.digestInfoState
    var loadingDigest by vm.loadingDigestState
    var pairingStatus by vm.pairingStatusState
    var aiProviders by vm.aiProvidersState
    var pinnedProviderIds by vm.pinnedProviderIdsState
    val sortedProviders = remember(aiProviders, pinnedProviderIds) {
        sortProvidersForDisplay(aiProviders, pinnedProviderIds)
    }
    var activeProviderLabel by vm.activeProviderLabelState
    var activeProviderType by vm.activeProviderTypeState
    var routingMode by vm.routingModeState
    var routingBusy by vm.routingBusyState
    var lanDiscoverEnabled by vm.lanDiscoverEnabledState
    var lanDiscoverBusy by vm.lanDiscoverBusyState
    var discoverScanning by vm.discoverScanningState
    var discoverResults by vm.discoverResultsState
    var discoverError by vm.discoverErrorState
    var promptQueue by vm.promptQueueState
    var dictating by vm.dictatingState
    var voiceMode by vm.voiceModeState
    var memoryEntries by vm.memoryEntriesState
    var loadingMemory by vm.loadingMemoryState
    var addingMemory by vm.addingMemoryState
    var outboundDrafts by vm.outboundDraftsState
    var loadingDrafts by vm.loadingDraftsState
    var busyDraftIds by vm.busyDraftIdsState
    var lastGeneratedImagePath by vm.lastGeneratedImagePathState
    var fullscreenImageBitmap by vm.fullscreenImageBitmapState
    val speechHelper = vm.speechHelper
    var lastRoutingNote by vm.lastRoutingNoteState
    var lastGrokCostUsd by vm.lastGrokCostUsdState
    var pendingAttachments by vm.pendingAttachmentsState
    var promptTemplates by vm.promptTemplatesState
    var exportingConversation by vm.exportingConversationState
    var foregroundTaskId by vm.foregroundTaskIdState
    var activeWatchTaskId by vm.activeWatchTaskIdState
    var seenCompletionKeys by vm.seenCompletionKeysState
    var completionKeysInitialized by vm.completionKeysInitializedState
    var loadingProviders by vm.loadingProvidersState
    var busyProviderIds by vm.busyProviderIdsState
    var testingProviderIds by vm.testingProviderIdsState
    var providerHealth by vm.providerHealthState
    var editingProvider by vm.editingProviderState
    var savingProviderEdit by vm.savingProviderEditState
    var editProviderError by vm.editProviderErrorState
    var showAddProviderDialog by vm.showAddProviderDialogState
    var addingProvider by vm.addingProviderState
    var addProviderStatus by vm.addProviderStatusState
    var linkRules by vm.linkRulesState
    var loadingRules by vm.loadingRulesState
    var busyRuleIds by vm.busyRuleIdsState
    var addingRule by vm.addingRuleState
    var costDashboard by vm.costDashboardState
    var loadingCosts by vm.loadingCostsState
    var savingCostLimits by vm.savingCostLimitsState
    var crashLog by vm.crashLogState
    var sendingCrashLog by vm.sendingCrashLogState
    var showSetupWizard by vm.showSetupWizardState
    var setupStep by vm.setupStepState
    var connectionDiagnostics by vm.connectionDiagnosticsState

    val authToken = session?.token
    val hasSession = session != null
    val connectionOk = connectionDiagnostics.isReady && hasSession
    val bridgeHost = remember(bridgeBaseUrl) { extractBridgeHost(bridgeBaseUrl) }

    fun appendWorkflow(message: String, kind: WorkflowKind = WorkflowKind.Info) =
        vm.appendWorkflow(message, kind)

    fun appendHistory(exchange: PromptExchange) =
        vm.appendHistory(exchange)

    fun snack(message: String) {
        scope.launch { snackbar.showSnackbar(message) }
    }

    val promptCallbacks = LinkPromptCallbacks(
        onStatus = { status = it },
        onPartial = { result = it },
        onResult = { result = it },
        onSendingChange = { isSending ->
            sending = isSending
            if (!isSending) activePrompt = null
        },
        onActivePrompt = { activePrompt = it },
        onPromptClear = { prompt = "" },
        onPendingAttachmentsClear = { pendingAttachments = emptyList() },
        onLastRoutingNote = { lastRoutingNote = it },
        onLastGrokCostUsd = { lastGrokCostUsd = it },
        onForegroundTaskId = { foregroundTaskId = it },
        onActiveTaskStarted = { activeWatchTaskId = it },
        appendWorkflow = { message, kind -> appendWorkflow(message, kind) },
        appendHistory = { appendHistory(it) },
        snack = { snack(it) },
        onApprovalRequired = {
            currentTab = BottomTab.Activity
            activitySection = ActivitySection.Approvals
        },
    )

    fun drainPromptQueue() {
        val next = promptQueue.firstOrNull() ?: return
        promptQueue = promptQueue.drop(1)
        sendLinkPrompt(
            context = context,
            scope = scope,
            text = next.text,
            sending = false,
            pendingAttachments = emptyList(),
            authToken = authToken,
            bridgeBaseUrl = bridgeBaseUrl,
            selectedProjectId = selectedProjectId,
            projects = projects,
            callbacks = promptCallbacks,
        )
    }

    lateinit var sendPrompt: (String) -> Unit

    fun startDictate() {
        val activity = context as? FragmentActivity ?: return
        val granted = activity.checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) ==
            android.content.pm.PackageManager.PERMISSION_GRANTED
        if (!granted) {
            activity.requestPermissions(arrayOf(android.Manifest.permission.RECORD_AUDIO), 4401)
            snack("Allow microphone to dictate")
            return
        }
        if (dictating) {
            speechHelper.stopListening()
            dictating = false
            return
        }
        dictating = true
        speechHelper.startListening(
            onPartial = { partial -> prompt = partial },
            onFinal = { finalText ->
                dictating = false
                prompt = finalText
                if (voiceMode && finalText.isNotBlank()) {
                    prompt = ""
                    sendPrompt(finalText)
                }
            },
            onError = { err ->
                dictating = false
                // Quiet ignore when user / voice-mode tears down the recognizer mid-listen.
                if (err.contains("client", ignoreCase = true)) return@startListening
                snack(err)
            },
        )
    }

    fun beginVoiceMode() {
        voiceMode = true
        speechHelper.stopSpeaking()
        speechHelper.ensureTts {
            if (!voiceMode) return@ensureTts
            // One-tap: voice on also starts listening.
            if (!dictating) startDictate()
        }
    }

    fun endVoiceMode() {
        voiceMode = false
        speechHelper.stopSpeaking()
        speechHelper.stopListening()
        dictating = false
    }

    fun speakReplyIfVoiceMode(text: String) {
        if (!voiceMode || text.isBlank()) return
        speechHelper.speak(text) {
            if (voiceMode && !sending && !dictating) {
                startDictate()
            }
        }
    }

    sendPrompt = sendPrompt@{ text ->
        val trimmed = text.trim()
        if (trimmed.isBlank()) return@sendPrompt
        if (sending) {
            promptQueue = promptQueue + QueuedPrompt(
                id = java.util.UUID.randomUUID().toString(),
                text = trimmed,
            )
            prompt = ""
            snack("Queued — sends when current reply finishes")
            return@sendPrompt
        }
        if (trimmed.startsWith("/imagine ", ignoreCase = true) || trimmed.startsWith("/image ", ignoreCase = true)) {
            val imgPrompt = trimmed.substringAfter(' ').trim()
            val token = authToken
            if (token.isNullOrBlank()) {
                snack("Pair with your PC first")
                return@sendPrompt
            }
            scope.launch {
                sending = true
                status = "Generating image…"
                runCatching {
                    withContext(Dispatchers.IO) {
                        generateImageOnBridge(bridgeBaseUrl, token, imgPrompt, selectedProjectId)
                    }
                }.onSuccess { gen ->
                    lastGeneratedImagePath = gen.path
                    status = "Image ready (${gen.providerLabel})"
                    result = "Generated image saved on PC:\n${gen.path}\n\nPrompt: ${gen.prompt}"
                    snack("Image generated")
                    speakReplyIfVoiceMode("Image generated")
                }.onFailure {
                    status = "Image failed"
                    snack(it.message ?: "Image generation failed")
                }
                sending = false
                prompt = ""
                drainPromptQueue()
            }
            return@sendPrompt
        }
        sendLinkPrompt(
            context = context,
            scope = scope,
            text = text,
            sending = sending,
            pendingAttachments = pendingAttachments,
            authToken = authToken,
            bridgeBaseUrl = bridgeBaseUrl,
            selectedProjectId = selectedProjectId,
            projects = projects,
            callbacks = promptCallbacks,
        )
    }

    fun stopActivePrompt() {
        speechHelper.stopSpeaking()
        speechHelper.stopListening()
        dictating = false
        stopActiveLinkPrompt(
            context = context,
            scope = scope,
            bridgeBaseUrl = bridgeBaseUrl,
            authToken = authToken,
            callbacks = LinkStopCallbacks(
                onStopped = { restoredPrompt, response ->
                    restoredPrompt?.let { prompt = it }
                    result = response
                    status = "Stopped"
                    sending = false
                    foregroundTaskId = null
                    activeWatchTaskId = null
                    promptHistory = loadPromptHistory(context)
                    appendWorkflow("Stopped by user", WorkflowKind.Error)
                    snack("Stopped")
                    // Stop cancels in-flight only — queue continues.
                    drainPromptQueue()
                },
            ),
        )
    }

    suspend fun verifyBiometric(): Boolean {
        val activity = context as? FragmentActivity ?: return false
        return authenticateBiometric(activity)
    }

    /**
     * After a successful pair, load providers from the PC. If the list is empty,
     * send the user to Settings to add or pick one. Do not nag when providers exist.
     */
    suspend fun afterSuccessfulPair(token: String) {
        loadingProviders = true
        val loaded = runCatching {
            withContext(Dispatchers.IO) { fetchAiProviders(bridgeBaseUrl, token) }
        }.onSuccess { result ->
            aiProviders = result.providers
            routingMode = result.routingMode
            lanDiscoverEnabled = result.lanDiscoverEnabled
        }.getOrNull()
        loadingProviders = false
        if (shouldOfferProviderNextStep(loaded?.providers)) {
            snack("Next: add or pick an AI provider in Settings")
            currentTab = BottomTab.Settings
        } else {
            snack("Connected to your PC")
        }
    }

    /** Same pairing path for Connection and Finish setup: biometric + pairSession + persist. */
    fun pairWithPc(onPaired: () -> Unit = {}) {
        scope.launch {
            if (bridgeBaseUrl.isBlank() || pairingCode.isBlank()) {
                pairingStatus = "Enter your bridge URL and pairing code first."
                return@launch
            }
            pairingInProgress = true
            val d = withContext(Dispatchers.IO) {
                evaluateConnectionDiagnostics(context, bridgeBaseUrl)
            }
            connectionDiagnostics = d
            if (!d.isReady) {
                pairingStatus = d.statusMessage
                pairingInProgress = false
                return@launch
            }
            if (!verifyBiometric()) {
                pairingStatus = "Biometric check canceled."
                pairingInProgress = false
                return@launch
            }
            runCatching {
                withContext(Dispatchers.IO) {
                    pairSession(bridgeBaseUrl, pairingCode.trim(), currentAppVersionCode)
                }
            }.onSuccess { newSession ->
                session = newSession
                saveSession(context, newSession)
                saveBridgeUrl(context, bridgeBaseUrl)
                pairingCode = ""
                pairingStatus = "Paired with your PC."
                prefs.edit().putBoolean(PREF_SETUP_COMPLETE, true).apply()
                onPaired()
                afterSuccessfulPair(newSession.token)
            }.onFailure { e ->
                pairingStatus = "Pairing failed: ${e.message ?: e}"
            }
            pairingInProgress = false
        }
    }

    /** 1-scan instant pairing via short-lived single-use QR ticket. */
    fun pairWithQrTicket(scannedBaseUrl: String, ticket: String, onPaired: () -> Unit = {}) {
        scope.launch {
            val cleanUrl = scannedBaseUrl.trim()
            if (cleanUrl.isBlank() || ticket.isBlank()) {
                pairingStatus = "That QR doesn't look like a valid pairing code."
                return@launch
            }
            bridgeBaseUrl = cleanUrl
            pairingInProgress = true
            pairingStatus = "Connecting to your PC…"
            val d = withContext(Dispatchers.IO) {
                evaluateConnectionDiagnostics(context, cleanUrl)
            }
            connectionDiagnostics = d
            if (!d.isReady) {
                pairingStatus = d.statusMessage
                pairingInProgress = false
                return@launch
            }
            if (!verifyBiometric()) {
                pairingStatus = "Biometric check canceled."
                pairingInProgress = false
                return@launch
            }
            runCatching {
                withContext(Dispatchers.IO) {
                    pairSessionWithTicket(cleanUrl, ticket, currentAppVersionCode)
                }
            }.onSuccess { newSession ->
                session = newSession
                saveSession(context, newSession)
                saveBridgeUrl(context, cleanUrl)
                pairingCode = ""
                pairingStatus = "Connected to your PC."
                prefs.edit().putBoolean(PREF_SETUP_COMPLETE, true).apply()
                onPaired()
                afterSuccessfulPair(newSession.token)
            }.onFailure { e ->
                val msg = if (e is PairingTicketExpiredException) {
                    e.message ?: "QR code expired — tap Regenerate QR on your PC and scan again."
                } else {
                    "Pairing failed: ${e.message ?: e}"
                }
                pairingStatus = msg
                snack(msg)
            }
            pairingInProgress = false
        }
    }

    fun refreshProviders(showErrors: Boolean = false) {
        // Read session state (not the composition-time authToken) so a refresh
        // immediately after pair sees the new token.
        val token = session?.token ?: return
        scope.launch {
            loadingProviders = true
            runCatching {
                withContext(Dispatchers.IO) { fetchAiProviders(bridgeBaseUrl, token) }
            }.onSuccess { result ->
                aiProviders = result.providers
                routingMode = result.routingMode
                lanDiscoverEnabled = result.lanDiscoverEnabled
            }
                .onFailure { if (showErrors) snack(it.message ?: "Could not load providers") }
            loadingProviders = false
        }
    }

    fun refreshRules(showErrors: Boolean = false) {
        val token = authToken ?: return
        scope.launch {
            loadingRules = true
            runCatching {
                withContext(Dispatchers.IO) { fetchRules(bridgeBaseUrl, token) }
            }.onSuccess { linkRules = it }
                .onFailure { if (showErrors) snack(it.message ?: "Could not load rules") }
            loadingRules = false
        }
    }

    fun refreshMemory(showErrors: Boolean = false) {
        val token = authToken ?: return
        scope.launch {
            loadingMemory = true
            runCatching {
                withContext(Dispatchers.IO) {
                    fetchMemory(bridgeBaseUrl, token, activeProviderType)
                }
            }.onSuccess { memoryEntries = it }
                .onFailure { if (showErrors) snack(it.message ?: "Could not load memory") }
            loadingMemory = false
        }
    }

    fun refreshDrafts(showErrors: Boolean = false) {
        val token = authToken ?: return
        scope.launch {
            loadingDrafts = true
            runCatching {
                withContext(Dispatchers.IO) { fetchDrafts(bridgeBaseUrl, token, "pending") }
            }.onSuccess { outboundDrafts = it }
                .onFailure { if (showErrors) snack(it.message ?: "Could not load drafts") }
            loadingDrafts = false
        }
    }

    fun refreshCosts() {
        val token = authToken ?: return
        scope.launch {
            loadingCosts = true
            runCatching {
                withContext(Dispatchers.IO) { fetchCostDashboard(bridgeBaseUrl, token) }
            }.onSuccess { costDashboard = it }
            loadingCosts = false
        }
    }

    // Re-read the crash log whenever Settings opens (a crash may have happened
    // since the app was last in the foreground).
    LaunchedEffect(currentTab) {
        if (currentTab == BottomTab.Settings) {
            crashLog = withContext(Dispatchers.IO) { readCrashLog(context) }
        }
    }

    // Load the provider list once paired and whenever Settings opens.
    LaunchedEffect(currentTab, authToken, connectionDiagnostics.bridgeReachable) {
        if (currentTab == BottomTab.Settings &&
            !authToken.isNullOrBlank() &&
            connectionDiagnostics.bridgeReachable
        ) {
            refreshProviders()
            refreshRules()
            refreshMemory()
        }
        if (currentTab == BottomTab.Activity &&
            activitySection == ActivitySection.Approvals &&
            !authToken.isNullOrBlank() &&
            connectionDiagnostics.bridgeReachable
        ) {
            refreshDrafts()
        }
    }

    LaunchedEffect(bridgeBaseUrl, isForeground) {
        if (!isForeground) return@LaunchedEffect
        while (true) {
            connectionDiagnostics = runCatching {
                withContext(Dispatchers.IO) {
                    evaluateConnectionDiagnostics(context, bridgeBaseUrl)
                }
            }.getOrElse {
                val vpn = inspectDeviceVpn(context)
                ConnectionDiagnostics(
                    usesTailscaleAddress = isTailscaleHost(extractBridgeHost(bridgeBaseUrl)),
                    usesInvictusVpnAddress = isInvictusVpnHost(extractBridgeHost(bridgeBaseUrl)),
                    tailscaleInstalled = isTailscaleInstalled(context),
                    vpnTransportActive = vpn.vpnTransportActive,
                    tailscaleAddressOnDevice = vpn.tailscaleAddressOnDevice,
                    invictusVpnAddressOnDevice = vpn.invictusVpnAddressOnDevice,
                    bridgeReachable = false,
                )
            }
            delay(8000)
        }
    }

    LaunchedEffect(bridgeBaseUrl) {
        if (bridgeBaseUrl.isNotBlank()) {
            saveBridgeUrl(context, bridgeBaseUrl)
        }
    }

    LaunchedEffect(sending) {
        if (sending) {
            val startedAt = System.currentTimeMillis()
            while (true) {
                elapsedSec = ((System.currentTimeMillis() - startedAt) / 1000L).toInt()
                delay(1000)
            }
        } else {
            elapsedSec = 0
        }
    }

    LaunchedEffect(bridgeBaseUrl, connectionDiagnostics.bridgeReachable) {
        if (connectionDiagnostics.bridgeReachable && bridgeBaseUrl.isNotBlank()) {
            runCatching {
                withContext(Dispatchers.IO) { fetchBridgeHealth(bridgeBaseUrl) }
            }.onSuccess { health ->
                projects = health.projects
                activeProviderLabel = health.activeProviderLabel
                activeProviderType = health.activeProviderType
                routingMode = health.routingMode
                if (health.projects.isNotEmpty() && health.projects.none { it.id == selectedProjectId }) {
                    selectedProjectId = health.projects.first().id
                    saveSelectedProjectId(context, selectedProjectId)
                }
            }
        }
    }

    LaunchedEffect(bridgeBaseUrl, authToken) {
        if (!authToken.isNullOrBlank() && bridgeBaseUrl.isNotBlank()) {
            loadingDigest = true
            loadingCosts = true
            runCatching {
                withContext(Dispatchers.IO) {
                    val digest = fetchDailyDigest(bridgeBaseUrl, authToken)
                    val costs = fetchCostDashboard(bridgeBaseUrl, authToken)
                    digest to costs
                }
            }.onSuccess { (digest, costs) ->
                digestInfo = digest
                costDashboard = costs
            }
            loadingDigest = false
            loadingCosts = false
        }
    }

    LaunchedEffect(bridgeBaseUrl, authToken, isForeground) {
        if (!isForeground) return@LaunchedEffect
        while (true) {
            if (!authToken.isNullOrBlank() && bridgeBaseUrl.isNotBlank()) {
                runCatching {
                    withContext(Dispatchers.IO) {
                        fetchPendingApprovals(bridgeBaseUrl, authToken)
                    }
                }.onSuccess { items ->
                    val known = knownApprovalIds
                    if (known != null) {
                        val fresh = items.filter { it.taskId !in known }
                        if (fresh.isNotEmpty()) {
                            val first = fresh.first()
                            showLinkNotification(
                                context,
                                if (fresh.size == 1) "Approval required" else "${fresh.size} approvals required",
                                first.prompt.take(160),
                            )
                        }
                    }
                    knownApprovalIds = items.map { it.taskId }.toSet()
                    pendingApprovals = items
                }
            } else {
                pendingApprovals = emptyList()
                knownApprovalIds = null
            }
            delay(8000)
        }
    }

    LaunchedEffect(resumeTick) {
        promptHistory = loadPromptHistory(context)
        loadActivePhoneTask(context)?.let { active ->
            sending = true
            status = active.statusLabel
            result = active.partialOutput.orEmpty()
            foregroundTaskId = active.taskId
            lastRoutingNote = active.routingNote
            lastGrokCostUsd = active.grokCostUsd
            if (activeWatchTaskId != active.taskId) {
                activeWatchTaskId = active.taskId
            }
            LinkAgentWatchService.start(context, active.taskId)
        }
    }

    LaunchedEffect(activeWatchTaskId) {
        val taskId = activeWatchTaskId ?: return@LaunchedEffect
        while (loadActivePhoneTask(context)?.taskId == taskId) {
            loadActivePhoneTask(context)?.let { active ->
                status = active.statusLabel
                active.partialOutput?.let { result = it }
                lastRoutingNote = active.routingNote
                lastGrokCostUsd = active.grokCostUsd
                foregroundTaskId = active.taskId
                if (active.statusLabel == "Waiting for approval") {
                    currentTab = BottomTab.Activity
                    activitySection = ActivitySection.Approvals
                }
            }
            delay(350)
        }
        loadPromptHistory(context).lastOrNull { it.taskId == taskId }?.let { entry ->
            result = entry.response
            status = if (entry.ok) "Done" else "Task failed"
            promptHistory = loadPromptHistory(context)
            if (voiceMode && entry.ok && entry.response.isNotBlank()) {
                speakReplyIfVoiceMode(entry.response)
            }
        }
        withContext(Dispatchers.IO) {
            suppressCompletionNotificationsForTask(context, bridgeBaseUrl, authToken, taskId)
        }
        foregroundTaskId = null
        activeWatchTaskId = null
        sending = false
        drainPromptQueue()
    }

    LaunchedEffect(bridgeBaseUrl, authToken, connectionDiagnostics.bridgeReachable, resumeTick, isForeground) {
        if (!isForeground) return@LaunchedEffect
        while (true) {
            if (!authToken.isNullOrBlank() && bridgeBaseUrl.isNotBlank() && connectionDiagnostics.bridgeReachable) {
                pollBridgeCompletions(
                    context = context,
                    scope = scope,
                    bridgeBaseUrl = bridgeBaseUrl,
                    authToken = authToken,
                    bridgeReachable = connectionDiagnostics.bridgeReachable,
                    foregroundTaskId = foregroundTaskId,
                    seenCompletionKeys = seenCompletionKeys,
                    completionKeysInitialized = completionKeysInitialized,
                    onSeenCompletionKeysChange = { seenCompletionKeys = it },
                    onCompletionKeysInitializedChange = { completionKeysInitialized = it },
                    onHistoryUpdated = { promptHistory = loadPromptHistory(context) },
                )
                maybeNotifyForUpdate(
                    context = context,
                    scope = scope,
                    bridgeBaseUrl = bridgeBaseUrl,
                    bridgeReachable = connectionDiagnostics.bridgeReachable,
                    onUpdateInfo = { info ->
                        updateAvailable = true
                        updateUrl = info.apkUrl
                        updateSha256 = info.sha256
                        updateStatus = "Update available: v${info.versionName}"
                    },
                )
            } else {
                completionKeysInitialized = false
            }
            delay(8000)
        }
    }

    InvictusTheme(paletteId = paletteId, themeMode = themeMode) {
        Box(Modifier.fillMaxSize()) {
        InvictusAppShell(
            currentTab = currentTab,
            onTabSelected = { currentTab = it },
            pendingCount = pendingApprovals.size,
            snackbarHostState = snackbar,
        ) { contentModifier ->
            AnimatedContent(
                targetState = currentTab,
                modifier = contentModifier,
                transitionSpec = {
                    fadeIn(animationSpec = tween(220)) togetherWith fadeOut(animationSpec = tween(160))
                },
                label = "tabContent",
            ) { tab ->
            Box(Modifier.fillMaxSize()) {
            when (tab) {
                BottomTab.Home -> {
                    val defaultProjectId = projects.firstOrNull()?.id.orEmpty()
                    val activeSessionId = selectedProjectId ?: defaultProjectId
                    val sessionName = projects.firstOrNull { it.id == activeSessionId }?.name ?: "session"
                    val sessionHistory = remember(promptHistory, activeSessionId, defaultProjectId) {
                        filterHistoryForSession(promptHistory, activeSessionId, defaultProjectId)
                    }
                    val exportExchanges = sessionHistory
                    HomeScreen(
                    prompt = prompt,
                    onPromptChange = { prompt = it },
                    sending = sending,
                    status = status,
                    result = result,
                    elapsedSec = elapsedSec,
                    connectionOk = connectionOk,
                    projects = projects,
                    selectedProjectId = selectedProjectId,
                    onProjectSelected = { id ->
                        selectedProjectId = id
                        saveSelectedProjectId(context, id)
                        if (!sending) {
                            result = ""
                            status = ""
                            lastGeneratedImagePath = null
                        }
                    },
                    onNewSession = {
                        val token = authToken
                        if (token.isNullOrBlank()) {
                            snack("Pair with your PC first")
                            return@HomeScreen
                        }
                        scope.launch {
                            runCatching {
                                withContext(Dispatchers.IO) {
                                    createLinkSession(bridgeBaseUrl, token)
                                }
                            }.onSuccess { created ->
                                runCatching {
                                    withContext(Dispatchers.IO) {
                                        fetchProjects(bridgeBaseUrl)
                                    }
                                }.onSuccess { list ->
                                    projects = list
                                    selectedProjectId = created.id
                                    saveSelectedProjectId(context, created.id)
                                    if (!sending) {
                                        result = ""
                                        status = ""
                                        lastGeneratedImagePath = null
                                    }
                                    snack("Session created")
                                }
                            }.onFailure {
                                snack(it.message ?: "Could not create session")
                            }
                        }
                    },
                    onDeleteSession = { sessionId ->
                        val token = authToken
                        if (token.isNullOrBlank()) {
                            snack("Pair with your PC first")
                            return@HomeScreen
                        }
                        scope.launch {
                            runCatching {
                                withContext(Dispatchers.IO) {
                                    deleteLinkSession(bridgeBaseUrl, token, sessionId)
                                }
                            }.onSuccess {
                                promptHistory = promptHistory.filterNot { it.projectId == sessionId }
                                savePromptHistory(context, promptHistory)
                                runCatching {
                                    withContext(Dispatchers.IO) {
                                        fetchProjects(bridgeBaseUrl)
                                    }
                                }.onSuccess { list ->
                                    projects = list
                                    if (selectedProjectId == sessionId) {
                                        selectedProjectId = list.firstOrNull()?.id
                                        saveSelectedProjectId(context, selectedProjectId)
                                        if (!sending) {
                                            result = ""
                                            status = ""
                                            lastGeneratedImagePath = null
                                        }
                                    }
                                    snack("Session deleted")
                                }
                            }.onFailure {
                                snack(it.message ?: "Could not delete session")
                            }
                        }
                    },
                    onRenameSession = { sessionId, newName ->
                        val token = authToken
                        if (token.isNullOrBlank()) {
                            snack("Pair with your PC first")
                            return@HomeScreen
                        }
                        scope.launch {
                            runCatching {
                                withContext(Dispatchers.IO) {
                                    renameLinkSession(bridgeBaseUrl, token, sessionId, newName)
                                }
                            }.onSuccess { updated ->
                                runCatching {
                                    withContext(Dispatchers.IO) {
                                        fetchProjects(bridgeBaseUrl)
                                    }
                                }.onSuccess { list ->
                                    projects = list
                                    if (selectedProjectId == sessionId) {
                                        selectedProjectId = updated.id
                                        saveSelectedProjectId(context, updated.id)
                                    }
                                    snack("Session renamed")
                                }
                            }.onFailure {
                                snack(it.message ?: "Could not rename session")
                            }
                        }
                    },
                    history = sessionHistory,
                    onResend = { exchange ->
                        prompt = exchange.prompt
                        if (exchange.projectId.isNotBlank() &&
                            projects.any { it.id == exchange.projectId }
                        ) {
                            selectedProjectId = exchange.projectId
                            saveSelectedProjectId(context, exchange.projectId)
                        }
                        sendPrompt(exchange.prompt)
                    },
                    onClearHistory = {
                        val remaining = promptHistory.filterNot { ex ->
                            ex.projectId == activeSessionId ||
                                (ex.projectId.isBlank() && activeSessionId == defaultProjectId)
                        }
                        promptHistory = remaining
                        savePromptHistory(context, remaining)
                        if (!sending) {
                            result = ""
                            status = ""
                            lastGeneratedImagePath = null
                        }
                        val token = authToken
                        if (!token.isNullOrBlank() && activeSessionId.isNotBlank()) {
                            scope.launch {
                                runCatching {
                                    withContext(Dispatchers.IO) {
                                        resetGrokThread(bridgeBaseUrl, token, activeSessionId)
                                    }
                                }
                            }
                        }
                        snack("Session history cleared")
                    },
                    onSend = { sendPrompt(prompt) },
                    onStop = { stopActivePrompt() },
                    onConnectFirst = { currentTab = BottomTab.Connection },
                    activeProviderLabel = activeProviderLabel,
                    routingMode = routingMode,
                    routingNote = lastRoutingNote,
                    grokCostUsd = lastGrokCostUsd,
                    showGrokCost = routingMode == "manual" && activeProviderType == "xai",
                    attachments = pendingAttachments,
                    onAttachmentsChange = { pendingAttachments = it },
                    onAttachmentError = { snack(it) },
                    templates = promptTemplates,
                    onUseTemplate = { template ->
                        promptTemplates = promptTemplates.map {
                            if (it.id == template.id) it.copy(useCount = it.useCount + 1) else it
                        }
                        savePromptTemplates(context, promptTemplates)
                    },
                    onSaveTemplate = { title, text ->
                        promptTemplates = promptTemplates + newPromptTemplate(title, text)
                        savePromptTemplates(context, promptTemplates)
                        snack("Template saved")
                    },
                    onDeleteTemplate = { template ->
                        promptTemplates = promptTemplates.filterNot { it.id == template.id }
                        savePromptTemplates(context, promptTemplates)
                        snack("Template deleted")
                    },
                    promptQueue = promptQueue,
                    onRemoveQueued = { id -> promptQueue = promptQueue.filterNot { it.id == id } },
                    onDictate = { startDictate() },
                    dictating = dictating,
                    voiceMode = voiceMode,
                    onToggleVoiceMode = {
                        if (voiceMode) endVoiceMode() else beginVoiceMode()
                    },
                    activeProviderType = activeProviderType,
                    generatedImageUrl = lastGeneratedImagePath,
                    onOpenGeneratedImage = {
                        val token = authToken
                        val projectId = selectedProjectId
                        val path = lastGeneratedImagePath
                        if (token.isNullOrBlank() || projectId.isNullOrBlank() || path.isNullOrBlank()) {
                            snack("No generated image to open")
                            return@HomeScreen
                        }
                        scope.launch {
                            runCatching {
                                withContext(Dispatchers.IO) {
                                    val url = generatedImageUrl(bridgeBaseUrl, projectId, path)
                                    val tmp = java.io.File(context.cacheDir, "gen-preview.png")
                                    val resp = LinkHttp.downloadToFile(url, tmp, token, 8000, 60000)
                                    if (resp.code !in 200..299) error("Download failed (${resp.code})")
                                    android.graphics.BitmapFactory.decodeFile(tmp.absolutePath)
                                        ?: error("Could not decode image")
                                }
                            }.onSuccess { bmp ->
                                fullscreenImageBitmap = bmp
                            }.onFailure {
                                snack(it.message ?: "Could not open image")
                            }
                        }
                    },
                    onDismissGeneratedImage = { fullscreenImageBitmap = null },
                    fullscreenImageBitmap = fullscreenImageBitmap,
                    providers = sortedProviders,
                    routingBusy = routingBusy,
                    busyProviderIds = busyProviderIds,
                    pendingApprovalsCount = pendingApprovals.size,
                    activePrompt = activePrompt,
                    onOpenApprovals = {
                        currentTab = BottomTab.Activity
                        activitySection = ActivitySection.Approvals
                    },
                    onToggleAutoRouting = { auto ->
                        val token = authToken ?: return@HomeScreen
                        scope.launch {
                            routingBusy = true
                            runCatching {
                                withContext(Dispatchers.IO) {
                                    setRoutingMode(bridgeBaseUrl, token, auto)
                                }
                            }.onSuccess {
                                routingMode = if (auto) "auto" else "manual"
                                refreshProviders()
                            }.onFailure {
                                snack(it.message ?: "Could not change routing mode")
                            }
                            routingBusy = false
                        }
                    },
                    onActivateProvider = { provider ->
                        val token = authToken ?: return@HomeScreen
                        scope.launch {
                            busyProviderIds = busyProviderIds + provider.id
                            runCatching {
                                withContext(Dispatchers.IO) {
                                    if (routingMode == "auto") {
                                        setRoutingMode(bridgeBaseUrl, token, false)
                                    }
                                    activateAiProvider(bridgeBaseUrl, token, provider.id)
                                }
                            }.onSuccess {
                                routingMode = "manual"
                                aiProviders = aiProviders.map {
                                    it.copy(isActive = it.id == provider.id)
                                }
                                activeProviderLabel = provider.label
                                activeProviderType = provider.type
                            }.onFailure {
                                snack(it.message ?: "Could not switch provider")
                            }
                            busyProviderIds = busyProviderIds - provider.id
                        }
                    },
                    sessionName = sessionName,
                    exportExchanges = exportExchanges,
                    exporting = exportingConversation,
                    onExportToPc = { selected ->
                        val token = authToken
                        if (token.isNullOrBlank()) {
                            snack("Pair with your PC first")
                            return@HomeScreen
                        }
                        if (selected.isEmpty()) {
                            snack("Select at least one exchange")
                            return@HomeScreen
                        }
                        val markdown = buildConversationMarkdown(selected, sessionName)
                        scope.launch {
                            exportingConversation = true
                            runCatching {
                                withContext(Dispatchers.IO) {
                                    exportConversationToPc(
                                        bridgeBaseUrl,
                                        token,
                                        selectedProjectId,
                                        defaultExportFilename(sessionName),
                                        markdown,
                                    )
                                }
                            }.onSuccess { path ->
                                snack("Saved on PC: $path")
                            }.onFailure {
                                snack(it.message ?: "Export failed")
                            }
                            exportingConversation = false
                        }
                    },
                    onExportShare = { selected ->
                        if (selected.isEmpty()) {
                            snack("Select at least one exchange")
                            return@HomeScreen
                        }
                        val markdown = buildConversationMarkdown(selected, sessionName)
                        runCatching {
                            shareConversationMarkdown(
                                context,
                                defaultExportFilename(sessionName),
                                markdown,
                            )
                        }.onFailure {
                            snack("Share failed")
                        }
                    },
                )
                }

                BottomTab.Activity -> ActivityScreen(
                    section = activitySection,
                    onSectionChange = { activitySection = it },
                    loadingDigest = loadingDigest,
                    digest = digestInfo,
                    workflowLog = remember(workflowLog, bridgeActivity) {
                        (workflowLog + bridgeActivity).sortedBy { it.timestampMs }
                    },
                    logFilter = logFilter,
                    onLogFilterChange = { logFilter = it },
                    onRefreshDigest = {
                        scope.launch {
                            val t = authToken ?: return@launch
                            loadingDigest = true
                            runCatching {
                                withContext(Dispatchers.IO) { fetchDailyDigest(bridgeBaseUrl, t) }
                            }.onSuccess { digestInfo = it }
                            loadingDigest = false
                        }
                    },
                    loadingCosts = loadingCosts,
                    costs = costDashboard,
                    onRefreshCosts = { refreshCosts() },
                    onSetCostLimits = { monthly, daily ->
                        val token = authToken ?: return@ActivityScreen
                        scope.launch {
                            savingCostLimits = true
                            runCatching {
                                withContext(Dispatchers.IO) {
                                    setCostLimits(bridgeBaseUrl, token, monthly, daily)
                                }
                            }.onSuccess {
                                snack("Limits updated")
                                refreshCosts()
                            }.onFailure {
                                snack(it.message ?: "Could not update limits")
                            }
                            savingCostLimits = false
                        }
                    },
                    savingCostLimits = savingCostLimits,
                    onRefreshLog = {
                        scope.launch {
                            val t = authToken
                            if (t.isNullOrBlank()) {
                                snack("Pair with your PC to pull bridge activity")
                                return@launch
                            }
                            loadingBridgeActivity = true
                            runCatching {
                                withContext(Dispatchers.IO) { fetchBridgeActivity(bridgeBaseUrl, t) }
                            }.onSuccess {
                                bridgeActivity = it
                                snack("Pulled latest bridge activity")
                            }.onFailure {
                                snack(it.message ?: "Could not load bridge activity")
                            }
                            loadingBridgeActivity = false
                        }
                    },
                    loadingLog = loadingBridgeActivity,
                    loadingApprovals = loadingPendingApprovals,
                    approvals = pendingApprovals,
                    approvingIds = approvingTaskIds,
                    denyingIds = denyingTaskIds,
                    onRefreshApprovals = {
                        scope.launch {
                            val t = authToken ?: return@launch
                            loadingPendingApprovals = true
                            runCatching {
                                withContext(Dispatchers.IO) { fetchPendingApprovals(bridgeBaseUrl, t) }
                            }.onSuccess { pendingApprovals = it }
                            loadingPendingApprovals = false
                        }
                    },
                    onApprove = { item ->
                        scope.launch {
                            val t = authToken ?: return@launch
                            if (!verifyBiometric()) {
                                snack("Biometric check canceled")
                                return@launch
                            }
                            approvingTaskIds = approvingTaskIds + item.taskId
                            runCatching {
                                withContext(Dispatchers.IO) {
                                    approvePendingTask(bridgeBaseUrl, t, item.taskId)
                                }
                            }.onSuccess {
                                pendingApprovals = pendingApprovals.filterNot { it.taskId == item.taskId }
                                appendWorkflow("Approved ${item.taskId}", WorkflowKind.Success)
                                snack("Approved")
                            }.onFailure { snack("Approval failed") }
                            approvingTaskIds = approvingTaskIds - item.taskId
                        }
                    },
                    onDeny = { item ->
                        scope.launch {
                            val t = authToken ?: return@launch
                            if (!verifyBiometric()) {
                                snack("Biometric check canceled")
                                return@launch
                            }
                            denyingTaskIds = denyingTaskIds + item.taskId
                            runCatching {
                                withContext(Dispatchers.IO) {
                                    denyPendingTask(bridgeBaseUrl, t, item.taskId)
                                }
                            }.onSuccess {
                                pendingApprovals = pendingApprovals.filterNot { it.taskId == item.taskId }
                                appendWorkflow("Denied ${item.taskId}", WorkflowKind.Error)
                                snack("Denied")
                            }.onFailure { snack("Deny failed") }
                            denyingTaskIds = denyingTaskIds - item.taskId
                        }
                    },
                    outboundDrafts = outboundDrafts,
                    loadingDrafts = loadingDrafts,
                    busyDraftIds = busyDraftIds,
                    isPairedForDrafts = hasSession,
                    onRefreshDrafts = { refreshDrafts(showErrors = true) },
                    onApproveDraft = { draft ->
                        val token = authToken ?: return@ActivityScreen
                        scope.launch {
                            busyDraftIds = busyDraftIds + draft.id
                            runCatching {
                                withContext(Dispatchers.IO) { approveDraft(bridgeBaseUrl, token, draft.id) }
                            }.onSuccess {
                                outboundDrafts = outboundDrafts.filterNot { it.id == draft.id }
                                snack("Draft approved")
                            }.onFailure { snack(it.message ?: "Approve failed") }
                            busyDraftIds = busyDraftIds - draft.id
                        }
                    },
                    onRejectDraft = { draft ->
                        val token = authToken ?: return@ActivityScreen
                        scope.launch {
                            busyDraftIds = busyDraftIds + draft.id
                            runCatching {
                                withContext(Dispatchers.IO) { rejectDraft(bridgeBaseUrl, token, draft.id) }
                            }.onSuccess {
                                outboundDrafts = outboundDrafts.filterNot { it.id == draft.id }
                                snack("Draft rejected")
                            }.onFailure { snack(it.message ?: "Reject failed") }
                            busyDraftIds = busyDraftIds - draft.id
                        }
                    },
                    onCreateSampleDraft = {
                        val token = authToken ?: return@ActivityScreen
                        scope.launch {
                            runCatching {
                                withContext(Dispatchers.IO) {
                                    createOutboundDraft(
                                        bridgeBaseUrl,
                                        token,
                                        "email",
                                        "Sample outbound mail",
                                        "Draft-only test — Approve does not send until a connector is configured.",
                                    )
                                }
                            }.onSuccess {
                                refreshDrafts()
                                snack("Draft created")
                            }.onFailure { snack(it.message ?: "Could not create draft") }
                        }
                    },
                )

                BottomTab.Connection -> ConnectionScreen(
                    diagnostics = connectionDiagnostics,
                    bridgeBaseUrl = bridgeBaseUrl,
                    onBridgeUrlChange = { bridgeBaseUrl = it.trim() },
                    pairingCode = pairingCode,
                    onPairingCodeChange = { pairingCode = it },
                    isPaired = hasSession,
                    pairingStatus = pairingStatus,
                    pairingInProgress = pairingInProgress,
                    onTestConnection = {
                        scope.launch {
                            val d = withContext(Dispatchers.IO) {
                                evaluateConnectionDiagnostics(context, bridgeBaseUrl)
                            }
                            connectionDiagnostics = d
                            pairingStatus = d.statusMessage
                            snack(if (d.bridgeReachable) "Bridge reachable" else "Bridge not reachable")
                        }
                    },
                    onConnect = { pairWithPc() },
                    onPairWithTicket = { url, ticket -> pairWithQrTicket(url, ticket) },
                    onDisconnect = {
                        scope.launch {
                            if (!verifyBiometric()) return@launch
                            val tokenToRevoke = session?.token
                            if (!tokenToRevoke.isNullOrBlank() && bridgeBaseUrl.isNotBlank()) {
                                runCatching {
                                    withContext(Dispatchers.IO) {
                                        revokeSessionOnBridge(bridgeBaseUrl, tokenToRevoke)
                                    }
                                }
                            }
                            session = null
                            clearSession(context)
                            pairingStatus = "Disconnected."
                            snack("Disconnected")
                        }
                    },
                    onOpenTailscale = { openTailscaleApp(context) },
                    bridgeHost = bridgeHost
                )

                BottomTab.Settings -> SettingsScreen(
                    paletteId = paletteId,
                    themeMode = themeMode,
                    onPaletteChange = { next ->
                        paletteId = next
                        savePaletteId(context, next)
                    },
                    onThemeModeChange = { next ->
                        themeMode = next
                        saveThemeMode(context, next)
                    },
                    versionName = displayedVersionName,
                    updateStatus = updateStatus,
                    updateAvailable = updateAvailable,
                    checkingUpdate = checkingUpdate,
                    installingUpdate = installingUpdate,
                    buildingUpdate = buildingUpdate,
                    backingUp = backingUp,
                    buildStatus = buildStatus,
                    providers = sortedProviders,
                    pinnedProviderIds = pinnedProviderIds,
                    loadingProviders = loadingProviders,
                    busyProviderIds = busyProviderIds,
                    testingProviderIds = testingProviderIds,
                    providerHealth = providerHealth,
                    routingMode = routingMode,
                    routingBusy = routingBusy,
                    onToggleAutoRouting = { auto ->
                        val token = authToken ?: return@SettingsScreen
                        scope.launch {
                            routingBusy = true
                            runCatching {
                                withContext(Dispatchers.IO) {
                                    setRoutingMode(bridgeBaseUrl, token, auto)
                                }
                            }.onSuccess {
                                routingMode = if (auto) "auto" else "manual"
                                refreshProviders()
                            }.onFailure {
                                snack(it.message ?: "Could not change routing mode")
                            }
                            routingBusy = false
                        }
                    },
                    lanDiscoverEnabled = lanDiscoverEnabled,
                    lanDiscoverBusy = lanDiscoverBusy,
                    onToggleLanDiscover = { enabled ->
                        val token = authToken ?: return@SettingsScreen
                        scope.launch {
                            lanDiscoverBusy = true
                            runCatching {
                                withContext(Dispatchers.IO) {
                                    setLanDiscoverEnabled(bridgeBaseUrl, token, enabled)
                                }
                            }.onSuccess {
                                lanDiscoverEnabled = enabled
                            }.onFailure {
                                snack(it.message ?: "Could not update LAN discover")
                            }
                            lanDiscoverBusy = false
                        }
                    },
                    isPaired = hasSession,
                    onTogglePinProvider = { provider ->
                        pinnedProviderIds = if (provider.id in pinnedProviderIds) {
                            pinnedProviderIds - provider.id
                        } else {
                            pinnedProviderIds + provider.id
                        }
                        savePinnedProviderIds(context, pinnedProviderIds)
                    },
                    onActivateProvider = { provider ->
                        val token = authToken ?: return@SettingsScreen
                        scope.launch {
                            busyProviderIds = busyProviderIds + provider.id
                            runCatching {
                                withContext(Dispatchers.IO) {
                                    activateAiProvider(bridgeBaseUrl, token, provider.id)
                                }
                            }.onSuccess {
                                aiProviders = aiProviders.map {
                                    it.copy(isActive = it.id == provider.id)
                                }
                                activeProviderLabel = provider.label
                                activeProviderType = provider.type
                            }.onFailure {
                                snack(it.message ?: "Could not switch provider")
                            }
                            busyProviderIds = busyProviderIds - provider.id
                        }
                    },
                    onTestProvider = { provider ->
                        val token = authToken ?: return@SettingsScreen
                        scope.launch {
                            testingProviderIds = testingProviderIds + provider.id
                            runCatching {
                                withContext(Dispatchers.IO) {
                                    testAiProvider(bridgeBaseUrl, token, provider.id)
                                }
                            }.onSuccess { res ->
                                providerHealth = providerHealth + (provider.id to res)
                                if (!res.ok) {
                                    snack("${provider.label}: ${res.detail.ifBlank { "check failed" }}")
                                }
                            }.onFailure {
                                val detail = it.message ?: "Connection check failed"
                                providerHealth = providerHealth + (provider.id to ProviderTestResult(false, detail))
                                snack(detail)
                            }
                            testingProviderIds = testingProviderIds - provider.id
                        }
                    },
                    onEditProvider = { provider ->
                        editProviderError = ""
                        editingProvider = provider
                    },
                    onDeleteProvider = { provider ->
                        val token = authToken ?: return@SettingsScreen
                        scope.launch {
                            busyProviderIds = busyProviderIds + provider.id
                            runCatching {
                                withContext(Dispatchers.IO) {
                                    deleteAiProvider(bridgeBaseUrl, token, provider.id)
                                }
                            }.onSuccess {
                                snack("${provider.label} removed")
                                refreshProviders()
                            }.onFailure {
                                snack(it.message ?: "Could not remove provider")
                            }
                            busyProviderIds = busyProviderIds - provider.id
                        }
                    },
                    onRefreshProviders = { refreshProviders(showErrors = true) },
                    onAddProviderRequest = {
                        addProviderStatus = ""
                        showAddProviderDialog = true
                    },
                    rules = linkRules,
                    loadingRules = loadingRules,
                    busyRuleIds = busyRuleIds,
                    addingRule = addingRule,
                    onRefreshRules = { refreshRules(showErrors = true) },
                    onAddRule = { ruleScope, targetId, title, text, vaultNotes ->
                        val token = authToken ?: return@SettingsScreen
                        scope.launch {
                            addingRule = true
                            runCatching {
                                withContext(Dispatchers.IO) {
                                    addLinkRule(bridgeBaseUrl, token, ruleScope, targetId, title, text, vaultNotes)
                                }
                            }.onSuccess {
                                refreshRules()
                                snack("Rule added")
                            }.onFailure {
                                snack(it.message ?: "Could not add rule")
                            }
                            addingRule = false
                        }
                    },
                    onToggleRule = { rule, enabled ->
                        val token = authToken ?: return@SettingsScreen
                        val previous = linkRules
                        linkRules = linkRules.map {
                            if (it.id == rule.id) it.copy(enabled = enabled) else it
                        }
                        scope.launch {
                            busyRuleIds = busyRuleIds + rule.id
                            runCatching {
                                withContext(Dispatchers.IO) {
                                    setRuleEnabled(bridgeBaseUrl, token, rule.id, enabled)
                                }
                            }.onFailure {
                                linkRules = previous
                                snack(it.message ?: "Could not update rule")
                            }
                            busyRuleIds = busyRuleIds - rule.id
                        }
                    },
                    onDeleteRule = { rule ->
                        val token = authToken ?: return@SettingsScreen
                        scope.launch {
                            busyRuleIds = busyRuleIds + rule.id
                            runCatching {
                                withContext(Dispatchers.IO) {
                                    deleteLinkRule(bridgeBaseUrl, token, rule.id)
                                }
                            }.onSuccess {
                                linkRules = linkRules.filterNot { it.id == rule.id }
                                snack("Rule deleted")
                            }.onFailure {
                                snack(it.message ?: "Could not delete rule")
                            }
                            busyRuleIds = busyRuleIds - rule.id
                        }
                    },
                    memoryEntries = memoryEntries,
                    loadingMemory = loadingMemory,
                    addingMemory = addingMemory,
                    activeProviderType = activeProviderType,
                    onRefreshMemory = { refreshMemory(showErrors = true) },
                    onAddMemory = { providerKey, text ->
                        val token = authToken ?: return@SettingsScreen
                        scope.launch {
                            addingMemory = true
                            runCatching {
                                withContext(Dispatchers.IO) {
                                    addMemoryEntry(bridgeBaseUrl, token, providerKey, text)
                                }
                            }.onSuccess {
                                refreshMemory()
                                snack("Memory saved")
                            }.onFailure {
                                snack(it.message ?: "Could not save memory")
                            }
                            addingMemory = false
                        }
                    },
                    onDeleteMemory = { entry ->
                        val token = authToken ?: return@SettingsScreen
                        scope.launch {
                            runCatching {
                                withContext(Dispatchers.IO) {
                                    deleteMemoryEntry(bridgeBaseUrl, token, entry.id)
                                }
                            }.onSuccess {
                                memoryEntries = memoryEntries.filterNot { it.id == entry.id }
                                snack("Forgot")
                            }.onFailure {
                                snack(it.message ?: "Could not delete memory")
                            }
                        }
                    },
                    onClearMemory = { providerKey ->
                        val token = authToken ?: return@SettingsScreen
                        scope.launch {
                            runCatching {
                                withContext(Dispatchers.IO) {
                                    clearMemoryForProvider(bridgeBaseUrl, token, providerKey)
                                }
                            }.onSuccess {
                                memoryEntries = emptyList()
                                snack("Memory cleared")
                            }.onFailure {
                                snack(it.message ?: "Could not clear memory")
                            }
                        }
                    },
                    projects = projects,
                    crashLog = crashLog,
                    sendingCrashLog = sendingCrashLog,
                    onSendCrashLog = {
                        val token = authToken
                        val log = crashLog
                        if (token.isNullOrBlank()) {
                            snack("Pair with your PC first")
                        } else if (log.isNullOrBlank()) {
                            snack("No crash log to send")
                        } else {
                            scope.launch {
                                sendingCrashLog = true
                                runCatching {
                                    withContext(Dispatchers.IO) {
                                        uploadCrashLog(bridgeBaseUrl, token, log)
                                    }
                                }.onSuccess { savedAs ->
                                    appendWorkflow("Crash log sent to PC ($savedAs)", WorkflowKind.Info)
                                    snack("Crash log sent to your PC")
                                }.onFailure {
                                    snack(it.message ?: "Could not send crash log")
                                }
                                sendingCrashLog = false
                            }
                        }
                    },
                    onClearCrashLog = {
                        clearCrashLog(context)
                        crashLog = null
                        snack("Crash log cleared")
                    },
                    onCheckUpdate = {
                        scope.launch {
                            checkingUpdate = true
                            runCatching {
                                withContext(Dispatchers.IO) { checkForUpdate(bridgeBaseUrl) }
                            }.onSuccess { info ->
                                if (info.versionCode > currentAppVersionCode) {
                                    savePendingUpdateInfo(context, info)
                                    updateAvailable = true
                                    updateUrl = info.apkUrl
                                    updateSha256 = info.sha256
                                    updateStatus = "Update available: v${info.versionName}"
                                    snack("Update available")
                                } else {
                                    clearPendingUpdateInfo(context)
                                    updateAvailable = false
                                    updateUrl = ""
                                    updateSha256 = null
                                    updateStatus = "You're on the latest version."
                                }
                            }.onFailure {
                                updateStatus = "Update check failed: ${it.message ?: it}"
                            }
                            checkingUpdate = false
                        }
                    },
                    onInstallUpdate = {
                        scope.launch {
                            installingUpdate = true
                            runCatching {
                                val url = resolveApkUrl(bridgeBaseUrl, updateUrl)
                                val expectedSha256 = updateSha256
                                withContext(Dispatchers.IO) {
                                    downloadAndInstallUpdate(
                                        context = context,
                                        apkUrl = url,
                                        currentVersionCode = currentAppVersionCode,
                                        expectedSha256 = expectedSha256,
                                    )
                                }
                            }.onSuccess {
                                clearPendingUpdateInfo(context)
                                snack(
                                    "Tap Install on the Android screen, then reopen Invictus Link."
                                )
                            }.onFailure { snack("Install failed: ${it.message ?: it}") }
                            installingUpdate = false
                        }
                    },
                    onPublishUpdate = {
                        scope.launch {
                            buildingUpdate = true
                            buildStatus = "Publishing on your PC…"
                            runCatching {
                                withContext(Dispatchers.IO) {
                                    startBuildApk(bridgeBaseUrl, authToken)
                                }
                            }.onSuccess {
                                buildStatus = "Publishing in background"
                                LinkBackgroundWork.scheduleBuildWatch(context)
                                snack("Publishing on your PC — we'll notify you when it's ready")
                            }.onFailure {
                                buildStatus = "Publish failed: ${it.message ?: it}"
                                snack("Publish failed")
                            }
                            buildingUpdate = false
                        }
                    },
                    onArchiveVersion = {
                        scope.launch {
                            backingUp = true
                            runCatching {
                                withContext(Dispatchers.IO) {
                                    triggerArchiveApp(bridgeBaseUrl, authToken)
                                }
                            }.onSuccess { snack("Archived on PC: $it") }
                                .onFailure { snack("Archive failed: ${it.message ?: it}") }
                            backingUp = false
                        }
                    }
                )
            }
            }
            }
        }

        editingProvider?.let { target ->
            EditProviderDialog(
                provider = target,
                saving = savingProviderEdit,
                errorMessage = editProviderError,
                onSave = { newLabel, newModel, newBaseUrl, newApiKey ->
                    val token = authToken
                    if (token.isNullOrBlank()) {
                        editProviderError = "Pair with your PC first."
                        return@EditProviderDialog
                    }
                    scope.launch {
                        savingProviderEdit = true
                        editProviderError = ""
                        runCatching {
                            withContext(Dispatchers.IO) {
                                updateAiProvider(
                                    baseUrl = bridgeBaseUrl,
                                    token = token,
                                    providerId = target.id,
                                    label = newLabel,
                                    apiKey = newApiKey,
                                    providerBaseUrl = newBaseUrl,
                                    model = newModel,
                                )
                            }
                        }.onSuccess { updated ->
                            aiProviders = aiProviders.map { if (it.id == updated.id) updated else it }
                            if (updated.isActive) {
                                activeProviderLabel = updated.label
                            }
                            editingProvider = null
                            snack("${updated.label} updated")
                        }.onFailure {
                            editProviderError = it.message ?: "Could not update provider"
                        }
                        savingProviderEdit = false
                    }
                },
                onDismiss = {
                    editingProvider = null
                    editProviderError = ""
                },
            )
        }

        if (showAddProviderDialog) {
            LaunchedEffect(showAddProviderDialog, lanDiscoverEnabled, authToken, bridgeBaseUrl) {
                val token = authToken
                if (token.isNullOrBlank()) {
                    discoverScanning = false
                    discoverResults = emptyList()
                    discoverError = null
                    return@LaunchedEffect
                }
                if (!lanDiscoverEnabled) {
                    runCatching {
                        withContext(Dispatchers.IO) { stopLocalDiscover(bridgeBaseUrl, token) }
                    }
                    discoverScanning = false
                    discoverResults = emptyList()
                    discoverError = null
                    return@LaunchedEffect
                }
                runCatching {
                    withContext(Dispatchers.IO) { startLocalDiscover(bridgeBaseUrl, token) }
                }.onSuccess { status ->
                    discoverScanning = status.scanning
                    discoverResults = status.results
                    discoverError = status.error
                }.onFailure {
                    discoverError = it.message
                    discoverScanning = false
                }
                while (true) {
                    delay(700)
                    val status = runCatching {
                        withContext(Dispatchers.IO) { fetchLocalDiscover(bridgeBaseUrl, token) }
                    }.getOrNull() ?: break
                    discoverScanning = status.scanning
                    discoverResults = status.results
                    discoverError = status.error
                    if (!status.scanning) break
                }
            }
            DisposableEffect(Unit) {
                onDispose {
                    val token = authToken
                    if (!token.isNullOrBlank()) {
                        scope.launch {
                            runCatching {
                                withContext(Dispatchers.IO) { stopLocalDiscover(bridgeBaseUrl, token) }
                            }
                        }
                    }
                    discoverScanning = false
                    discoverResults = emptyList()
                    discoverError = null
                }
            }
            AddProviderDialog(
                connecting = addingProvider,
                statusMessage = addProviderStatus,
                lanDiscoverEnabled = lanDiscoverEnabled,
                lanDiscoverBusy = lanDiscoverBusy,
                discoverScanning = discoverScanning,
                discoverResults = discoverResults,
                discoverError = discoverError,
                onToggleLanDiscover = { enabled ->
                    val token = authToken ?: return@AddProviderDialog
                    scope.launch {
                        lanDiscoverBusy = true
                        runCatching {
                            withContext(Dispatchers.IO) {
                                setLanDiscoverEnabled(bridgeBaseUrl, token, enabled)
                            }
                        }.onSuccess {
                            lanDiscoverEnabled = enabled
                        }.onFailure {
                            snack(it.message ?: "Could not update LAN discover")
                        }
                        lanDiscoverBusy = false
                    }
                },
                onConnect = { type, apiKey, providerBaseUrl, model ->
                    val token = authToken
                    if (token.isNullOrBlank()) {
                        addProviderStatus = "Pair with your PC first."
                        return@AddProviderDialog
                    }
                    scope.launch {
                        addingProvider = true
                        addProviderStatus = "Connecting…"
                        runCatching {
                            withContext(Dispatchers.IO) {
                                stopLocalDiscover(bridgeBaseUrl, token)
                                addAiProvider(
                                    baseUrl = bridgeBaseUrl,
                                    token = token,
                                    type = type,
                                    apiKey = apiKey.takeIf { it.isNotBlank() },
                                    providerBaseUrl = providerBaseUrl.takeIf { it.isNotBlank() },
                                    model = model.takeIf { it.isNotBlank() },
                                )
                            }
                        }.onSuccess { test ->
                            if (test.ok) {
                                showAddProviderDialog = false
                                snack("Provider connected")
                            } else {
                                // Saved on the PC, but the live check failed — tell the user why.
                                addProviderStatus =
                                    "Saved, but the connection check failed: ${test.detail}"
                                snack("Provider saved — check its status")
                            }
                            refreshProviders()
                        }.onFailure {
                            addProviderStatus = it.message ?: "Could not connect provider"
                        }
                        addingProvider = false
                    }
                },
                onDismiss = {
                    showAddProviderDialog = false
                    addProviderStatus = ""
                },
            )
        }

        if (showSetupWizard) {
            SetupWizardOverlay(
                step = setupStep,
                bridgeUrl = bridgeBaseUrl,
                onBridgeUrlChange = { bridgeBaseUrl = it },
                pairingCode = pairingCode,
                onPairingCodeChange = { pairingCode = it },
                pairingInProgress = pairingInProgress,
                pairingStatus = pairingStatus,
                onNext = { setupStep += 1 },
                onBack = { if (setupStep > 0) setupStep -= 1 },
                onFinish = {
                    pairWithPc(
                        onPaired = {
                            showSetupWizard = false
                            currentTab = BottomTab.Connection
                        },
                    )
                },
                onDismiss = {
                    // Skip leaves setup incomplete so the wizard can return until pairing succeeds.
                    showSetupWizard = false
                },
                onOpenTailscale = { openTailscaleApp(context) },
            )
        }
        }
    }
}

/** True only when the PC actually returned an empty provider list. Fetch failure does not nag. */
internal fun shouldOfferProviderNextStep(providers: List<AiProviderInfo>?): Boolean =
    providers != null && providers.isEmpty()

/** Filters chat turns so each PC session shows only its own conversation log. */
internal fun filterHistoryForSession(
    history: List<PromptExchange>,
    activeSessionId: String,
    defaultProjectId: String,
): List<PromptExchange> = history.filter { ex ->
    ex.projectId == activeSessionId ||
        (ex.projectId.isBlank() && activeSessionId == defaultProjectId)
}
