import type { ProjectFile } from '../../types/studio';

export const part2Files: ProjectFile[] = [
  {
    path: 'app/src/main/java/com/pcloud/directgallery/DirectGalleryApp.kt',
    language: 'kotlin',
    category: 'ui',
    part: 2,
    summary: 'Application class bootstrapping Room, Retrofit, EncryptedSharedPreferences, Repository, and custom 500 MB Coil ImageLoader.',
    content: `package com.pcloud.directgallery

import android.app.Application
import coil.ImageLoader
import coil.ImageLoaderFactory
import com.pcloud.directgallery.data.api.PCloudApiFactory
import com.pcloud.directgallery.data.auth.AuthStore
import com.pcloud.directgallery.data.cache.ThumbnailCacheManager
import com.pcloud.directgallery.data.db.GalleryDatabase
import com.pcloud.directgallery.data.repository.GalleryRepository

class DirectGalleryApp : Application(), ImageLoaderFactory {

    lateinit var authStore: AuthStore
        private set

    lateinit var database: GalleryDatabase
        private set

    lateinit var thumbCacheManager: ThumbnailCacheManager
        private set

    lateinit var repository: GalleryRepository
        private set

    private lateinit var sharedImageLoader: ImageLoader

    override fun onCreate() {
        super.onCreate()
        authStore = AuthStore(this)
        database = GalleryDatabase.getInstance(this)
        sharedImageLoader = ThumbnailCacheManager.buildImageLoader(this)
        thumbCacheManager = ThumbnailCacheManager(this, sharedImageLoader)
        val api = PCloudApiFactory.create(authStore)
        repository = GalleryRepository(
            api = api,
            database = database,
            authStore = authStore,
            thumbCache = thumbCacheManager
        )
    }

    override fun newImageLoader(): ImageLoader = sharedImageLoader
}
`,
  },
  {
    path: 'app/src/main/java/com/pcloud/directgallery/ui/theme/Theme.kt',
    language: 'kotlin',
    category: 'ui',
    part: 2,
    summary: 'Pure OLED dark color palette (#000000 background, #121212 surface, #FAFAFA text, #19A7CE accent).',
    content: `package com.pcloud.directgallery.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

val OledBlack = Color(0xFF000000)
val OledSurface = Color(0xFF121212)
val OledSurfaceElevated = Color(0xFF1A1A1A)
val OledHairline = Color(0xFF262626)
val OledTextPrimary = Color(0xFFFAFAFA)
val OledTextSecondary = Color(0xFF9A9AA0)
val OledAccent = Color(0xFF19A7CE)
val OledError = Color(0xFFEF4444)

private val OledColorScheme = darkColorScheme(
    primary = OledAccent,
    onPrimary = OledBlack,
    secondary = OledTextPrimary,
    onSecondary = OledBlack,
    background = OledBlack,
    onBackground = OledTextPrimary,
    surface = OledSurface,
    onSurface = OledTextPrimary,
    surfaceVariant = OledSurfaceElevated,
    onSurfaceVariant = OledTextSecondary,
    outline = OledHairline,
    error = OledError,
    onError = OledTextPrimary
)

private val OledTypography = Typography(
    headlineMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 26.sp,
        lineHeight = 32.sp,
        letterSpacing = (-0.5).sp,
        color = OledTextPrimary
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 20.sp,
        lineHeight = 26.sp,
        color = OledTextPrimary
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Medium,
        fontSize = 15.sp,
        lineHeight = 20.sp,
        color = OledTextPrimary
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 14.sp,
        lineHeight = 20.sp,
        color = OledTextPrimary
    ),
    bodySmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 12.sp,
        lineHeight = 16.sp,
        color = OledTextSecondary
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.Monospace,
        fontWeight = FontWeight.Medium,
        fontSize = 11.sp,
        lineHeight = 14.sp,
        color = OledTextSecondary
    )
)

@Composable
fun PCloudDirectGalleryTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = OledColorScheme,
        typography = OledTypography,
        content = content
    )
}
`,
  },
  {
    path: 'app/src/main/java/com/pcloud/directgallery/ui/components/ThumbImage.kt',
    language: 'kotlin',
    category: 'ui',
    part: 2,
    summary: 'Reusable Coil composable keying memory and 500 MB disk cache on thumb_{fileId}_{hash}.',
    content: `package com.pcloud.directgallery.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Icon
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.BrokenImage
import androidx.compose.runtime.Composable
import androidx.compose.runtime.produceState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import coil.compose.SubcomposeAsyncImage
import coil.request.CachePolicy
import coil.request.ImageRequest
import com.pcloud.directgallery.data.api.GalleryConstants
import com.pcloud.directgallery.data.repository.GalleryRepository
import com.pcloud.directgallery.ui.theme.OledSurface
import com.pcloud.directgallery.ui.theme.OledTextSecondary

@Composable
fun CachedThumbImage(
    fileId: Long,
    hash: String,
    contentDescription: String,
    repository: GalleryRepository,
    urlRefreshSignal: Int,
    modifier: Modifier = Modifier,
    contentScale: ContentScale = ContentScale.Crop
) {
    val context = LocalContext.current
    val cacheKey = GalleryConstants.thumbCacheKey(fileId, hash)

    val modelDataState = produceState<String?>(
        initialValue = repository.getCachedThumbUrl(fileId, hash),
        key1 = cacheKey,
        key2 = urlRefreshSignal
    ) {
        val cachedOnDisk = repository.isThumbCachedLocally(fileId, hash)
        value = if (cachedOnDisk) {
            // Sentinel URL allows Coil to resolve purely from local cache without network I/O
            "https://cache.local/$cacheKey"
        } else {
            repository.getCachedThumbUrl(fileId, hash)
        }
    }

    val modelData = modelDataState.value
    if (modelData == null) {
        Box(modifier = modifier.background(OledSurface))
        return
    }

    val request = ImageRequest.Builder(context)
        .data(modelData)
        .memoryCacheKey(cacheKey)
        .diskCacheKey(cacheKey)
        .memoryCachePolicy(CachePolicy.ENABLED)
        .diskCachePolicy(CachePolicy.ENABLED)
        .crossfade(true)
        .build()

    SubcomposeAsyncImage(
        model = request,
        contentDescription = contentDescription,
        contentScale = contentScale,
        modifier = modifier.background(OledSurface),
        loading = {
            Box(modifier = Modifier.fillMaxSize().background(OledSurface))
        },
        error = {
            Box(
                modifier = Modifier.fillMaxSize().background(OledSurface),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Rounded.BrokenImage,
                    contentDescription = null,
                    tint = OledTextSecondary.copy(alpha = 0.5f)
                )
            }
        }
    )
}
`,
  },
  {
    path: 'app/src/main/java/com/pcloud/directgallery/ui/viewmodel/ViewModels.kt',
    language: 'kotlin',
    category: 'ui',
    part: 2,
    summary: 'MVVM ViewModels for Auth, Folders (with incremental sync), Media Grid, and lazy Full-Screen Viewer.',
    content: `package com.pcloud.directgallery.ui.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.pcloud.directgallery.data.api.PCloudRegion
import com.pcloud.directgallery.data.db.FolderWithCount
import com.pcloud.directgallery.data.db.MediaEntity
import com.pcloud.directgallery.data.db.SyncStateEntity
import com.pcloud.directgallery.data.repository.CredentialLoginResult
import com.pcloud.directgallery.data.repository.GalleryRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

enum class MediaFilter { ALL, PHOTOS, VIDEOS }

data class AuthUiState(
    val region: PCloudRegion = PCloudRegion.US,
    val email: String = "",
    val password: String = "",
    val tfaRequired: Boolean = false,
    val tfaCode: String = "",
    val pendingTfaToken: String? = null,
    val infoMessage: String? = null,
    val showWebLogin: Boolean = false,
    val suggestWebLogin: Boolean = false,
    val isVerifyingWebSession: Boolean = false,
    val isLoading: Boolean = false,
    val errorMessage: String? = null
)

class AuthViewModel(private val repository: GalleryRepository) : ViewModel() {
    private val _uiState = MutableStateFlow(
        AuthUiState(region = repository.getSelectedRegion())
    )
    val uiState: StateFlow<AuthUiState> = _uiState.asStateFlow()

    fun setRegion(region: PCloudRegion) = _uiState.update {
        it.copy(
            region = region,
            errorMessage = null,
            infoMessage = null,
            suggestWebLogin = false,
            tfaRequired = false,
            tfaCode = "",
            pendingTfaToken = null
        )
    }

    fun onEmailChanged(value: String) = _uiState.update {
        it.copy(
            email = value,
            errorMessage = null,
            infoMessage = null,
            suggestWebLogin = false,
            tfaRequired = false,
            tfaCode = "",
            pendingTfaToken = null
        )
    }

    fun onPasswordChanged(value: String) = _uiState.update {
        it.copy(
            password = value,
            errorMessage = null,
            infoMessage = null,
            suggestWebLogin = false,
            tfaRequired = false,
            tfaCode = "",
            pendingTfaToken = null
        )
    }

    fun onTfaCodeChanged(value: String) {
        val digitsOnly = value.filter { it.isDigit() }.take(8)
        _uiState.update { it.copy(tfaCode = digitsOnly, errorMessage = null) }
    }

    fun toggleManualTfaField() {
        _uiState.update {
            it.copy(
                tfaRequired = !it.tfaRequired,
                tfaCode = "",
                pendingTfaToken = null,
                errorMessage = null,
                infoMessage = null
            )
        }
    }

    fun openWebLogin() {
        _uiState.update {
            it.copy(
                showWebLogin = true,
                isVerifyingWebSession = false,
                errorMessage = null,
                infoMessage = null
            )
        }
    }

    fun closeWebLogin() {
        _uiState.update {
            it.copy(showWebLogin = false, isVerifyingWebSession = false)
        }
    }

    fun onWebAuthCaptured(
        token: String,
        hintedRegion: PCloudRegion?,
        onSuccess: () -> Unit
    ) {
        if (_uiState.value.isVerifyingWebSession) return
        viewModelScope.launch {
            _uiState.update { it.copy(isVerifyingWebSession = true) }
            val result = repository.completeWebSessionLogin(token, hintedRegion)
            result.onSuccess {
                _uiState.update {
                    it.copy(
                        showWebLogin = false,
                        isVerifyingWebSession = false,
                        errorMessage = null,
                        infoMessage = null
                    )
                }
                onSuccess()
            }.onFailure {
                _uiState.update { it.copy(isVerifyingWebSession = false) }
            }
        }
    }

    fun signIn(onSuccess: () -> Unit) {
        val state = _uiState.value
        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isLoading = true,
                    errorMessage = null,
                    infoMessage = null,
                    suggestWebLogin = false
                )
            }
            if (state.tfaRequired && state.tfaCode.isBlank()) {
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        errorMessage = "Enter the 6-digit 2FA verification code."
                    )
                }
                return@launch
            }
            when (
                val result = repository.loginWithCredentials(
                    email = state.email,
                    password = state.password,
                    region = state.region,
                    tfaCode = state.tfaCode.takeIf { state.tfaRequired && it.isNotBlank() },
                    pendingTfaToken = state.pendingTfaToken
                )
            ) {
                is CredentialLoginResult.Success -> {
                    _uiState.update { it.copy(isLoading = false, tfaRequired = false, tfaCode = "") }
                    onSuccess()
                }
                is CredentialLoginResult.TwoFactorRequired -> {
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            tfaRequired = true,
                            suggestWebLogin = true,
                            pendingTfaToken = result.tfaToken,
                            infoMessage = result.message,
                            errorMessage = null
                        )
                    }
                }
                is CredentialLoginResult.Error -> {
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            suggestWebLogin = result.suggestWebLogin,
                            errorMessage = result.message
                        )
                    }
                }
            }
        }
    }
}

data class FoldersUiState(
    val isSyncing: Boolean = false,
    val statusMessage: String? = null,
    val errorMessage: String? = null,
    val urlRefreshSignal: Int = 0
)

class FoldersViewModel(private val repository: GalleryRepository) : ViewModel() {
    val folders: StateFlow<List<FolderWithCount>> = repository.observeFolders()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val syncState: StateFlow<SyncStateEntity?> = repository.observeSyncState()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    private val _uiState = MutableStateFlow(FoldersUiState())
    val uiState: StateFlow<FoldersUiState> = _uiState.asStateFlow()

    init {
        viewModelScope.launch {
            folders.collect { list ->
                val pairs = list.mapNotNull { folder ->
                    val id = folder.coverFileId ?: return@mapNotNull null
                    val hash = folder.coverHash ?: return@mapNotNull null
                    id to hash
                }
                if (pairs.isNotEmpty()) {
                    repository.ensureThumbUrls(pairs)
                    _uiState.update { it.copy(urlRefreshSignal = it.urlRefreshSignal + 1) }
                }
            }
        }
    }

    fun triggerSync(forceFull: Boolean = false) {
        if (_uiState.value.isSyncing) return
        viewModelScope.launch {
            _uiState.update { it.copy(isSyncing = true, errorMessage = null, statusMessage = null) }
            repository.syncLibrary(forceFullResync = forceFull)
                .onSuccess { summary ->
                    _uiState.update {
                        it.copy(
                            isSyncing = false,
                            statusMessage = "\${summary.mode} sync complete · diff #\${summary.diffId} · \${summary.changedCount} updated"
                        )
                    }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(isSyncing = false, errorMessage = err.message ?: "Sync failed.")
                    }
                }
        }
    }

    fun logout(onSignedOut: () -> Unit) {
        viewModelScope.launch {
            repository.logout()
            onSignedOut()
        }
    }
}

class MediaViewModel(
    private val repository: GalleryRepository,
    folderId: Long
) : ViewModel() {
    val mediaItems: StateFlow<List<MediaEntity>> = repository.observeMediaInFolder(folderId)
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    private val _filter = MutableStateFlow(MediaFilter.ALL)
    val filter: StateFlow<MediaFilter> = _filter.asStateFlow()

    private val _urlRefreshSignal = MutableStateFlow(0)
    val urlRefreshSignal: StateFlow<Int> = _urlRefreshSignal.asStateFlow()

    init {
        viewModelScope.launch {
            mediaItems.collect { list ->
                if (list.isNotEmpty()) {
                    repository.ensureThumbUrls(list.map { it.fileId to it.hash })
                    _urlRefreshSignal.update { it + 1 }
                }
            }
        }
    }

    fun setFilter(filter: MediaFilter) {
        _filter.value = filter
    }
}

data class ViewerUiState(
    val media: MediaEntity? = null,
    val fullResUrl: String? = null,
    val isLoadingFullRes: Boolean = false,
    val errorMessage: String? = null
)

class ViewerViewModel(
    private val repository: GalleryRepository,
    private val fileId: Long
) : ViewModel() {
    private val _uiState = MutableStateFlow(ViewerUiState())
    val uiState: StateFlow<ViewerUiState> = _uiState.asStateFlow()

    init {
        loadMediaAndLink()
    }

    fun loadMediaAndLink() {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoadingFullRes = true, errorMessage = null) }
            val media = repository.getMediaById(fileId)
            if (media == null) {
                _uiState.update {
                    it.copy(isLoadingFullRes = false, errorMessage = "Media item not found in local cache.")
                }
                return@launch
            }
            _uiState.update { it.copy(media = media) }
            // Lazy-load full resolution link via /getfilelink ONLY when viewer opens
            repository.resolveFullMediaLink(media.fileId)
                .onSuccess { url ->
                    _uiState.update { it.copy(fullResUrl = url, isLoadingFullRes = false) }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(
                            isLoadingFullRes = false,
                            errorMessage = err.message ?: "Unable to fetch full-resolution link."
                        )
                    }
                }
        }
    }
}

class GalleryViewModelFactory(
    private val repository: GalleryRepository,
    private val folderId: Long = 0L,
    private val fileId: Long = 0L
) : ViewModelProvider.Factory {
    @Suppress("UNCHECKED_CAST")
    override fun <T : ViewModel> create(modelClass: Class<T>): T = when {
        modelClass.isAssignableFrom(AuthViewModel::class.java) -> AuthViewModel(repository) as T
        modelClass.isAssignableFrom(FoldersViewModel::class.java) -> FoldersViewModel(repository) as T
        modelClass.isAssignableFrom(MediaViewModel::class.java) -> MediaViewModel(repository, folderId) as T
        modelClass.isAssignableFrom(ViewerViewModel::class.java) -> ViewerViewModel(repository, fileId) as T
        else -> throw IllegalArgumentException("Unknown ViewModel class: \${modelClass.name}")
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/pcloud/directgallery/ui/screens/LoginScreen.kt',
    language: 'kotlin',
    category: 'ui',
    part: 2,
    summary: 'Minimalist OLED Login screen supporting Access Token or email/password auth and US/EU region selection.',
    content: `package com.pcloud.directgallery.ui.screens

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
        val clean = raw?.trim()?.trim('"', '\\'') ?: return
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
            val decoded = rawResult.trim('"').replace("\\\\\\"", "\\"")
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
`,
  },
  {
    path: 'app/src/main/java/com/pcloud/directgallery/ui/screens/FoldersScreen.kt',
    language: 'kotlin',
    category: 'ui',
    part: 2,
    summary: 'Albums/Folders 2-column OLED grid showing cover thumbnails, item counts, manual Sync button, and Sign Out.',
    content: `package com.pcloud.directgallery.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Folder
import androidx.compose.material.icons.rounded.Logout
import androidx.compose.material.icons.rounded.Sync
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.pcloud.directgallery.data.db.FolderWithCount
import com.pcloud.directgallery.data.repository.GalleryRepository
import com.pcloud.directgallery.ui.components.CachedThumbImage
import com.pcloud.directgallery.ui.theme.OledAccent
import com.pcloud.directgallery.ui.theme.OledBlack
import com.pcloud.directgallery.ui.theme.OledError
import com.pcloud.directgallery.ui.theme.OledHairline
import com.pcloud.directgallery.ui.theme.OledSurface
import com.pcloud.directgallery.ui.theme.OledTextPrimary
import com.pcloud.directgallery.ui.theme.OledTextSecondary
import com.pcloud.directgallery.ui.viewmodel.FoldersViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FoldersScreen(
    viewModel: FoldersViewModel,
    repository: GalleryRepository,
    onFolderClick: (Long, String) -> Unit,
    onSignedOut: () -> Unit
) {
    val folders by viewModel.folders.collectAsStateWithLifecycle()
    val syncState by viewModel.syncState.collectAsStateWithLifecycle()
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()

    LaunchedEffect(Unit) {
        if (syncState == null) {
            viewModel.triggerSync(forceFull = true)
        }
    }

    Scaffold(
        containerColor = OledBlack,
        topBar = {
            TopAppBar(
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = OledBlack,
                    titleContentColor = OledTextPrimary
                ),
                title = {
                    Column {
                        Text(text = "Albums", style = MaterialTheme.typography.titleLarge)
                        syncState?.let { state ->
                            Text(
                                text = "diff #\${state.lastDiffId} · \${state.activeRegion.uppercase()}",
                                style = MaterialTheme.typography.labelMedium,
                                color = OledTextSecondary
                            )
                        }
                    }
                },
                actions = {
                    IconButton(
                        onClick = { viewModel.triggerSync(forceFull = false) },
                        enabled = !uiState.isSyncing
                    ) {
                        if (uiState.isSyncing) {
                            CircularProgressIndicator(
                                color = OledAccent,
                                strokeWidth = 2.dp,
                                modifier = Modifier.size(18.dp)
                            )
                        } else {
                            Icon(
                                imageVector = Icons.Rounded.Sync,
                                contentDescription = "Sync library",
                                tint = OledTextPrimary
                            )
                        }
                    }
                    IconButton(onClick = { viewModel.logout(onSignedOut) }) {
                        Icon(
                            imageVector = Icons.Rounded.Logout,
                            contentDescription = "Sign out",
                            tint = OledTextSecondary
                        )
                    }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
        ) {
            uiState.errorMessage?.let { msg ->
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 6.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(OledSurface)
                        .border(1.dp, OledError.copy(alpha = 0.45f), RoundedCornerShape(8.dp))
                        .padding(12.dp)
                ) {
                    Text(
                        text = msg,
                        color = OledError,
                        style = MaterialTheme.typography.bodySmall
                    )
                }
            }
            uiState.statusMessage?.let { msg ->
                Text(
                    text = msg,
                    color = OledAccent,
                    style = MaterialTheme.typography.labelMedium,
                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 6.dp)
                )
            }

            if (folders.isEmpty() && !uiState.isSyncing) {
                Box(
                    modifier = Modifier.fillMaxSize(),
                    contentAlignment = Alignment.Center
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(
                            text = "No indexed albums yet",
                            style = MaterialTheme.typography.titleMedium
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = "Sync your pCloud library to cache folders offline.",
                            style = MaterialTheme.typography.bodySmall
                        )
                        Spacer(modifier = Modifier.height(16.dp))
                        TextButton(onClick = { viewModel.triggerSync(forceFull = true) }) {
                            Text(text = "Run Full Sync", color = OledAccent)
                        }
                    }
                }
            } else {
                LazyVerticalGrid(
                    columns = GridCells.Fixed(2),
                    contentPadding = PaddingValues(16.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalArrangement = Arrangement.spacedBy(18.dp),
                    modifier = Modifier.fillMaxSize()
                ) {
                    items(folders, key = { it.folderId }) { folder ->
                        FolderCard(
                            folder = folder,
                            repository = repository,
                            urlRefreshSignal = uiState.urlRefreshSignal,
                            onClick = { onFolderClick(folder.folderId, folder.name) }
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun FolderCard(
    folder: FolderWithCount,
    repository: GalleryRepository,
    urlRefreshSignal: Int,
    onClick: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(1f)
                .clip(RoundedCornerShape(10.dp))
                .background(OledSurface)
                .border(1.dp, OledHairline, RoundedCornerShape(10.dp)),
            contentAlignment = Alignment.Center
        ) {
            if (folder.coverFileId != null && folder.coverHash != null) {
                CachedThumbImage(
                    fileId = folder.coverFileId,
                    hash = folder.coverHash,
                    contentDescription = folder.name,
                    repository = repository,
                    urlRefreshSignal = urlRefreshSignal,
                    modifier = Modifier.fillMaxSize()
                )
            } else {
                Icon(
                    imageVector = Icons.Rounded.Folder,
                    contentDescription = null,
                    tint = OledTextSecondary,
                    modifier = Modifier.size(36.dp)
                )
            }
        }
        Spacer(modifier = Modifier.height(8.dp))
        Text(
            text = folder.name,
            style = MaterialTheme.typography.titleMedium,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        Row {
            Text(
                text = "\${folder.itemCount} items",
                style = MaterialTheme.typography.bodySmall
            )
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/pcloud/directgallery/ui/screens/MediaGridScreen.kt',
    language: 'kotlin',
    category: 'ui',
    part: 2,
    summary: 'Fast-scrolling 3-column grid of cached 512x512 photo and video thumbnails with media filter tabs.',
    content: `package com.pcloud.directgallery.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.pcloud.directgallery.data.db.MediaEntity
import com.pcloud.directgallery.data.repository.GalleryRepository
import com.pcloud.directgallery.ui.components.CachedThumbImage
import com.pcloud.directgallery.ui.theme.OledBlack
import com.pcloud.directgallery.ui.theme.OledSurface
import com.pcloud.directgallery.ui.theme.OledTextPrimary
import com.pcloud.directgallery.ui.theme.OledTextSecondary
import com.pcloud.directgallery.ui.viewmodel.MediaFilter
import com.pcloud.directgallery.ui.viewmodel.MediaViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MediaGridScreen(
    folderName: String,
    viewModel: MediaViewModel,
    repository: GalleryRepository,
    onBack: () -> Unit,
    onMediaClick: (Long) -> Unit
) {
    val items by viewModel.mediaItems.collectAsStateWithLifecycle()
    val filter by viewModel.filter.collectAsStateWithLifecycle()
    val urlRefreshSignal by viewModel.urlRefreshSignal.collectAsStateWithLifecycle()

    val filtered = remember(items, filter) {
        when (filter) {
            MediaFilter.ALL -> items
            MediaFilter.PHOTOS -> items.filter { !it.isVideo }
            MediaFilter.VIDEOS -> items.filter { it.isVideo }
        }
    }

    Scaffold(
        containerColor = OledBlack,
        topBar = {
            TopAppBar(
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = OledBlack,
                    titleContentColor = OledTextPrimary
                ),
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                            contentDescription = "Back",
                            tint = OledTextPrimary
                        )
                    }
                },
                title = {
                    Column {
                        Text(
                            text = folderName,
                            style = MaterialTheme.typography.titleLarge,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = "\${filtered.size} items · 512x512 cached",
                            style = MaterialTheme.typography.labelMedium
                        )
                    }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                FilterTab("All", filter == MediaFilter.ALL) { viewModel.setFilter(MediaFilter.ALL) }
                FilterTab("Photos", filter == MediaFilter.PHOTOS) { viewModel.setFilter(MediaFilter.PHOTOS) }
                FilterTab("Videos", filter == MediaFilter.VIDEOS) { viewModel.setFilter(MediaFilter.VIDEOS) }
            }

            LazyVerticalGrid(
                columns = GridCells.Fixed(3),
                contentPadding = PaddingValues(2.dp),
                horizontalArrangement = Arrangement.spacedBy(2.dp),
                verticalArrangement = Arrangement.spacedBy(2.dp),
                modifier = Modifier.fillMaxSize()
            ) {
                items(filtered, key = { it.fileId }) { media ->
                    MediaGridCell(
                        media = media,
                        repository = repository,
                        urlRefreshSignal = urlRefreshSignal,
                        onClick = { onMediaClick(media.fileId) }
                    )
                }
            }
        }
    }
}

@Composable
private fun FilterTab(
    label: String,
    selected: Boolean,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(6.dp))
            .background(if (selected) OledTextPrimary else OledSurface)
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 6.dp)
    ) {
        Text(
            text = label,
            color = if (selected) OledBlack else OledTextSecondary,
            style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Medium)
        )
    }
}

@Composable
private fun MediaGridCell(
    media: MediaEntity,
    repository: GalleryRepository,
    urlRefreshSignal: Int,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .aspectRatio(1f)
            .background(OledSurface)
            .clickable(onClick = onClick)
    ) {
        CachedThumbImage(
            fileId = media.fileId,
            hash = media.hash,
            contentDescription = media.name,
            repository = repository,
            urlRefreshSignal = urlRefreshSignal,
            modifier = Modifier.fillMaxSize()
        )
        if (media.isVideo) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(5.dp)
                    .clip(RoundedCornerShape(4.dp))
                    .background(Color.Black.copy(alpha = 0.72f))
                    .padding(horizontal = 4.dp, vertical = 2.dp)
            ) {
                Icon(
                    imageVector = Icons.Rounded.PlayArrow,
                    contentDescription = "Video",
                    tint = Color.White,
                    modifier = Modifier.size(12.dp)
                )
                media.durationSeconds?.let { secs ->
                    Text(
                        text = formatDuration(secs),
                        color = Color.White,
                        style = MaterialTheme.typography.labelMedium
                    )
                }
            }
        }
    }
}

private fun formatDuration(totalSeconds: Long): String {
    val minutes = totalSeconds / 60
    val seconds = totalSeconds % 60
    return "%d:%02d".format(minutes, seconds)
}
`,
  },
  {
    path: 'app/src/main/java/com/pcloud/directgallery/ui/screens/FullScreenViewerScreen.kt',
    language: 'kotlin',
    category: 'ui',
    part: 2,
    summary: 'Pinch-to-zoom full-screen viewer with double-tap zoom, metadata sheet, and lazy /getfilelink resolution.',
    content: `package com.pcloud.directgallery.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import coil.compose.AsyncImage
import com.pcloud.directgallery.data.repository.GalleryRepository
import com.pcloud.directgallery.ui.components.CachedThumbImage
import com.pcloud.directgallery.ui.theme.OledAccent
import com.pcloud.directgallery.ui.theme.OledBlack
import com.pcloud.directgallery.ui.theme.OledSurface
import com.pcloud.directgallery.ui.theme.OledTextPrimary
import com.pcloud.directgallery.ui.theme.OledTextSecondary
import com.pcloud.directgallery.ui.viewmodel.ViewerViewModel

@Composable
fun FullScreenViewerScreen(
    viewModel: ViewerViewModel,
    repository: GalleryRepository,
    onBack: () -> Unit
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val context = LocalContext.current

    var scale by remember { mutableFloatStateOf(1f) }
    var offset by remember { mutableStateOf(Offset.Zero) }
    var showChrome by remember { mutableStateOf(true) }
    var showDetails by remember { mutableStateOf(false) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(OledBlack)
            .pointerInput(Unit) {
                detectTapGestures(
                    onTap = { showChrome = !showChrome },
                    onDoubleTap = {
                        if (scale > 1f) {
                            scale = 1f
                            offset = Offset.Zero
                        } else {
                            scale = 2.5f
                        }
                    }
                )
            }
            .pointerInput(Unit) {
                detectTransformGestures { _, pan, zoom, _ ->
                    val nextScale = (scale * zoom).coerceIn(1f, 5f)
                    scale = nextScale
                    offset = if (nextScale > 1f) {
                        offset + pan
                    } else {
                        Offset.Zero
                    }
                }
            }
    ) {
        val media = state.media
        if (media != null) {
            val imageModifier = Modifier
                .fillMaxSize()
                .graphicsLayer(
                    scaleX = scale,
                    scaleY = scale,
                    translationX = offset.x,
                    translationY = offset.y
                )

            if (!media.isVideo && state.fullResUrl != null) {
                AsyncImage(
                    model = state.fullResUrl,
                    contentDescription = media.name,
                    contentScale = ContentScale.Fit,
                    modifier = imageModifier
                )
            } else {
                CachedThumbImage(
                    fileId = media.fileId,
                    hash = media.hash,
                    contentDescription = media.name,
                    repository = repository,
                    urlRefreshSignal = 0,
                    contentScale = ContentScale.Fit,
                    modifier = imageModifier
                )
            }

            if (media.isVideo && state.fullResUrl != null) {
                Button(
                    onClick = {
                        runCatching {
                            val intent = Intent(Intent.ACTION_VIEW).apply {
                                setDataAndType(Uri.parse(state.fullResUrl), media.contentType)
                                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                            }
                            context.startActivity(intent)
                        }
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = Color.Black.copy(alpha = 0.78f),
                        contentColor = OledTextPrimary
                    ),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.align(Alignment.Center)
                ) {
                    Icon(Icons.Rounded.PlayArrow, contentDescription = null)
                    Spacer(modifier = Modifier.size(6.dp))
                    Text("Stream Video", fontWeight = FontWeight.Medium)
                }
            }
        }

        if (state.isLoadingFullRes) {
            CircularProgressIndicator(
                color = OledAccent,
                strokeWidth = 2.dp,
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(top = 64.dp, end = 20.dp)
                    .size(18.dp)
            )
        }

        AnimatedVisibility(
            visible = showChrome,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier.align(Alignment.TopCenter)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Color.Black.copy(alpha = 0.72f))
                    .padding(horizontal = 8.dp, vertical = 10.dp)
            ) {
                IconButton(onClick = onBack) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                        contentDescription = "Back",
                        tint = OledTextPrimary
                    )
                }
                Text(
                    text = media?.name ?: "Viewer",
                    color = OledTextPrimary,
                    style = MaterialTheme.typography.titleMedium,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
                IconButton(onClick = { showDetails = !showDetails }) {
                    Icon(
                        imageVector = Icons.Rounded.Info,
                        contentDescription = "Details",
                        tint = if (showDetails) OledAccent else OledTextPrimary
                    )
                }
            }
        }

        AnimatedVisibility(
            visible = showDetails && media != null,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier.align(Alignment.BottomCenter)
        ) {
            media?.let { item ->
                Column(
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(OledSurface)
                        .padding(horizontal = 20.dp, vertical = 18.dp)
                ) {
                    Text(item.name, style = MaterialTheme.typography.titleMedium)
                    DetailRow("Resolution", if (item.width != null && item.height != null) "\${item.width} × \${item.height}" else "Unknown")
                    DetailRow("Type", item.contentType)
                    DetailRow("Modified", item.modified.ifBlank { "—" })
                    DetailRow("Cache Key", item.thumbCacheKey)
                    DetailRow(
                        "Stream Link",
                        when {
                            state.isLoadingFullRes -> "Resolving via /getfilelink…"
                            state.fullResUrl != null -> "Resolved lazily on open"
                            else -> state.errorMessage ?: "Unavailable"
                        }
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                }
            }
        }
    }
}

@Composable
private fun DetailRow(label: String, value: String) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(text = label, style = MaterialTheme.typography.bodySmall, color = OledTextSecondary)
        Text(
            text = value,
            style = MaterialTheme.typography.labelMedium,
            color = OledTextPrimary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/pcloud/directgallery/MainActivity.kt',
    language: 'kotlin',
    category: 'ui',
    part: 2,
    summary: 'Single-activity Compose host managing OLED system bars and NavHost routing across all four screens.',
    content: `package com.pcloud.directgallery

import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.pcloud.directgallery.data.repository.GalleryRepository
import com.pcloud.directgallery.ui.screens.FoldersScreen
import com.pcloud.directgallery.ui.screens.FullScreenViewerScreen
import com.pcloud.directgallery.ui.screens.LoginScreen
import com.pcloud.directgallery.ui.screens.MediaGridScreen
import com.pcloud.directgallery.ui.theme.OledBlack
import com.pcloud.directgallery.ui.theme.PCloudDirectGalleryTheme
import com.pcloud.directgallery.ui.viewmodel.AuthViewModel
import com.pcloud.directgallery.ui.viewmodel.FoldersViewModel
import com.pcloud.directgallery.ui.viewmodel.GalleryViewModelFactory
import com.pcloud.directgallery.ui.viewmodel.MediaViewModel
import com.pcloud.directgallery.ui.viewmodel.ViewerViewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.Black.toArgb()),
            navigationBarStyle = SystemBarStyle.dark(Color.Black.toArgb())
        )
        val repository = (application as DirectGalleryApp).repository
        val startDestination = if (repository.getSavedSession() != null) "folders" else "login"

        setContent {
            PCloudDirectGalleryTheme {
                Surface(modifier = Modifier.fillMaxSize(), color = OledBlack) {
                    DirectGalleryNavHost(
                        repository = repository,
                        startDestination = startDestination
                    )
                }
            }
        }
    }
}

@Composable
private fun DirectGalleryNavHost(
    repository: GalleryRepository,
    startDestination: String
) {
    val navController = rememberNavController()

    NavHost(navController = navController, startDestination = startDestination) {
        composable("login") {
            val vm: AuthViewModel = viewModel(factory = GalleryViewModelFactory(repository))
            LoginScreen(
                viewModel = vm,
                onLoginSuccess = {
                    navController.navigate("folders") {
                        popUpTo("login") { inclusive = true }
                    }
                }
            )
        }

        composable("folders") {
            val vm: FoldersViewModel = viewModel(factory = GalleryViewModelFactory(repository))
            FoldersScreen(
                viewModel = vm,
                repository = repository,
                onFolderClick = { folderId, folderName ->
                    navController.navigate("grid/$folderId/\${Uri.encode(folderName)}")
                },
                onSignedOut = {
                    navController.navigate("login") {
                        popUpTo(0) { inclusive = true }
                    }
                }
            )
        }

        composable(
            route = "grid/{folderId}/{folderName}",
            arguments = listOf(
                navArgument("folderId") { type = NavType.LongType },
                navArgument("folderName") { type = NavType.StringType }
            )
        ) { backStackEntry ->
            val folderId = backStackEntry.arguments?.getLong("folderId") ?: 0L
            val folderName = Uri.decode(backStackEntry.arguments?.getString("folderName").orEmpty())
            val vm: MediaViewModel = viewModel(
                factory = GalleryViewModelFactory(repository = repository, folderId = folderId)
            )
            MediaGridScreen(
                folderName = folderName,
                viewModel = vm,
                repository = repository,
                onBack = { navController.popBackStack() },
                onMediaClick = { fileId ->
                    navController.navigate("viewer/$fileId")
                }
            )
        }

        composable(
            route = "viewer/{fileId}",
            arguments = listOf(navArgument("fileId") { type = NavType.LongType })
        ) { backStackEntry ->
            val fileId = backStackEntry.arguments?.getLong("fileId") ?: 0L
            val vm: ViewerViewModel = viewModel(
                factory = GalleryViewModelFactory(repository = repository, fileId = fileId)
            )
            FullScreenViewerScreen(
                viewModel = vm,
                repository = repository,
                onBack = { navController.popBackStack() }
            )
        }
    }
}
`,
  },
];
