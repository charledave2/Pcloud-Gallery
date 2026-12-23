package com.pcloud.directgallery.data.db

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

@Dao
interface GalleryDao {

    @Query(
        """
        SELECT f.folderId, f.parentFolderId, f.name, f.path, f.modified,
               COUNT(m.fileId) AS itemCount,
               (SELECT m2.fileId FROM media_items m2
                WHERE m2.parentFolderId = f.folderId
                ORDER BY m2.modified DESC, m2.fileId DESC LIMIT 1) AS coverFileId,
               (SELECT m2.hash FROM media_items m2
                WHERE m2.parentFolderId = f.folderId
                ORDER BY m2.modified DESC, m2.fileId DESC LIMIT 1) AS coverHash
        FROM folders f
        INNER JOIN media_items m ON m.parentFolderId = f.folderId
        GROUP BY f.folderId
        HAVING COUNT(m.fileId) > 0
        ORDER BY f.name COLLATE NOCASE ASC
        """
    )
    fun observeFoldersWithMedia(): Flow<List<FolderWithCount>>

    @Query(
        """
        SELECT * FROM media_items
        WHERE parentFolderId = :folderId
        ORDER BY modified DESC, fileId DESC
        """
    )
    fun observeMediaInFolder(folderId: Long): Flow<List<MediaEntity>>

    @Query("SELECT * FROM media_items WHERE fileId = :fileId LIMIT 1")
    suspend fun getMediaById(fileId: Long): MediaEntity?

    @Query("SELECT * FROM sync_state WHERE id = 1 LIMIT 1")
    suspend fun getSyncState(): SyncStateEntity?

    @Query("SELECT * FROM sync_state WHERE id = 1 LIMIT 1")
    fun observeSyncState(): Flow<SyncStateEntity?>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertFolders(folders: List<FolderEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertFolder(folder: FolderEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertMediaItems(items: List<MediaEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertMediaItem(item: MediaEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertSyncState(state: SyncStateEntity)

    @Query("DELETE FROM media_items WHERE fileId = :fileId")
    suspend fun deleteMediaById(fileId: Long)

    @Query("DELETE FROM media_items WHERE parentFolderId = :folderId")
    suspend fun deleteMediaInFolder(folderId: Long)

    @Query("DELETE FROM folders WHERE folderId = :folderId")
    suspend fun deleteFolderById(folderId: Long)

    @Query("DELETE FROM folders")
    suspend fun clearFolders()

    @Query("DELETE FROM media_items")
    suspend fun clearMedia()

    @Query("DELETE FROM sync_state")
    suspend fun clearSyncState()
}
