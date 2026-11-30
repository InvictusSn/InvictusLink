package com.invictus.link

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material.ExperimentalMaterialApi
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.NavigationRailItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

/**
 * Adaptive navigation shell (Phase 3):
 * - Compact phones (< 600dp): bottom 4-tab labeled InvictusBottomBar.
 * - Tablets & unfolded foldables (>= 600dp): left Material 3 NavigationRail with badge & haptics.
 */
@OptIn(ExperimentalMaterial3Api::class, ExperimentalMaterialApi::class)
@Composable
fun InvictusAppShell(
    currentTab: BottomTab,
    onTabSelected: (BottomTab) -> Unit,
    pendingCount: Int,
    snackbarHostState: SnackbarHostState,
    content: @Composable (Modifier) -> Unit,
) {
    val view = LocalView.current

    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val useNavRail = maxWidth >= 600.dp

        if (useNavRail) {
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .background(InvictusBrand.Canvas)
                    .imePadding(),
            ) {
                NavigationRail(
                    containerColor = InvictusBrand.Sidebar,
                    contentColor = InvictusBrand.TextPrimary,
                    modifier = Modifier
                        .fillMaxHeight()
                        .statusBarsPadding(),
                ) {
                    Spacer(Modifier.height(12.dp))
                    BottomTab.entries.forEach { tab ->
                        val selected = currentTab == tab
                        val badgeCount = if (tab == BottomTab.Activity) pendingCount else 0
                        NavigationRailItem(
                            selected = selected,
                            onClick = {
                                performTapHaptic(view)
                                onTabSelected(tab)
                            },
                            icon = {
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
                                            modifier = Modifier.size(22.dp),
                                        )
                                    }
                                } else {
                                    Icon(
                                        imageVector = if (selected) tab.selectedIcon else tab.icon,
                                        contentDescription = tab.label,
                                        modifier = Modifier.size(22.dp),
                                    )
                                }
                            },
                            label = {
                                Text(
                                    text = tab.label,
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium,
                                    ),
                                )
                            },
                            colors = NavigationRailItemDefaults.colors(
                                selectedIconColor = InvictusBrand.Accent,
                                selectedTextColor = InvictusBrand.Accent,
                                unselectedIconColor = InvictusBrand.TextSecondary,
                                unselectedTextColor = InvictusBrand.TextSecondary,
                                indicatorColor = InvictusBrand.Accent.copy(
                                    alpha = if (InvictusBrand.IsDark) 0.18f else 0.12f,
                                ),
                            ),
                        )
                    }
                }
                Box(
                    modifier = Modifier
                        .width(1.dp)
                        .fillMaxHeight()
                        .background(InvictusBrand.BorderSubtle),
                )
                Scaffold(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight(),
                    containerColor = InvictusBrand.Canvas,
                    snackbarHost = { SnackbarHost(snackbarHostState) },
                ) { padding ->
                    content(Modifier.padding(padding).consumeWindowInsets(padding))
                }
            }
        } else {
            val density = LocalDensity.current
            val imeBottomPx = WindowInsets.ime.getBottom(density)
            val navBottomPx = WindowInsets.navigationBars.getBottom(density)
            // InvictusBottomBar total height = 1dp divider + 60dp bar + system nav bar inset.
            val bottomBarHeightPx = with(density) { 61.dp.toPx() } + navBottomPx
            val imeBottomDp = with(density) { imeBottomPx.toDp() }
            val bottomBarTotalDp = with(density) { bottomBarHeightPx.toDp() }
            // Keep content bottom clearance at max(bottomBar, keyboard) so the composer rides
            // smoothly down on top of the retreating keyboard and lands gently on the bottom bar
            // without ever overshooting to the screen edge or bouncing back up.
            val effectiveBottomInset = if (imeBottomDp > bottomBarTotalDp) imeBottomDp else bottomBarTotalDp
            val targetReveal = (1f - (imeBottomPx / bottomBarHeightPx.coerceAtLeast(1f))).coerceIn(0f, 1f)
            val barReveal by animateFloatAsState(
                targetValue = targetReveal,
                animationSpec = tween(durationMillis = 160, easing = FastOutSlowInEasing),
                label = "bottomBarReveal",
            )
            val slideOffsetPx = with(density) { 14.dp.toPx() } * (1f - barReveal)

            Scaffold(
                modifier = Modifier.fillMaxSize(),
                containerColor = InvictusBrand.Canvas,
                contentWindowInsets = WindowInsets(0, 0, 0, 0),
                snackbarHost = {
                    Box(modifier = Modifier.padding(bottom = effectiveBottomInset)) {
                        SnackbarHost(snackbarHostState)
                    }
                },
            ) { _ ->
                Box(modifier = Modifier.fillMaxSize()) {
                    content(
                        Modifier
                            .fillMaxSize()
                            .windowInsetsPadding(WindowInsets.statusBars)
                            .padding(bottom = effectiveBottomInset),
                    )
                    if (barReveal > 0.01f) {
                        Box(
                            modifier = Modifier
                                .align(Alignment.BottomCenter)
                                .fillMaxWidth()
                                .graphicsLayer {
                                    alpha = barReveal
                                    translationY = slideOffsetPx
                                },
                        ) {
                            InvictusBottomBar(
                                currentTab = currentTab,
                                onTabSelected = onTabSelected,
                                pendingCount = pendingCount,
                            )
                        }
                    }
                }
            }
        }
    }
}
