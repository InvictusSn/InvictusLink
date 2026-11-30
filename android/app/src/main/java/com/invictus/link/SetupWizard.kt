package com.invictus.link

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material.icons.outlined.QrCodeScanner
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.journeyapps.barcodescanner.ScanContract
import com.journeyapps.barcodescanner.ScanOptions

@Composable
fun SetupWizardOverlay(
    step: Int,
    bridgeUrl: String,
    onBridgeUrlChange: (String) -> Unit,
    pairingCode: String,
    onPairingCodeChange: (String) -> Unit,
    onNext: () -> Unit,
    onBack: () -> Unit,
    onFinish: () -> Unit,
    onDismiss: () -> Unit,
    pairingInProgress: Boolean = false,
    pairingStatus: String = "",
    onOpenTailscale: (() -> Unit)? = null,
) {
    val totalSteps = 3
    val canFinish = !pairingInProgress && bridgeUrl.isNotBlank() && pairingCode.isNotBlank()
    val context = LocalContext.current
    var scanHint by remember { mutableStateOf("") }
    var showPairingCode by remember { mutableStateOf(false) }

    val scanLauncher = rememberLauncherForActivityResult(ScanContract()) { result ->
        val contents = result.contents?.trim()
        if (!contents.isNullOrBlank()) {
            if (contents.startsWith("http://") || contents.startsWith("https://")) {
                onBridgeUrlChange(contents.trimEnd('/'))
                scanHint = "Bridge URL filled from QR"
            } else {
                scanHint = "That QR doesn't look like a bridge URL"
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
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(InvictusBrand.NavyDeep)
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(InvictusDimens.pageHorizontal),
    ) {
        Column(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(InvictusDimens.sectionGap),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (step > 0) {
                    InvictusTextButton(onClick = onBack, enabled = !pairingInProgress) { Text("Back") }
                } else {
                    Spacer(Modifier.size(48.dp))
                }
                InvictusTextButton(onClick = onDismiss, enabled = !pairingInProgress) { Text("Skip") }
            }

            if (step == 0) {
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text(
                        "Invictus Link",
                        style = MaterialTheme.typography.headlineLarge,
                        color = InvictusBrand.White,
                    )
                    Spacer(Modifier.height(8.dp))
                    Text(
                        "Your universe, your way",
                        style = MaterialTheme.typography.titleMedium,
                        color = InvictusBrand.Muted,
                    )
                    Spacer(Modifier.height(24.dp))
                    Text(
                        "Connect your phone to your PC coding agent and AI models — privately, over your own network.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = InvictusBrand.Muted,
                    )
                }
            } else {
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(InvictusDimens.itemGap),
                ) {
                    Text(
                        "Step $step of $totalSteps",
                        style = MaterialTheme.typography.labelMedium,
                        color = InvictusBrand.Accent,
                    )
                    when (step) {
                        1 -> {
                            Text(
                                "Install Tailscale and connect both devices",
                                style = MaterialTheme.typography.titleLarge,
                                color = InvictusBrand.White,
                            )
                            Text(
                                "Easiest path: install Tailscale on this phone and your PC, sign in with the same account, then turn it on. WireGuard is the alternative if you already have a tunnel (for example Invictus Networks).",
                                style = MaterialTheme.typography.bodyMedium,
                                color = InvictusBrand.Muted,
                            )
                            if (onOpenTailscale != null) {
                                Spacer(Modifier.height(8.dp))
                                InvictusSecondaryButton(
                                    onClick = onOpenTailscale,
                                    modifier = Modifier.fillMaxWidth(),
                                ) {
                                    Text("Open Tailscale")
                                }
                            }
                        }
                        2 -> {
                            Text(
                                "Enter your PC bridge URL",
                                style = MaterialTheme.typography.titleLarge,
                                color = InvictusBrand.White,
                            )
                            Text(
                                "Scan the QR code in Link Bridge on your PC, or enter your PC's VPN IP on port 3003 (Tailscale 100.x.x.x or WireGuard 10.66.66.x).",
                                style = MaterialTheme.typography.bodySmall,
                                color = InvictusBrand.Muted,
                            )
                            InvictusTextField(
                                value = bridgeUrl,
                                onValueChange = onBridgeUrlChange,
                                label = "PC bridge URL",
                                placeholder = "http://100.x.x.x:3003",
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri),
                                trailingIcon = {
                                    IconButton(onClick = {
                                        val granted = ContextCompat.checkSelfPermission(
                                            context,
                                            Manifest.permission.CAMERA,
                                        ) == PackageManager.PERMISSION_GRANTED
                                        if (granted) {
                                            launchScan()
                                        } else {
                                            cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
                                        }
                                    }) {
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
                        else -> {
                            Text(
                                "Enter your pairing code",
                                style = MaterialTheme.typography.titleLarge,
                                color = InvictusBrand.White,
                            )
                            Text(
                                "Find BRIDGE_TOKEN in your bridge .env on your PC. Finish will pair with your PC — the code is not saved on the phone.",
                                style = MaterialTheme.typography.bodySmall,
                                color = InvictusBrand.Muted,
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
                            if (pairingStatus.isNotBlank() && pairingStatus != "Not paired yet.") {
                                Text(
                                    pairingStatus,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = InvictusBrand.Muted,
                                )
                            }
                        }
                    }
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                repeat(totalSteps) { index ->
                    val active = (step == 0 && index == 0) || (step > 0 && index == step - 1)
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .height(4.dp)
                            .clip(RoundedCornerShape(2.dp))
                            .background(
                                if (active) InvictusBrand.Accent
                                else InvictusBrand.HairlineStrong,
                            ),
                    )
                }
            }

            InvictusPrimaryButton(
                onClick = if (step >= totalSteps) onFinish else onNext,
                modifier = Modifier.fillMaxWidth(),
                enabled = step < totalSteps || canFinish,
            ) {
                Text(
                    when {
                        step == 0 -> "Get started"
                        step >= totalSteps && pairingInProgress -> "Pairing…"
                        step >= totalSteps -> "Finish setup"
                        else -> "Continue"
                    },
                )
            }
            Spacer(Modifier.height(12.dp))
        }
    }
}

/** @deprecated Use [SetupWizardOverlay] — kept as alias for compatibility. */
@Composable
fun SetupWizardDialog(
    step: Int,
    bridgeUrl: String,
    onBridgeUrlChange: (String) -> Unit,
    pairingCode: String,
    onPairingCodeChange: (String) -> Unit,
    onNext: () -> Unit,
    onBack: () -> Unit,
    onFinish: () -> Unit,
    onDismiss: () -> Unit,
    pairingInProgress: Boolean = false,
    pairingStatus: String = "",
    onOpenTailscale: (() -> Unit)? = null,
) = SetupWizardOverlay(
    step = step,
    bridgeUrl = bridgeUrl,
    onBridgeUrlChange = onBridgeUrlChange,
    pairingCode = pairingCode,
    onPairingCodeChange = onPairingCodeChange,
    onNext = onNext,
    onBack = onBack,
    onFinish = onFinish,
    onDismiss = onDismiss,
    pairingInProgress = pairingInProgress,
    pairingStatus = pairingStatus,
    onOpenTailscale = onOpenTailscale,
)
