package com.pcloud.directgallery

import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.pcloud.directgallery.data.repository.GalleryRepository
import com.pcloud.directgallery.ui.screens.FoldersScreen
import com.pcloud.directgallery.ui.screens.FullScreenViewerScreen
import com.pcloud.directgallery.ui.screens.LoginScreen
import com.pcloud.directgallery.ui.screens.MediaGridScreen
import com.pcloud.directgallery.ui.theme.OledBlack
import com.pcloud.directgallery.ui.theme.PCloudDirectGalleryTheme
import com.pcloud.directgallery.ui.viewmodel.AuthViewModel
import com.pcloud.directgallery.ui.viewmodel.FoldersViewModel
import com.pcloud.directgallery.ui.viewmodel.GalleryViewModelFactory
import com.pcloud.directgallery.ui.viewmodel.MediaViewModel
import com.pcloud.directgallery.ui.viewmodel.ViewerViewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.Black.toArgb()),
            navigationBarStyle = SystemBarStyle.dark(Color.Black.toArgb())
        )
        val repository = (application as DirectGalleryApp).repository
        val startDestination = if (repository.getSavedSession() != null) "folders" else "login"

        setContent {
            PCloudDirectGalleryTheme {
                Surface(modifier = Modifier.fillMaxSize(), color = OledBlack) {
                    DirectGalleryNavHost(
                        repository = repository,
                        startDestination = startDestination
                    )
                }
            }
        }
    }
}

@Composable
private fun DirectGalleryNavHost(
    repository: GalleryRepository,
    startDestination: String
) {
    val navController = rememberNavController()

    NavHost(navController = navController, startDestination = startDestination) {
        composable("login") {
            val vm: AuthViewModel = viewModel(factory = GalleryViewModelFactory(repository))
            LoginScreen(
                viewModel = vm,
                onLoginSuccess = {
                    navController.navigate("folders") {
                        popUpTo("login") { inclusive = true }
                    }
                }
            )
        }

        composable("folders") {
            val vm: FoldersViewModel = viewModel(factory = GalleryViewModelFactory(repository))
            FoldersScreen(
                viewModel = vm,
                repository = repository,
                onFolderClick = { folderId, folderName ->
                    navController.navigate("grid/$folderId/${Uri.encode(folderName)}")
                },
                onSignedOut = {
                    navController.navigate("login") {
                        popUpTo(0) { inclusive = true }
                    }
                }
            )
        }

        composable(
            route = "grid/{folderId}/{folderName}",
            arguments = listOf(
                navArgument("folderId") { type = NavType.LongType },
                navArgument("folderName") { type = NavType.StringType }
            )
        ) { backStackEntry ->
            val folderId = backStackEntry.arguments?.getLong("folderId") ?: 0L
            val folderName = Uri.decode(backStackEntry.arguments?.getString("folderName").orEmpty())
            val vm: MediaViewModel = viewModel(
                factory = GalleryViewModelFactory(repository = repository, folderId = folderId)
            )
            MediaGridScreen(
                folderName = folderName,
                viewModel = vm,
                repository = repository,
                onBack = { navController.popBackStack() },
                onMediaClick = { fileId ->
                    navController.navigate("viewer/$fileId")
                }
            )
        }

        composable(
            route = "viewer/{fileId}",
            arguments = listOf(navArgument("fileId") { type = NavType.LongType })
        ) { backStackEntry ->
            val fileId = backStackEntry.arguments?.getLong("fileId") ?: 0L
            val vm: ViewerViewModel = viewModel(
                factory = GalleryViewModelFactory(repository = repository, fileId = fileId)
            )
            FullScreenViewerScreen(
                viewModel = vm,
                repository = repository,
                onBack = { navController.popBackStack() }
            )
        }
    }
}
