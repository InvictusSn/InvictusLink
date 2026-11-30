package com.invictus.link

import android.app.Activity
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Assessment
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Link
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.outlined.Assessment
import androidx.compose.material.icons.outlined.Build
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Link
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material3.ButtonColors
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowInsetsControllerCompat

object InvictusBrand {
    internal var activePalette by mutableStateOf(InvictusMeridianDark)

    // Semantic tokens backed by generated InvictusTokens.kt
    val Canvas: Color get() = activePalette.canvas
    val Sidebar: Color get() = activePalette.sidebar
    val Surface: Color get() = activePalette.card
    val Elevated: Color get() = activePalette.elevated
    val TextPrimary: Color get() = activePalette.textPrimary
    val TextSecondary: Color get() = activePalette.textSecondary
    val TextTertiary: Color get() = activePalette.textTertiary
    val Accent: Color get() = activePalette.accentPrimary
    val OnAccent: Color get() = activePalette.accentOnPrimary
    val AccentSecondary: Color get() = activePalette.accentSecondary
    val Success: Color get() = activePalette.statusSuccess
    val Warning: Color get() = activePalette.statusWarning
    val Error: Color get() = activePalette.statusDanger
    val BorderSubtle: Color get() = activePalette.borderSubtle
    val BorderStrong: Color get() = activePalette.borderStrong
    val IsDark: Boolean get() = activePalette.isDark
    val CardRadiusDp: Int get() = activePalette.cardRadiusDp
    val ControlRadiusDp: Int get() = activePalette.controlRadiusDp

    // Backward-compatible delegating getters across existing screens
    val NavyDeep: Color get() = Canvas
    val Navy: Color get() = Canvas
    val NavySurface: Color get() = Surface
    val NavyElevated: Color get() = Elevated
    val White: Color get() = TextPrimary
    val Muted: Color get() = TextSecondary
    val Hairline: Color get() = BorderSubtle
    val HairlineStrong: Color get() = BorderStrong
    val Outline: Color get() = BorderStrong
}

val InvictusFontFamily = FontFamily(
    Font(R.font.inter, FontWeight.Normal),
    Font(R.font.inter, FontWeight.Medium),
    Font(R.font.inter, FontWeight.SemiBold),
    Font(R.font.inter, FontWeight.Bold),
)

@Composable
fun invictusColorScheme(palette: InvictusPalette = InvictusBrand.activePalette) =
    if (palette.isDark) {
        darkColorScheme(
            primary = palette.accentPrimary,
            onPrimary = palette.accentOnPrimary,
            primaryContainer = palette.elevated,
            onPrimaryContainer = palette.textPrimary,
            secondary = palette.accentSecondary,
            onSecondary = palette.canvas,
            background = palette.canvas,
            onBackground = palette.textPrimary,
            surface = palette.card,
            onSurface = palette.textPrimary,
            surfaceVariant = palette.elevated,
            onSurfaceVariant = palette.textSecondary,
            error = palette.statusDanger,
            onError = palette.canvas,
            outline = palette.borderStrong,
        )
    } else {
        lightColorScheme(
            primary = palette.accentPrimary,
            onPrimary = palette.accentOnPrimary,
            primaryContainer = palette.elevated,
            onPrimaryContainer = palette.textPrimary,
            secondary = palette.accentSecondary,
            onSecondary = Color.White,
            background = palette.canvas,
            onBackground = palette.textPrimary,
            surface = palette.card,
            onSurface = palette.textPrimary,
            surfaceVariant = palette.elevated,
            onSurfaceVariant = palette.textSecondary,
            error = palette.statusDanger,
            onError = Color.White,
            outline = palette.borderStrong,
        )
    }

