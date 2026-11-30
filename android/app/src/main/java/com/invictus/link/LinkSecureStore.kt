package com.invictus.link

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import java.security.KeyStore

/**
 * The bridge session token is stored here (AES-256), not in plain SharedPreferences.
 * Cached lazily and recovers gracefully if the Android Keystore entry is invalidated
 * after an OS update or device restore.
 */
object LinkSecureStore {
    private const val FILE = "invictus_link_secure"
    private const val KEY_SESSION_TOKEN = "session_token"

    @Volatile
    private var cachedPrefs: SharedPreferences? = null

    private fun createEncryptedPrefs(appContext: Context): SharedPreferences {
        val masterKey = MasterKey.Builder(appContext)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build()
        return EncryptedSharedPreferences.create(
            appContext,
            FILE,
            masterKey,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
        )
    }

    private fun resetCorruptedStore(appContext: Context) {
        runCatching { appContext.deleteSharedPreferences(FILE) }
        runCatching {
            val ks = KeyStore.getInstance("AndroidKeyStore")
            ks.load(null)
            if (ks.containsAlias(MasterKey.DEFAULT_MASTER_KEY_ALIAS)) {
                ks.deleteEntry(MasterKey.DEFAULT_MASTER_KEY_ALIAS)
            }
        }
    }

    private fun prefs(context: Context): SharedPreferences {
        cachedPrefs?.let { return it }
        synchronized(this) {
            cachedPrefs?.let { return it }
            val appContext = context.applicationContext
            val created = try {
                createEncryptedPrefs(appContext)
            } catch (_: Exception) {
                resetCorruptedStore(appContext)
                createEncryptedPrefs(appContext)
            }
            cachedPrefs = created
            return created
        }
    }

    fun loadSessionToken(context: Context): String? =
        runCatching { prefs(context).getString(KEY_SESSION_TOKEN, null) }
            .getOrNull()
            ?.takeIf { it.isNotBlank() }

    fun saveSessionToken(context: Context, token: String) {
        prefs(context).edit().putString(KEY_SESSION_TOKEN, token).apply()
    }

    fun clearSessionToken(context: Context) {
        runCatching { prefs(context).edit().remove(KEY_SESSION_TOKEN).apply() }
    }
}
