package com.eazinvoice.foundation

internal val companyIds = setOf("fixture-a","fixture-b")
internal val moduleIds = listOf("dashboard","ai","sales","purchases","inventory","finance","accounting","banking","reports","tax","tasks","documents","settings","account","help")
internal enum class WorkspaceStatus { loading, empty, denied, offline, error, ready }
internal data class FixtureResponse(val companyId:String,val moduleId:String,val state:WorkspaceStatus,val message:String?)
internal fun validateFixtureResponse(value:Map<String,Any?>, company:String, module:String):FixtureResponse {
    require(company in companyIds && module in moduleIds)
    require(value.keys.all { it in setOf("version","companyId","moduleId","state","message") })
    require(value["version"] == 1 && value["companyId"] == company && value["moduleId"] == module)
    val state = WorkspaceStatus.entries.firstOrNull { it.name == value["state"] } ?: error("Invalid fixture state")
    val message = value["message"]
    require(!value.containsKey("message") || (message is String && message.codePointCount(0,message.length)<=300))
    return FixtureResponse(company,module,state,message as String?)
}
