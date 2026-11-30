package com.invictus.link

enum class AppScreen {
    Home,
    Activity,
    Connection,
    Settings,
}

enum class ActivitySection {
    Digest,
    Log,
    Approvals,
}

enum class WorkflowKind {
    Info,
    Prompt,
    Build,
    Success,
    Error,
}

enum class ConnectionBannerState {
    Disconnected,
    VpnOnly,
    Ready,
}

data class WorkflowEntry(
    val timestampMs: Long = System.currentTimeMillis(),
    val message: String,
    val kind: WorkflowKind = WorkflowKind.Info,
)

data class ProjectInfo(
    val id: String,
    val name: String,
)

/**
 * An AI provider configured on the PC bridge. API keys stay on the PC —
 * the phone only ever sees the masked tail (e.g. "••••a1b2").
 */
data class AiProviderInfo(
    val id: String,
    val type: String,
    val label: String,
    val model: String,
    val maskedKey: String,
    val baseUrl: String?,
    val isActive: Boolean,
    /** "agent" = full Cursor coding agent, "chat" = conversation only */
    val kind: String,
    val isLocal: Boolean,
    val isBuiltIn: Boolean,
)

data class ProviderTestResult(
    val ok: Boolean,
    val detail: String,
)

/** Bridge /health payload the app cares about. */
data class BridgeHealthInfo(
    val projects: List<ProjectInfo>,
    val activeProviderLabel: String?,
    val activeProviderType: String? = null,
    val routingMode: String = "manual",
)

/** Token usage for a single xAI prompt + response exchange. */
data class TokenUsage(
    val promptTokens: Int,
    val cachedTokens: Int,
    val completionTokens: Int,
    val costUsd: Double,
)

data class ProvidersListResult(
    val providers: List<AiProviderInfo>,
    val routingMode: String,
    val lanDiscoverEnabled: Boolean = false,
)

data class DiscoveredLocalServer(
    val type: String,
    val baseUrl: String,
    val label: String,
    val local: Boolean,
)

data class DiscoverStatusResult(
    val lanDiscoverEnabled: Boolean,
    val scanning: Boolean,
    val results: List<DiscoveredLocalServer>,
    val error: String? = null,
)

/** A file/photo the user attached to the prompt, not yet uploaded. */
data class PendingAttachment(
    val uri: android.net.Uri,
    val name: String,
    val mimeType: String,
    val sizeBytes: Long,
) {
    val isImage: Boolean get() = mimeType.startsWith("image/")
}

data class PromptExchange(
    val timestampMs: Long = System.currentTimeMillis(),
    val prompt: String,
    val response: String,
    val projectId: String,
    val ok: Boolean,
    val taskId: String? = null,
)

data class SessionInfo(
    val token: String,
    val expiresAtMs: Long,
    val startedAtMs: Long,
    val appVersionCode: Int,
)

data class PendingApprovalItem(
    val taskId: String,
    val prompt: String,
    val projectId: String,
    val createdAt: Long,
)

data class DailyDigestInfo(
    val date: String,
    val totalRuns: Int,
    val successCount: Int,
    val failureCount: Int,
    val successRate: Int,
    val timeSavedMinutes: Int,
)

/** A persistent user rule stored on the PC bridge and injected into every prompt. */
data class LinkRule(
    val id: String,
    /** "global" | "provider" | "project" */
    val scope: String,
    /** Provider type for provider scope, session/project id for project scope. */
    val targetId: String?,
    val title: String,
    val text: String,
    val enabled: Boolean,
    val vaultNotes: List<String>,
)

/** Durable remembered facts for an assistant (not standing instructions). */
data class AssistantMemoryEntry(
    val id: String,
    val providerKey: String,
    val projectId: String?,
    val text: String,
    val createdAt: Long,
    val updatedAt: Long,
)

/** Calendar / email / MCP outbound draft — Approve before send/write. */
data class OutboundDraft(
    val id: String,
    val kind: String,
    val title: String,
    val summary: String,
    val status: String,
    val createdAt: Long,
    val result: String? = null,
)

data class QueuedPrompt(
    val id: String,
    val text: String,
)

data class ProviderCostSummary(
    val label: String,
    val isLocal: Boolean,
    val runs: Int,
    val promptTokens: Long,
    val completionTokens: Long,
    val costUsd: Double,
    /** "priced" = live/estimated cost data; "runs_only" = count without billing API. */
    val costTracking: String = "priced",
)

data class UntrackedProviderSummary(
    val label: String,
    val runs: Int,
    val connected: Boolean = false,
)

data class CostAlertInfo(
    /** "warning" | "critical" */
    val level: String,
    val message: String,
)

data class DailyCostPoint(
    val date: String,
    val costUsd: Double,
)

