package com.pcloud.directgallery.data.api

enum class PCloudRegion(val code: String, val label: String, val host: String) {
    US("us", "United States (api.pcloud.com)", "api.pcloud.com"),
    EU("eu", "Europe (eapi.pcloud.com)", "eapi.pcloud.com");

    val baseUrl: String get() = "https://$host/"

    companion object {
        fun fromCode(code: String?): PCloudRegion {
            return entries.firstOrNull { it.code.equals(code, ignoreCase = true) } ?: US
        }
    }
}

object GalleryConstants {
    const val THUMB_SIZE = "512x512"
    const val THUMB_BATCH_SIZE = 50
    const val DISK_CACHE_BYTES = 500L * 1024L * 1024L // 500 MB
    const val MAX_DIFF_AGE_MS = 180L * 24L * 60L * 60L * 1000L // 6 months
    const val DIFF_CURSOR_ID = 1

    fun thumbCacheKey(fileId: Long, hash: String): String = "thumb_${fileId}_$hash"
}
