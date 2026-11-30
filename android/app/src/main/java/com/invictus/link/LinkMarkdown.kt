package com.invictus.link

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.ClickableText
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import java.net.URI

/**
 * Lightweight markdown for agent replies: headers, blockquotes, bounded GFM pipe tables,
 * bullet/numbered lists, fenced code blocks with Copy buttons, inline `code`,
 * **bold**, *italic*, ~~strike~~, and safe clickable [links](https://...).
 * Zero external dependencies to keep the R8 release APK compact.
 */

private const val LINK_TAG = "URL"
internal const val MAX_TABLE_COLUMNS = 16
internal const val MAX_TABLE_ROWS = 100
internal const val MAX_TABLE_CELLS = 1000
private const val MAX_INLINE_SPAN_CHARS = 512

private val TABLE_SEP_CELL_RE = Regex("^:?-{3,}:?$")
private val NUMBERED_LIST_RE = Regex("^\\d+[.)]\\s")

internal sealed class MarkdownBlock {
    data class Code(val language: String, val text: String) : MarkdownBlock()
    data class Header(val level: Int, val text: String) : MarkdownBlock()
    data class Quote(val text: String) : MarkdownBlock()
    data class Table(val headers: List<String>, val rows: List<List<String>>) : MarkdownBlock()
    data class Bullet(val text: String) : MarkdownBlock()
    data class Numbered(val marker: String, val text: String) : MarkdownBlock()
    data class Paragraph(val text: String) : MarkdownBlock()
}

internal fun isSafeMarkdownUrl(rawUrl: String): Boolean {
    val trimmed = rawUrl.trim()
    if (trimmed.isEmpty() || trimmed.length > 2048) return false
    if (trimmed.any { it.isISOControl() || it.isWhitespace() }) return false
    return runCatching {
        val uri = URI(trimmed)
        val scheme = uri.scheme?.lowercase() ?: return false
        when (scheme) {
            "https", "http" -> !uri.host.isNullOrBlank()
            "mailto" -> !uri.schemeSpecificPart.isNullOrBlank()
            else -> false
        }
    }.getOrDefault(false)
}

private fun splitPipeRow(line: String): List<String> {
    var s = line.trim()
    if (s.startsWith("|")) s = s.drop(1)
    if (s.endsWith("|")) s = s.dropLast(1)
    return s.split("|").map { it.trim() }
}

private fun isTableSeparatorLine(line: String, expectedCols: Int): Boolean {
    if (expectedCols < 2 || expectedCols > MAX_TABLE_COLUMNS) return false
    val trimmed = line.trim()
    if (!trimmed.contains("|")) return false
    val cells = splitPipeRow(trimmed)
    return cells.size == expectedCols && cells.all { cell -> TABLE_SEP_CELL_RE.matches(cell) }
}

