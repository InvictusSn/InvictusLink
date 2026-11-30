package com.invictus.link

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import java.util.Locale

/**
 * On-device dictate (STT) and reply playback (TTS) for Link voice features.
 * Bridge is not involved — recognition runs on the phone.
 */
class LinkSpeechHelper(private val context: Context) {
    private var speechRecognizer: SpeechRecognizer? = null
    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private val mainHandler = Handler(Looper.getMainLooper())
    private var pendingListenStart: Runnable? = null
    private var listenGeneration = 0

    fun ensureTts(onReady: (() -> Unit)? = null) {
        if (tts != null) {
            if (ttsReady) {
                mainHandler.post { onReady?.invoke() }
            }
            return
        }
        tts = TextToSpeech(context.applicationContext) { status ->
            ttsReady = status == TextToSpeech.SUCCESS
            if (ttsReady) {
                tts?.language = Locale.getDefault()
            }
            if (ttsReady) {
                mainHandler.post { onReady?.invoke() }
            }
        }
    }

    fun speak(text: String, onDone: (() -> Unit)? = null) {
        ensureTts {
            val trimmed = text.trim().take(4000)
            if (trimmed.isBlank()) {
                onDone?.invoke()
                return@ensureTts
            }
            // Mic + TTS share audio — stop listening before speaking.
            stopListening()
            val engine = tts
            if (engine == null || !ttsReady) {
                onDone?.invoke()
                return@ensureTts
            }
            engine.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(utteranceId: String?) {}
                override fun onDone(utteranceId: String?) {
                    mainHandler.post { onDone?.invoke() }
                }
                @Deprecated("Deprecated in Java")
                override fun onError(utteranceId: String?) {
                    mainHandler.post { onDone?.invoke() }
                }
                override fun onError(utteranceId: String?, errorCode: Int) {
                    mainHandler.post { onDone?.invoke() }
                }
            })
            engine.speak(trimmed, TextToSpeech.QUEUE_FLUSH, null, "link-reply")
        }
    }

    fun stopSpeaking() {
        tts?.stop()
    }

    fun isSpeaking(): Boolean = tts?.isSpeaking == true

    fun startListening(
        onPartial: (String) -> Unit,
        onFinal: (String) -> Unit,
        onError: (String) -> Unit,
    ) {
        if (!SpeechRecognizer.isRecognitionAvailable(context)) {
            onError("Speech recognition is not available on this device")
            return
        }
        // Release TTS audio briefly so the recognizer can connect (avoids error 11).
        stopSpeaking()
        cancelPendingListenStart()
        stopListeningNow()
        val generation = ++listenGeneration
        val start = Runnable {
            if (generation != listenGeneration) return@Runnable
            beginListening(onPartial, onFinal, onError)
        }
        pendingListenStart = start
        // Short delay after destroy/TTS stop — ERROR_SERVER_DISCONNECTED (11) otherwise.
        mainHandler.postDelayed(start, 220)
    }

    private fun beginListening(
        onPartial: (String) -> Unit,
        onFinal: (String) -> Unit,
        onError: (String) -> Unit,
    ) {
        val recognizer = SpeechRecognizer.createSpeechRecognizer(context.applicationContext)
        speechRecognizer = recognizer
        recognizer.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {}
            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() {}
            override fun onError(error: Int) {
                // Client cancel after stopListening — ignore.
                if (error == SpeechRecognizer.ERROR_CLIENT) return
                onError(speechErrorMessage(error))
            }
            override fun onResults(results: Bundle?) {
                val text = results
                    ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                    ?.firstOrNull()
                    .orEmpty()
                if (text.isNotBlank()) onFinal(text) else onError("No speech detected")
            }
            override fun onPartialResults(partialResults: Bundle?) {
                val text = partialResults
                    ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                    ?.firstOrNull()
                    .orEmpty()
                if (text.isNotBlank()) onPartial(text)
            }
            override fun onEvent(eventType: Int, params: Bundle?) {}
        })
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
        }
        runCatching { recognizer.startListening(intent) }
            .onFailure { onError(it.message ?: "Could not start listening") }
    }

    fun stopListening() {
        cancelPendingListenStart()
        listenGeneration++
        stopListeningNow()
    }

    private fun cancelPendingListenStart() {
        pendingListenStart?.let { mainHandler.removeCallbacks(it) }
        pendingListenStart = null
    }

    private fun stopListeningNow() {
        runCatching {
            speechRecognizer?.stopListening()
            speechRecognizer?.cancel()
            speechRecognizer?.destroy()
        }
        speechRecognizer = null
    }

    fun release() {
        cancelPendingListenStart()
        listenGeneration++
        stopListeningNow()
        stopSpeaking()
        tts?.setOnUtteranceProgressListener(null)
        tts?.shutdown()
        tts = null
        ttsReady = false
    }

    private fun speechErrorMessage(code: Int): String = when (code) {
        SpeechRecognizer.ERROR_AUDIO -> "Microphone error"
        SpeechRecognizer.ERROR_CLIENT -> "Speech client error"
        SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "Microphone permission required"
        SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "Speech network error"
        SpeechRecognizer.ERROR_NO_MATCH -> "Didn't catch that — try again"
        SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> "Recognizer busy — tap mic again"
        SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "No speech heard"
        SpeechRecognizer.ERROR_SERVER_DISCONNECTED -> "Speech service reset — tap mic again"
        SpeechRecognizer.ERROR_TOO_MANY_REQUESTS -> "Too many speech requests — wait a moment"
        else -> "Speech error ($code)"
    }
}

fun Activity.requestRecordAudioIfNeeded(launcher: (String) -> Unit): Boolean {
    val granted = checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) ==
        android.content.pm.PackageManager.PERMISSION_GRANTED
    if (granted) return true
    launcher(android.Manifest.permission.RECORD_AUDIO)
    return false
}
