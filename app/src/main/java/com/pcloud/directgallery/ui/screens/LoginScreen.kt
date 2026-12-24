package com.pcloud.directgallery.ui.screens

import android.annotation.SuppressLint
import android.graphics.Bitmap
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.pcloud.directgallery.data.api.PCloudRegion
import com.pcloud.directgallery.ui.theme.OledAccent
import com.pcloud.directgallery.ui.theme.OledBlack
import com.pcloud.directgallery.ui.theme.OledError
import com.pcloud.directgallery.ui.theme.OledHairline
import com.pcloud.directgallery.ui.theme.OledSurface
import com.pcloud.directgallery.ui.theme.OledTextPrimary
import com.pcloud.directgallery.ui.theme.OledTextSecondary
import com.pcloud.directgallery.ui.viewmodel.AuthViewModel
import kotlinx.coroutines.delay
import java.util.Collections

@Composable
fun LoginScreen(
    viewModel: AuthViewModel,
    onLoginSuccess: () -> Unit
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()

    if (state.showWebLogin) {
        PCloudWebLoginView(
            region = state.region,
            isVerifying = state.isVerifyingWebSession,
            onClose = viewModel::closeWebLogin,
            onAuthCaptured = { token, hintedRegion ->
                viewModel.onWebAuthCaptured(token, hintedRegion, onLoginSuccess)
            }
        )
        return
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(OledBlack)
            .imePadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 24.dp, vertical = 48.dp),
        verticalArrangement = Arrangement.Center
    ) {
        Text(
            text = "pCloud Direct Gallery",
            style = MaterialTheme.typography.headlineMedium,
            color = OledTextPrimary
        )
        Spacer(modifier = Modifier.height(6.dp))
        Text(
            text = "Offline-first OLED gallery backed directly by your pCloud account.",
            style = MaterialTheme.typography.bodySmall,
            color = OledTextSecondary
        )

        Spacer(modifier = Modifier.height(32.dp))

        // Region Selector
        Text(text = "pCloud Region", style = MaterialTheme.typography.labelMedium)
        Spacer(modifier = Modifier.height(8.dp))
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(10.dp))
                .background(OledSurface)
                .border(1.dp, OledHairline, RoundedCornerShape(10.dp))
                .padding(4.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            SegmentedOption(
                label = "US · api.pcloud.com",
                selected = state.region == PCloudRegion.US,
                onClick = { viewModel.setRegion(PCloudRegion.US) },
                modifier = Modifier.weight(1f)
            )
            SegmentedOption(
                label = "EU · eapi.pcloud.com",
                selected = state.region == PCloudRegion.EU,
                onClick = { viewModel.setRegion(PCloudRegion.EU) },
                modifier = Modifier.weight(1f)
            )
        }

        Spacer(modifier = Modifier.height(24.dp))

        val fieldColors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = OledAccent,
            unfocusedBorderColor = OledHairline,
            focusedContainerColor = OledSurface,
            unfocusedContainerColor = OledSurface,
            focusedTextColor = OledTextPrimary,
            unfocusedTextColor = OledTextPrimary,
            cursorColor = OledAccent
        )

        OutlinedTextField(
            value = state.email,
            onValueChange = viewModel::onEmailChanged,
            label = { Text("Account Email") },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
            colors = fieldColors,
            modifier = Modifier.fillMaxWidth()
        )
        Spacer(modifier = Modifier.height(12.dp))
        OutlinedTextField(
            value = state.password,
            onValueChange = viewModel::onPasswordChanged,
            label = { Text("Password") },
            singleLine = true,
            visualTransformation = PasswordVisualTransformation(),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
            colors = fieldColors,
            modifier = Modifier.fillMaxWidth()
        )
        if (state.tfaRequired) {
            Spacer(modifier = Modifier.height(12.dp))
            OutlinedTextField(
                value = state.tfaCode,
                onValueChange = viewModel::onTfaCodeChanged,
                label = { Text("2FA Verification Code") },
                placeholder = { Text("6-digit code") },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                colors = fieldColors,
                modifier = Modifier.fillMaxWidth()
            )
        } else {
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "Have 2FA enabled? Enter a verification code",
                style = MaterialTheme.typography.bodySmall,
                color = OledAccent,
                modifier = Modifier.clickable(onClick = viewModel::toggleManualTfaField)
            )
        }

        state.infoMessage?.let { info ->
            Spacer(modifier = Modifier.height(12.dp))
            Text(text = info, color = OledAccent, style = MaterialTheme.typography.bodySmall)
        }

        state.errorMessage?.let { error ->
            Spacer(modifier = Modifier.height(12.dp))
            Text(text = error, color = OledError, style = MaterialTheme.typography.bodySmall)
        }

        Spacer(modifier = Modifier.height(24.dp))

        Button(
            onClick = { viewModel.signIn(onLoginSuccess) },
            enabled = !state.isLoading,
            shape = RoundedCornerShape(10.dp),
            colors = ButtonDefaults.buttonColors(
                containerColor = OledAccent,
                contentColor = OledBlack
            ),
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp)
        ) {
            if (state.isLoading) {
                CircularProgressIndicator(
                    color = OledBlack,
                    strokeWidth = 2.dp,
                    modifier = Modifier.size(20.dp)
                )
            } else {
                Text(
                    text = if (state.tfaRequired) "Verify & Connect" else "Connect & Sync",
                    fontWeight = FontWeight.SemiBold
                )
            }
        }

        Spacer(modifier = Modifier.height(12.dp))

        OutlinedButton(
            onClick = viewModel::openWebLogin,
            shape = RoundedCornerShape(10.dp),
            border = androidx.compose.foundation.BorderStroke(
                1.dp,
                if (state.suggestWebLogin) OledAccent else OledHairline
            ),
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp)
        ) {
            Text(
                text = "Sign in via pCloud Web (2FA Safe)",
                color = if (state.suggestWebLogin) OledAccent else OledTextPrimary,
                fontWeight = FontWeight.Medium
            )
        }
        Spacer(modifier = Modifier.height(8.dp))
        Text(
            text = "Recommended for 2FA accounts or when pCloud blocks direct API password login.",
            style = MaterialTheme.typography.bodySmall,
            color = OledTextSecondary
        )
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun PCloudWebLoginView(
    region: PCloudRegion,
    isVerifying: Boolean,
    onClose: () -> Unit,
    onAuthCaptured: (String, PCloudRegion?) -> Unit
) {
    val startUrl = if (region == PCloudRegion.EU) "https://e.pcloud.com/" else "https://my.pcloud.com/"
    val seenTokens = remember { Collections.synchronizedSet(mutableSetOf<String>()) }
    var webViewRef by remember { mutableStateOf<WebView?>(null) }
    var isPageLoading by remember { mutableStateOf(true) }

    BackHandler(onBack = onClose)

    fun submitCandidate(raw: String?, hintedRegion: PCloudRegion?) {
        val clean = raw?.trim()?.trim('"', '\'') ?: return
        if (clean.length < 16) return
        if (seenTokens.add(clean)) {
            webViewRef?.post {
                onAuthCaptured(clean, hintedRegion)
            }
        }
    }

    fun scanCookiesForAuth(hintedRegion: PCloudRegion? = null) {
        val cm = CookieManager.getInstance()
        val urls = listOf(
            "https://my.pcloud.com/",
            "https://e.pcloud.com/",
            "https://api.pcloud.com/",
            "https://eapi.pcloud.com/"
        )
        for (url in urls) {
            val cookieStr = cm.getCookie(url) ?: continue
            val hostRegion = if (url.contains("e.pcloud") || url.contains("eapi.pcloud")) {
                PCloudRegion.EU
            } else {
                PCloudRegion.US
            }
            extractAuthFromCookie(cookieStr)?.let { token ->
                submitCandidate(token, hintedRegion ?: hostRegion)
            }
        }
    }

    fun scanJsStorage() {
        val view = webViewRef ?: return
        val script = """
            (function() {
              try {
                var c = document.cookie || '';
                var ls = window.localStorage;
                var ss = window.sessionStorage;
                var vals = [
                  c,
                  ls ? (ls.getItem('pcauth') || '') : '',
                  ls ? (ls.getItem('auth') || '') : '',
                  ss ? (ss.getItem('pcauth') || '') : '',
                  ss ? (ss.getItem('auth') || '') : ''
                ];
                return vals.join('|||');
              } catch (e) { return ''; }
            })();
        """.trimIndent()
        view.evaluateJavascript(script) { rawResult ->
            if (rawResult.isNullOrBlank() || rawResult == "null") return@evaluateJavascript
            val decoded = rawResult.trim('"').replace("\\\"", "\"")
            val parts = decoded.split("|||")
            if (parts.isNotEmpty()) {
                extractAuthFromCookie(parts[0])?.let { token ->
                    submitCandidate(token, region)
                }
            }
            for (i in 1 until parts.size) {
                val candidate = parts[i].trim()
                if (candidate.length >= 16 && candidate.none { it.isWhitespace() || it == ';' }) {
                    submitCandidate(candidate, region)
                }
            }
        }
    }

    LaunchedEffect(Unit) {
        while (true) {
            scanCookiesForAuth()
            scanJsStorage()
            delay(1000L)
        }
    }

    DisposableEffect(Unit) {
        onDispose {
            webViewRef?.stopLoading()
            webViewRef?.destroy()
            webViewRef = null
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(OledBlack)
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier
                .fillMaxWidth()
                .background(OledSurface)
                .padding(horizontal = 8.dp, vertical = 10.dp)
        ) {
            IconButton(onClick = onClose) {
                Icon(
                    imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                    contentDescription = "Back",
                    tint = OledTextPrimary
                )
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Sign in to pCloud",
                    style = MaterialTheme.typography.titleMedium,
                    color = OledTextPrimary
                )
                Text(
                    text = if (isVerifying) "Verifying session…" else "Complete email, password & 2FA",
                    style = MaterialTheme.typography.bodySmall,
                    color = if (isVerifying) OledAccent else OledTextSecondary
                )
            }
            if (isPageLoading || isVerifying) {
                CircularProgressIndicator(
                    color = OledAccent,
                    strokeWidth = 2.dp,
                    modifier = Modifier
                        .padding(end = 12.dp)
                        .size(18.dp)
                )
            }
        }

        Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
            AndroidView(
                modifier = Modifier.fillMaxSize(),
                factory = { ctx ->
                    val cm = CookieManager.getInstance()
                    cm.removeAllCookies(null)
                    cm.flush()

                    WebView(ctx).apply {
                        webViewRef = this
                        settings.javaScriptEnabled = true
                        settings.domStorageEnabled = true
                        settings.databaseEnabled = true
                        settings.userAgentString = settings.userAgentString.replace("; wv", "")
                        cm.setAcceptCookie(true)
                        cm.setAcceptThirdPartyCookies(this, true)

                        webChromeClient = WebChromeClient()
                        webViewClient = object : WebViewClient() {
                            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                                isPageLoading = true
                                scanCookiesForAuth()
                            }

                            override fun onPageFinished(view: WebView?, url: String?) {
                                isPageLoading = false
                                val hinted = if (url?.contains("e.pcloud") == true) {
                                    PCloudRegion.EU
                                } else {
                                    region
                                }
                                scanCookiesForAuth(hinted)
                                scanJsStorage()
                            }

                            override fun shouldInterceptRequest(
                                view: WebView?,
                                request: WebResourceRequest?
                            ): android.webkit.WebResourceResponse? {
                                val uri = request?.url
                                if (uri != null) {
                                    val host = uri.host.orEmpty()
                                    if (host.contains("pcloud.com")) {
                                        val authParam = uri.getQueryParameter("auth")
                                        val hinted = when {
                                            host.startsWith("eapi.") || host.startsWith("e.") -> PCloudRegion.EU
                                            host.startsWith("api.") || host.startsWith("my.") -> PCloudRegion.US
                                            else -> null
                                        }
                                        if (!authParam.isNullOrBlank()) {
                                            submitCandidate(authParam, hinted)
                                        }
                                    }
                                }
                                return super.shouldInterceptRequest(view, request)
                            }
                        }
                        loadUrl(startUrl)
                    }
                }
            )
        }
    }
}

private fun extractAuthFromCookie(cookieHeader: String): String? {
    val entries = cookieHeader.split(";")
    for (entry in entries) {
        val parts = entry.trim().split("=", limit = 2)
        if (parts.size != 2) continue
        val key = parts[0].trim().lowercase()
        val value = parts[1].trim()
        if ((key == "pcauth" || key == "auth") && value.length >= 16) {
            return value
        }
    }
    return null
}

@Composable
private fun SegmentedOption(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(7.dp))
            .background(if (selected) OledTextPrimary else OledSurface)
            .clickable(onClick = onClick)
            .padding(vertical = 10.dp, horizontal = 8.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = label,
            color = if (selected) OledBlack else OledTextSecondary,
            style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Medium),
            maxLines = 1
        )
    }
}
