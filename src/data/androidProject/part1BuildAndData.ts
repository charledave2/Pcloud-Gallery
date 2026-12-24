import type { ProjectFile } from '../../types/studio';

export const part1Files: ProjectFile[] = [
  {
    path: '.github/workflows/build-apk.yml',
    language: 'yaml',
    category: 'build',
    part: 1,
    summary: 'GitHub Actions workflow building debug APK with JDK 17 and Gradle 8.7 (no gradlew required).',
    content: `name: Build Android APK

on:
  push:
    branches: [ main, master ]
  pull_request:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build:
    name: Assemble Debug APK
    runs-on: ubuntu-latest

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '17'

      - name: Set up Gradle 8.7
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.7'

      - name: Build Debug APK
        run: gradle assembleDebug --stacktrace --no-daemon

      - name: Upload Debug APK artifact
        uses: actions/upload-artifact@v4
        with:
          name: pcloud-direct-gallery-debug
          path: app/build/outputs/apk/debug/app-debug.apk
          if-no-files-found: error
          retention-days: 30
`,
  },
  {
    path: 'settings.gradle.kts',
    language: 'kotlin',
    category: 'build',
    part: 1,
    summary: 'Gradle plugin management and central repository configuration.',
    content: `pluginManagement {
    repositories {
        google {
            content {
                includeGroupByRegex("com\\\\.android.*")
                includeGroupByRegex("com\\\\.google.*")
                includeGroupByRegex("androidx.*")
            }
        }
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "pCloudDirectGallery"
include(":app")
`,
  },
  {
    path: 'build.gradle.kts',
    language: 'kotlin',
    category: 'build',
    part: 1,
    summary: 'Root build file declaring AGP 8.5.2, Kotlin 2.0.0, Compose Compiler, and KSP 2.0.0-1.0.21.',
    content: `plugins {
    id("com.android.application") version "8.5.2" apply false
    id("org.jetbrains.kotlin.android") version "2.0.0" apply false
    id("org.jetbrains.kotlin.plugin.compose") version "2.0.0" apply false
    id("com.google.devtools.ksp") version "2.0.0-1.0.21" apply false
}
`,
  },
  {
    path: 'gradle.properties',
    language: 'properties',
    category: 'build',
    part: 1,
    summary: 'JVM memory settings, AndroidX flags, and KSP configuration for CI builds.',
    content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
org.gradle.parallel=true
org.gradle.caching=true
android.useAndroidX=true
android.nonTransitiveRClass=true
kotlin.code.style=official
`,
  },
  {
    path: 'app/build.gradle.kts',
    language: 'kotlin',
    category: 'build',
    part: 1,
    summary: 'Module configuration with Compose BOM, Room (KSP), Retrofit, OkHttp, Coil 2.7.0, and Security Crypto.',
    content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("com.google.devtools.ksp")
}

android {
    namespace = "com.pcloud.directgallery"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.pcloud.directgallery"
        minSdk = 26
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"

        vectorDrawables {
            useSupportLibrary = true
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
        debug {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

ksp {
    arg("room.schemaLocation", "$projectDir/schemas")
    arg("room.incremental", "true")
    arg("room.generateKotlin", "true")
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.06.00")
    implementation(composeBom)

    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.activity:activity-compose:1.9.1")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.4")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.4")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.4")
    implementation("androidx.navigation:navigation-compose:2.7.7")

    // Jetpack Compose Material 3 & Icons
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")

    // Coroutines
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1")

    // Networking: Retrofit + OkHttp + Gson
    implementation("com.squareup.retrofit2:retrofit:2.11.0")
    implementation("com.squareup.retrofit2:converter-gson:2.11.0")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("com.squareup.okhttp3:logging-interceptor:4.12.0")

    // Room Database (KSP)
    val roomVersion = "2.6.1"
    implementation("androidx.room:room-runtime:$roomVersion")
    implementation("androidx.room:room-ktx:$roomVersion")
    ksp("androidx.room:room-compiler:$roomVersion")

    // Coil Image Loading (512x512 thumbnails + 500 MB custom-key disk cache)
    implementation("io.coil-kt:coil-compose:2.7.0")

    // Encrypted Local Credentials
    implementation("androidx.security:security-crypto:1.1.0-alpha06")
}
`,
  },
  {
    path: 'app/proguard-rules.pro',
    language: 'proguard',
    category: 'build',
    part: 1,
    summary: 'ProGuard / R8 keep rules for Retrofit, Gson DTOs, and Room entities.',
    content: `-keepattributes Signature
-keepattributes *Annotation*
-keepclassmembers class com.pcloud.directgallery.data.api.** { *; }
-keep class com.pcloud.directgallery.data.db.** { *; }
-dontwarn okhttp3.**
-dontwarn okio.**
`,
  },
  {
    path: 'README.md',
    language: 'markdown',
    category: 'build',
    part: 1,
    summary: 'Quick setup instructions for building the APK on GitHub Actions.',
    content: `# pCloud Direct Gallery (Android)

Native Kotlin + Jetpack Compose OLED gallery client for pCloud with offline-first Room caching, incremental \`/diff\` sync, and permanent \`thumb_{fileId}_{hash}\` Coil caching.

## Toolchain
- Package: \`com.pcloud.directgallery\`
- SDK: \`minSdk = 26\`, \`compileSdk = 34\`, \`targetSdk = 34\`
- JDK 17 · Gradle 8.7 · AGP 8.5.2 · Kotlin 2.0.0 · KSP 2.0.0-1.0.21
- Thumbnails: \`512x512\` via \`/getthumbslinks\` with 500 MB Coil disk cache

## Build APK via GitHub Actions
1. Create a new GitHub repository and push all extracted files from this ZIP.
2. Open the **Actions** tab and run **Build Android APK** (or push to \`main\`).
3. When the job completes, download **pcloud-direct-gallery-debug** (\`app-debug.apk\`).
`,
  },
  {
    path: 'app/src/main/AndroidManifest.xml',
    language: 'xml',
    category: 'resources',
    part: 1,
    summary: 'Application manifest declaring network permissions, security config, and launcher activity.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />

    <application
        android:name=".DirectGalleryApp"
        android:allowBackup="false"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:label="@string/app_name"
        android:networkSecurityConfig="@xml/network_security_config"
        android:supportsRtl="true"
        android:theme="@style/Theme.PCloudDirectGallery">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:configChanges="orientation|screenSize|screenLayout|keyboardHidden"
            android:theme="@style/Theme.PCloudDirectGallery">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`,
  },
  {
    path: 'app/src/main/res/values/strings.xml',
    language: 'xml',
    category: 'resources',
    part: 1,
    summary: 'App string resources.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">pCloud Direct Gallery</string>
</resources>
`,
  },
  {
    path: 'app/src/main/res/values/themes.xml',
    language: 'xml',
    category: 'resources',
    part: 1,
    summary: 'Pure OLED #000000 window background and dark system bar theme.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.PCloudDirectGallery" parent="android:Theme.Material.NoActionBar">
        <item name="android:windowBackground">#000000</item>
        <item name="android:colorBackground">#000000</item>
        <item name="android:statusBarColor">#000000</item>
        <item name="android:navigationBarColor">#000000</item>
        <item name="android:windowLightStatusBar">false</item>
    </style>
</resources>
`,
  },
  {
    path: 'app/src/main/res/xml/network_security_config.xml',
    language: 'xml',
    category: 'resources',
    part: 1,
    summary: 'HTTPS-only network security configuration.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <base-config cleartextTrafficPermitted="false" />
</network-security-config>
`,
  },
  {
    path: 'app/src/main/res/drawable/ic_launcher_background.xml',
    language: 'xml',
    category: 'resources',
    part: 1,
    summary: 'Pure OLED launcher icon background vector.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#000000"
        android:pathData="M0,0h108v108h-108z" />
</vector>
`,
  },
  {
    path: 'app/src/main/res/drawable/ic_launcher_foreground.xml',
    language: 'xml',
    category: 'resources',
    part: 1,
    summary: 'Minimalist geometric shutter/grid launcher icon foreground.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#19A7CE"
        android:pathData="M34,34h18v18h-18z" />
    <path
        android:fillColor="#FAFAFA"
        android:pathData="M56,34h18v18h-18z" />
    <path
        android:fillColor="#FAFAFA"
        android:pathData="M34,56h18v18h-18z" />
    <path
        android:fillColor="#52525B"
        android:pathData="M56,56h18v18h-18z" />
</vector>
`,
  },
  {
    path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
    language: 'xml',
    category: 'resources',
    part: 1,
    summary: 'Adaptive launcher icon definition.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`,
  },
  {
    path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
    language: 'xml',
    category: 'resources',
    part: 1,
    summary: 'Round adaptive launcher icon definition.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`,
  },
  {
    path: 'app/src/main/java/com/pcloud/directgallery/data/api/PCloudConfig.kt',
    language: 'kotlin',
    category: 'data',
    part: 1,
    summary: 'Region endpoints (US api.pcloud.com vs EU eapi.pcloud.com) and cache constants.',
    content: `package com.pcloud.directgallery.data.api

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

    fun thumbCacheKey(fileId: Long, hash: String): String = "thumb_\${fileId}_\$hash"
}
`,
  },
  {
    path: 'app/src/main/java/com/pcloud/directgallery/data/api/PCloudModels.kt',
    language: 'kotlin',
    category: 'data',
    part: 1,
    summary: 'Gson DTOs matching pCloud REST responses for userinfo, listfolder, diff, getthumbslinks, and getfilelink.',
    content: `package com.pcloud.directgallery.data.api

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
`,
  },
  {
    path: 'app/src/main/java/com/pcloud/directgallery/data/api/PCloudApi.kt',
    language: 'kotlin',
    category: 'data',
    part: 1,
    summary: 'Retrofit REST service plus OkHttp client with dynamic US/EU host switching.',
    content: `package com.pcloud.directgallery.data.api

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
`,
  },
  {
    path: 'app/src/main/java/com/pcloud/directgallery/data/auth/AuthStore.kt',
    language: 'kotlin',
    category: 'data',
    part: 1,
    summary: 'EncryptedSharedPreferences wrapper storing token, token type (access_token vs auth), email, and region.',
    content: `package com.pcloud.directgallery.data.auth

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import com.pcloud.directgallery.data.api.PCloudRegion

enum class TokenKind {
    OAUTH_ACCESS_TOKEN,
    SESSION_AUTH_TOKEN
}

data class SavedSession(
    val token: String,
    val tokenKind: TokenKind,
    val region: PCloudRegion,
    val email: String
)

class AuthStore(context: Context) {

    private val prefs: SharedPreferences = createEncryptedPrefs(context)

    fun saveSession(token: String, tokenKind: TokenKind, region: PCloudRegion, email: String) {
        val cleanToken = token.trim().trim('"', '\\'')
        prefs.edit()
            .putString(KEY_TOKEN, cleanToken)
            .putString(KEY_TOKEN_KIND, tokenKind.name)
            .putString(KEY_REGION, region.code)
            .putString(KEY_EMAIL, email)
            .apply()
    }

    fun getSession(): SavedSession? {
        val token = prefs.getString(KEY_TOKEN, null)
            ?.trim()
            ?.trim('"', '\\'')
            ?.takeIf { it.isNotBlank() } ?: return null
        val kindName = prefs.getString(KEY_TOKEN_KIND, TokenKind.OAUTH_ACCESS_TOKEN.name)
        val kind = runCatching { TokenKind.valueOf(kindName ?: TokenKind.OAUTH_ACCESS_TOKEN.name) }
            .getOrDefault(TokenKind.OAUTH_ACCESS_TOKEN)
        val region = PCloudRegion.fromCode(prefs.getString(KEY_REGION, PCloudRegion.US.code))
        val email = prefs.getString(KEY_EMAIL, "") ?: ""
        return SavedSession(token = token, tokenKind = kind, region = region, email = email)
    }

    fun setRegion(region: PCloudRegion) {
        prefs.edit().putString(KEY_REGION, region.code).apply()
    }

    fun getRegion(): PCloudRegion {
        return PCloudRegion.fromCode(prefs.getString(KEY_REGION, PCloudRegion.US.code))
    }

    fun clearSession() {
        val region = getRegion()
        prefs.edit().clear().putString(KEY_REGION, region.code).apply()
    }

    private fun createEncryptedPrefs(context: Context): SharedPreferences {
        return runCatching {
            val masterKey = MasterKey.Builder(context)
                .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                .build()
            EncryptedSharedPreferences.create(
                context,
                PREFS_NAME,
                masterKey,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )
        }.getOrElse {
            context.getSharedPreferences(FALLBACK_PREFS_NAME, Context.MODE_PRIVATE)
        }
    }

    companion object {
        private const val PREFS_NAME = "pcloud_secure_session"
        private const val FALLBACK_PREFS_NAME = "pcloud_session_fallback"
        private const val KEY_TOKEN = "token"
        private const val KEY_TOKEN_KIND = "token_kind"
        private const val KEY_REGION = "region"
        private const val KEY_EMAIL = "email"
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/pcloud/directgallery/data/db/Entities.kt',
    language: 'kotlin',
    category: 'data',
    part: 1,
    summary: 'Room entities for cached folders, image/video media items, and diffid sync cursor.',
    content: `package com.pcloud.directgallery.data.db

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
`,
  },
  {
    path: 'app/src/main/java/com/pcloud/directgallery/data/db/GalleryDao.kt',
    language: 'kotlin',
    category: 'data',
    part: 1,
    summary: 'Room DAO exposing reactive Flow queries for folders with counts, media items, and sync state.',
    content: `package com.pcloud.directgallery.data.db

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
`,
  },
  {
    path: 'app/src/main/java/com/pcloud/directgallery/data/db/GalleryDatabase.kt',
    language: 'kotlin',
    category: 'data',
    part: 1,
    summary: 'Singleton RoomDatabase definition for pCloud Direct Gallery.',
    content: `package com.pcloud.directgallery.data.db

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(
    entities = [
        FolderEntity::class,
        MediaEntity::class,
        SyncStateEntity::class
    ],
    version = 1,
    exportSchema = true
)
abstract class GalleryDatabase : RoomDatabase() {
    abstract fun galleryDao(): GalleryDao

    companion object {
        @Volatile
        private var INSTANCE: GalleryDatabase? = null

        fun getInstance(context: Context): GalleryDatabase {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    GalleryDatabase::class.java,
                    "pcloud_direct_gallery.db"
                ).build().also { INSTANCE = it }
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/pcloud/directgallery/data/cache/ThumbnailCacheManager.kt',
    language: 'kotlin',
    category: 'data',
    part: 1,
    summary: 'Coil ImageLoader factory (500 MB disk cache) and cache-aware /getthumbslinks batch resolver.',
    content: `package com.pcloud.directgallery.data.cache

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
`,
  },
  {
    path: 'app/src/main/java/com/pcloud/directgallery/data/repository/GalleryRepository.kt',
    language: 'kotlin',
    category: 'data',
    part: 1,
    summary: 'Offline-first repository handling auth, initial /listfolder sync, incremental /diff updates, batched 512x512 thumbs, and lazy /getfilelink.',
    content: `package com.pcloud.directgallery.data.repository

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
                    error(info.error ?: "pCloud authentication failed (code \${info.result}).")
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
            val cleanToken = authToken.trim().trim('"', '\\'')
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
                    message = "Two-factor authentication or browser verification required (code \${response.result}). Enter your 6-digit code or use Sign in via pCloud Web."
                )
            }

            if (needsTwoFactor && cleanCode != null) {
                return@withContext CredentialLoginResult.Error(
                    message = "pCloud rejected direct API login (error \${response.result}: \${errorText.ifBlank { "verification code required" }}). Use 'Sign in via pCloud Web' below to complete 2FA cleanly.",
                    suggestWebLogin = true
                )
            }

            return@withContext CredentialLoginResult.Error(
                message = if (errorText.isNotBlank()) "$errorText (code \${response.result})"
                else "Invalid credentials (code \${response.result}).",
                suggestWebLogin = response.result == 1022
            )
        } catch (err: Exception) {
            return@withContext CredentialLoginResult.Error(
                message = err.message ?: "Unable to connect to \${region.host}.",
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
                add(RootStrategy("id0+rec(\${transport.name})", transport, folderId = 0L, path = null, recursive = 1))
                add(RootStrategy("id0(\${transport.name})", transport, folderId = 0L, path = null, recursive = null))
                add(RootStrategy("root(\${transport.name})", transport, folderId = null, path = "/", recursive = null))
                add(RootStrategy("root+rec(\${transport.name})", transport, folderId = null, path = "/", recursive = 1))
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
                resp != null -> "\${strategy.label}=code \${resp.result}: \${resp.error.orEmpty().ifBlank { "no metadata" }}"
                else -> "\${strategy.label}=\${attempt.exceptionOrNull()?.javaClass?.simpleName ?: "Error"}: \${attempt.exceptionOrNull()?.message.orEmpty().ifBlank { "request failed" }}"
            }
            failures.add(errSummary)
        }

        val detail = failures.distinct().take(4).joinToString(" | ")
        error(
            "Failed to list pCloud root [\${session.region.host} · \${session.tokenKind.name} · len=\${session.token.length}]: $detail"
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
                        val childPath = child.path ?: "$folderPath/\${child.name}".replace("//", "/")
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
                "\${diffResp.error.orEmpty().ifBlank { "Failed to fetch /diff updates" }} (code \${diffResp.result}) [\${session.region.host}]"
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
                error("\${response.error.orEmpty().ifBlank { "Unable to resolve file link" }} (code \${response.result}).")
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
        val clean = session.token.trim().trim('"', '\\'')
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
`,
  },
];
