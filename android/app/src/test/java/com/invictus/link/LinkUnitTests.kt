package com.invictus.link

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

class LinkUnitTests {

    @Test
    fun normalizeBaseUrl_handlesSchemesWhitespaceAndDuplicatePastes() {
        assertEquals("http://10.66.66.21:3003", normalizeBaseUrl("10.66.66.21:3003"))
        assertEquals("http://10.66.66.21:3003", normalizeBaseUrl("  http://10.66.66.21:3003/  "))
        assertEquals("https://bridge.local:8443", normalizeBaseUrl("https://bridge.local:8443/health"))
        assertEquals(
            "http://10.66.66.21:3003",
            normalizeBaseUrl("http://10.66.66.21:3003http://10.66.66.21:3003"),
        )
        assertThrows(RuntimeException::class.java) { normalizeBaseUrl("   ") }
    }

    @Test
    fun encodePathSegment_escapesSpecialPathCharacters() {
        assertEquals("abc%2F..%2Fdef", encodePathSegment("abc/../def"))
        assertEquals("hello%20world", encodePathSegment("hello world"))
        assertEquals("a%3Fb%23c", encodePathSegment("a?b#c"))
    }

    @Test
    fun resolveApkUrl_pinsToBridgeAuthorityAndPreservesPath() {
        assertEquals(
            "http://10.66.66.21:3003/download/InvictusLink.apk",
            resolveApkUrl("http://10.66.66.21:3003", "http://evil.example:9999/download/InvictusLink.apk"),
        )
        assertEquals(
            "http://10.66.66.21:3003/download/InvictusLink.apk",
            resolveApkUrl("10.66.66.21:3003", ""),
        )
    }

    @Test
    fun vpnHostDetectors_enforceExactSubnetBoundaries() {
        // Tailscale CGNAT: 100.64.0.0/10 -> second octet 64..127
        assertFalse(isTailscaleHost("100.63.255.254"))
        assertTrue(isTailscaleHost("100.64.0.1"))
        assertTrue(isTailscaleHost("100.64.12.34"))
        assertTrue(isTailscaleHost("100.127.255.254"))
        assertFalse(isTailscaleHost("100.128.0.1"))
        assertFalse(isTailscaleHost("192.168.1.10"))

        // Invictus WireGuard: 10.66.66.0/24
        assertTrue(isInvictusVpnHost("10.66.66.21"))
        assertFalse(isInvictusVpnHost("10.66.67.11"))
        assertFalse(isInvictusVpnHost(""))
    }

    @Test
    fun connectionDiagnostics_bannerAndReadinessMatrix() {
        val lanReady = ConnectionDiagnostics(bridgeReachable = true)
        assertTrue(lanReady.isReady)
        assertEquals(ConnectionBannerState.Ready, lanReady.bannerState)

        val wgNoVpn = ConnectionDiagnostics(
            usesInvictusVpnAddress = true,
            vpnTransportActive = false,
            bridgeReachable = false,
        )
        assertFalse(wgNoVpn.isReady)
        assertEquals(ConnectionBannerState.Disconnected, wgNoVpn.bannerState)

        val wgVpnOnly = ConnectionDiagnostics(
            usesInvictusVpnAddress = true,
            vpnTransportActive = true,
            bridgeReachable = false,
        )
        assertFalse(wgVpnOnly.isReady)
        assertEquals(ConnectionBannerState.VpnOnly, wgVpnOnly.bannerState)

        val tsReady = ConnectionDiagnostics(
            usesTailscaleAddress = true,
            tailscaleAddressOnDevice = true,
            bridgeReachable = true,
        )
        assertTrue(tsReady.isReady)
        assertEquals(ConnectionBannerState.Ready, tsReady.bannerState)
    }

    @Test
    fun templates_extractDistinctVariablesAndFillCleanly() {
        val tpl = "Review {{ file }} in {{repo}} and check {{file}} for {{issue}}"
        assertEquals(listOf("file", "repo", "issue"), templateVariables(tpl))
        val filled = fillTemplate(tpl, mapOf("file" to "App.kt", "repo" to "InvictusLink"))
        assertEquals("Review App.kt in InvictusLink and check App.kt for {{issue}}", filled)
    }

    @Test
    fun formatTaskHistoryResponse_preservesPartialOutputOnFailure() {
        assertEquals("All done", formatTaskHistoryResponse("completed", "All done", null))
        assertEquals("(No output)", formatTaskHistoryResponse("completed", "", null))
        assertEquals(
            "Partial text\n\n---\n⚠ Timed out",
            formatTaskHistoryResponse("error", "Partial text", "Timed out"),
        )
        assertEquals("Denied by user.", formatTaskHistoryResponse("error", null, "Denied by user."))
    }