data class CostDashboardInfo(
    /** Bridge-wide spend this month (all sessions/devices on this PC). */
    val todayUsd: Double,
    val monthUsd: Double,
    val monthLabel: String,
    /** Current phone/session only. */
    val deviceTodayUsd: Double = todayUsd,
    val deviceMonthUsd: Double = monthUsd,
    val byProvider: List<ProviderCostSummary>,
    val localRuns: Int,
    val estimatedSavingsUsd: Double,
    /** Estimated savings from Grok prompt caching. */
    val cacheSavingsUsd: Double = 0.0,
    /** Spend across all devices paired to this bridge. */
    val bridgeMonthUsd: Double = 0.0,
    val bridgeTodayUsd: Double = 0.0,
    /** Distinct pairing sessions that sent tasks this month (re-pairing counts separately). */
    val deviceCount: Int = 1,
    val pairingSessionCount: Int = deviceCount,
    val monthlyLimitUsd: Double?,
    val dailyLimitUsd: Double?,
    val alert: CostAlertInfo?,
    val dailyTotals: List<DailyCostPoint>,
    val untrackedProviders: List<UntrackedProviderSummary> = emptyList(),
)

/** A reusable prompt template saved on the phone. {{variables}} are filled on use. */
data class PromptTemplate(
    val id: String,
    val title: String,
    val text: String,
    val createdAt: Long = System.currentTimeMillis(),
    val useCount: Int = 0,
)

data class ConnectionDiagnostics(
    val usesTailscaleAddress: Boolean = false,
    val usesInvictusVpnAddress: Boolean = false,
    val tailscaleInstalled: Boolean = false,
    /** Any Android TRANSPORT_VPN. Not Tailscale-specific. */
    val vpnTransportActive: Boolean = false,
    /** Phone has a 100.64.0.0/10 address (Tailscale CGNAT). */
    val tailscaleAddressOnDevice: Boolean = false,
    /** Phone has a 10.66.66.0/24 address (Invictus WireGuard). */
    val invictusVpnAddressOnDevice: Boolean = false,
    val bridgeReachable: Boolean = false,
) {
    private val vpnRequired: Boolean
        get() = usesTailscaleAddress || usesInvictusVpnAddress

    /** A VPN is up, but neither Tailscale nor Invictus addressing was visible. */
    val vpnIdentityUnknown: Boolean
        get() = vpnTransportActive && !tailscaleAddressOnDevice && !invictusVpnAddressOnDevice

    /**
     * Whether this URL's VPN requirement is met.
     * Tailscale URLs need a Tailscale address, not "some VPN".
     * WireGuard URLs need a VPN (any TRANSPORT_VPN or a 10.66.66.x address).
     * LAN / other URLs do not require a VPN.
     */
    val vpnOkForUrl: Boolean
        get() = when {
            usesTailscaleAddress -> tailscaleAddressOnDevice
            usesInvictusVpnAddress -> vpnTransportActive || invictusVpnAddressOnDevice
            else -> true
        }

    val vpnChecklistLabel: String
        get() = when {
            usesTailscaleAddress && vpnIdentityUnknown -> "VPN on (can't tell which)"
            usesTailscaleAddress -> "Tailscale active"
            usesInvictusVpnAddress -> "VPN active"
            else -> "VPN not required"
        }

    val vpnChecklistDone: Boolean
        get() = when {
            usesTailscaleAddress && vpnIdentityUnknown -> true
            usesTailscaleAddress -> tailscaleAddressOnDevice
            usesInvictusVpnAddress -> vpnTransportActive || invictusVpnAddressOnDevice
            else -> true
        }

    val isReady: Boolean
        get() = bridgeReachable && (!vpnRequired || vpnOkForUrl || vpnIdentityUnknown)

    val bannerState: ConnectionBannerState
        get() = when {
            isReady -> ConnectionBannerState.Ready
            vpnRequired && vpnChecklistDone -> ConnectionBannerState.VpnOnly
            else -> ConnectionBannerState.Disconnected
        }

    val statusMessage: String
        get() = when {
            usesInvictusVpnAddress && !vpnChecklistDone ->
                "Turn on WireGuard on this device to reach your PC."
            usesInvictusVpnAddress && !bridgeReachable ->
                "VPN is on, but your PC bridge isn't responding. Is the bridge running on your PC?"
            usesInvictusVpnAddress && bridgeReachable ->
                "Connected to your PC bridge."
            usesTailscaleAddress && tailscaleAddressOnDevice && !bridgeReachable ->
                "Tailscale is on, but your PC bridge isn't responding."
            usesTailscaleAddress && vpnIdentityUnknown && !bridgeReachable ->
                "A VPN is on, but this app can't tell if it's Tailscale. Open Tailscale to reach this URL."
            usesTailscaleAddress && !tailscaleAddressOnDevice && vpnTransportActive && !bridgeReachable ->
                "A VPN is on, but this phone has no Tailscale address (100.x). Open Tailscale to reach this URL."
            usesTailscaleAddress && !tailscaleAddressOnDevice && !tailscaleInstalled ->
                "Install Tailscale to reach your PC bridge."
            usesTailscaleAddress && !tailscaleAddressOnDevice ->
                "Open Tailscale and connect to your network."
            usesTailscaleAddress && bridgeReachable ->
                "Bridge reachable."
            !usesTailscaleAddress && !usesInvictusVpnAddress && !bridgeReachable ->
                "Your PC isn't reachable. Check the bridge URL and that the bridge is running."
            bridgeReachable -> "Bridge reachable."
            else -> "Checking connection…"
        }

    /** Tailscale button only for Tailscale URLs, and only when Tailscale is not confirmed. */
    val showOpenTailscale: Boolean
        get() = usesTailscaleAddress && !tailscaleAddressOnDevice
}
