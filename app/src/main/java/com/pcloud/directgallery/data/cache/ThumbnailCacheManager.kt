package com.pcloud.directgallery.data.cache

import android.content.Context
import coil.ImageLoader
import coil.annotation.ExperimentalCoilApi
import coil.disk.DiskCache
import coil.memory.MemoryCache
import com.pcloud.directgallery.data.api.GalleryConstants
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.util.concurrent.ConcurrentHashMap

@OptIn(ExperimentalCoilApi::class)
class ThumbnailCacheManager(
    private val context: Context,
    val imageLoader: ImageLoader
) {
    private val ephemeralUrls = ConcurrentHashMap<String, String>()

    fun getCachedUrl(cacheKey: String): String? = ephemeralUrls[cacheKey]

    fun putUrls(urlByCacheKey: Map<String, String>) {
        ephemeralUrls.putAll(urlByCacheKey)
    }

    fun clearEphemeralUrls() {
        ephemeralUrls.clear()
    }

    fun isInMemoryCache(cacheKey: String): Boolean {
        return imageLoader.memoryCache?.get(MemoryCache.Key(cacheKey)) != null
    }

    suspend fun isCachedLocally(cacheKey: String): Boolean {
        if (isInMemoryCache(cacheKey)) return true
        return withContext(Dispatchers.IO) {
            val snapshot = imageLoader.diskCache?.openSnapshot(cacheKey)
            val exists = snapshot != null
            snapshot?.close()
            exists
        }
    }

    suspend fun filterUncachedKeys(pairs: List<Pair<Long, String>>): List<Pair<Long, String>> {
        return withContext(Dispatchers.IO) {
            pairs.filter { (fileId, hash) ->
                val key = GalleryConstants.thumbCacheKey(fileId, hash)
                val inMem = isInMemoryCache(key)
                if (inMem) {
                    false
                } else {
                    val snapshot = imageLoader.diskCache?.openSnapshot(key)
                    val onDisk = snapshot != null
                    snapshot?.close()
                    !onDisk && ephemeralUrls[key] == null
                }
            }
        }
    }

    companion object {
        fun buildImageLoader(context: Context): ImageLoader {
            val cacheDir = File(context.cacheDir, "pcloud_thumb_cache_512")
            return ImageLoader.Builder(context)
                .memoryCache {
                    MemoryCache.Builder(context)
                        .maxSizePercent(0.25)
                        .build()
                }
                .diskCache {
                    DiskCache.Builder()
                        .directory(cacheDir)
                        .maxSizeBytes(GalleryConstants.DISK_CACHE_BYTES)
                        .build()
                }
                .respectCacheHeaders(false)
                .crossfade(true)
                .build()
        }
    }
}
