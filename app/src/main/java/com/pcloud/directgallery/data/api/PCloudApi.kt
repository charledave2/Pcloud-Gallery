package com.pcloud.directgallery.data.api

import com.pcloud.directgallery.BuildConfig
import com.pcloud.directgallery.data.auth.AuthStore
import okhttp3.Interceptor
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.Query
import java.util.concurrent.TimeUnit

interface PCloudApi {

    @GET("getdigest")
    suspend fun getDigest(): DigestResponse

    @GET("userinfo")
    suspend fun loginWithCredentials(
        @Query("username") username: String,
        @Query("password") password: String? = null,
        @Query("digest") digest: String? = null,
        @Query("passworddigest") passwordDigest: String? = null,
        @Query("getauth") getAuth: Int = 1,
        @Query("logout") logout: Int = 0,
        @Query("tfa_code") tfaCode: String? = null,
        @Query("code") code: String? = null,
        @Query("trustdevice") trustDevice: Int? = null,
        @Query("device") device: String = "pCloud Direct Gallery Android"
    ): UserInfoResponse

    @GET("tfa_login")
    suspend fun loginWithTfaToken(
        @Query("tfatoken") tfaToken: String,
        @Query("code") code: String,
        @Query("getauth") getAuth: Int = 1,
        @Query("trustdevice") trustDevice: Int = 1,
        @Query("device") device: String = "pCloud Direct Gallery Android"
    ): UserInfoResponse

    @GET("userinfo")
    suspend fun getUserInfo(
        @Query("auth") authToken: String? = null,
        @Query("access_token") accessToken: String? = null
    ): UserInfoResponse

    @GET("listfolder")
    suspend fun listFolder(
        @Query("folderid") folderId: Long? = null,
        @Query("path") path: String? = null,
        @Query("recursive") recursive: Int? = null,
        @Query("auth") authToken: String? = null,
        @Query("access_token") accessToken: String? = null,
        @Header("Cookie") cookieHeader: String? = null
    ): ListFolderResponse

    @GET("diff")
    suspend fun getDiff(
        @Query("diffid") diffId: Long? = null,
        @Query("last") last: Int? = null,
        @Query("auth") authToken: String? = null,
        @Query("access_token") accessToken: String? = null,
        @Header("Cookie") cookieHeader: String? = null
    ): DiffResponse

    @GET("getthumbslinks")
    suspend fun getThumbsLinks(
        @Query("fileids") fileIds: String,
        @Query("size") size: String = GalleryConstants.THUMB_SIZE,
        @Query("crop") crop: Int = 1,
        @Query("auth") authToken: String? = null,
        @Query("access_token") accessToken: String? = null,
        @Header("Cookie") cookieHeader: String? = null
    ): ThumbLinksResponse

    @GET("getfilelink")
    suspend fun getFileLink(
        @Query("fileid") fileId: Long,
        @Query("auth") authToken: String? = null,
        @Query("access_token") accessToken: String? = null,
        @Header("Cookie") cookieHeader: String? = null
    ): FileLinkResponse
}

object PCloudApiFactory {

    fun create(authStore: AuthStore): PCloudApi {
        val regionInterceptor = Interceptor { chain ->
            val original = chain.request()
            val targetHost = authStore.getRegion().host
            val updatedUrl = original.url.newBuilder()
                .scheme("https")
                .host(targetHost)
                .build()
            chain.proceed(original.newBuilder().url(updatedUrl).build())
        }

        val okHttpBuilder = OkHttpClient.Builder()
            .addInterceptor(regionInterceptor)
            .connectTimeout(20, TimeUnit.SECONDS)
            .readTimeout(45, TimeUnit.SECONDS)
            .writeTimeout(20, TimeUnit.SECONDS)

        if (BuildConfig.DEBUG) {
            val logging = HttpLoggingInterceptor().apply {
                level = HttpLoggingInterceptor.Level.BASIC
            }
            okHttpBuilder.addInterceptor(logging)
        }

        return Retrofit.Builder()
            .baseUrl(PCloudRegion.US.baseUrl)
            .client(okHttpBuilder.build())
            .addConverterFactory(GsonConverterFactory.create())
            .build()
            .create(PCloudApi::class.java)
    }
}
