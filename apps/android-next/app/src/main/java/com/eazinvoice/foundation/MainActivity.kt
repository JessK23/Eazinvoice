package com.eazinvoice.foundation

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

private val modules = listOf("Dashboard","Eazy AI","Sales & CRM","Purchases","Inventory","Financial Transactions","Accounting","Banking","Reports & Analytics","Tax & Compliance","Tasks & Approvals","Documents","Business Settings","My Account","Help & Support")
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { Foundation() }
    }
}
@Composable
private fun Foundation() {
    var company by remember { mutableStateOf("Sample Company A") }
    var page by remember { mutableStateOf("Dashboard") }
    var search by remember { mutableStateOf("") }
    var themeId by rememberSaveable { mutableStateOf("classic") }
    var appearance by remember { mutableStateOf(false) }
    val theme = fixtureThemes.firstOrNull { it.id == themeId } ?: fixtureThemes.first()
    MaterialTheme(colorScheme = lightColorScheme(primary=theme.primary, secondary=theme.accent, background=theme.workspace, secondaryContainer=theme.soft, onSecondaryContainer=Color(0xFF14243B))) {
        Surface(modifier=Modifier.fillMaxSize(), color=theme.workspace) {
            Column(Modifier.safeDrawingPadding().padding(16.dp)) {
                Text("EazInvoice", style=MaterialTheme.typography.headlineMedium)
                Text("Synthetic fixture • No live operations")
                TextButton(onClick={appearance=true}) { Text("Appearance: ${theme.label}") }
                if(appearance) AlertDialog(onDismissRequest={appearance=false},title={Text("Appearance")},text={Column { fixtureThemes.forEach { option -> Row { RadioButton(selected=themeId==option.id,onClick={themeId=option.id}); TextButton(onClick={themeId=option.id}) { Text(option.label) } } } }},confirmButton={TextButton(onClick={appearance=false}) { Text("Done") }})
                Row {
                    listOf("Sample Company A","Sample Company B").forEach { name ->
                        FilterChip(selected=company==name, onClick={company=name;page="Dashboard";search=""}, label={Text(name)}, modifier=Modifier.weight(1f))
                    }
                }
                Text(page, style=MaterialTheme.typography.titleLarge)
                val companyId = if(company=="Sample Company A") "fixture-a" else "fixture-b"
                val moduleId = moduleIds[modules.indexOf(page)]
                val response = validateFixtureResponse(mapOf("version" to 1,"companyId" to companyId,"moduleId" to moduleId,"state" to if(page=="Dashboard") "ready" else "empty"),companyId,moduleId)
                WorkspaceState(response.state,if(page=="Dashboard") "Illustrative workspace — $company" else "Module implementation pending")
                OutlinedTextField(value=search,onValueChange={search=it},label={Text("Search modules")},modifier=Modifier.fillMaxWidth(),singleLine=true)
                LazyColumn(Modifier.weight(1f)) {
                    items(modules.filter { it.contains(search.trim(),ignoreCase=true) }) { name ->
                        TextButton(onClick={page=name;search=""},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp)) { Text(name) }
                    }
                }
            }
        }
    }
}