    @Test
    fun invictusTokens_resolvesAllSixThemesAndDefaultsSafely() {
        assertEquals(InvictusPaletteId.Meridian, InvictusPaletteId.fromPrefKey(null))
        assertEquals(InvictusPaletteId.Meridian, InvictusPaletteId.fromPrefKey("unknown"))
        assertEquals(InvictusPaletteId.Obsidian, InvictusPaletteId.fromPrefKey("obsidian"))
        assertEquals(InvictusPaletteId.Solstice, InvictusPaletteId.fromPrefKey("solstice"))

        assertEquals(InvictusThemeMode.Dark, InvictusThemeMode.fromPrefKey(null))
        assertEquals(InvictusThemeMode.Dark, InvictusThemeMode.fromPrefKey("system"))
        assertEquals(InvictusThemeMode.Light, InvictusThemeMode.fromPrefKey("light"))

        val allPalettes = InvictusPaletteId.entries.flatMap { p ->
            InvictusThemeMode.entries.map { m -> resolveInvictusPalette(p, m) }
        }
        assertEquals(6, allPalettes.size)
        assertEquals(6, allPalettes.map { it.canvas }.toSet().size)
        assertEquals(3, allPalettes.count { it.isDark })
        assertEquals(3, allPalettes.count { !it.isDark })
        // In light mode, accentOnPrimary must stay light (white), never dark ink!
        allPalettes.filter { !it.isDark }.forEach { lightPalette ->
            assertEquals(androidx.compose.ui.graphics.Color.White, lightPalette.accentOnPrimary)
        }
        assertEquals("Link", BottomTab.Connection.label)
    }

    @Test
    fun parseMarkdownBlocks_supportsHeadersQuotesListsAndCodeFences() {
        val sample = """
            # Release Notes
            > API keys stay strictly on your PC.
            > Never echoed in plaintext.

            - First item with *italic* and ~~old~~
            1. Ordered step

            ```kotlin
            val ok = true
            ```
        """.trimIndent()
        val blocks = parseMarkdownBlocks(sample)
        assertEquals(5, blocks.size)
        assertEquals(MarkdownBlock.Header(1, "Release Notes"), blocks[0])
        assertEquals(
            MarkdownBlock.Quote("API keys stay strictly on your PC.\nNever echoed in plaintext."),
            blocks[1],
        )
        assertEquals(MarkdownBlock.Bullet("First item with *italic* and ~~old~~"), blocks[2])
        assertEquals(MarkdownBlock.Numbered("1.", "Ordered step"), blocks[3])
        assertEquals(MarkdownBlock.Code("kotlin", "val ok = true"), blocks[4])
    }

    @Test
    fun parseMarkdownBlocks_supportsGfmTablesAndSafeUrlWhitelist() {
        val md = """
            | Model | Cost |
            | --- | ---: |
            | Ollama | $0 |
            | GPT-4o | Low |
        """.trimIndent()
        val blocks = parseMarkdownBlocks(md)
        assertEquals(1, blocks.size)
        assertEquals(
            MarkdownBlock.Table(
                headers = listOf("Model", "Cost"),
                rows = listOf(listOf("Ollama", "$0"), listOf("GPT-4o", "Low")),
            ),
            blocks[0],
        )

        assertTrue(isSafeMarkdownUrl("https://example.com/docs"))
        assertTrue(isSafeMarkdownUrl("http://127.0.0.1:3003/health"))
        assertTrue(isSafeMarkdownUrl("mailto:test@example.com"))
        assertFalse(isSafeMarkdownUrl("javascript:alert(1)"))
        assertFalse(isSafeMarkdownUrl("file:///etc/passwd"))
        assertFalse(isSafeMarkdownUrl("intent://evil#Intent;end"))
        assertFalse(isSafeMarkdownUrl("data:text/html,<script>1</script>"))
        assertFalse(isSafeMarkdownUrl("https://"))
        assertFalse(isSafeMarkdownUrl("https://example.com/a b"))
        assertFalse(isSafeMarkdownUrl("https://example.com/\nfoo"))
        assertFalse(isSafeMarkdownUrl("   "))

        // Plain horizontal rule after a pipe line must NOT trigger table parsing
        val nonTable = "foo | bar\n---\nbaz | qux"
        assertTrue(parseMarkdownBlocks(nonTable).none { it is MarkdownBlock.Table })

        // Oversized column tables degrade safely; tall tables cap cell count
        val wideHeader = (1..25).joinToString(" | ") { "C$it" }
        val wideSep = (1..25).joinToString(" | ") { "---" }
        assertTrue(parseMarkdownBlocks("$wideHeader\n$wideSep\n1 | 2").none { it is MarkdownBlock.Table })

        val manyRows = buildString {
            appendLine("| A | B | C | D | E | F | G | H | I | J | K | L |")
            appendLine("|---|---|---|---|---|---|---|---|---|---|---|---|")
            repeat(150) { appendLine("| 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |") }
        }
        val cappedTable = parseMarkdownBlocks(manyRows).first() as MarkdownBlock.Table
        assertTrue(cappedTable.rows.size * cappedTable.headers.size <= MAX_TABLE_CELLS)
    }

