package com.eazinvoice.foundation

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.background
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.layout.ContentScale
import androidx.compose.foundation.clickable
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.contentDescription
import androidx.activity.compose.BackHandler
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.Alignment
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
@OptIn(ExperimentalMaterial3Api::class)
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
    var menu by remember { mutableStateOf(false) }
    var create by remember { mutableStateOf(false) }
    var companyPicker by remember { mutableStateOf(false) }
    var notifications by remember { mutableStateOf(false) }
    var expenseView by remember { mutableStateOf(false) }
    fun navigate(name: String) { expenseView=name=="Expenses"; page=if(expenseView) "Purchases" else name; search=""; menu=false; create=false }
    BackHandler(enabled=page!="Dashboard" || search.isNotBlank()) { navigate("Dashboard") }
    val theme = fixtureThemes.firstOrNull { it.id == themeId } ?: fixtureThemes.first()
    MaterialTheme(colorScheme = lightColorScheme(primary=theme.primary, secondary=theme.accent, background=theme.workspace, secondaryContainer=theme.soft, onSecondaryContainer=Color(0xFF14243B))) {
        Surface(modifier=Modifier.fillMaxSize(), color=theme.workspace) {
            Column(Modifier.safeDrawingPadding()) {
                Surface(color=theme.nav, modifier=Modifier.fillMaxWidth()) {
                    Row(Modifier.padding(horizontal=8.dp,vertical=4.dp),verticalAlignment=Alignment.CenterVertically) {
                        IconButton(onClick={menu=true}) { DashIcon("Menu",Color.White) }
                        Box(Modifier.weight(1f).padding(horizontal=4.dp),contentAlignment=Alignment.CenterStart) { Image(painterResource(R.drawable.eazinvoice_logo),contentDescription="EazInvoice — Money Managed Easy",modifier=Modifier.height(40.dp).background(Color.White,RoundedCornerShape(6.dp)).padding(4.dp),contentScale=ContentScale.Fit) }
                        IconButton(onClick={notifications=true}) { DashIcon("Notifications",Color.White) }
                        IconButton(onClick={navigate("My Account")}) { DashIcon("Profile",Color.White) }
                    }
                }
                Text("Synthetic fixture • No live operations",modifier=Modifier.padding(horizontal=16.dp,vertical=4.dp),style=MaterialTheme.typography.labelSmall)
                if(menu) AlertDialog(onDismissRequest={menu=false},title={Text("Workspace")},text={LazyColumn(Modifier.heightIn(max=440.dp)) { items(modules) { name -> TextButton(onClick={navigate(name)},modifier=Modifier.fillMaxWidth()) { Text(name) } } }},confirmButton={TextButton(onClick={menu=false}) { Text("Close") }})
                if(create) ModalBottomSheet(onDismissRequest={create=false}) { Column(Modifier.padding(20.dp)) { Text("Quick create",style=MaterialTheme.typography.titleLarge); Text("Preview navigation only; creation not connected."); listOf("Invoice" to "Sales & CRM","Quotation" to "Sales & CRM","Expense" to "Expenses","Purchase order" to "Purchases","Receipt" to "Financial Transactions","Payment" to "Financial Transactions","Customer" to "Sales & CRM","Vendor" to "Purchases","Product / service" to "Inventory").chunked(2).forEach { pair -> Row { pair.forEach { (label,target) -> TextButton(onClick={navigate(target)},modifier=Modifier.weight(1f)) { Text(label) } } } } } }
                if(notifications) AlertDialog(onDismissRequest={notifications=false},title={Text("Notifications")},text={Text("No live notifications connected.")},confirmButton={TextButton(onClick={notifications=false}) { Text("Close") }})
                TextButton(onClick={appearance=true}) { Text("Appearance: ${theme.label}") }
                if(appearance) AlertDialog(onDismissRequest={appearance=false},title={Text("Appearance")},text={Column { fixtureThemes.forEach { option -> Row { RadioButton(selected=themeId==option.id,onClick={selectTheme(option.id)}); TextButton(onClick={selectTheme(option.id)}) { Text(option.label) } } } }},confirmButton={TextButton(onClick={appearance=false}) { Text("Done") }})
                OutlinedButton(onClick={companyPicker=true},modifier=Modifier.fillMaxWidth().padding(horizontal=16.dp)) { Text("$company  ▾") }
                if(companyPicker) ModalBottomSheet(onDismissRequest={companyPicker=false}) { Column(Modifier.padding(20.dp)) { Text("Select company",style=MaterialTheme.typography.titleLarge); listOf("Sample Company A","Sample Company B").forEach { name -> Row(verticalAlignment=Alignment.CenterVertically) { RadioButton(selected=company==name,onClick={company=name;navigate("Dashboard");companyPicker=false}); TextButton(onClick={company=name;navigate("Dashboard");companyPicker=false}) { Text(name) } } } } }
                Text(if(expenseView) "Expenses" else page, style=MaterialTheme.typography.titleLarge,modifier=Modifier.padding(horizontal=16.dp))
                val companyId = if(company=="Sample Company A") "fixture-a" else "fixture-b"
                val moduleId = moduleIds[modules.indexOf(page)]
                val response = validateFixtureResponse(mapOf("version" to 1,"companyId" to companyId,"moduleId" to moduleId,"state" to if(page=="Dashboard") "ready" else "empty"),companyId,moduleId)
                WorkspaceState(response.state,if(page=="Dashboard") "Illustrative workspace — $company" else "Module implementation pending")
                OutlinedTextField(value=search,onValueChange={search=it},label={Text("Search modules")},modifier=Modifier.fillMaxWidth(),singleLine=true)
                LazyColumn(Modifier.weight(1f).padding(horizontal=16.dp)) {
                    if(expenseView && search.isBlank()) { item { Text("Expense workspace",style=MaterialTheme.typography.titleLarge); Text("Expense list, categories and attachments — implementation pending.") } }
                    if(page=="Dashboard" && search.isBlank()) {
                        item { DashboardCards(company=="Sample Company B", theme.primary, theme.accent, theme.nav, ::navigate) }
                    }
                    items(if(search.isNotBlank()) modules.filter { it.contains(search.trim(),ignoreCase=true) } else emptyList()) { name ->
                        TextButton(onClick={navigate(name)},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp)) { Text(name) }
                    }
                }
                NavigationBar { listOf("Home" to "Dashboard","Sales" to "Sales & CRM","Create" to "", "Expenses" to "Expenses","Reports" to "Reports & Analytics").forEachIndexed { i,(label,target) -> NavigationBarItem(selected=(if(expenseView) target=="Expenses" else page==target) && i!=2,onClick={if(i==2) create=true else navigate(target)},icon={DashIcon(label,theme.nav)},label={Text(label,style=MaterialTheme.typography.labelSmall)}) } }
            }
        }
    }
}