val InvictusTypography = Typography(
    headlineLarge = TextStyle(
        fontFamily = InvictusFontFamily,
        fontSize = 28.sp,
        fontWeight = FontWeight.Bold,
        letterSpacing = (-0.8).sp,
    ),
    titleLarge = TextStyle(
        fontFamily = InvictusFontFamily,
        fontSize = 22.sp,
        fontWeight = FontWeight.SemiBold,
        letterSpacing = (-0.35).sp,
    ),
    titleMedium = TextStyle(
        fontFamily = InvictusFontFamily,
        fontSize = 16.sp,
        fontWeight = FontWeight.SemiBold,
        letterSpacing = 0.sp,
    ),
    titleSmall = TextStyle(
        fontFamily = InvictusFontFamily,
        fontSize = 14.sp,
        fontWeight = FontWeight.Medium,
        letterSpacing = 0.1.sp,
    ),
    bodyLarge = TextStyle(
        fontFamily = InvictusFontFamily,
        fontSize = 16.sp,
        fontWeight = FontWeight.Normal,
        letterSpacing = 0.15.sp,
        lineHeight = 24.sp,
    ),
    bodyMedium = TextStyle(
        fontFamily = InvictusFontFamily,
        fontSize = 14.sp,
        fontWeight = FontWeight.Normal,
        letterSpacing = 0.1.sp,
        lineHeight = 20.sp,
    ),
    bodySmall = TextStyle(
        fontFamily = InvictusFontFamily,
        fontSize = 12.sp,
        fontWeight = FontWeight.Normal,
        letterSpacing = 0.2.sp,
        lineHeight = 16.sp,
    ),
    labelLarge = TextStyle(
        fontFamily = InvictusFontFamily,
        fontSize = 14.sp,
        fontWeight = FontWeight.Medium,
        letterSpacing = 0.1.sp,
    ),
    labelMedium = TextStyle(
        fontFamily = InvictusFontFamily,
        fontSize = 12.sp,
        fontWeight = FontWeight.Medium,
        letterSpacing = 0.3.sp,
    ),
    labelSmall = TextStyle(
        fontFamily = InvictusFontFamily,
        fontSize = 11.sp,
        fontWeight = FontWeight.Medium,
        letterSpacing = 0.3.sp,
    ),
)

enum class BottomTab(val label: String, val selectedIcon: ImageVector, val icon: ImageVector) {
    Home("Home", Icons.Filled.Home, Icons.Outlined.Home),
    Activity("Activity", Icons.Filled.Assessment, Icons.Outlined.Assessment),
    Connection("Link", Icons.Filled.Link, Icons.Outlined.Link),
    Settings("Settings", Icons.Filled.Settings, Icons.Outlined.Settings),
}

object LinkIcons {
    val Build = Icons.Filled.Build
    val BuildOutlined = Icons.Outlined.Build
}

@Composable
fun invictusButtonColors(): ButtonColors = ButtonDefaults.buttonColors(
    containerColor = InvictusBrand.Accent,
    contentColor = InvictusBrand.OnAccent,
    disabledContainerColor = InvictusBrand.Accent.copy(alpha = 0.4f),
    disabledContentColor = InvictusBrand.OnAccent.copy(alpha = 0.7f),
)

@Composable
fun invictusOutlinedButtonColors(): ButtonColors = ButtonDefaults.outlinedButtonColors(
    contentColor = InvictusBrand.TextPrimary,
    disabledContentColor = InvictusBrand.TextTertiary,
)

@Composable
fun InvictusTheme(
    paletteId: InvictusPaletteId = InvictusPaletteId.Meridian,
    themeMode: InvictusThemeMode = InvictusThemeMode.Dark,
    content: @Composable () -> Unit,
) {
    val palette = resolveInvictusPalette(paletteId, themeMode)
    InvictusBrand.activePalette = palette

    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as? Activity)?.window
            if (window != null) {
                @Suppress("DEPRECATION")
                window.statusBarColor = Color.Transparent.toArgb()
                @Suppress("DEPRECATION")
                window.navigationBarColor = palette.sidebar.toArgb()
                val controller = WindowInsetsControllerCompat(window, view)
                controller.isAppearanceLightStatusBars = !palette.isDark
                controller.isAppearanceLightNavigationBars = !palette.isDark
            }
        }
    }

    CompositionLocalProvider(LocalInvictusPalette provides palette) {
        MaterialTheme(
            colorScheme = invictusColorScheme(palette),
            typography = InvictusTypography,
            content = content,
        )
    }
}