internal fun parseMarkdownBlocks(input: String): List<MarkdownBlock> {
    val blocks = mutableListOf<MarkdownBlock>()
    val lines = input.replace("\r\n", "\n").split("\n")
    var i = 0
    val paragraph = StringBuilder()

    fun flushParagraph() {
        val text = paragraph.toString().trim()
        if (text.isNotEmpty()) blocks.add(MarkdownBlock.Paragraph(text))
        paragraph.clear()
    }

    while (i < lines.size) {
        val line = lines[i]
        val trimmed = line.trimStart()
        val candidateHeaders = if (trimmed.contains("|")) splitPipeRow(trimmed) else emptyList()
        when {
            trimmed.startsWith("```") -> {
                flushParagraph()
                val language = trimmed.removePrefix("```").trim()
                val code = StringBuilder()
                i += 1
                while (i < lines.size && !lines[i].trimStart().startsWith("```")) {
                    code.appendLine(lines[i])
                    i += 1
                }
                blocks.add(MarkdownBlock.Code(language, code.toString().trimEnd()))
            }
            candidateHeaders.size in 2..MAX_TABLE_COLUMNS &&
                i + 1 < lines.size &&
                isTableSeparatorLine(lines[i + 1], candidateHeaders.size) -> {
                flushParagraph()
                val colCount = candidateHeaders.size
                val maxRowsByCellBudget = (MAX_TABLE_CELLS / colCount).coerceAtLeast(1)
                val rowLimit = minOf(MAX_TABLE_ROWS, maxRowsByCellBudget)
                i += 2
                val rows = mutableListOf<List<String>>()
                while (i < lines.size) {
                    val rowLine = lines[i].trim()
                    if (rowLine.isBlank() || !rowLine.contains("|")) break
                    if (rows.size < rowLimit) {
                        val cells = splitPipeRow(rowLine)
                        rows.add(List(colCount) { idx -> cells.getOrElse(idx) { "" } })
                    }
                    i += 1
                }
                blocks.add(MarkdownBlock.Table(candidateHeaders, rows))
                continue
            }
            trimmed.startsWith("#") -> {
                flushParagraph()
                val level = trimmed.takeWhile { it == '#' }.length.coerceIn(1, 4)
                blocks.add(MarkdownBlock.Header(level, trimmed.dropWhile { it == '#' }.trim()))
            }
            trimmed.startsWith("> ") || trimmed == ">" -> {
                flushParagraph()
                val quote = StringBuilder()
                while (i < lines.size) {
                    val qTrim = lines[i].trimStart()
                    if (!qTrim.startsWith(">")) break
                    if (quote.isNotEmpty()) quote.append('\n')
                    quote.append(qTrim.removePrefix(">").trimStart())
                    i += 1
                }
                blocks.add(MarkdownBlock.Quote(quote.toString().trim()))
                continue
            }
            trimmed.startsWith("- ") || trimmed.startsWith("* ") -> {
                flushParagraph()
                blocks.add(MarkdownBlock.Bullet(trimmed.drop(2).trim()))
            }
            NUMBERED_LIST_RE.containsMatchIn(trimmed) -> {
                flushParagraph()
                val marker = trimmed.takeWhile { it.isDigit() }
                val text = trimmed.dropWhile { it.isDigit() }.drop(1).trim()
                blocks.add(MarkdownBlock.Numbered("$marker.", text))
            }
            trimmed.isBlank() -> flushParagraph()
            else -> {
                if (paragraph.isNotEmpty()) paragraph.append('\n')
                paragraph.append(line.trim())
            }
        }
        i += 1
    }
    flushParagraph()
    return blocks
}

private fun boundedIndexOf(text: String, needle: String, startIndex: Int): Int {
    val idx = text.indexOf(needle, startIndex)
    return if (idx >= 0 && idx - startIndex <= MAX_INLINE_SPAN_CHARS) idx else -1
}

private fun boundedIndexOfChar(text: String, ch: Char, startIndex: Int): Int {
    val idx = text.indexOf(ch, startIndex)
    return if (idx >= 0 && idx - startIndex <= MAX_INLINE_SPAN_CHARS) idx else -1
}

