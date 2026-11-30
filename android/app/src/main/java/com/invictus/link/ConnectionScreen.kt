package com.invictus.link

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material.icons.outlined.QrCodeScanner
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.journeyapps.barcodescanner.ScanContract
import com.journeyapps.barcodescanner.ScanOptions

@Composable
fun ConnectionScreen(
    diagnostics: ConnectionDiagnostics,
    bridgeBaseUrl: String,
    onBridgeUrlChange: (String) -> Unit,
    pairingCode: String,
    onPairingCodeChange: (String) -> Unit,
    isPaired: Boolean,
    pairingStatus: String,
    pairingInProgress: Boolean,
    onTestConnection: () -> Unit,
    onConnect: () -> Unit,
    onPairWithTicket: (String, String) -> Unit = { _, _ -> },
    onDisconnect: () -> Unit,
    onOpenTailscale: () -> Unit,
    bridgeHost: String,
) {
    val statusTone = when {
        isPaired && diagnostics.isReady -> StatusTone.Success
        pairingInProgress -> StatusTone.Active
        diagnostics.bridgeReachable -> StatusTone.Warning
        else -> StatusTone.Neutral
    }
    val statusLabel = when {
        isPaired && diagnostics.isReady -> "Connected to your PC"
        isPaired -> "Paired — checking bridge"
        pairingInProgress -> "Connecting…"
        else -> "Not connected"
    }
    var scanHint by remember { mutableStateOf("") }
    var manualExpanded by remember { mutableStateOf(false) }
    val scanLauncher = rememberLauncherForActivityResult(ScanContract()) { result ->
        val contents = result.contents?.trim()
        if (!contents.isNullOrBlank()) {
            when (val parsed = parsePairingQrPayload(contents)) {
                is PairingQrResult.OneTimeTicket -> {
                    scanHint = "Pairing with your PC…"
                    onPairWithTicket(parsed.baseUrl, parsed.ticket)
                }
                is PairingQrResult.UrlOnly -> {
                    onBridgeUrlChange(parsed.baseUrl)
                    manualExpanded = true
                    scanHint = "Bridge URL filled from QR"
                }
                PairingQrResult.Invalid -> {
                    scanHint = "That QR doesn't look like an Invictus Link pairing code"
                }
            }
        }
    }
    val launchScan = launchScan@{
        runCatching {
            scanLauncher.launch(
                ScanOptions().apply {
                    setDesiredBarcodeFormats(ScanOptions.QR_CODE)
                    setPrompt("Point at the QR on your PC screen")
                    setBeepEnabled(false)
                    setOrientationLocked(false)
                    setCaptureActivity(LinkQrCaptureActivity::class.java)
                },
            )
        }.onFailure { scanHint = "Could not open the scanner" }
        return@launchScan
    }
    val cameraPermissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission(),
    ) { granted ->
        if (granted) launchScan() else scanHint = "Camera permission is needed to scan"
    }
    val context = LocalContext.current
    val requestScan = {
        val granted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.CAMERA,
        ) == PackageManager.PERMISSION_GRANTED
        if (granted) {
            launchScan()
        } else {
            cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .invictusScreenPadding(),
        verticalArrangement = Arrangement.spacedBy(InvictusDimens.sectionGap),
    ) {
        InvictusSectionHeader(
            title = "Connection",
            subtitle = "Secure link between your phone and PC bridge",
        )

        ConnectionHeroCard(
            statusTone = statusTone,
            statusLabel = statusLabel,
            statusMessage = diagnostics.statusMessage,
            diagnostics = diagnostics,
            isPaired = isPaired,
            pairingInProgress = pairingInProgress,
            onTestConnection = onTestConnection,
            onOpenTailscale = onOpenTailscale,
        )

        if (!isPaired) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                InvictusPrimaryButton(
                    onClick = requestScan,
                    modifier = Modifier.fillMaxWidth(),
                    enabled = !pairingInProgress,
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Icon(
                            Icons.Outlined.QrCodeScanner,
                            contentDescription = null,
                            modifier = Modifier.size(20.dp),
                        )
                        Text(if (pairingInProgress) "Pairing…" else "Scan Pairing QR")
                    }
                }
                Text(
                    if (scanHint.isNotBlank()) scanHint
                    else "Point your camera at the 1-scan QR in Invictus Link on your PC.",
                    style = MaterialTheme.typography.bodySmall,
                    color = if (scanHint.isNotBlank()) InvictusBrand.Accent else InvictusBrand.Muted,
                )
            }

            // Collapsible manual fallback (URL + Pairing Code)
            val manualChevron by animateFloatAsState(
                targetValue = if (manualExpanded) 180f else 0f,
                label = "manualPairChevron",
            )
            val view = LocalView.current
            InvictusCard {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable {
                            performTapHaptic(view)
                            manualExpanded = !manualExpanded
                        },
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            "Manual pairing",
                            style = MaterialTheme.typography.titleSmall,
                            color = InvictusBrand.White,
                        )
                        Text(
                            "Enter bridge URL and pairing code manually",
                            style = MaterialTheme.typography.bodySmall,
                            color = InvictusBrand.Muted,
                        )
                    }
                    Icon(
                        Icons.Default.ExpandMore,
                        contentDescription = if (manualExpanded) "Hide manual pairing" else "Show manual pairing",
                        tint = InvictusBrand.Muted,
                        modifier = Modifier.rotate(manualChevron),
                    )
                }
                AnimatedVisibility(
                    visible = manualExpanded,
                    enter = fadeIn() + expandVertically(),
                    exit = fadeOut() + shrinkVertically(),
                ) {
                    var showPairingCode by remember { mutableStateOf(false) }
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        HorizontalDivider(color = InvictusBrand.Hairline)
                        InvictusTextField(
                            value = bridgeBaseUrl,
                            onValueChange = onBridgeUrlChange,
                            label = "Bridge URL",
                            placeholder = "http://100.64.0.1:3003",
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri),
                            trailingIcon = {
                                IconButton(onClick = requestScan) {
                                    Icon(
                                        Icons.Outlined.QrCodeScanner,
                                        contentDescription = "Scan QR code from PC",
                                        tint = InvictusBrand.Accent,
                                    )
                                }
                            },
                        )
                        InvictusTextField(
                            value = pairingCode,
                            onValueChange = onPairingCodeChange,
                            label = "Pairing code",
                            keyboardOptions = KeyboardOptions(
                                keyboardType = KeyboardType.Password,
                                autoCorrect = false,
                            ),
                            visualTransformation = if (showPairingCode) VisualTransformation.None else PasswordVisualTransformation(),
                            trailingIcon = {
                                IconButton(onClick = { showPairingCode = !showPairingCode }) {
                                    Icon(
                                        imageVector = if (showPairingCode) Icons.Filled.VisibilityOff else Icons.Filled.Visibility,
                                        contentDescription = if (showPairingCode) "Hide pairing code" else "Show pairing code",
                                        tint = InvictusBrand.TextSecondary,
                                    )
                                }
                            },
                        )
                        InvictusPrimaryButton(
                            onClick = onConnect,
                            modifier = Modifier.fillMaxWidth(),
                            enabled = !pairingInProgress && pairingCode.isNotBlank() && bridgeBaseUrl.isNotBlank(),
                        ) {
                            Text(if (pairingInProgress) "Connecting…" else "Connect")
                        }
                    }
                }
            }
        } else {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                InvictusTextField(
                    value = bridgeBaseUrl,
                    onValueChange = onBridgeUrlChange,
                    label = "Bridge URL",
                    placeholder = "http://100.64.0.1:3003",
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri),
                    trailingIcon = {
                        IconButton(onClick = requestScan) {
                            Icon(
                                Icons.Outlined.QrCodeScanner,
                                contentDescription = "Scan QR code from PC",
                                tint = InvictusBrand.Accent,
                            )
                        }
                    },
                )
                if (scanHint.isNotBlank()) {
                    Text(
                        scanHint,
                        style = MaterialTheme.typography.bodySmall,
                        color = InvictusBrand.Accent,
                    )
                }
            }
            InvictusTextField(
                value = "••••••••••••",
                onValueChange = {},
                label = "Pairing code",
                readOnly = true,
                enabled = false,
                trailingIcon = {
                    Icon(Icons.Default.CheckCircle, null, tint = InvictusBrand.Success)
                },
            )
            if (bridgeHost.isNotBlank()) {
                Text(
                    "Reachable at $bridgeHost",
                    style = MaterialTheme.typography.bodySmall,
                    color = InvictusBrand.Success,
                )
            }
            InvictusSecondaryButton(
                onClick = onDisconnect,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text("Disconnect")
            }
        }

        if (pairingStatus.isNotBlank()) {
            Text(
                pairingStatus,
                style = MaterialTheme.typography.bodySmall,
                color = InvictusBrand.Muted,
            )
        }
    }
}

