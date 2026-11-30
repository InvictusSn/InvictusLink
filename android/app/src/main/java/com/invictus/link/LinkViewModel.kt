package com.invictus.link

import android.app.Application
import android.content.Context
import android.graphics.Bitmap
import androidx.compose.runtime.Composable
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalContext
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.ViewModelProvider

private const val VM_PREF_SETUP_COMPLETE = "setup_complete"

/**
 * Configuration-change-resilient state holder for Invictus Link (Phase 3 — #21).
 * Centralizes UI state, persisted store hydration, and speech helper lifecycle so
 * screen rotations and foldable transitions preserve active sessions and threads.
 */
class LinkViewModel(application: Application) : AndroidViewModel(application) {
    private val appContext: Context = application.applicationContext
    private val prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    val currentAppVersionCodeState = mutableIntStateOf(getAppVersionCode(appContext))
    val displayedVersionNameState = mutableStateOf(getAppVersionName(appContext))

    val resumeTickState = mutableIntStateOf(0)
    val isForegroundState = mutableStateOf(true)

    // Appearance & navigation
    val paletteIdState = mutableStateOf(loadSavedPaletteId(appContext))
    val themeModeState = mutableStateOf(loadSavedThemeMode(appContext))
    val currentTabState = mutableStateOf(BottomTab.Home)
    val activitySectionState = mutableStateOf(ActivitySection.Log)
    val logFilterState = mutableStateOf<WorkflowKind?>(null)

    // Connection & auth
    val bridgeBaseUrlState = mutableStateOf(loadSavedBridgeUrl(appContext))
    val pairingCodeState = mutableStateOf("")
    val sessionState = mutableStateOf<SessionInfo?>(null)
    val pairingInProgressState = mutableStateOf(false)
    val pairingStatusState = mutableStateOf("Not paired yet.")
    val connectionDiagnosticsState = mutableStateOf(ConnectionDiagnostics())

    // Chat, active run, attachments & templates
    val promptState = mutableStateOf("")
    val activePromptState = mutableStateOf<String?>(null)
    val statusState = mutableStateOf("")
    val resultState = mutableStateOf("")
    val sendingState = mutableStateOf(false)
    val elapsedSecState = mutableStateOf(0)
    val promptHistoryState = mutableStateOf(loadPromptHistory(appContext))
    val projectsState = mutableStateOf(listOf<ProjectInfo>())
    val selectedProjectIdState = mutableStateOf(loadSelectedProjectId(appContext))
    val promptQueueState = mutableStateOf(listOf<QueuedPrompt>())
    val dictatingState = mutableStateOf(false)
    val voiceModeState = mutableStateOf(false)
    val lastGeneratedImagePathState = mutableStateOf<String?>(null)
    val fullscreenImageBitmapState = mutableStateOf<Bitmap?>(null)
    val lastRoutingNoteState = mutableStateOf<String?>(null)
    val lastGrokCostUsdState = mutableStateOf<Double?>(null)
    val pendingAttachmentsState = mutableStateOf(listOf<PendingAttachment>())
    val promptTemplatesState = mutableStateOf(loadPromptTemplates(appContext))
    val exportingConversationState = mutableStateOf(false)
    val foregroundTaskIdState = mutableStateOf<String?>(null)
    val activeWatchTaskIdState = mutableStateOf<String?>(null)
    val seenCompletionKeysState = mutableStateOf(loadSeenCompletionKeys(appContext))
    val completionKeysInitializedState = mutableStateOf(false)

    // Updates & remote build
    val checkingUpdateState = mutableStateOf(false)
    val updateAvailableState = mutableStateOf(false)
    val updateStatusState = mutableStateOf("Tap Check for update to see if a newer build is available.")
    val updateUrlState = mutableStateOf("")
    val updateSha256State = mutableStateOf<String?>(null)
    val installingUpdateState = mutableStateOf(false)
    val buildingUpdateState = mutableStateOf(false)
    val backingUpState = mutableStateOf(false)
    val buildStatusState = mutableStateOf("")

    // Activity, approvals, drafts, digest & costs
    val workflowLogState = mutableStateOf(loadWorkflowLog(appContext))
    val bridgeActivityState = mutableStateOf(listOf<WorkflowEntry>())
    val loadingBridgeActivityState = mutableStateOf(false)
    val pendingApprovalsState = mutableStateOf(listOf<PendingApprovalItem>())
    val knownApprovalIdsState = mutableStateOf<Set<String>?>(null)
    val loadingPendingApprovalsState = mutableStateOf(false)
    val approvingTaskIdsState = mutableStateOf(setOf<String>())
    val denyingTaskIdsState = mutableStateOf(setOf<String>())
    val digestInfoState = mutableStateOf<DailyDigestInfo?>(null)
    val loadingDigestState = mutableStateOf(false)
    val outboundDraftsState = mutableStateOf(listOf<OutboundDraft>())
    val loadingDraftsState = mutableStateOf(false)
    val busyDraftIdsState = mutableStateOf(setOf<String>())
    val costDashboardState = mutableStateOf<CostDashboardInfo?>(null)
    val loadingCostsState = mutableStateOf(false)
    val savingCostLimitsState = mutableStateOf(false)

