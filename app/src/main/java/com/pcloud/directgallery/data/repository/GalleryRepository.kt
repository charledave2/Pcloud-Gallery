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

    private enum class AuthTransport {
        AUTH_QUERY,
        ACCESS_TOKEN_QUERY,
        COOKIE_HEADER
    }

    private data class AuthHeaders(
        val authToken: String? = null,
        val accessToken: String? = null,
        val cookieHeader: String? = null
    )

    @Volatile
    private var preferredTransport: AuthTransport? = null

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
            val cleanToken = authToken.trim().trim('"', '\'')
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
        preferredTransport = null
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
        // Capture latest diff cursor best-effort before walking the folder tree
        val cursorDiffId = fetchLatestDiffCursor(session)

        val rootResult = fetchRootWithFallbacks(session)
        val foldersById = LinkedHashMap<Long, FolderEntity>()
        val mediaById = LinkedHashMap<Long, MediaEntity>()

        if (rootResult.wasRecursive) {
            collectTree(
                node = rootResult.metadata,
                parentId = 0L,
                folders = foldersById,
                media = mediaById
            )
        } else {
            walkFoldersBfs(
                rootNode = rootResult.metadata,
                headers = authHeaders(session, rootResult.transport),
                usePathFallback = rootResult.usedPath,
                folders = foldersById,
                media = mediaById
            )
        }

        val folders = foldersById.values.toList()
        val media = mediaById.values.toList()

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

    private data class RootFetchSuccess(
        val metadata: PCloudMetadata,
        val transport: AuthTransport,
        val wasRecursive: Boolean,
        val usedPath: Boolean
    )

    private data class RootStrategy(
        val label: String,
        val transport: AuthTransport,
        val folderId: Long?,
        val path: String?,
        val recursive: Int?
    )

    private suspend fun fetchLatestDiffCursor(session: SavedSession): Long {
        val candidates = orderedTransports(session)
        for (transport in candidates) {
            val h = authHeaders(session, transport)
            val resp = runCatching {
                api.getDiff(
                    diffId = null,
                    last = 1,
                    authToken = h.authToken,
                    accessToken = h.accessToken,
                    cookieHeader = h.cookieHeader
                )
            }.getOrNull()
            if (resp != null && resp.result == 0) {
                return resp.diffId
            }
        }
        return 0L
    }

    private suspend fun fetchRootWithFallbacks(session: SavedSession): RootFetchSuccess {
        val transports = orderedTransports(session)
        val strategies = buildList {
            for (transport in transports) {
                add(RootStrategy("id0+rec(${transport.name})", transport, folderId = 0L, path = null, recursive = 1))
                add(RootStrategy("id0(${transport.name})", transport, folderId = 0L, path = null, recursive = null))
                add(RootStrategy("root(${transport.name})", transport, folderId = null, path = "/", recursive = null))
                add(RootStrategy("root+rec(${transport.name})", transport, folderId = null, path = "/", recursive = 1))
            }
        }

        val failures = mutableListOf<String>()
        for (strategy in strategies) {
            val h = authHeaders(session, strategy.transport)
            val attempt = runCatching {
                api.listFolder(
                    folderId = strategy.folderId,
                    path = strategy.path,
                    recursive = strategy.recursive,
                    authToken = h.authToken,
                    accessToken = h.accessToken,
                    cookieHeader = h.cookieHeader
                )
            }
            val resp = attempt.getOrNull()
            if (resp != null && resp.result == 0 && resp.metadata != null) {
                preferredTransport = strategy.transport
                return RootFetchSuccess(
                    metadata = resp.metadata,
                    transport = strategy.transport,
                    wasRecursive = strategy.recursive == 1,
                    usedPath = strategy.path != null
                )
            }

            val errSummary = when {
                resp != null -> "${strategy.label}=code ${resp.result}: ${resp.error.orEmpty().ifBlank { "no metadata" }}"
                else -> "${strategy.label}=${attempt.exceptionOrNull()?.javaClass?.simpleName ?: "Error"}: ${attempt.exceptionOrNull()?.message.orEmpty().ifBlank { "request failed" }}"
            }
            failures.add(errSummary)
        }

        val detail = failures.distinct().take(4).joinToString(" | ")
        error(
            "Failed to list pCloud root [${session.region.host} · ${session.tokenKind.name} · len=${session.token.length}]: $detail"
        )
    }

    private suspend fun walkFoldersBfs(
        rootNode: PCloudMetadata,
        headers: AuthHeaders,
        usePathFallback: Boolean,
        folders: MutableMap<Long, FolderEntity>,
        media: MutableMap<Long, MediaEntity>
    ) {
        val visited = mutableSetOf<Long>()
        val queue = ArrayDeque<Pair<Long, String>>()

        fun ingestNode(node: PCloudMetadata, parentId: Long, enqueueChildren: Boolean) {
            if (node.isDeleted) return
            if (node.isFolder) {
                val folderId = node.folderId ?: return
                val folderPath = node.path ?: "/"
                folders.putIfAbsent(
                    folderId,
                    FolderEntity(
                        folderId = folderId,
                        parentFolderId = parentId,
                        name = if (folderId == 0L) "Root" else node.name.ifBlank { "Folder $folderId" },
                        path = folderPath,
                        modified = node.modified.orEmpty()
                    )
                )
                node.contents?.forEach { child ->
                    if (child.isDeleted) return@forEach
                    if (child.isFolder) {
                        val childId = child.folderId ?: return@forEach
                        val childPath = child.path ?: "$folderPath/${child.name}".replace("//", "/")
                        folders.putIfAbsent(
                            childId,
                            FolderEntity(
                                folderId = childId,
                                parentFolderId = folderId,
                                name = if (childId == 0L) "Root" else child.name.ifBlank { "Folder $childId" },
                                path = childPath,
                                modified = child.modified.orEmpty()
                            )
                        )
                        if (enqueueChildren && childId != 0L && childId !in visited) {
                            queue.addLast(childId to childPath)
                        }
                    } else {
                        child.toMediaEntityOrNull()?.let { entity ->
                            media[entity.fileId] = entity
                        }
                    }
                }
            } else {
                node.toMediaEntityOrNull()?.let { entity ->
                    media[entity.fileId] = entity
                }
            }
        }

        val rootId = rootNode.folderId ?: 0L
        visited.add(rootId)
        ingestNode(rootNode, parentId = 0L, enqueueChildren = true)

        while (queue.isNotEmpty()) {
            val (folderId, folderPath) = queue.removeFirst()
            if (!visited.add(folderId)) continue

            val resp = runCatching {
                if (usePathFallback && folderPath.startsWith("/")) {
                    api.listFolder(
                        path = folderPath,
                        recursive = null,
                        authToken = headers.authToken,
                        accessToken = headers.accessToken,
                        cookieHeader = headers.cookieHeader
                    )
                } else {
                    api.listFolder(
                        folderId = folderId,
                        recursive = null,
                        authToken = headers.authToken,
                        accessToken = headers.accessToken,
                        cookieHeader = headers.cookieHeader
                    )
                }
            }.getOrNull()

            // Skip locked/restricted subfolders (e.g., Crypto folder) without failing the whole sync
            val meta = resp?.takeIf { it.result == 0 }?.metadata ?: continue
            ingestNode(
                node = meta,
                parentId = meta.parentFolderId ?: 0L,
                enqueueChildren = true
            )
        }
    }

    private suspend fun performIncrementalDiff(
        session: SavedSession,
        lastDiffId: Long
    ): SyncSummary {
        val headers = authHeaders(session, preferredTransport ?: defaultTransport(session))
        val diffResp = api.getDiff(
            diffId = lastDiffId,
            last = null,
            authToken = headers.authToken,
            accessToken = headers.accessToken,
            cookieHeader = headers.cookieHeader
        )
        if (diffResp.result != 0) {
            error(
                "${diffResp.error.orEmpty().ifBlank { "Failed to fetch /diff updates" }} (code ${diffResp.result}) [${session.region.host}]"
            )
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

        val headers = authHeaders(session, preferredTransport ?: defaultTransport(session))
        val hashByFileId = missing.toMap()

        missing.chunked(GalleryConstants.THUMB_BATCH_SIZE).forEach { batch ->
            val fileIdsParam = batch.joinToString(",") { it.first.toString() }
            runCatching {
                api.getThumbsLinks(
                    fileIds = fileIdsParam,
                    size = GalleryConstants.THUMB_SIZE,
                    crop = 1,
                    authToken = headers.authToken,
                    accessToken = headers.accessToken,
                    cookieHeader = headers.cookieHeader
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
            val headers = authHeaders(session, preferredTransport ?: defaultTransport(session))
            val response = api.getFileLink(
                fileId = fileId,
                authToken = headers.authToken,
                accessToken = headers.accessToken,
                cookieHeader = headers.cookieHeader
            )
            if (response.result != 0) {
                error("${response.error.orEmpty().ifBlank { "Unable to resolve file link" }} (code ${response.result}).")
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

    private fun defaultTransport(session: SavedSession): AuthTransport {
        return when (session.tokenKind) {
            TokenKind.SESSION_AUTH_TOKEN -> AuthTransport.AUTH_QUERY
            TokenKind.OAUTH_ACCESS_TOKEN -> AuthTransport.ACCESS_TOKEN_QUERY
        }
    }

    private fun orderedTransports(session: SavedSession): List<AuthTransport> {
        return buildList {
            preferredTransport?.let { add(it) }
            add(defaultTransport(session))
            add(AuthTransport.AUTH_QUERY)
            add(AuthTransport.ACCESS_TOKEN_QUERY)
            add(AuthTransport.COOKIE_HEADER)
        }.distinct()
    }

    private fun authHeaders(session: SavedSession, transport: AuthTransport): AuthHeaders {
        val clean = session.token.trim().trim('"', '\'')
        return when (transport) {
            AuthTransport.AUTH_QUERY -> AuthHeaders(authToken = clean)
            AuthTransport.ACCESS_TOKEN_QUERY -> AuthHeaders(accessToken = clean)
            AuthTransport.COOKIE_HEADER -> AuthHeaders(cookieHeader = "pcauth=$clean")
        }
    }

    private fun collectTree(
        node: PCloudMetadata,
        parentId: Long,
        folders: MutableMap<Long, FolderEntity>,
        media: MutableMap<Long, MediaEntity>
    ) {
        if (node.isDeleted) return
        if (node.isFolder) {
            val folderId = node.folderId ?: return
            folders.putIfAbsent(
                folderId,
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
            node.toMediaEntityOrNull()?.let { entity ->
                media[entity.fileId] = entity
            }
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