/** Single hero status card: big dot + status + expandable checklist + actions. */
@Composable
private fun ConnectionHeroCard(
    statusTone: StatusTone,
    statusLabel: String,
    statusMessage: String,
    diagnostics: ConnectionDiagnostics,
    isPaired: Boolean,
    pairingInProgress: Boolean,
    onTestConnection: () -> Unit,
    onOpenTailscale: () -> Unit,
) {
    var expanded by remember { mutableStateOf(false) }
    val view = LocalView.current
    val dotColor = when (statusTone) {
        StatusTone.Success -> InvictusBrand.Success
        StatusTone.Warning -> InvictusBrand.Warning
        StatusTone.Active -> InvictusBrand.Accent
        StatusTone.Error -> InvictusBrand.Error
        StatusTone.Neutral -> InvictusBrand.Muted
    }
    val dotAlpha = if (pairingInProgress) {
        val pulse = rememberInfiniteTransition(label = "connPulse")
        val pulseAlpha by pulse.animateFloat(
            initialValue = 0.5f,
            targetValue = 1f,
            animationSpec = infiniteRepeatable(
                animation = tween(700),
                repeatMode = RepeatMode.Reverse,
            ),
            label = "connPulseAlpha",
        )
        pulseAlpha
    } else {
        1f
    }
    val chevronRotation by animateFloatAsState(
        targetValue = if (expanded) 180f else 0f,
        label = "connChevron",
    )

    InvictusCard {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                ) {
                    performTapHaptic(view)
                    expanded = !expanded
                },
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(14.dp)
                    .clip(CircleShape)
                    .background(dotColor.copy(alpha = dotAlpha)),
            )
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(
                    statusLabel,
                    style = MaterialTheme.typography.titleMedium,
                    color = InvictusBrand.White,
                )
                Text(
                    statusMessage,
                    style = MaterialTheme.typography.bodySmall,
                    color = InvictusBrand.Muted,
                )
            }
            Icon(
                Icons.Default.ExpandMore,
                contentDescription = if (expanded) "Hide checklist" else "Show checklist",
                tint = InvictusBrand.Muted,
                modifier = Modifier.rotate(chevronRotation),
            )
        }
        AnimatedVisibility(
            visible = expanded,
            enter = fadeIn() + expandVertically(),
            exit = fadeOut() + shrinkVertically(),
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                HorizontalDivider(color = InvictusBrand.Hairline)
                InvictusChecklistRow(
                    label = diagnostics.vpnChecklistLabel,
                    done = diagnostics.vpnChecklistDone,
                )
                InvictusChecklistRow("Bridge reachable", diagnostics.bridgeReachable)
                InvictusChecklistRow("Paired with PC", isPaired)
            }
        }
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            InvictusSecondaryButton(
                onClick = onTestConnection,
                modifier = Modifier.weight(1f),
            ) {
                Text("Test connection")
            }
            if (diagnostics.showOpenTailscale) {
                InvictusSecondaryButton(
                    onClick = onOpenTailscale,
                    modifier = Modifier.weight(1f),
                ) {
                    Text("Open Tailscale")
                }
            }
        }
    }
}

@Composable
fun ConnectionChecklist(diagnostics: ConnectionDiagnostics, isPaired: Boolean) {
    InvictusCard {
        Text("Connection checklist", style = MaterialTheme.typography.titleSmall, color = InvictusBrand.White)
        InvictusChecklistRow(
            label = diagnostics.vpnChecklistLabel,
            done = diagnostics.vpnChecklistDone,
        )
        InvictusChecklistRow("Bridge reachable", diagnostics.bridgeReachable)
        InvictusChecklistRow("Paired with PC", isPaired)
    }
}
