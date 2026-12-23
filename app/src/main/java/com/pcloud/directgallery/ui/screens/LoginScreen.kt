package com.pcloud.directgallery.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.pcloud.directgallery.data.api.PCloudRegion
import com.pcloud.directgallery.ui.theme.OledAccent
import com.pcloud.directgallery.ui.theme.OledBlack
import com.pcloud.directgallery.ui.theme.OledError
import com.pcloud.directgallery.ui.theme.OledHairline
import com.pcloud.directgallery.ui.theme.OledSurface
import com.pcloud.directgallery.ui.theme.OledTextPrimary
import com.pcloud.directgallery.ui.theme.OledTextSecondary
import com.pcloud.directgallery.ui.viewmodel.AuthMode
import com.pcloud.directgallery.ui.viewmodel.AuthViewModel

@Composable
fun LoginScreen(
    viewModel: AuthViewModel,
    onLoginSuccess: () -> Unit
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(OledBlack)
            .imePadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 24.dp, vertical = 48.dp),
        verticalArrangement = Arrangement.Center
    ) {
        Text(
            text = "pCloud Direct Gallery",
            style = MaterialTheme.typography.headlineMedium,
            color = OledTextPrimary
        )
        Spacer(modifier = Modifier.height(6.dp))
        Text(
            text = "Offline-first OLED gallery backed directly by your pCloud account.",
            style = MaterialTheme.typography.bodySmall,
            color = OledTextSecondary
        )

        Spacer(modifier = Modifier.height(32.dp))

        // Auth Mode Selector
        Text(text = "Authentication", style = MaterialTheme.typography.labelMedium)
        Spacer(modifier = Modifier.height(8.dp))
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(10.dp))
                .background(OledSurface)
                .border(1.dp, OledHairline, RoundedCornerShape(10.dp))
                .padding(4.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            SegmentedOption(
                label = "Access Token",
                selected = state.mode == AuthMode.ACCESS_TOKEN,
                onClick = { viewModel.setMode(AuthMode.ACCESS_TOKEN) },
                modifier = Modifier.weight(1f)
            )
            SegmentedOption(
                label = "Email & Password",
                selected = state.mode == AuthMode.CREDENTIALS,
                onClick = { viewModel.setMode(AuthMode.CREDENTIALS) },
                modifier = Modifier.weight(1f)
            )
        }

        Spacer(modifier = Modifier.height(20.dp))

        // Region Selector
        Text(text = "pCloud Region", style = MaterialTheme.typography.labelMedium)
        Spacer(modifier = Modifier.height(8.dp))
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(10.dp))
                .background(OledSurface)
                .border(1.dp, OledHairline, RoundedCornerShape(10.dp))
                .padding(4.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            SegmentedOption(
                label = "US · api.pcloud.com",
                selected = state.region == PCloudRegion.US,
                onClick = { viewModel.setRegion(PCloudRegion.US) },
                modifier = Modifier.weight(1f)
            )
            SegmentedOption(
                label = "EU · eapi.pcloud.com",
                selected = state.region == PCloudRegion.EU,
                onClick = { viewModel.setRegion(PCloudRegion.EU) },
                modifier = Modifier.weight(1f)
            )
        }

        Spacer(modifier = Modifier.height(24.dp))

        val fieldColors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = OledAccent,
            unfocusedBorderColor = OledHairline,
            focusedContainerColor = OledSurface,
            unfocusedContainerColor = OledSurface,
            focusedTextColor = OledTextPrimary,
            unfocusedTextColor = OledTextPrimary,
            cursorColor = OledAccent
        )

        if (state.mode == AuthMode.ACCESS_TOKEN) {
            OutlinedTextField(
                value = state.accessToken,
                onValueChange = viewModel::onTokenChanged,
                label = { Text("pCloud Access Token") },
                singleLine = true,
                colors = fieldColors,
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "Recommended for accounts with 2FA enabled.",
                style = MaterialTheme.typography.bodySmall
            )
        } else {
            OutlinedTextField(
                value = state.email,
                onValueChange = viewModel::onEmailChanged,
                label = { Text("Account Email") },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                colors = fieldColors,
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(modifier = Modifier.height(12.dp))
            OutlinedTextField(
                value = state.password,
                onValueChange = viewModel::onPasswordChanged,
                label = { Text("Password") },
                singleLine = true,
                visualTransformation = PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                colors = fieldColors,
                modifier = Modifier.fillMaxWidth()
            )
        }

        state.errorMessage?.let { error ->
            Spacer(modifier = Modifier.height(12.dp))
            Text(text = error, color = OledError, style = MaterialTheme.typography.bodySmall)
        }

        Spacer(modifier = Modifier.height(28.dp))

        Button(
            onClick = { viewModel.signIn(onLoginSuccess) },
            enabled = !state.isLoading,
            shape = RoundedCornerShape(10.dp),
            colors = ButtonDefaults.buttonColors(
                containerColor = OledAccent,
                contentColor = OledBlack
            ),
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp)
        ) {
            if (state.isLoading) {
                CircularProgressIndicator(
                    color = OledBlack,
                    strokeWidth = 2.dp,
                    modifier = Modifier.size(20.dp)
                )
            } else {
                Text(
                    text = "Connect & Sync",
                    fontWeight = FontWeight.SemiBold
                )
            }
        }
    }
}

@Composable
private fun SegmentedOption(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(7.dp))
            .background(if (selected) OledTextPrimary else OledSurface)
            .clickable(onClick = onClick)
            .padding(vertical = 10.dp, horizontal = 8.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = label,
            color = if (selected) OledBlack else OledTextSecondary,
            style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Medium),
            maxLines = 1
        )
    }
}
