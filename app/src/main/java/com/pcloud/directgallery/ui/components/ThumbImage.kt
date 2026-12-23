package com.pcloud.directgallery.ui.components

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
