package com.pcloud.directgallery.ui.viewmodel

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
                            statusMessage = "${summary.mode} sync complete · diff #${summary.diffId} · ${summary.changedCount} updated"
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
        else -> throw IllegalArgumentException("Unknown ViewModel class: ${modelClass.name}")
    }
}
