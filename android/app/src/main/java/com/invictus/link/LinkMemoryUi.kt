package com.invictus.link

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.AlertDialog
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
import androidx.compose.ui.unit.dp

@Composable
fun MemorySection(
    entries: List<AssistantMemoryEntry>,
    loading: Boolean,
    isPaired: Boolean,
    activeProviderType: String?,
    adding: Boolean,
    onRefresh: () -> Unit,
    onAdd: (providerKey: String, text: String) -> Unit,
    onDelete: (AssistantMemoryEntry) -> Unit,
    onClear: (providerKey: String) -> Unit,
) {
    var showAdd by remember { mutableStateOf(false) }
    var draftText by remember { mutableStateOf("") }
    var pendingDelete by remember { mutableStateOf<AssistantMemoryEntry?>(null) }

    pendingDelete?.let { entry ->
        AlertDialog(
            onDismissRequest = { pendingDelete = null },
            title = { Text("Forget this?") },
            text = { Text(entry.text, style = MaterialTheme.typography.bodyMedium) },
            confirmButton = {
                TextButton(onClick = {
                    pendingDelete = null
                    onDelete(entry)
                }) { Text("Forget", color = InvictusBrand.Error) }
            },
            dismissButton = {
                TextButton(onClick = { pendingDelete = null }) { Text("Cancel") }
            },
        )
    }

    if (showAdd) {
        AlertDialog(
            onDismissRequest = { if (!adding) showAdd = false },
            containerColor = InvictusBrand.NavyElevated,
            title = {
                Text("Remember a fact", style = MaterialTheme.typography.titleLarge, color = InvictusBrand.White)
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        "Stored for the active provider (${activeProviderType ?: "unknown"}). Separate from standing instructions.",
                        style = MaterialTheme.typography.labelSmall,
                        color = InvictusBrand.Muted,
                    )
                    InvictusTextField(
                        value = draftText,
                        onValueChange = { draftText = it },
                        label = "Fact",
                        placeholder = "e.g. Prefer concise replies; my timezone is CT",
                        enabled = !adding,
                        singleLine = false,
                        minLines = 2,
                        maxLines = 5,
                    )
                }
            },
            confirmButton = {
                InvictusPrimaryButton(
                    onClick = {
                        val key = activeProviderType?.takeIf { it.isNotBlank() } ?: return@InvictusPrimaryButton
                        onAdd(key, draftText.trim())
                        draftText = ""
                        showAdd = false
                    },
                    enabled = !adding && draftText.isNotBlank() && !activeProviderType.isNullOrBlank(),
                ) {
                    Text(if (adding) "Saving…" else "Save")
                }
            },
            dismissButton = {
                TextButton(onClick = { showAdd = false }, enabled = !adding) {
                    Text("Cancel", color = InvictusBrand.Muted)
                }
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
                    Text("Memory", style = MaterialTheme.typography.titleSmall, color = InvictusBrand.White)
                    Text(
                        "Durable facts this assistant may recall — not instructions",
                        style = MaterialTheme.typography.labelSmall,
                        color = InvictusBrand.Muted,
                    )
                }
                InvictusRefreshAction(loading = loading, onRefresh = onRefresh)
            }

            when {
                !isPaired -> Text(
                    "Pair with your PC to manage memory.",
                    style = MaterialTheme.typography.bodySmall,
                    color = InvictusBrand.Muted,
                )
                entries.isEmpty() && !loading -> Text(
                    "Nothing remembered yet for this provider.",
                    style = MaterialTheme.typography.bodySmall,
                    color = InvictusBrand.Muted,
                )
                else -> Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    entries.forEach { entry ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.Top,
                        ) {
                            Text(
                                entry.text,
                                style = MaterialTheme.typography.bodySmall,
                                color = InvictusBrand.White,
                                modifier = Modifier.weight(1f),
                            )
                            IconButton(onClick = { pendingDelete = entry }, modifier = Modifier.size(32.dp)) {
                                Icon(Icons.Default.Close, contentDescription = "Forget", tint = InvictusBrand.Muted)
                            }
                        }
                    }
                }
            }

            if (isPaired) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    InvictusSecondaryButton(
                        onClick = { showAdd = true },
                        modifier = Modifier.weight(1f),
                        enabled = !activeProviderType.isNullOrBlank(),
                    ) {
                        Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(8.dp))
                        Text("Add memory")
                    }
                    if (entries.isNotEmpty() && !activeProviderType.isNullOrBlank()) {
                        TextButton(onClick = { onClear(activeProviderType) }) {
                            Text("Clear", color = InvictusBrand.Muted)
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun DraftsSection(
    drafts: List<OutboundDraft>,
    loading: Boolean,
    busyIds: Set<String>,
    isPaired: Boolean,
    onRefresh: () -> Unit,
    onApprove: (OutboundDraft) -> Unit,
    onReject: (OutboundDraft) -> Unit,
    onCreateSample: () -> Unit,
) {
    InvictusCard {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top,
            ) {
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text("Outbound drafts", style = MaterialTheme.typography.titleSmall, color = InvictusBrand.White)
                    Text(
                        "Calendar, email, and MCP writes — Approve before anything is sent",
                        style = MaterialTheme.typography.labelSmall,
                        color = InvictusBrand.Muted,
                    )
                }
                InvictusRefreshAction(loading = loading, onRefresh = onRefresh)
            }

            when {
                !isPaired -> Text(
                    "Pair with your PC to review drafts.",
                    style = MaterialTheme.typography.bodySmall,
                    color = InvictusBrand.Muted,
                )
                drafts.isEmpty() && !loading -> Text(
                    "No pending drafts. Integrations create a card here instead of sending directly.",
                    style = MaterialTheme.typography.bodySmall,
                    color = InvictusBrand.Muted,
                )
                else -> Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    drafts.forEach { draft ->
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text(
                                "${draft.kind.uppercase()} · ${draft.title}",
                                style = MaterialTheme.typography.titleSmall,
                                color = InvictusBrand.White,
                            )
                            Text(draft.summary, style = MaterialTheme.typography.bodySmall, color = InvictusBrand.Muted)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                InvictusPrimaryButton(
                                    onClick = { onApprove(draft) },
                                    enabled = !busyIds.contains(draft.id),
                                ) { Text("Approve") }
                                TextButton(
                                    onClick = { onReject(draft) },
                                    enabled = !busyIds.contains(draft.id),
                                ) { Text("Reject", color = InvictusBrand.Muted) }
                            }
                        }
                    }
                }
            }

            if (isPaired && BuildConfig.DEBUG) {
                TextButton(onClick = onCreateSample) {
                    Text("New draft (test)", color = InvictusBrand.Accent)
                }
            }
        }
    }
}
