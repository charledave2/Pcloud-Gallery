package com.pcloud.directgallery.data.repository

import androidx.room.withTransaction
import com.pcloud.directgallery.data.api.GalleryConstants
import com.pcloud.directgallery.data.api.PCloudApi
import com.pcloud.directgallery.data.api.PCloudMetadata
import com.pcloud.directgallery.data.api.PCloudRegion
import com.pcloud.directgallery.data.auth.AuthStore
import com.pcloud.directgallery.data.auth.SavedSession
import com.pcloud.directgallery.data.auth.TokenKind
import com.pcloud.directgallery.data.cache.ThumbnailCacheManager
import com.pcloud.directgallery.data.db.FolderEntity
import com.pcloud.directgallery.data.db.FolderWithCount
import com.pcloud.directgallery.data.db.GalleryDatabase
import com.pcloud.directgallery.data.db.MediaEntity
import com.pcloud.directgallery.data.db.SyncStateEntity
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.withContext
import java.security.MessageDigest

data class SyncSummary(
    val mode: String,
    val diffId: Long,
    val changedCount: Int
)

sealed interface CredentialLoginResult {
    data class Success(val session: SavedSession) : CredentialLoginResult
    data class TwoFactorRequired(
        val tfaToken: String?,
        val message: String
    ) : CredentialLoginResult
    data class Error(
        val message: String,
        val suggestWebLogin: Boolean = false
    ) : CredentialLoginResult
}