    @Test
    fun filterHistoryForSession_isolatesEachSessionAndKeepsNewSessionsEmpty() {
        val history = listOf(
            PromptExchange(prompt = "Legacy home", response = "ok", projectId = "", ok = true),
            PromptExchange(prompt = "Home task", response = "done", projectId = "home", ok = true),
            PromptExchange(prompt = "Image task", response = "img", projectId = "linkimages", ok = true),
        )
        assertEquals(
            listOf("Legacy home", "Home task"),
            filterHistoryForSession(history, "home", "home").map { it.prompt },
        )
        assertEquals(
            listOf("Image task"),
            filterHistoryForSession(history, "linkimages", "home").map { it.prompt },
        )
        assertTrue(filterHistoryForSession(history, "new-session-1", "home").isEmpty())
    }

    @Test
    fun parsePairingQrPayload_supportsOneTimeTicketsLegacyUrlsAndRejectsUnsafeInputs() {
        val validTicket = "AbCdEfGhIjKlMnOpQrStUvWx12345678"
        val validQr = "invictuslink://pair?url=http%3A%2F%2F100.64.12.34%3A3003%2F&ticket=$validTicket"
        assertEquals(
            PairingQrResult.OneTimeTicket("http://100.64.12.34:3003", validTicket),
            parsePairingQrPayload(validQr),
        )

        // Legacy URL-only QR (http and https)
        assertEquals(
            PairingQrResult.UrlOnly("http://100.64.12.34:3003"),
            parsePairingQrPayload("  http://100.64.12.34:3003/  "),
        )
        assertEquals(
            PairingQrResult.UrlOnly("https://my-pc.tail123.ts.net"),
            parsePairingQrPayload("https://my-pc.tail123.ts.net/"),
        )

        // Reject malformed/short/illegal tickets
        assertEquals(
            PairingQrResult.Invalid,
            parsePairingQrPayload("invictuslink://pair?url=http%3A%2F%2F100.64.12.34%3A3003&ticket=short"),
        )
        assertEquals(
            PairingQrResult.Invalid,
            parsePairingQrPayload("invictuslink://pair?url=http%3A%2F%2F100.64.12.34%3A3003&ticket=bad!ticket@chars#12345"),
        )
        assertEquals(
            PairingQrResult.Invalid,
            parsePairingQrPayload("invictuslink://pair?url=http%3A%2F%2F100.64.12.34%3A3003"),
        )

        // Reject injected userinfo, unsafe schemes, whitespace/control chars
        assertEquals(
            PairingQrResult.Invalid,
            parsePairingQrPayload("http://evil@100.64.12.34:3003"),
        )
        assertEquals(
            PairingQrResult.Invalid,
            parsePairingQrPayload("invictuslink://pair?url=http%3A%2F%2Fevil%40100.64.12.34%3A3003&ticket=$validTicket"),
        )
        assertEquals(PairingQrResult.Invalid, parsePairingQrPayload("javascript:alert(1)"))
        assertEquals(PairingQrResult.Invalid, parsePairingQrPayload("file:///etc/passwd"))
        assertEquals(
            PairingQrResult.Invalid,
            parsePairingQrPayload("invictuslink://pair?url=javascript%3Aalert(1)&ticket=$validTicket"),
        )
        assertEquals(
            PairingQrResult.Invalid,
            parsePairingQrPayload("http://100.64.12.34:3003/has space"),
        )
        assertEquals(
            PairingQrResult.Invalid,
            parsePairingQrPayload("http://100.64.12.34:3003\nline2"),
        )
    }
}
