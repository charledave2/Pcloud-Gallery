package com.pcloud.directgallery.data.db

import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey
import com.pcloud.directgallery.data.api.GalleryConstants

@Entity(tableName = "folders")
data class FolderEntity(
    @PrimaryKey val folderId: Long,
    val parentFolderId: Long,
    val name: String,
    val path: String,
    val modified: String
)

data class FolderWithCount(
    val folderId: Long,
    val parentFolderId: Long,
    val name: String,
    val path: String,
    val modified: String,
    val itemCount: Int,
    val coverFileId: Long?,
    val coverHash: String?
)

@Entity(
    tableName = "media_items",
    indices = [
        Index(value = ["parentFolderId"]),
        Index(value = ["isVideo"])
    ]
)
data class MediaEntity(
    @PrimaryKey val fileId: Long,
    val parentFolderId: Long,
    val name: String,
    val contentType: String,
    val isVideo: Boolean,
    val durationSeconds: Long?,
    val hash: String,
    val sizeBytes: Long,
    val modified: String,
    val width: Int?,
    val height: Int?
) {
    val thumbCacheKey: String
        get() = GalleryConstants.thumbCacheKey(fileId, hash)
}

@Entity(tableName = "sync_state")
data class SyncStateEntity(
    @PrimaryKey val id: Int = GalleryConstants.DIFF_CURSOR_ID,
    val lastDiffId: Long,
    val lastSyncTimestamp: Long,
    val activeRegion: String
)
