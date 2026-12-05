package com.eazinvoice.foundation

import androidx.compose.foundation.layout.Column
import androidx.compose.material3.*
import androidx.compose.runtime.Composable

@Composable
internal fun WorkspaceState(state:WorkspaceStatus,message:String?=null,onRetry:(()->Unit)?=null) {
    Column {
        Text(when(state) {
            WorkspaceStatus.loading -> "Loading workspace"
            WorkspaceStatus.empty -> "No records available"
            WorkspaceStatus.denied -> "Access not permitted"
            WorkspaceStatus.offline -> "Connection unavailable"
            WorkspaceStatus.error -> "Unable to load workspace"
            WorkspaceStatus.ready -> "Workspace ready"
        },style=MaterialTheme.typography.titleMedium)
        if(state==WorkspaceStatus.loading) CircularProgressIndicator()
        if(message!=null) Text(message)
        if(onRetry!=null && state in listOf(WorkspaceStatus.error,WorkspaceStatus.offline)) TextButton(onClick=onRetry) { Text("Retry loading") }
    }
}