private fun renderInline(
    text: String,
    primaryColor: Color,
    secondaryColor: Color,
    accentColor: Color,
    codeBgColor: Color,
): AnnotatedString = buildAnnotatedString {
    var i = 0
    while (i < text.length) {
        when {
            text[i] == '[' -> {
                val closeBracket = boundedIndexOfChar(text, ']', i + 1)
                if (closeBracket > i + 1 && closeBracket + 1 < text.length && text[closeBracket + 1] == '(') {
                    val closeParen = boundedIndexOfChar(text, ')', closeBracket + 2)
                    if (closeParen > closeBracket + 2) {
                        val label = text.substring(i + 1, closeBracket)
                        val url = text.substring(closeBracket + 2, closeParen).trim()
                        if (isSafeMarkdownUrl(url)) {
                            pushStringAnnotation(tag = LINK_TAG, annotation = url)
                            withStyle(
                                SpanStyle(
                                    color = accentColor,
                                    textDecoration = TextDecoration.Underline,
                                    fontWeight = FontWeight.Medium,
                                ),
                            ) {
                                append(label)
                            }
                            pop()
                        } else {
                            append(label)
                        }
                        i = closeParen + 1
                        continue
                    }
                }
                append(text[i]); i += 1
            }
            text.startsWith("**", i) -> {
                val end = boundedIndexOf(text, "**", i + 2)
                if (end > i + 2) {
                    withStyle(SpanStyle(fontWeight = FontWeight.SemiBold, color = primaryColor)) {
                        append(text.substring(i + 2, end))
                    }
                    i = end + 2
                } else {
                    append(text[i]); i += 1
                }
            }
            text.startsWith("~~", i) -> {
                val end = boundedIndexOf(text, "~~", i + 2)
                if (end > i + 2) {
                    withStyle(
                        SpanStyle(
                            textDecoration = TextDecoration.LineThrough,
                            color = secondaryColor,
                        ),
                    ) {
                        append(text.substring(i + 2, end))
                    }
                    i = end + 2
                } else {
                    append(text[i]); i += 1
                }
            }
            text[i] == '*' && (i + 1 < text.length && !text[i + 1].isWhitespace()) -> {
                val end = boundedIndexOfChar(text, '*', i + 1)
                if (end > i + 1 && !text[end - 1].isWhitespace()) {
                    withStyle(SpanStyle(fontStyle = FontStyle.Italic, color = primaryColor)) {
                        append(text.substring(i + 1, end))
                    }
                    i = end + 1
                } else {
                    append(text[i]); i += 1
                }
            }
            text[i] == '`' -> {
                val end = boundedIndexOfChar(text, '`', i + 1)
                if (end > i + 1) {
                    withStyle(
                        SpanStyle(
                            fontFamily = FontFamily.Monospace,
                            color = accentColor,
                            background = codeBgColor,
                            fontSize = 13.sp,
                        ),
                    ) {
                        append(text.substring(i + 1, end))
                    }
                    i = end + 1
                } else {
                    append(text[i]); i += 1
                }
            }
            else -> {
                append(text[i]); i += 1
            }
        }
    }
}

@Composable
private fun InlineMarkdownText(
    rawText: String,
    style: TextStyle,
    color: Color,
    modifier: Modifier = Modifier,
) {
    val primaryColor = InvictusBrand.White
    val secondaryColor = InvictusBrand.TextSecondary
    val accentColor = InvictusBrand.Accent
    val codeBgColor = InvictusBrand.Elevated
    val annotated = remember(rawText, primaryColor, secondaryColor, accentColor, codeBgColor) {
        renderInline(rawText, primaryColor, secondaryColor, accentColor, codeBgColor)
    }
    val hasLinks = annotated.getStringAnnotations(LINK_TAG, 0, annotated.length).isNotEmpty()
    if (!hasLinks) {
        Text(
            text = annotated,
            modifier = modifier,
            style = style,
            color = color,
        )
    } else {
        val uriHandler = LocalUriHandler.current
        @Suppress("DEPRECATION")
        ClickableText(
            text = annotated,
            modifier = modifier,
            style = style.copy(color = color),
            onClick = { offset ->
                annotated.getStringAnnotations(LINK_TAG, offset, offset)
                    .firstOrNull()
                    ?.item
                    ?.takeIf { isSafeMarkdownUrl(it) }
                    ?.let { url -> runCatching { uriHandler.openUri(url) } }
            },
        )
    }
}

