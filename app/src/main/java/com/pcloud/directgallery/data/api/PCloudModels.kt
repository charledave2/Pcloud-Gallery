package com.pcloud.directgallery.data.api

import com.google.gson.annotations.SerializedName

data class UserInfoResponse(
    @SerializedName("result") val result: Int = 0,
    @SerializedName("error") val error: String? = null,
    @SerializedName("userid") val userId: Long? = null,
    @SerializedName("email") val email: String? = null,
    @SerializedName("auth") val auth: String? = null,
    @SerializedName("tfatoken") val tfaToken: String? = null,
    @SerializedName("token") val token: String? = null,
    @SerializedName("quota") val quota: Long = 0L,
    @SerializedName("usedquota") val usedQuota: Long = 0L
)

data class DigestResponse(
    @SerializedName("result") val result: Int = 0,
    @SerializedName("error") val error: String? = null,
    @SerializedName("digest") val digest: String? = null
)

data class ListFolderResponse(
    @SerializedName("result") val result: Int = 0,
    @SerializedName("error") val error: String? = null,
    @SerializedName("metadata") val metadata: PCloudMetadata? = null
)

data class PCloudMetadata(
    @SerializedName("folderid") val folderId: Long? = null,
    @SerializedName("fileid") val fileId: Long? = null,
    @SerializedName("parentfolderid") val parentFolderId: Long? = null,
    @SerializedName("name") val name: String = "",
    @SerializedName("path") val path: String? = null,
    @SerializedName("isfolder") val isFolder: Boolean = false,
    @SerializedName("isdeleted") val isDeleted: Boolean = false,
    @SerializedName("contenttype") val contentType: String? = null,
    @SerializedName("category") val category: Int? = null,
    @SerializedName("hash") val hash: String? = null,
    @SerializedName("size") val size: Long = 0L,
    @SerializedName("modified") val modified: String? = null,
    @SerializedName("created") val created: String? = null,
    @SerializedName("width") val width: Int? = null,
    @SerializedName("height") val height: Int? = null,
    @SerializedName("duration") val duration: Double? = null,
    @SerializedName("contents") val contents: List<PCloudMetadata>? = null
)

data class DiffResponse(
    @SerializedName("result") val result: Int = 0,
    @SerializedName("error") val error: String? = null,
    @SerializedName("diffid") val diffId: Long = 0L,
    @SerializedName("entries") val entries: List<DiffEntry> = emptyList()
)

data class DiffEntry(
    @SerializedName("event") val event: String = "",
    @SerializedName("time") val time: String? = null,
    @SerializedName("diffid") val diffId: Long = 0L,
    @SerializedName("metadata") val metadata: PCloudMetadata? = null
)

data class ThumbLinksResponse(
    @SerializedName("result") val result: Int = 0,
    @SerializedName("error") val error: String? = null,
    @SerializedName("thumbs") val thumbs: List<ThumbLinkItem> = emptyList()
)

data class ThumbLinkItem(
    @SerializedName("result") val result: Int = 0,
    @SerializedName("fileid") val fileId: Long = 0L,
    @SerializedName("size") val size: String? = null,
    @SerializedName("hosts") val hosts: List<String> = emptyList(),
    @SerializedName("path") val path: String? = null,
    @SerializedName("expires") val expires: String? = null
) {
    fun buildUrl(): String? {
        val host = hosts.firstOrNull() ?: return null
        val p = path ?: return null
        return "https://$host$p"
    }
}

data class FileLinkResponse(
    @SerializedName("result") val result: Int = 0,
    @SerializedName("error") val error: String? = null,
    @SerializedName("hosts") val hosts: List<String> = emptyList(),
    @SerializedName("path") val path: String? = null,
    @SerializedName("expires") val expires: String? = null
) {
    fun buildUrl(): String? {
        val host = hosts.firstOrNull() ?: return null
        val p = path ?: return null
        return "https://$host$p"
    }
}
