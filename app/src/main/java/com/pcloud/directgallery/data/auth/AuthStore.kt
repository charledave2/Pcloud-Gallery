package com.pcloud.directgallery.data.auth

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import com.pcloud.directgallery.data.api.PCloudRegion

enum class TokenKind {
    OAUTH_ACCESS_TOKEN,
    SESSION_AUTH_TOKEN
}

data class SavedSession(
    val token: String,
    val tokenKind: TokenKind,
    val region: PCloudRegion,
    val email: String
)

class AuthStore(context: Context) {

    private val prefs: SharedPreferences = createEncryptedPrefs(context)

    fun saveSession(token: String, tokenKind: TokenKind, region: PCloudRegion, email: String) {
        val cleanToken = token.trim().trim('"', '\'')
        prefs.edit()
            .putString(KEY_TOKEN, cleanToken)
            .putString(KEY_TOKEN_KIND, tokenKind.name)
            .putString(KEY_REGION, region.code)
            .putString(KEY_EMAIL, email)
            .apply()
    }

    fun getSession(): SavedSession? {
        val token = prefs.getString(KEY_TOKEN, null)
            ?.trim()
            ?.trim('"', '\'')
            ?.takeIf { it.isNotBlank() } ?: return null
        val kindName = prefs.getString(KEY_TOKEN_KIND, TokenKind.OAUTH_ACCESS_TOKEN.name)
        val kind = runCatching { TokenKind.valueOf(kindName ?: TokenKind.OAUTH_ACCESS_TOKEN.name) }
            .getOrDefault(TokenKind.OAUTH_ACCESS_TOKEN)
        val region = PCloudRegion.fromCode(prefs.getString(KEY_REGION, PCloudRegion.US.code))
        val email = prefs.getString(KEY_EMAIL, "") ?: ""
        return SavedSession(token = token, tokenKind = kind, region = region, email = email)
    }

    fun setRegion(region: PCloudRegion) {
        prefs.edit().putString(KEY_REGION, region.code).apply()
    }

    fun getRegion(): PCloudRegion {
        return PCloudRegion.fromCode(prefs.getString(KEY_REGION, PCloudRegion.US.code))
    }

    fun clearSession() {
        val region = getRegion()
        prefs.edit().clear().putString(KEY_REGION, region.code).apply()
    }

    private fun createEncryptedPrefs(context: Context): SharedPreferences {
        return runCatching {
            val masterKey = MasterKey.Builder(context)
                .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                .build()
            EncryptedSharedPreferences.create(
                context,
                PREFS_NAME,
                masterKey,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )
        }.getOrElse {
            context.getSharedPreferences(FALLBACK_PREFS_NAME, Context.MODE_PRIVATE)
        }
    }

    companion object {
        private const val PREFS_NAME = "pcloud_secure_session"
        private const val FALLBACK_PREFS_NAME = "pcloud_session_fallback"
        private const val KEY_TOKEN = "token"
        private const val KEY_TOKEN_KIND = "token_kind"
        private const val KEY_REGION = "region"
        private const val KEY_EMAIL = "email"
    }
}
