[CmdletBinding()]
param([Parameter(Mandatory)][ValidateSet('Apply','Verify','VerifyDirectory')][string]$Mode,[Parameter(Mandatory)][string]$Path,[Parameter(Mandatory)][string]$OperatorSid)
$ErrorActionPreference='Stop'
try {
  $currentSid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User
  if($null -eq $currentSid -or $currentSid.Value -ne $OperatorSid){throw "Operator SID does not match current Windows identity: $OperatorSid"}
  $operator = New-Object System.Security.Principal.SecurityIdentifier($OperatorSid)
  $systemSid = New-Object System.Security.Principal.SecurityIdentifier([System.Security.Principal.WellKnownSidType]::LocalSystemSid,$null)
  $acl=Get-Acl -LiteralPath $Path
  if($Mode -eq 'VerifyDirectory'){
    $item=Get-Item -LiteralPath $Path -Force
    if(-not $item.PSIsContainer){throw 'Authorization path is not a directory'}
    if(($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0){throw 'Authorization directory is a reparse point'}
    if(-not $acl.AreAccessRulesProtected){throw 'Directory ACL inheritance is enabled'}
    $allowed=@($operator.Value,$systemSid.Value);$seen=@{}
    foreach($entry in @($acl.Access)){
      if($entry.IsInherited){throw 'Inherited directory ACL entry is not permitted'}
      if($entry.AccessControlType -ne [System.Security.AccessControl.AccessControlType]::Allow){throw 'Directory deny ACL entry is not permitted'}
      $sid=$entry.IdentityReference.Translate([System.Security.Principal.SecurityIdentifier]).Value
      if($allowed -notcontains $sid){throw "Unexpected directory ACL identity: $sid"}
      if(-not $seen.ContainsKey($sid)){$seen[$sid]=[int][System.Security.AccessControl.FileSystemRights]::None}
      $seen[$sid]=$seen[$sid] -bor [int]$entry.FileSystemRights
    }
    $sync=[int][System.Security.AccessControl.FileSystemRights]::Synchronize
    $operatorExpected=([int][System.Security.AccessControl.FileSystemRights]::ReadAndExecute -bor [int][System.Security.AccessControl.FileSystemRights]::Write -bor [int][System.Security.AccessControl.FileSystemRights]::DeleteSubdirectoriesAndFiles -bor $sync)
    $systemExpected=([int][System.Security.AccessControl.FileSystemRights]::ReadAndExecute -bor $sync)
    if($acl.GetOwner([System.Security.Principal.SecurityIdentifier]).Value -ne $operator.Value){throw 'Directory owner SID mismatch'}
    if(-not $seen.ContainsKey($operator.Value) -or $seen[$operator.Value] -ne $operatorExpected){throw "Operator directory mask is not exact: $($seen[$operator.Value])"}
    if(-not $seen.ContainsKey($systemSid.Value) -or $seen[$systemSid.Value] -ne $systemExpected){throw "SYSTEM directory mask is not exact: $($seen[$systemSid.Value])"}
    exit 0
  }
  if($Mode -eq 'Apply'){
    $acl.SetAccessRuleProtection($true,$false)
    foreach($entry in @($acl.Access)){[void]$acl.RemoveAccessRule($entry)}
    $userRights = [System.Security.AccessControl.FileSystemRights]([int][System.Security.AccessControl.FileSystemRights]::Read -bor [int][System.Security.AccessControl.FileSystemRights]::Write)
    $allow = [System.Security.AccessControl.AccessControlType]::Allow
    $userRule = New-Object System.Security.AccessControl.FileSystemAccessRule($operator,$userRights,$allow)
    $systemRule = New-Object System.Security.AccessControl.FileSystemAccessRule($systemSid,[System.Security.AccessControl.FileSystemRights]::Read,$allow)
    [void]$acl.AddAccessRule($userRule); [void]$acl.AddAccessRule($systemRule)
    Set-Acl -LiteralPath $Path -AclObject $acl
    $verified = Get-Acl -LiteralPath $Path
    if($verified.GetOwner([System.Security.Principal.SecurityIdentifier]).Value -ne $currentSid.Value){throw 'ACL owner verification failed after application'}
    exit 0
  }
  if(-not $acl.AreAccessRulesProtected){throw 'ACL inheritance is enabled'}
  $allowed=@($operator.Value,$systemSid.Value);$seen=@{}
  foreach($entry in @($acl.Access)){
    if($entry.IsInherited){throw 'Inherited ACL entry is not permitted'}
    if($entry.AccessControlType -ne [System.Security.AccessControl.AccessControlType]::Allow){throw 'Deny ACL entry is not permitted'}
    $sid=$entry.IdentityReference.Translate([System.Security.Principal.SecurityIdentifier]).Value
    if($allowed -notcontains $sid){throw "Unexpected ACL identity: $sid"}
    if(-not $seen.ContainsKey($sid)){$seen[$sid]=[int][System.Security.AccessControl.FileSystemRights]::None}
    $seen[$sid] = $seen[$sid] -bor [int]$entry.FileSystemRights
  }
  $owner=$acl.GetOwner([System.Security.Principal.SecurityIdentifier]).Value
  if($owner -ne $operator.Value){throw "Owner SID mismatch: $owner"}
  $synchronize=[int][System.Security.AccessControl.FileSystemRights]::Synchronize
  $expectedUser=([int][System.Security.AccessControl.FileSystemRights]::Read -bor [int][System.Security.AccessControl.FileSystemRights]::Write -bor $synchronize)
  $expectedSystem=([int][System.Security.AccessControl.FileSystemRights]::Read -bor $synchronize)
  if(-not $seen.ContainsKey($operator.Value) -or $seen[$operator.Value] -ne $expectedUser){throw "Operator permission mask is not exact after Synchronize normalization: $($seen[$operator.Value])"}
  if(-not $seen.ContainsKey($systemSid.Value) -or $seen[$systemSid.Value] -ne $expectedSystem){throw "SYSTEM permission mask is not exact after Synchronize normalization: $($seen[$systemSid.Value])"}
  exit 0
} catch {
  $record = $_.Exception
  $inner = if($record.InnerException){$record.InnerException.ToString()}else{'<none>'}
  $message = [string]$record.Message
  $code = 'ACL_HELPER_FAILURE'
  if($message -match 'Directory ACL inheritance is enabled'){ $code = 'ACL_INHERITANCE_ENABLED' }
  elseif($message -match 'Inherited directory ACL entry'){ $code = 'ACL_INHERITED_RULE_PRESENT' }
  elseif($message -match 'Directory deny ACL entry'){ $code = 'ACL_DENY_RULE_PRESENT' }
  elseif($message -match 'Unexpected directory ACL identity'){ $code = 'ACL_UNEXPECTED_IDENTITY' }
  elseif($message -match 'Directory owner SID mismatch'){ $code = 'ACL_OWNER_INVALID' }
  elseif($message -match 'Operator directory mask is not exact'){ $code = 'ACL_OPERATOR_MASK_INVALID' }
  elseif($message -match 'SYSTEM directory mask is not exact'){ $code = 'ACL_SYSTEM_MASK_INVALID' }
  elseif($message -match 'Authorization directory is a reparse point'){ $code = 'ACL_REPARSE_POINT_REJECTED' }
  $detail = "$code`nStatement=$($record.TargetSite)`nExceptionType=$($record.GetType().FullName)`nMessage=$message`nInnerException=$inner`nCategory=$($_.CategoryInfo.Category)`nLine=$($_.InvocationInfo.ScriptLineNumber)`nPosition=$($_.InvocationInfo.PositionMessage)"
  [Console]::Error.WriteLine($detail)
  exit 1
}
