# pCloud Direct Gallery (Android)

Native Kotlin + Jetpack Compose OLED gallery client for pCloud with offline-first Room caching, incremental `/diff` sync, and permanent `thumb_{fileId}_{hash}` Coil caching.

## Toolchain
- Package: `com.pcloud.directgallery`
- SDK: `minSdk = 26`, `compileSdk = 34`, `targetSdk = 34`
- JDK 17 · Gradle 8.7 · AGP 8.5.2 · Kotlin 2.0.0 · KSP 2.0.0-1.0.21
- Thumbnails: `512x512` via `/getthumbslinks` with 500 MB Coil disk cache

## Build APK via GitHub Actions
1. Create a new GitHub repository and push all extracted files from this ZIP.
2. Open the **Actions** tab and run **Build Android APK** (or push to `main`).
3. When the job completes, download **pcloud-direct-gallery-debug** (`app-debug.apk`).