    // Providers, discovery, rules & memory
    val aiProvidersState = mutableStateOf(listOf<AiProviderInfo>())
    val pinnedProviderIdsState = mutableStateOf(loadPinnedProviderIds(appContext))
    val activeProviderLabelState = mutableStateOf<String?>(null)
    val activeProviderTypeState = mutableStateOf<String?>(null)
    val routingModeState = mutableStateOf("manual")
    val routingBusyState = mutableStateOf(false)
    val lanDiscoverEnabledState = mutableStateOf(false)
    val lanDiscoverBusyState = mutableStateOf(false)
    val discoverScanningState = mutableStateOf(false)
    val discoverResultsState = mutableStateOf(listOf<DiscoveredLocalServer>())
    val discoverErrorState = mutableStateOf<String?>(null)
    val loadingProvidersState = mutableStateOf(false)
    val busyProviderIdsState = mutableStateOf(setOf<String>())
    val testingProviderIdsState = mutableStateOf(setOf<String>())
    val providerHealthState = mutableStateOf<Map<String, ProviderTestResult>>(emptyMap())
    val editingProviderState = mutableStateOf<AiProviderInfo?>(null)
    val savingProviderEditState = mutableStateOf(false)
    val editProviderErrorState = mutableStateOf("")
    val showAddProviderDialogState = mutableStateOf(false)
    val addingProviderState = mutableStateOf(false)
    val addProviderStatusState = mutableStateOf("")
    val linkRulesState = mutableStateOf(listOf<LinkRule>())
    val loadingRulesState = mutableStateOf(false)
    val busyRuleIdsState = mutableStateOf(setOf<String>())
    val addingRuleState = mutableStateOf(false)
    val memoryEntriesState = mutableStateOf(listOf<AssistantMemoryEntry>())
    val loadingMemoryState = mutableStateOf(false)
    val addingMemoryState = mutableStateOf(false)

    // Diagnostics & setup wizard
    val crashLogState = mutableStateOf(readCrashLog(appContext))
    val sendingCrashLogState = mutableStateOf(false)
    val showSetupWizardState = mutableStateOf(false)
    val setupStepState = mutableStateOf(0)

    val speechHelper = LinkSpeechHelper(appContext)

    init {
        // Hydrate saved session locally without retaining an immutable copy after disconnect.
        val savedSession = loadSavedSession(appContext, currentAppVersionCodeState.intValue)
        sessionState.value = savedSession
        pairingStatusState.value = if (savedSession != null) "Paired with your PC." else "Not paired yet."
        showSetupWizardState.value = !prefs.getBoolean(VM_PREF_SETUP_COMPLETE, false) && savedSession == null

        loadActivePhoneTask(appContext)?.let { active ->
            activePromptState.value = active.prompt
        }

        loadPendingUpdateInfo(appContext)?.let { info ->
            if (info.versionCode > currentAppVersionCodeState.intValue) {
                updateAvailableState.value = true
                updateUrlState.value = info.apkUrl
                updateSha256State.value = info.sha256
                updateStatusState.value = "Update available: v${info.versionName}"
            }
        }
    }

    fun appendWorkflow(message: String, kind: WorkflowKind = WorkflowKind.Info) {
        val next = workflowLogState.value + WorkflowEntry(message = message, kind = kind)
        workflowLogState.value = next
        saveWorkflowLog(appContext, next)
    }

    fun appendHistory(exchange: PromptExchange) {
        val next = (promptHistoryState.value + exchange).takeLast(100)
        promptHistoryState.value = next
        savePromptHistory(appContext, next)
    }

    override fun onCleared() {
        speechHelper.release()
        super.onCleared()
    }
}

@Composable
fun rememberLinkViewModel(): LinkViewModel {
    val context = LocalContext.current
    return remember(context) {
        val activity = context as? FragmentActivity
            ?: error("InvictusLinkScreen must be hosted inside a FragmentActivity")
        ViewModelProvider(
            activity,
            ViewModelProvider.AndroidViewModelFactory.getInstance(activity.application),
        )[LinkViewModel::class.java]
    }
}
