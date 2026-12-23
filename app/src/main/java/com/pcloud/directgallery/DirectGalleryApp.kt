package com.pcloud.directgallery

import android.app.Application
import coil.ImageLoader
import coil.ImageLoaderFactory
import com.pcloud.directgallery.data.api.PCloudApiFactory
import com.pcloud.directgallery.data.auth.AuthStore
import com.pcloud.directgallery.data.cache.ThumbnailCacheManager
import com.pcloud.directgallery.data.db.GalleryDatabase
import com.pcloud.directgallery.data.repository.GalleryRepository

class DirectGalleryApp : Application(), ImageLoaderFactory {

    lateinit var authStore: AuthStore
        private set

    lateinit var database: GalleryDatabase
        private set

    lateinit var thumbCacheManager: ThumbnailCacheManager
        private set

    lateinit var repository: GalleryRepository
        private set

    private lateinit var sharedImageLoader: ImageLoader

    override fun onCreate() {
        super.onCreate()
        authStore = AuthStore(this)
        database = GalleryDatabase.getInstance(this)
        sharedImageLoader = ThumbnailCacheManager.buildImageLoader(this)
        thumbCacheManager = ThumbnailCacheManager(this, sharedImageLoader)
        val api = PCloudApiFactory.create(authStore)
        repository = GalleryRepository(
            api = api,
            database = database,
            authStore = authStore,
            thumbCache = thumbCacheManager
        )
    }

    override fun newImageLoader(): ImageLoader = sharedImageLoader
}