@Composable
private fun DashboardCards(secondCompany: Boolean, primary: Color, accent: Color, nav: Color, navigate: (String)->Unit) {
    val factor = if(secondCompany) 2 else 1
    val currency = NumberFormat.getCurrencyInstance(Locale("en", "IN")).apply { maximumFractionDigits=0 }
    Column(verticalArrangement=Arrangement.spacedBy(10.dp), modifier=Modifier.padding(vertical=12.dp)) {
        Text("Business overview", style=MaterialTheme.typography.titleLarge, fontWeight=FontWeight.Bold)
        var months by remember(secondCompany) { mutableStateOf(6) }
        var selectedMonth by remember(secondCompany,months) { mutableStateOf(-1) }
        Text("Illustrative financial data",style=MaterialTheme.typography.labelMedium)
        Column(Modifier.fillMaxWidth().background(Brush.horizontalGradient(listOf(nav,primary)),RoundedCornerShape(16.dp)).padding(18.dp)) {
            Text("Total revenue",color=Color.White)
            Text(currency.format(248600*factor),color=Color.White,style=MaterialTheme.typography.headlineMedium,fontWeight=FontWeight.Bold)
            Canvas(Modifier.fillMaxWidth().height(30.dp)) { val points=listOf(.8f,.55f,.65f,.32f,.4f,.12f); points.zipWithNext().forEachIndexed { i,(a,b) -> drawLine(accent,Offset(size.width*i/5,size.height*a),Offset(size.width*(i+1)/5,size.height*b),strokeWidth=3.dp.toPx()) } }
        }
        listOf(listOf("Receivables" to 63200, "Total expenses" to 156400), listOf("Payables" to 42800, "Cash balance" to 67320)).forEach { pair ->
            Row(horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                pair.forEach { (label, amount) ->
                    Card(modifier=Modifier.weight(1f), colors=CardDefaults.cardColors(containerColor=when(label) { "Receivables" -> Color(0xFFFFF5DB); "Total expenses" -> Color(0xFFE8EEF8); "Payables" -> Color(0xFFFDEBEC); else -> Color(0xFFE1F3E9) })) {
                        Column(Modifier.padding(12.dp)) {
                            Text(label, style=MaterialTheme.typography.labelMedium, color=Color(0xFF475569))
                            Text(currency.format(amount*factor), style=MaterialTheme.typography.titleMedium, fontWeight=FontWeight.Bold, color=Color(0xFF061A3A))
                            Text("Illustrative", style=MaterialTheme.typography.labelSmall, color=Color(0xFF475569))
                        }
                    }
                }
            }
        }
        Card(colors=CardDefaults.cardColors(containerColor=Color.White)) {
            Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement=Arrangement.spacedBy(8.dp)) {
                Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) { Text("Cash flow",style=MaterialTheme.typography.titleMedium,modifier=Modifier.weight(1f)); FilterChip(selected=months==3,onClick={months=3},label={Text("3M")}); Spacer(Modifier.width(4.dp)); FilterChip(selected=months==6,onClick={months=6},label={Text("6M")}) }
                Text("Income / expenditure • sample figures", style=MaterialTheme.typography.labelSmall, color=Color(0xFF475569))
                Row(Modifier.fillMaxWidth().height(100.dp), horizontalArrangement=Arrangement.SpaceEvenly, verticalAlignment=androidx.compose.ui.Alignment.Bottom) {
                    listOf(45 to 28,64 to 40,53 to 32,78 to 49,70 to 42,94 to 61).takeLast(months).forEachIndexed { index,(income, expense) ->
                        Row(Modifier.clickable { selectedMonth=index }.semantics { contentDescription="Month ${index+1}, income ${currency.format(income*1000*factor)}, expenditure ${currency.format(expense*1000*factor)}" },horizontalArrangement=Arrangement.spacedBy(3.dp), verticalAlignment=androidx.compose.ui.Alignment.Bottom) {
                            Box(Modifier.width(12.dp).height(income.dp).background(primary,RoundedCornerShape(3.dp)))
                            Box(Modifier.width(12.dp).height(expense.dp).background(accent,RoundedCornerShape(3.dp)))
                        }
                    }
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement=Arrangement.SpaceEvenly) {
                    listOf("Jul","Aug","Sep","Oct","Nov","Dec").takeLast(months).forEach { Text(it,style=MaterialTheme.typography.labelSmall,color=Color(0xFF475569)) }
                }
            }
        }
        if(selectedMonth>=0) { val values=listOf(45 to 28,64 to 40,53 to 32,78 to 49,70 to 42,94 to 61).takeLast(months)[selectedMonth]; Text("Selected month: income "+currency.format(values.first*1000*factor)+" / expenditure "+currency.format(values.second*1000*factor),style=MaterialTheme.typography.bodySmall) }
        Row(horizontalArrangement=Arrangement.spacedBy(8.dp)) {
            Button(onClick={navigate("Sales & CRM")},modifier=Modifier.weight(1f)) { Text("Create invoice") }
            OutlinedButton(onClick={navigate("Expenses")},modifier=Modifier.weight(1f)) { Text("Record expense") }
        }
        Text("Recent transactions",style=MaterialTheme.typography.titleMedium,fontWeight=FontWeight.Bold)
        Card(colors=CardDefaults.cardColors(containerColor=Color.White)) { Column(Modifier.fillMaxWidth().padding(12.dp)) { Text("INV-0148 • Sample customer"); Text(currency.format(24000*factor)+" • Paid",color=Color(0xFF067647)) } }
        Text("Outstanding invoices",style=MaterialTheme.typography.titleMedium,fontWeight=FontWeight.Bold)
        Card(colors=CardDefaults.cardColors(containerColor=Color.White)) { Column(Modifier.fillMaxWidth().padding(12.dp)) { Text("INV-0149 • Sample customer"); Text(currency.format(12400*factor)+" • Overdue",color=Color(0xFFB42318)) } }
    }
}