class GalleryRepository(
    private val api: PCloudApi,
    private val database: GalleryDatabase,
    private val authStore: AuthStore,
    private val thumbCache: ThumbnailCacheManager
) {
    private val dao = database.galleryDao()

    fun getSavedSession(): SavedSession? = authStore.getSession()

    fun getSelectedRegion(): PCloudRegion = authStore.getRegion()

    fun observeFolders(): Flow<List<FolderWithCount>> = dao.observeFoldersWithMedia()

    fun observeMediaInFolder(folderId: Long): Flow<List<MediaEntity>> = dao.observeMediaInFolder(folderId)

    fun observeSyncState(): Flow<SyncStateEntity?> = dao.observeSyncState()

    suspend fun getMediaById(fileId: Long): MediaEntity? = withContext(Dispatchers.IO) {
        dao.getMediaById(fileId)
    }

    suspend fun loginWithAccessToken(token: String, region: PCloudRegion): Result<SavedSession> =
        withContext(Dispatchers.IO) {
            runCatching {
                val trimmed = token.trim()
                require(trimmed.isNotEmpty()) { "Access token cannot be empty." }
                authStore.setRegion(region)
                val info = api.getUserInfo(accessToken = trimmed)
                if (info.result != 0) {
                    error(info.error ?: "pCloud authentication failed (code ${info.result}).")
                }
                val session = SavedSession(
                    token = trimmed,
                    tokenKind = TokenKind.OAUTH_ACCESS_TOKEN,
                    region = region,
                    email = info.email ?: "pCloud User"
                )
                authStore.saveSession(session.token, session.tokenKind, session.region, session.email)
                session
            }
        }

    suspend fun completeWebSessionLogin(
        authToken: String,
        hintedRegion: PCloudRegion? = null
    ): Result<SavedSession> = withContext(Dispatchers.IO) {
        runCatching {
            val cleanToken = authToken.trim()
            require(cleanToken.isNotEmpty()) { "Empty session token." }

            val candidates = buildList {
                if (hintedRegion != null) add(hintedRegion)
                add(authStore.getRegion())
                add(PCloudRegion.US)
                add(PCloudRegion.EU)
            }.distinct()

            var lastError: String? = null
            for (region in candidates) {
                authStore.setRegion(region)
                val info = runCatching { api.getUserInfo(authToken = cleanToken) }.getOrNull()
                if (info != null && info.result == 0 && !info.email.isNullOrBlank()) {
                    val session = SavedSession(
                        token = cleanToken,
                        tokenKind = TokenKind.SESSION_AUTH_TOKEN,
                        region = region,
                        email = info.email
                    )
                    authStore.saveSession(session.token, session.tokenKind, session.region, session.email)
                    return@runCatching session
                } else if (info?.error != null) {
                    lastError = info.error
                }
            }
            error(lastError ?: "Could not verify captured pCloud session.")
        }
    }

    suspend fun loginWithCredentials(
        email: String,
        password: String,
        region: PCloudRegion,
        tfaCode: String? = null,
        pendingTfaToken: String? = null
    ): CredentialLoginResult = withContext(Dispatchers.IO) {
        val cleanEmail = email.trim()
        val cleanCode = tfaCode?.trim()?.filter { it.isDigit() }?.takeIf { it.isNotEmpty() }

        if (cleanEmail.isEmpty() || password.isEmpty()) {
            return@withContext CredentialLoginResult.Error("Email and password are required.")
        }

        authStore.setRegion(region)

        try {
            val response = if (!pendingTfaToken.isNullOrBlank() && cleanCode != null) {
                val tfaResp = runCatching {
                    api.loginWithTfaToken(
                        tfaToken = pendingTfaToken,
                        code = cleanCode,
                        getAuth = 1,
                        trustDevice = 1
                    )
                }.getOrNull()

                if (tfaResp != null && tfaResp.result == 0 && !tfaResp.auth.isNullOrBlank()) {
                    tfaResp
                } else {
                    loginViaDigestOrPassword(cleanEmail, password, cleanCode)
                }
            } else {
                loginViaDigestOrPassword(cleanEmail, password, cleanCode)
            }

            if (response.result == 0 && !response.auth.isNullOrBlank()) {
                val session = SavedSession(
                    token = response.auth,
                    tokenKind = TokenKind.SESSION_AUTH_TOKEN,
                    region = region,
                    email = response.email ?: cleanEmail
                )
                authStore.saveSession(session.token, session.tokenKind, session.region, session.email)
                return@withContext CredentialLoginResult.Success(session)
            }

            val returnedTfaToken = response.tfaToken ?: response.token
            val errorText = response.error.orEmpty()
            val needsTwoFactor = isTwoFactorResponse(response.result, errorText, returnedTfaToken)

            if (needsTwoFactor && cleanCode == null) {
                return@withContext CredentialLoginResult.TwoFactorRequired(
                    tfaToken = returnedTfaToken,
                    message = "Two-factor authentication or browser verification required (code ${response.result}). Enter your 6-digit code or use Sign in via pCloud Web."
                )
            }

            if (needsTwoFactor && cleanCode != null) {
                return@withContext CredentialLoginResult.Error(
                    message = "pCloud rejected direct API login (error ${response.result}: ${errorText.ifBlank { "verification code required" }}). Use 'Sign in via pCloud Web' below to complete 2FA cleanly.",
                    suggestWebLogin = true
                )
            }

            return@withContext CredentialLoginResult.Error(
                message = if (errorText.isNotBlank()) "$errorText (code ${response.result})"
                else "Invalid credentials (code ${response.result}).",
                suggestWebLogin = response.result == 1022
            )
        } catch (err: Exception) {
            return@withContext CredentialLoginResult.Error(
                message = err.message ?: "Unable to connect to ${region.host}.",
                suggestWebLogin = false
            )
        }
    }

    private suspend fun loginViaDigestOrPassword(
        email: String,
        password: String,
        tfaCode: String?
    ) = run {
        val digestResp = runCatching { api.getDigest() }.getOrNull()
        val digest = digestResp?.takeIf { it.result == 0 }?.digest
        if (!digest.isNullOrBlank()) {
            val passwordDigest = sha1Hex(password + sha1Hex(email.lowercase()) + digest)
            api.loginWithCredentials(
                username = email,
                password = null,
                digest = digest,
                passwordDigest = passwordDigest,
                getAuth = 1,
                logout = 0,
                tfaCode = tfaCode,
                code = tfaCode,
                trustDevice = if (tfaCode != null) 1 else null
            )
        } else {
            api.loginWithCredentials(
                username = email,
                password = password,
                getAuth = 1,
                logout = 0,
                tfaCode = tfaCode,
                code = tfaCode,
                trustDevice = if (tfaCode != null) 1 else null
            )
        }
    }

    private fun sha1Hex(input: String): String {
        val bytes = MessageDigest.getInstance("SHA-1").digest(input.toByteArray(Charsets.UTF_8))
        return bytes.joinToString("") { "%02x".format(it) }
    }

    private fun isTwoFactorResponse(result: Int, errorText: String, tfaToken: String?): Boolean {
        if (!tfaToken.isNullOrBlank()) return true
        if (result in setOf(1022, 2094, 2261, 2294, 2297)) return true
        val lower = errorText.lowercase()
        return lower.contains("'code'") ||
            lower.contains("2fa") ||
            lower.contains("two-factor") ||
            lower.contains("two factor") ||
            lower.contains("tfa")
    }

    suspend fun logout() = withContext(Dispatchers.IO) {
        authStore.clearSession()
        thumbCache.clearEphemeralUrls()
        database.withTransaction {
            dao.clearFolders()
            dao.clearMedia()
            dao.clearSyncState()
        }
    }

    suspend fun syncLibrary(forceFullResync: Boolean = false): Result<SyncSummary> =
        withContext(Dispatchers.IO) {
            runCatching {
                val session = authStore.getSession() ?: error("Not signed in.")
                val syncState = dao.getSyncState()
                val ageMs = if (syncState != null) {
                    System.currentTimeMillis() - syncState.lastSyncTimestamp
                } else {
                    Long.MAX_VALUE
                }

                val shouldDoFullSync = forceFullResync ||
                    syncState == null ||
                    syncState.activeRegion != session.region.code ||
                    ageMs > GalleryConstants.MAX_DIFF_AGE_MS

                if (shouldDoFullSync) {
                    performFullSync(session)
                } else {
                    performIncrementalDiff(session, syncState.lastDiffId)
                }
            }
        }

    private suspend fun performFullSync(session: SavedSession): SyncSummary {
        val (authParam, accessParam) = authParams(session)

        // Capture latest diff cursor before walking the folder tree
        val latestDiff = api.getDiff(
            diffId = null,
            last = 1,
            authToken = authParam,
            accessToken = accessParam
        )
        val cursorDiffId = if (latestDiff.result == 0) latestDiff.diffId else 0L

        val rootResp = api.listFolder(
            folderId = 0L,
            recursive = 1,
            authToken = authParam,
            accessToken = accessParam
        )
        if (rootResp.result != 0 || rootResp.metadata == null) {
            error(rootResp.error ?: "Failed to list pCloud root folder (code ${rootResp.result}).")
        }

        val folders = mutableListOf<FolderEntity>()
        val media = mutableListOf<MediaEntity>()
        collectTree(rootResp.metadata, parentId = 0L, folders = folders, media = media)

        database.withTransaction {
            dao.clearFolders()
            dao.clearMedia()
            if (folders.isNotEmpty()) dao.upsertFolders(folders)
            if (media.isNotEmpty()) dao.upsertMediaItems(media)
            dao.upsertSyncState(
                SyncStateEntity(
                    lastDiffId = cursorDiffId,
                    lastSyncTimestamp = System.currentTimeMillis(),
                    activeRegion = session.region.code
                )
            )
        }

        return SyncSummary(mode = "Full", diffId = cursorDiffId, changedCount = media.size)
    }

    private suspend fun performIncrementalDiff(
        session: SavedSession,
        lastDiffId: Long
    ): SyncSummary {
        val (authParam, accessParam) = authParams(session)
        val diffResp = api.getDiff(
            diffId = lastDiffId,
            last = null,
            authToken = authParam,
            accessToken = accessParam
        )
        if (diffResp.result != 0) {
            error(diffResp.error ?: "Failed to fetch /diff updates (code ${diffResp.result}).")
        }

        var changed = 0
        var highestDiff = maxOf(lastDiffId, diffResp.diffId)

        database.withTransaction {
            diffResp.entries.forEach { entry ->
                if (entry.diffId > highestDiff) highestDiff = entry.diffId
                val meta = entry.metadata ?: return@forEach
                when (entry.event) {
                    "createfolder", "modifyfolder" -> {
                        val folderId = meta.folderId ?: return@forEach
                        dao.upsertFolder(
                            FolderEntity(
                                folderId = folderId,
                                parentFolderId = meta.parentFolderId ?: 0L,
                                name = meta.name.ifBlank { "Folder $folderId" },
                                path = meta.path ?: "/",
                                modified = meta.modified ?: entry.time.orEmpty()
                            )
                        )
                        changed++
                    }
                    "deletefolder" -> {
                        val folderId = meta.folderId ?: return@forEach
                        dao.deleteMediaInFolder(folderId)
                        dao.deleteFolderById(folderId)
                        changed++
                    }
                    "createfile", "modifyfile" -> {
                        val entity = meta.toMediaEntityOrNull() ?: return@forEach
                        dao.upsertMediaItem(entity)
                        changed++
                    }
                    "deletefile" -> {
                        val fileId = meta.fileId ?: return@forEach
                        dao.deleteMediaById(fileId)
                        changed++
                    }
                }
            }
            dao.upsertSyncState(
                SyncStateEntity(
                    lastDiffId = highestDiff,
                    lastSyncTimestamp = System.currentTimeMillis(),
                    activeRegion = session.region.code
                )
            )
        }

        return SyncSummary(mode = "Incremental", diffId = highestDiff, changedCount = changed)
    }

    suspend fun ensureThumbUrls(items: List<Pair<Long, String>>) = withContext(Dispatchers.IO) {
        val session = authStore.getSession() ?: return@withContext
        val missing = thumbCache.filterUncachedKeys(items).distinctBy { it.first }
        if (missing.isEmpty()) return@withContext

        val (authParam, accessParam) = authParams(session)
        val hashByFileId = missing.toMap()

        missing.chunked(GalleryConstants.THUMB_BATCH_SIZE).forEach { batch ->
            val fileIdsParam = batch.joinToString(",") { it.first.toString() }
            runCatching {
                api.getThumbsLinks(
                    fileIds = fileIdsParam,
                    size = GalleryConstants.THUMB_SIZE,
                    crop = 1,
                    authToken = authParam,
                    accessToken = accessParam
                )
            }.onSuccess { response ->
                if (response.result == 0) {
                    val resolved = mutableMapOf<String, String>()
                    response.thumbs.forEach { item ->
                        if (item.result == 0) {
                            val url = item.buildUrl() ?: return@forEach
                            val hash = hashByFileId[item.fileId] ?: return@forEach
                            resolved[GalleryConstants.thumbCacheKey(item.fileId, hash)] = url
                        }
                    }
                    thumbCache.putUrls(resolved)
                }
            }
        }
    }

    suspend fun resolveFullMediaLink(fileId: Long): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            val session = authStore.getSession() ?: error("Not signed in.")
            val (authParam, accessParam) = authParams(session)
            val response = api.getFileLink(
                fileId = fileId,
                authToken = authParam,
                accessToken = accessParam
            )
            if (response.result != 0) {
                error(response.error ?: "Unable to resolve file link (code ${response.result}).")
            }
            response.buildUrl() ?: error("pCloud returned an empty download link.")
        }
    }

    fun getCachedThumbUrl(fileId: Long, hash: String): String? {
        return thumbCache.getCachedUrl(GalleryConstants.thumbCacheKey(fileId, hash))
    }

    suspend fun isThumbCachedLocally(fileId: Long, hash: String): Boolean {
        return thumbCache.isCachedLocally(GalleryConstants.thumbCacheKey(fileId, hash))
    }

    private fun authParams(session: SavedSession): Pair<String?, String?> {
        return when (session.tokenKind) {
            TokenKind.SESSION_AUTH_TOKEN -> session.token to null
            TokenKind.OAUTH_ACCESS_TOKEN -> null to session.token
        }
    }

    private fun collectTree(
        node: PCloudMetadata,
        parentId: Long,
        folders: MutableList<FolderEntity>,
        media: MutableList<MediaEntity>
    ) {
        if (node.isDeleted) return
        if (node.isFolder) {
            val folderId = node.folderId ?: return
            folders.add(
                FolderEntity(
                    folderId = folderId,
                    parentFolderId = parentId,
                    name = if (folderId == 0L) "Root" else node.name.ifBlank { "Folder $folderId" },
                    path = node.path ?: "/",
                    modified = node.modified.orEmpty()
                )
            )
            node.contents?.forEach { child ->
                collectTree(child, parentId = folderId, folders = folders, media = media)
            }
        } else {
            node.toMediaEntityOrNull()?.let { media.add(it) }
        }
    }

    private fun PCloudMetadata.toMediaEntityOrNull(): MediaEntity? {
        val id = fileId ?: return null
        val mime = contentType?.lowercase().orEmpty()
        val isImage = mime.startsWith("image/") || category == 2
        val isVideo = mime.startsWith("video/") || category == 3
        if (!isImage && !isVideo) return null

        val stableHash = hash?.takeIf { it.isNotBlank() } ?: size.toString()
        return MediaEntity(
            fileId = id,
            parentFolderId = parentFolderId ?: 0L,
            name = name,
            contentType = if (mime.isNotBlank()) mime else if (isVideo) "video/mp4" else "image/jpeg",
            isVideo = isVideo,
            durationSeconds = duration?.toLong(),
            hash = stableHash,
            sizeBytes = size,
            modified = modified.orEmpty(),
            width = width,
            height = height
        )
    }
}
