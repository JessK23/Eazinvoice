$ErrorActionPreference='Stop'
$root=Join-Path ([IO.Path]::GetTempPath()) ('eazinvoice-r2-directory-harness-'+[Guid]::NewGuid().ToString('N'))
$preserve=$false;$created=$false
function Report($name,$status,$detail){[pscustomobject]@{Check=$name;Result=$status;Detail=$detail}}
function Format-Exception($errorRecord){
  $ex=$errorRecord.Exception;$inner=if($ex.InnerException){$ex.InnerException.ToString()}else{'<none>'}
  $native=if($ex.HResult){('0x{0:X8}' -f ($ex.HResult -band 0xffffffff))}else{'<none>'}
  return "ExceptionType=$($ex.GetType().FullName); Message=$($ex.Message); InnerException=$inner; Category=$($errorRecord.CategoryInfo.Category); FullyQualifiedErrorId=$($errorRecord.FullyQualifiedErrorId); Line=$($errorRecord.InvocationInfo.ScriptLineNumber); Position=$($errorRecord.InvocationInfo.PositionMessage); HResult=$native"
}
function Invoke-DirectoryValidator($directory,$sid){
  $code="import { validateR2AuthorizationDirectory } from './scripts/phase-3a-recovery-r2-acl-gate.mjs'; const [d,s]=process.argv.slice(1); validateR2AuthorizationDirectory({repositoryRoot:process.cwd(),authorizationDirectory:d,operatorSid:s}).then(()=>process.exit(0)).catch(e=>{console.error(e.message);process.exit(1)});"
  $diagnostic=(& node --input-type=module -e $code $directory $sid 2>&1 | Out-String);$exitCode=$LASTEXITCODE
  if($exitCode -ne 0){throw "Directory validator failed; exitCode=$exitCode; diagnostic=$diagnostic"}
}
function New-BaselineDirectory($directory,$current,$system){
  New-Item -ItemType Directory -Path $directory -Force | Out-Null
  $acl=Get-Acl $directory;$acl.SetAccessRuleProtection($true,$false);foreach($entry in @($acl.Access)){[void]$acl.RemoveAccessRule($entry)}
  $operatorMask=[int][System.Security.AccessControl.FileSystemRights]::ReadAndExecute -bor [int][System.Security.AccessControl.FileSystemRights]::Write -bor [int][System.Security.AccessControl.FileSystemRights]::DeleteSubdirectoriesAndFiles -bor [int][System.Security.AccessControl.FileSystemRights]::Synchronize
  $systemMask=[int][System.Security.AccessControl.FileSystemRights]::ReadAndExecute -bor [int][System.Security.AccessControl.FileSystemRights]::Synchronize;$allow=[System.Security.AccessControl.AccessControlType]::Allow
  [void]$acl.AddAccessRule((New-Object System.Security.AccessControl.FileSystemAccessRule($current,[System.Security.AccessControl.FileSystemRights]$operatorMask,$allow)));[void]$acl.AddAccessRule((New-Object System.Security.AccessControl.FileSystemAccessRule($system,[System.Security.AccessControl.FileSystemRights]$systemMask,$allow)));Set-Acl $directory $acl
}
function Get-DaclOnly($directory){
  (Get-Item -LiteralPath $directory -Force).GetAccessControl([System.Security.AccessControl.AccessControlSections]::Access)
}
function Set-DaclOnly($directory,$security){
  (Get-Item -LiteralPath $directory -Force).SetAccessControl($security)
}
function Invoke-NegativeCase($name,$root,$evidenceRoot,$current,$system,$mutation,$expectedReason){
  $dir=Join-Path $root ('negative-'+[Guid]::NewGuid().ToString('N'));$fixture='NOT_CREATED';$baseline='NOT_VERIFIED';$condition='NOT_VERIFIED';$readback='NOT_ATTEMPTED';$validator='NOT_INVOKED';$actual='';$result='NOT_TESTED';$detail='';$cleanup='NOT_ATTEMPTED'
  try {
    New-BaselineDirectory $dir $current $system;$fixture='CREATED'
    $baselineAcl=Get-Acl -LiteralPath $dir
    $baselineIds=@($baselineAcl.Access|ForEach-Object{$_.IdentityReference.Translate([System.Security.Principal.SecurityIdentifier]).Value}|Sort-Object -Unique)
    $baselineMasks=@{}
    foreach($entry in @($baselineAcl.Access)){$sid=$entry.IdentityReference.Translate([System.Security.Principal.SecurityIdentifier]).Value;if(-not $baselineMasks.ContainsKey($sid)){$baselineMasks[$sid]=0};$baselineMasks[$sid]=$baselineMasks[$sid]-bor [int]$entry.FileSystemRights}
    $expectedOperator=[int][System.Security.AccessControl.FileSystemRights]::ReadAndExecute -bor [int][System.Security.AccessControl.FileSystemRights]::Write -bor [int][System.Security.AccessControl.FileSystemRights]::DeleteSubdirectoriesAndFiles -bor [int][System.Security.AccessControl.FileSystemRights]::Synchronize
    $expectedSystem=[int][System.Security.AccessControl.FileSystemRights]::ReadAndExecute -bor [int][System.Security.AccessControl.FileSystemRights]::Synchronize
    if($baselineAcl.AreAccessRulesProtected -and ($baselineAcl.GetOwner([System.Security.Principal.SecurityIdentifier])).Value -eq $current.Value -and $baselineIds.Count -eq 2 -and $baselineIds -contains $current.Value -and $baselineIds -contains $system.Value -and $baselineMasks[$current.Value] -eq $expectedOperator -and $baselineMasks[$system.Value] -eq $expectedSystem){$baseline='VERIFIED'}else{throw 'Baseline ACL verification failed'}
    &$mutation $dir $current $system
    $readbackAcl=Get-Acl -LiteralPath $dir
    $readbackIds=@($readbackAcl.Access|ForEach-Object{$_.IdentityReference.Translate([System.Security.Principal.SecurityIdentifier]).Value}|Sort-Object -Unique)
    $readbackMasks=@{}
    foreach($entry in @($readbackAcl.Access)){$sid=$entry.IdentityReference.Translate([System.Security.Principal.SecurityIdentifier]).Value;if(-not $readbackMasks.ContainsKey($sid)){$readbackMasks[$sid]=0};$readbackMasks[$sid]=$readbackMasks[$sid]-bor [int]$entry.FileSystemRights}
    $readback="READABLE;Protected=$($readbackAcl.AreAccessRulesProtected);Owner=$($readbackAcl.GetOwner([System.Security.Principal.SecurityIdentifier]).Value);Identities=$($readbackIds -join ',');Masks=$((($readbackMasks.GetEnumerator()|ForEach-Object{"$($_.Key)=$($_.Value)"}) -join ','));AccessRuleCount=$(@($readbackAcl.Access).Count)"
    $condition='MUTATION_COMPLETED_AND_READ_BACK'
    try { Invoke-DirectoryValidator $dir $current.Value;$validator='INVOKED_EXIT_0';$actual='VALIDATOR_ACCEPTED';$result='FAIL';$detail='Insecure fixture was accepted' }
    catch { $validator='INVOKED_EXIT_1';$detail=Format-Exception $_;$actual=$detail;if($detail -match $expectedReason){$result='PASS'}else{$result='FAIL'} }
  } catch { $detail="Fixture creation failed before validator invocation: $(Format-Exception $_)";$actual=$detail }
  $record=[pscustomobject]@{TestId=$name;FixturePath=$dir;FixtureStatus=$fixture;BaselineStatus=$baseline;InvalidCondition=$name;InvalidConditionEvidence=$condition;AclReadback=$readback;ValidatorStatus=$validator;ValidatorExitCode=if($validator -eq 'INVOKED_EXIT_1'){1}elseif($validator -eq 'INVOKED_EXIT_0'){0}else{$null};ExpectedRejection=$expectedReason;ActualRejection=$actual;Result=$result;CleanupStatus=$cleanup}
  $safeName=($name -replace '[^A-Za-z0-9_-]','_');$record | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $evidenceRoot "$safeName.json") -Encoding UTF8
  if($fixture -eq 'CREATED' -and (Test-Path -LiteralPath $dir)){try{Remove-Item -LiteralPath $dir -Recurse -Force -ErrorAction Stop;$record.CleanupStatus='CLEANED'}catch{$record.CleanupStatus='PRESERVED_INACCESSIBLE'}}
  $record | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $evidenceRoot "$safeName.json") -Encoding UTF8
  return (Report $name $result ("Fixture=$fixture; Validator=$validator; Expected=$expectedReason; Detail=$detail; Evidence="+(Join-Path $evidenceRoot "$safeName.json")))
}
function Invoke-ExistingNegativeCase($name,$root,$evidenceRoot,$path,$expectedReason,$fixtureStatus='CREATED'){
  $validator='NOT_INVOKED';$actual='';$result='NOT_TESTED';$detail='';$cleanup='NOT_ATTEMPTED';$attributes='';$evidencePath=Join-Path $evidenceRoot (($name -replace '[^A-Za-z0-9_-]','_') + '.json')
  try {
    $item=Get-Item -LiteralPath $path -Force -ErrorAction Stop
    $acl=Get-Acl -LiteralPath $path -ErrorAction Stop
    $attributes="Type=$($item.GetType().FullName);Attributes=$([int]$item.Attributes);IsReparse=$((($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0));Protected=$($acl.AreAccessRulesProtected);RuleCount=$(@($acl.Access).Count)"
    try { Invoke-DirectoryValidator $path $current.Value;$validator='INVOKED_EXIT_0';$actual='VALIDATOR_ACCEPTED';$result='FAIL';$detail='Invalid directory fixture was accepted' }
    catch { $validator='INVOKED_EXIT_1';$detail=Format-Exception $_;$actual=$detail;if($detail -match $expectedReason){$result='PASS'}else{$result='FAIL'} }
  } catch { $fixtureStatus='NOT_TESTED';$actual='FIXTURE_READBACK_FAILURE';$detail=Format-Exception $_ }
  $safeName=($name -replace '[^A-Za-z0-9_-]','_')
  $record=[pscustomobject]@{TestId=$name;FixturePath=$path;FixtureStatus=$fixtureStatus;InvalidConditionEvidence=$attributes;ValidatorStatus=$validator;ValidatorExitCode=if($validator -eq 'INVOKED_EXIT_1'){1}elseif($validator -eq 'INVOKED_EXIT_0'){0}else{$null};ExpectedRejection=$expectedReason;ActualRejection=$actual;Detail=$detail;Result=$result;CleanupStatus=$cleanup}
  $record | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $evidencePath -Encoding UTF8
  return $record
}
try {
  if($PSVersionTable.PSVersion -ne [Version]'5.1.0.0' -and !($PSVersionTable.PSVersion.Major -eq 5 -and $PSVersionTable.PSVersion.Minor -eq 1)){throw 'Windows PowerShell 5.1 is required'}
  $current=[System.Security.Principal.WindowsIdentity]::GetCurrent().User
  $system=New-Object System.Security.Principal.SecurityIdentifier([System.Security.Principal.WellKnownSidType]::LocalSystemSid,$null)
  New-Item -ItemType Directory -Path $root -Force | Out-Null;$created=$true
  $evidenceRoot=Join-Path $root 'evidence'
  New-Item -ItemType Directory -Path $evidenceRoot -Force | Out-Null
  $dir=Join-Path $root 'synthetic-authorization-directory';New-Item -ItemType Directory -Path $dir | Out-Null
  $acl=Get-Acl -LiteralPath $dir;$acl.SetAccessRuleProtection($true,$false)
  foreach($entry in @($acl.Access)){[void]$acl.RemoveAccessRule($entry)}
  $operatorMask=[int][System.Security.AccessControl.FileSystemRights]::ReadAndExecute -bor [int][System.Security.AccessControl.FileSystemRights]::Write -bor [int][System.Security.AccessControl.FileSystemRights]::DeleteSubdirectoriesAndFiles -bor [int][System.Security.AccessControl.FileSystemRights]::Synchronize
  $systemMask=[int][System.Security.AccessControl.FileSystemRights]::ReadAndExecute -bor [int][System.Security.AccessControl.FileSystemRights]::Synchronize
  $operatorRights=[System.Security.AccessControl.FileSystemRights]$operatorMask
  $systemRights=[System.Security.AccessControl.FileSystemRights]$systemMask
  $allow=[System.Security.AccessControl.AccessControlType]::Allow
  $operatorRule=New-Object System.Security.AccessControl.FileSystemAccessRule($current,$operatorRights,$allow)
  $systemRule=New-Object System.Security.AccessControl.FileSystemAccessRule($system,$systemRights,$allow)
  [void]$acl.AddAccessRule($operatorRule);[void]$acl.AddAccessRule($systemRule)
  Set-Acl -LiteralPath $dir -AclObject $acl;$acl=Get-Acl -LiteralPath $dir
  Invoke-DirectoryValidator $dir $current.Value
  $ids=@($acl.Access|ForEach-Object{$_.IdentityReference.Translate([System.Security.Principal.SecurityIdentifier]).Value}|Sort-Object -Unique)
  $masks=@{}
  foreach($entry in @($acl.Access)){$sid=$entry.IdentityReference.Translate([System.Security.Principal.SecurityIdentifier]).Value;if(-not $masks.ContainsKey($sid)){$masks[$sid]=0};$masks[$sid]=$masks[$sid]-bor [int]$entry.FileSystemRights}
  $expectedOperator=[int][System.Security.AccessControl.FileSystemRights]::ReadAndExecute -bor [int][System.Security.AccessControl.FileSystemRights]::Write -bor [int][System.Security.AccessControl.FileSystemRights]::DeleteSubdirectoriesAndFiles -bor [int][System.Security.AccessControl.FileSystemRights]::Synchronize
  $expectedSystem=[int][System.Security.AccessControl.FileSystemRights]::ReadAndExecute -bor [int][System.Security.AccessControl.FileSystemRights]::Synchronize
  $results=@()
  $ownerStatus=if(($acl.GetOwner([System.Security.Principal.SecurityIdentifier])).Value -eq $current.Value){'PASS'}else{'FAIL'}
  $results+=Report 'Directory owner' $ownerStatus $current.Value
  $results+=Report 'Inheritance disabled' ($(if($acl.AreAccessRulesProtected){'PASS'}else{'FAIL'})) ([string]$acl.AreAccessRulesProtected)
  $results+=Report 'Only operator and SYSTEM identities' ($(if($ids.Count -eq 2 -and $ids -contains $current.Value -and $ids -contains $system.Value){'PASS'}else{'FAIL'})) ($ids -join ',')
  $results+=Report 'Operator exact directory mask' ($(if($masks[$current.Value] -eq $expectedOperator){'PASS'}else{'FAIL'})) ([string]$masks[$current.Value])
  $results+=Report 'SYSTEM exact directory mask' ($(if($masks[$system.Value] -eq $expectedSystem){'PASS'}else{'FAIL'})) ([string]$masks[$system.Value])
  $results+=Invoke-NegativeCase 'Operator FullControl' $root $evidenceRoot $current $system {param($d,$u,$s);$a=Get-DaclOnly $d;$a.SetAccessRuleProtection($true,$false);foreach($e in @($a.Access)){[void]$a.RemoveAccessRule($e)};$allow=[System.Security.AccessControl.AccessControlType]::Allow;$systemMask=[int][System.Security.AccessControl.FileSystemRights]::ReadAndExecute -bor [int][System.Security.AccessControl.FileSystemRights]::Synchronize;[void]$a.AddAccessRule((New-Object System.Security.AccessControl.FileSystemAccessRule($u,[System.Security.AccessControl.FileSystemRights]::FullControl,$allow)));[void]$a.AddAccessRule((New-Object System.Security.AccessControl.FileSystemAccessRule($s,[System.Security.AccessControl.FileSystemRights]$systemMask,$allow)));Set-DaclOnly $d $a} 'ACL_OPERATOR_MASK_INVALID'
  $results+=Invoke-NegativeCase 'Operator excessive permissions' $root $evidenceRoot $current $system {param($d,$u,$s);$a=Get-DaclOnly $d;$allow=[System.Security.AccessControl.AccessControlType]::Allow;$rights=[System.Security.AccessControl.FileSystemRights]([int][System.Security.AccessControl.FileSystemRights]::ReadAndExecute -bor [int][System.Security.AccessControl.FileSystemRights]::Write -bor [int][System.Security.AccessControl.FileSystemRights]::DeleteSubdirectoriesAndFiles -bor [int][System.Security.AccessControl.FileSystemRights]::Synchronize -bor [int][System.Security.AccessControl.FileSystemRights]::TakeOwnership);$a.SetAccessRule((New-Object System.Security.AccessControl.FileSystemAccessRule($u,$rights,$allow)));Set-DaclOnly $d $a} 'ACL_OPERATOR_MASK_INVALID'
  $results+=Invoke-NegativeCase 'Operator missing permissions' $root $evidenceRoot $current $system {param($d,$u,$s);$a=Get-DaclOnly $d;$a.SetAccessRuleProtection($true,$false);foreach($e in @($a.Access)){[void]$a.RemoveAccessRule($e)};[void]$a.AddAccessRule((New-Object System.Security.AccessControl.FileSystemAccessRule($u,[System.Security.AccessControl.FileSystemRights]::Read,'Allow')));Set-DaclOnly $d $a} 'ACL_OPERATOR_MASK_INVALID'
  $results+=Invoke-NegativeCase 'SYSTEM FullControl' $root $evidenceRoot $current $system {param($d,$u,$s);$a=Get-DaclOnly $d;$allow=[System.Security.AccessControl.AccessControlType]::Allow;$a.SetAccessRule((New-Object System.Security.AccessControl.FileSystemAccessRule($s,[System.Security.AccessControl.FileSystemRights]::FullControl,$allow)));Set-DaclOnly $d $a} 'ACL_SYSTEM_MASK_INVALID'
  $results+=Invoke-NegativeCase 'SYSTEM missing permissions' $root $evidenceRoot $current $system {param($d,$u,$s);$a=Get-DaclOnly $d;$existing=@($a.Access|Where-Object{$_.IdentityReference.Translate([System.Security.Principal.SecurityIdentifier]).Value -eq $s.Value});foreach($e in $existing){[void]$a.RemoveAccessRule($e)};Set-DaclOnly $d $a} 'ACL_SYSTEM_MASK_INVALID'
  $results+=Invoke-NegativeCase 'Inheritance enabled' $root $evidenceRoot $current $system {param($d,$u,$s);$a=Get-DaclOnly $d;$a.SetAccessRuleProtection($false,$true);Set-DaclOnly $d $a} 'ACL_INHERITANCE_ENABLED'
  $results+=Invoke-NegativeCase 'Additional unauthorized identity' $root $evidenceRoot $current $system {param($d,$u,$s);$a=Get-DaclOnly $d;$unauthorized=New-Object System.Security.Principal.SecurityIdentifier([System.Security.Principal.WellKnownSidType]::BuiltinUsersSid,$null);$allow=[System.Security.AccessControl.AccessControlType]::Allow;$rights=[System.Security.AccessControl.FileSystemRights]::Read;$a.AddAccessRule((New-Object System.Security.AccessControl.FileSystemAccessRule($unauthorized,$rights,$allow)));Set-DaclOnly $d $a} 'ACL_UNEXPECTED_IDENTITY'
  $results+=Invoke-NegativeCase 'Deny access rule' $root $evidenceRoot $current $system {param($d,$u,$s);$a=Get-DaclOnly $d;$deny=[System.Security.AccessControl.AccessControlType]::Deny;$rights=[System.Security.AccessControl.FileSystemRights]::Write;$a.AddAccessRule((New-Object System.Security.AccessControl.FileSystemAccessRule($u,$rights,$deny)));Set-DaclOnly $d $a} 'ACL_DENY_RULE_PRESENT'
  $unsupported=@(
    Report 'Incorrect owner' 'NOT TESTED' 'Changing directory owner requires privileges not requested by this harness.'
  )
  foreach($case in $unsupported){$results+=$case;$safeName=($case.Check -replace '[^A-Za-z0-9_-]','_');$case | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $evidenceRoot "$safeName.json") -Encoding UTF8}

  $inheritedParent=Join-Path $root 'inherited-parent';$inheritedChild=Join-Path $inheritedParent 'child'
  try {
    New-Item -ItemType Directory -Path $inheritedParent -Force | Out-Null
    $parentAcl=Get-DaclOnly $inheritedParent
    $unauthorized=New-Object System.Security.Principal.SecurityIdentifier([System.Security.Principal.WellKnownSidType]::BuiltinUsersSid,$null)
    $inherit=[System.Security.AccessControl.InheritanceFlags]::ContainerInherit -bor [System.Security.AccessControl.InheritanceFlags]::ObjectInherit
    $propagation=[System.Security.AccessControl.PropagationFlags]::None
    $parentRule=New-Object System.Security.AccessControl.FileSystemAccessRule($unauthorized,[System.Security.AccessControl.FileSystemRights]::Read,$inherit,$propagation,[System.Security.AccessControl.AccessControlType]::Allow)
    $parentAcl.SetAccessRule($parentRule)
    Set-DaclOnly $inheritedParent $parentAcl
    $parentReadback=Get-Acl $inheritedParent
    $parentRuleReadback=@($parentReadback.Access|Where-Object{$_.IdentityReference.Translate([System.Security.Principal.SecurityIdentifier]).Value -eq $unauthorized.Value -and -not $_.IsInherited})
    if($parentRuleReadback.Count -ne 1 -or ($parentRuleReadback[0].InheritanceFlags -band $inherit) -ne $inherit -or $parentRuleReadback[0].PropagationFlags -ne $propagation){throw 'Parent inheritable unauthorized rule was not verified'}
    New-Item -ItemType Directory -Path $inheritedChild -Force | Out-Null
    $childAcl=Get-Acl $inheritedChild
    $childRule=@($childAcl.Access|Where-Object{$_.IsInherited -and $_.IdentityReference.Translate([System.Security.Principal.SecurityIdentifier]).Value -eq $unauthorized.Value -and $_.AccessControlType -eq [System.Security.AccessControl.AccessControlType]::Allow -and (($_.FileSystemRights -band [System.Security.AccessControl.FileSystemRights]::Read) -eq [System.Security.AccessControl.FileSystemRights]::Read)})
    if($childRule.Count -ne 1){throw 'Inherited unauthorized access rule was not verified'}
    $results+=Invoke-ExistingNegativeCase 'Actual inherited access rule' $root $evidenceRoot $inheritedChild 'ACL_INHERITED_RULE_PRESENT'
  } catch { $case=Report 'Actual inherited access rule' 'NOT TESTED' ("Fixture creation/readback failed: "+(Format-Exception $_));$results+=$case;$case|ConvertTo-Json -Depth 5|Set-Content -LiteralPath (Join-Path $evidenceRoot 'Actual_inherited_access_rule.json') -Encoding UTF8 }

  $directoryLink=Join-Path $root 'directory-symbolic-link'
  try { New-Item -ItemType SymbolicLink -Path $directoryLink -Target $dir -ErrorAction Stop | Out-Null;$results+=Invoke-ExistingNegativeCase 'Directory symbolic link' $root $evidenceRoot $directoryLink 'ACL_REPARSE_POINT_REJECTED' }
  catch { $case=Report 'Directory symbolic link' 'NOT TESTED' ("Symbolic-link creation unavailable: "+(Format-Exception $_));$results+=$case;$case|ConvertTo-Json -Depth 5|Set-Content -LiteralPath (Join-Path $evidenceRoot 'Directory_symbolic_link.json') -Encoding UTF8 }

  $directoryJunction=Join-Path $root 'directory-junction';$junctionOutput=''
  try { $junctionOutput=cmd.exe /d /c "mklink /J `"$directoryJunction`" `"$dir`"" 2>&1;if(-not (Test-Path -LiteralPath $directoryJunction)){throw "Junction creation unavailable: $junctionOutput"};$results+=Invoke-ExistingNegativeCase 'Directory junction/reparse point' $root $evidenceRoot $directoryJunction 'ACL_REPARSE_POINT_REJECTED' }
  catch { $case=Report 'Directory junction/reparse point' 'NOT TESTED' ("Junction creation unavailable: "+(Format-Exception $_));$results+=$case;$case|ConvertTo-Json -Depth 5|Set-Content -LiteralPath (Join-Path $evidenceRoot 'Directory_junction_reparse_point.json') -Encoding UTF8 }
  $results|Format-Table -AutoSize
  $passCount=@($results|Where-Object Result -eq 'PASS').Count;$failCount=@($results|Where-Object Result -eq 'FAIL').Count;$notTestedCount=@($results|Where-Object Result -eq 'NOT TESTED').Count
  Write-Output "SUMMARY PASS=$passCount FAIL=$failCount NOT_TESTED=$notTestedCount"
  if($failCount -gt 0){throw 'Mandatory directory ACL check failed'}
  if($notTestedCount -gt 0){$preserve=$true;Write-Output "INCOMPLETE_EVIDENCE=$root";exit 2}
  'PASS: all synthetic directory policy checks completed.'
}catch{
  $preserve=$true;Write-Output "FAILURE_EVIDENCE=$root";$_|Out-File (Join-Path $root 'failure-evidence.txt') -Encoding UTF8;exit 1
}finally{
  if(-not $preserve -and $created -and (Test-Path -LiteralPath $root)){Remove-Item -LiteralPath ([IO.Path]::GetFullPath($root)) -Recurse -Force -ErrorAction SilentlyContinue}
}