@Composable
private fun DashIcon(name: String, tint: Color) {
    Canvas(Modifier.size(24.dp).semantics { contentDescription=name }) {
        val u=size.width/24f
        fun line(x:Float,y:Float,a:Float,b:Float)=drawLine(tint,Offset(x*u,y*u),Offset(a*u,b*u),strokeWidth=1.8f*u,cap=androidx.compose.ui.graphics.StrokeCap.Round)
        fun outline(vararg coords:Float) { val p=Path(); p.moveTo(coords[0]*u,coords[1]*u); for(i in 2 until coords.size step 2) p.lineTo(coords[i]*u,coords[i+1]*u); drawPath(p,tint,style=Stroke(1.8f*u)) }
        when(name) {
            "Menu" -> { line(3f,6f,21f,6f);line(3f,12f,21f,12f);line(3f,18f,21f,18f) }
            "Home" -> { outline(2f,11f,12f,3f,22f,11f);outline(5f,9f,5f,21f,10f,21f,10f,15f,14f,15f,14f,21f,19f,21f,19f,9f) }
            "Create" -> {line(12f,4f,12f,20f);line(4f,12f,20f,12f)}
            "Reports" -> {outline(3f,3f,3f,21f,22f,21f);line(8f,17f,8f,11f);line(13f,17f,13f,5f);line(18f,17f,18f,9f)}
            "Profile" -> {drawCircle(tint,4f*u,Offset(12f*u,7f*u),style=Stroke(1.8f*u));outline(4f,21f,4f,17f,8f,14f,16f,14f,20f,17f,20f,21f)}
            "Notifications" -> {outline(3f,18f,6f,14f,6f,7f,9f,3f,15f,3f,18f,7f,18f,14f,21f,18f,3f,18f);line(10f,21f,14f,21f)}
            "Expenses" -> {outline(3f,6f,21f,6f,21f,20f,3f,20f,3f,6f);outline(21f,10f,15f,10f,15f,16f,21f,16f);line(17f,13f,18f,13f)}
            else -> {outline(5f,3f,19f,3f,19f,21f,15f,18f,12f,21f,9f,18f,5f,21f,5f,3f);line(8f,8f,16f,8f);line(8f,12f,16f,12f)}
        }
    }
}