@Composable
private fun MarkdownTableBlock(headers: List<String>, rows: List<List<String>>) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .border(1.dp, InvictusBrand.Hairline, RoundedCornerShape(10.dp))
            .background(InvictusBrand.NavyDeep)
            .horizontalScroll(rememberScrollState()),
    ) {
        Column(modifier = Modifier.width(IntrinsicSize.Max)) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(InvictusBrand.NavySurface),
            ) {
                headers.forEach { header ->
                    InlineMarkdownText(
                        rawText = header,
                        style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                        color = InvictusBrand.White,
                        modifier = Modifier
                            .widthIn(min = 96.dp, max = 220.dp)
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                    )
                }
            }
            rows.forEach { row ->
                HorizontalDivider(color = InvictusBrand.Hairline)
                Row(modifier = Modifier.fillMaxWidth()) {
                    row.forEach { cell ->
                        InlineMarkdownText(
                            rawText = cell,
                            style = MaterialTheme.typography.bodySmall,
                            color = InvictusBrand.TextSecondary,
                            modifier = Modifier
                                .widthIn(min = 96.dp, max = 220.dp)
                                .padding(horizontal = 10.dp, vertical = 7.dp),
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun MarkdownCodeBlock(language: String, code: String) {
    val clipboard = LocalClipboardManager.current
    val view = LocalView.current
    var copied by remember(code) { mutableStateOf(false) }

    LaunchedEffect(copied) {
        if (copied) {
            delay(1600)
            copied = false
        }
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .background(InvictusBrand.NavyDeep)
            .border(1.dp, InvictusBrand.Hairline, RoundedCornerShape(10.dp)),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(InvictusBrand.NavySurface)
                .padding(horizontal = 12.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = language.ifBlank { "code" },
                style = MaterialTheme.typography.labelSmall,
                fontFamily = FontFamily.Monospace,
                color = InvictusBrand.TextTertiary,
            )
            Box(
                modifier = Modifier
                    .heightIn(min = 32.dp)
                    .clip(RoundedCornerShape(6.dp))
                    .clickable {
                        performTapHaptic(view)
                        clipboard.setText(AnnotatedString(code))
                        copied = true
                    }
                    .padding(horizontal = 8.dp, vertical = 4.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = if (copied) "Copied" else "Copy",
                    style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                    color = if (copied) InvictusBrand.Success else InvictusBrand.Accent,
                )
            }
        }
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState())
                .padding(12.dp),
        ) {
            Text(
                text = code,
                fontFamily = FontFamily.Monospace,
                fontSize = 12.sp,
                lineHeight = 17.sp,
                color = InvictusBrand.White,
            )
        }
    }
}

@Composable
fun MarkdownText(
    text: String,
    modifier: Modifier = Modifier,
) {
    val blocks = remember(text) { parseMarkdownBlocks(text) }
    SelectionContainer {
        Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            blocks.forEach { block ->
                when (block) {
                    is MarkdownBlock.Code -> MarkdownCodeBlock(block.language, block.text)
                    is MarkdownBlock.Table -> MarkdownTableBlock(block.headers, block.rows)
                    is MarkdownBlock.Header -> InlineMarkdownText(
                        rawText = block.text,
                        modifier = Modifier.fillMaxWidth(),
                        style = when (block.level) {
                            1 -> MaterialTheme.typography.titleLarge
                            2 -> MaterialTheme.typography.titleMedium
                            else -> MaterialTheme.typography.titleSmall
                        },
                        color = InvictusBrand.White,
                    )
                    is MarkdownBlock.Quote -> Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(8.dp))
                            .background(InvictusBrand.Elevated)
                            .padding(vertical = 8.dp, horizontal = 10.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Box(
                            modifier = Modifier
                                .width(3.dp)
                                .heightIn(min = 20.dp)
                                .clip(RoundedCornerShape(2.dp))
                                .background(InvictusBrand.Accent),
                        )
                        InlineMarkdownText(
                            rawText = block.text,
                            modifier = Modifier.weight(1f),
                            style = MaterialTheme.typography.bodyMedium,
                            color = InvictusBrand.TextSecondary,
                        )
                    }
                    is MarkdownBlock.Bullet -> Row(modifier = Modifier.fillMaxWidth()) {
                        Text(
                            "•  ",
                            style = MaterialTheme.typography.bodyMedium,
                            color = InvictusBrand.Accent,
                        )
                        InlineMarkdownText(
                            rawText = block.text,
                            modifier = Modifier.weight(1f, fill = false),
                            style = MaterialTheme.typography.bodyMedium,
                            color = InvictusBrand.White,
                        )
                    }
                    is MarkdownBlock.Numbered -> Row(modifier = Modifier.fillMaxWidth()) {
                        Text(
                            "${block.marker}  ",
                            style = MaterialTheme.typography.bodyMedium,
                            color = InvictusBrand.Accent,
                        )
                        InlineMarkdownText(
                            rawText = block.text,
                            modifier = Modifier.weight(1f, fill = false),
                            style = MaterialTheme.typography.bodyMedium,
                            color = InvictusBrand.White,
                        )
                    }
                    is MarkdownBlock.Paragraph -> InlineMarkdownText(
                        rawText = block.text,
                        modifier = Modifier.fillMaxWidth(),
                        style = MaterialTheme.typography.bodyMedium,
                        color = InvictusBrand.White,
                    )
                }
            }
        }
    }
}
