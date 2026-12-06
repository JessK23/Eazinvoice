package com.eazinvoice.foundation

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.background
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.text.font.FontWeight
import java.text.NumberFormat
import java.util.Locale
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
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
    val context = LocalContext.current
    val preferences = remember { context.getSharedPreferences("foundation_preferences", 0) }
    var company by remember { mutableStateOf("Sample Company A") }
    var page by remember { mutableStateOf("Dashboard") }
    var search by remember { mutableStateOf("") }
    var themeId by remember { mutableStateOf(preferences.getString("theme_id", "classic") ?: "classic") }
    fun selectTheme(id: String) {
        themeId = id
        preferences.edit().putString("theme_id", id).apply()
    }
    var appearance by remember { mutableStateOf(false) }
    val theme = fixtureThemes.firstOrNull { it.id == themeId } ?: fixtureThemes.first()
    MaterialTheme(colorScheme = lightColorScheme(primary=theme.primary, secondary=theme.accent, background=theme.workspace, secondaryContainer=theme.soft, onSecondaryContainer=Color(0xFF14243B))) {
        Surface(modifier=Modifier.fillMaxSize(), color=theme.workspace) {
            Column(Modifier.safeDrawingPadding().padding(16.dp)) {
                Surface(color=theme.primary, shape=RoundedCornerShape(16.dp), modifier=Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(16.dp)) {
                        Text("EazInvoice", color=Color.White, style=MaterialTheme.typography.headlineMedium, fontWeight=FontWeight.Bold)
                        Text("Money Managed Easy", color=Color.White)
                    }
                }
                Text("Synthetic fixture • No live operations")
                TextButton(onClick={appearance=true}) { Text("Appearance: ${theme.label}") }
                if(appearance) AlertDialog(onDismissRequest={appearance=false},title={Text("Appearance")},text={Column { fixtureThemes.forEach { option -> Row { RadioButton(selected=themeId==option.id,onClick={selectTheme(option.id)}); TextButton(onClick={selectTheme(option.id)}) { Text(option.label) } } } }},confirmButton={TextButton(onClick={appearance=false}) { Text("Done") }})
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
                    if(page=="Dashboard" && search.isBlank()) {
                        item { DashboardCards(company=="Sample Company B", theme.primary, theme.accent) }
                    }
                    items(modules.filter { it.contains(search.trim(),ignoreCase=true) }) { name ->
                        TextButton(onClick={page=name;search=""},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp)) { Text(name) }
                    }
                }
            }
        }
    }
}

@Composable
private fun DashboardCards(secondCompany: Boolean, primary: Color, accent: Color) {
    val factor = if(secondCompany) 2 else 1
    val currency = NumberFormat.getCurrencyInstance(Locale("en", "IN")).apply { maximumFractionDigits=0 }
    Column(verticalArrangement=Arrangement.spacedBy(10.dp), modifier=Modifier.padding(vertical=12.dp)) {
        Text("Financial overview", style=MaterialTheme.typography.titleLarge, fontWeight=FontWeight.Bold)
        listOf(listOf("Total revenue" to 248600, "Total expenses" to 156400), listOf("Receivables" to 63200, "Payables" to 42800)).forEach { pair ->
            Row(horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                pair.forEach { (label, amount) ->
                    Card(modifier=Modifier.weight(1f), colors=CardDefaults.cardColors(containerColor=Color.White)) {
                        Column(Modifier.padding(12.dp)) {
                            Text(label, style=MaterialTheme.typography.labelMedium, color=Color(0xFF475569))
                            Text(currency.format(amount*factor), style=MaterialTheme.typography.titleMedium, fontWeight=FontWeight.Bold, color=primary)
                            Text("Illustrative", style=MaterialTheme.typography.labelSmall, color=Color(0xFF475569))
                        }
                    }
                }
            }
        }
        Card(colors=CardDefaults.cardColors(containerColor=Color.White)) {
            Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement=Arrangement.spacedBy(8.dp)) {
                Text("Cash flow", style=MaterialTheme.typography.titleMedium, color=Color(0xFF14243B))
                Text("Income / expenditure • sample figures", style=MaterialTheme.typography.labelSmall, color=Color(0xFF475569))
                Row(Modifier.fillMaxWidth().height(100.dp), horizontalArrangement=Arrangement.SpaceEvenly, verticalAlignment=androidx.compose.ui.Alignment.Bottom) {
                    listOf(45 to 28,64 to 40,53 to 32,78 to 49,70 to 42,94 to 61).forEach { (income, expense) ->
                        Row(horizontalArrangement=Arrangement.spacedBy(3.dp), verticalAlignment=androidx.compose.ui.Alignment.Bottom) {
                            Box(Modifier.width(12.dp).height(income.dp).background(primary,RoundedCornerShape(3.dp)))
                            Box(Modifier.width(12.dp).height(expense.dp).background(accent,RoundedCornerShape(3.dp)))
                        }
                    }
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement=Arrangement.SpaceEvenly) {
                    listOf("Jul","Aug","Sep","Oct","Nov","Dec").forEach { Text(it,style=MaterialTheme.typography.labelSmall,color=Color(0xFF475569)) }
                }
            }
        }
        Text("Workspace modules", style=MaterialTheme.typography.titleMedium)
    }
}
