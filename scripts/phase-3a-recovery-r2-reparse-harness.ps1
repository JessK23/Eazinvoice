[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$root = Join-Path ([IO.Path]::GetTempPath()) ('eazinvoice-r2-reparse-harness-' + [Guid]::NewGuid().ToString('N'))
$evidence = Join-Path $root 'evidence'
$preserve = $false

function Invoke-ProductionHelper($path, $requireExisting = $true) {
  $code = "import { assertNoR2ReparsePath } from './scripts/phase-3a-recovery-r2-authorization.mjs'; const p=process.env.R2_REPARSE_PATH; const e=process.env.R2_REPARSE_REQUIRE_EXISTING !== 'false'; assertNoR2ReparsePath(p,{requireExisting:e}).then(()=>{console.log(JSON.stringify({status:'ACCEPTED'}));process.exit(0)}).catch(error=>{console.error(error.message);process.exit(1)});"
  $process = New-Object System.Diagnostics.Process
  $process.StartInfo = New-Object System.Diagnostics.ProcessStartInfo
  $process.StartInfo.FileName = (Get-Command node -ErrorAction Stop).Source
  $escapedCode = $code.Replace('"','\"')
  $process.StartInfo.Arguments = '--input-type=module -e "' + $escapedCode + '"'
  $process.StartInfo.UseShellExecute = $false
  $process.StartInfo.CreateNoWindow = $true
  $process.StartInfo.RedirectStandardOutput = $true
  $process.StartInfo.RedirectStandardError = $true
  $process.StartInfo.EnvironmentVariables['R2_REPARSE_PATH'] = $path
  $process.StartInfo.EnvironmentVariables['R2_REPARSE_REQUIRE_EXISTING'] = if($requireExisting){'true'}else{'false'}
  try {
    try { $started = $process.Start() } catch { return [pscustomobject]@{ExitCode=$null;Stdout='';Stderr=$_.Exception.ToString();Output=$_.Exception.ToString();Invoked=$false;LaunchFailed=$true} }
    $stdoutTask = $process.StandardOutput.ReadToEndAsync()
    $stderrTask = $process.StandardError.ReadToEndAsync()
    $process.WaitForExit()
    $stdout = $stdoutTask.Result
    $stderr = $stderrTask.Result
    [pscustomobject]@{ExitCode=$process.ExitCode;Stdout=$stdout;Stderr=$stderr;Output=(($stdout + "`n" + $stderr).Trim());Invoked=$true;LaunchFailed=$false}
  } finally { $process.Dispose() }
}

function Get-PathAttributes($path) {
  try {
    $item = Get-Item -LiteralPath $path -Force -ErrorAction Stop
    [pscustomobject]@{ Status='READ'; FullName=$item.FullName; Attributes=[int]$item.Attributes; IsReparse=(($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) }
  } catch { [pscustomobject]@{ Status='UNVERIFIABLE'; FullName=$path; Attributes=$null; IsReparse=$null; Error=$_.Exception.Message } }
}

function Invoke-Case($id, $path, $expected, $fixtureStatus, $requireExisting=$true, $attributePath=$path) {
  $attributes = Get-PathAttributes $attributePath
  $helper = if($fixtureStatus -eq 'CREATED') { Invoke-ProductionHelper $path $requireExisting } else { [pscustomobject]@{ExitCode=$null;Output='NOT_INVOKED';Invoked=$false} }
  $reparseReadback = ($attributes.Status -eq 'READ' -and $attributes.IsReparse -eq $true)
  $knownReparseDiagnostic = ($helper.Stderr -match 'R2 authorization path contains a symbolic link' -or $helper.Stderr -match 'R2 authorization path contains a reparse point:')
  $actual = if($fixtureStatus -ne 'CREATED') {'NOT_TESTED'} elseif(-not $helper.Invoked) {'PROCESS_LAUNCH_FAILURE'} elseif($helper.ExitCode -eq 0) {'ACCEPTED'} elseif($reparseReadback -and $knownReparseDiagnostic) {'REPARSE_REJECTED'} elseif($helper.Stderr -match 'cannot be (verified|inspected)') {'COMPONENT_UNVERIFIABLE'} else {'HELPER_FAILURE'}
  $result = if($fixtureStatus -ne 'CREATED') {'NOT_TESTED'} elseif($actual -eq $expected) {'PASS'} else {'FAIL'}
  [pscustomobject]@{TestId=$id;FixturePath=$path;FixtureStatus=$fixtureStatus;AttributePath=$attributePath;Attributes=$attributes;HelperInvoked=$helper.Invoked;HelperExitCode=$helper.ExitCode;HelperStdout=$helper.Stdout;HelperStderr=$helper.Stderr;HelperOutput=$helper.Output;Expected=$expected;Actual=$actual;Result=$result;Cleanup='NOT_ATTEMPTED'}
}
function Not-TestedCase($id, $path, $expected, $reason) {
  [pscustomobject]@{TestId=$id;FixturePath=$path;FixtureStatus='NOT_TESTED';AttributePath=$path;Attributes=(Get-PathAttributes $path);HelperInvoked=$false;HelperExitCode=$null;HelperOutput=$reason;Expected=$expected;Actual='NOT_TESTED';Result='NOT_TESTED';Cleanup='NOT_ATTEMPTED'}
}

try {
  if($PSVersionTable.PSVersion.Major -ne 5 -or $PSVersionTable.PSVersion.Minor -ne 1){throw 'Windows PowerShell 5.1 is required'}
  New-Item -ItemType Directory -Path $evidence -Force | Out-Null
  $clean = Join-Path $root 'clean'
  New-Item -ItemType Directory -Path $clean -Force | Out-Null
  $results = @()
  $results += Invoke-Case 'ordinary components' $clean 'ACCEPTED' 'CREATED'

  $missing = Join-Path $root 'missing-final'
  $results += Invoke-Case 'missing final component' $missing 'ACCEPTED' 'CREATED' $false $root

  $linkFinal = Join-Path $root 'symbolic-link-final'
  try { New-Item -ItemType SymbolicLink -Path $linkFinal -Target $clean -ErrorAction Stop | Out-Null; $results += Invoke-Case 'symbolic-link final component' $linkFinal 'REPARSE_REJECTED' 'CREATED' $true $linkFinal }
  catch { $results += Not-TestedCase 'symbolic-link final component' $linkFinal 'REPARSE_REJECTED' $_.Exception.Message }
  $linkAncestor = Join-Path $root 'symbolic-link-ancestor'
  try {
    $ancestorTarget = Join-Path $root 'ancestor-target';New-Item -ItemType Directory -Path $ancestorTarget -Force | Out-Null
    New-Item -ItemType SymbolicLink -Path $linkAncestor -Target $ancestorTarget -ErrorAction Stop | Out-Null
    $nested = Join-Path $linkAncestor 'nested';New-Item -ItemType Directory -Path $nested -Force | Out-Null
    $results += Invoke-Case 'symbolic-link ancestor' $nested 'REPARSE_REJECTED' 'CREATED' $true $linkAncestor
  } catch { $results += Not-TestedCase 'symbolic-link ancestor' $linkAncestor 'REPARSE_REJECTED' $_.Exception.Message }

  $junctionFinal = Join-Path $root 'junction-final'
  $junctionAncestor = Join-Path $root 'junction-ancestor'
  try {
    $target = Join-Path $root 'junction-target';New-Item -ItemType Directory -Path $target -Force | Out-Null
    $mklinkOutput = cmd.exe /d /c "mklink /J `"$junctionFinal`" `"$target`"" 2>&1
    if(-not (Test-Path -LiteralPath $junctionFinal)){throw "Junction creation was not available: $mklinkOutput"}
    $results += Invoke-Case 'junction final component' $junctionFinal 'REPARSE_REJECTED' 'CREATED' $true $junctionFinal
  } catch { $results += Not-TestedCase 'junction final component' $junctionFinal 'REPARSE_REJECTED' $_.Exception.Message }
  try {
    $target2 = Join-Path $root 'junction-target-ancestor';New-Item -ItemType Directory -Path $target2 -Force | Out-Null
    $mklinkOutput = cmd.exe /d /c "mklink /J `"$junctionAncestor`" `"$target2`"" 2>&1
    if(-not (Test-Path -LiteralPath $junctionAncestor)){throw "Junction ancestor creation was not available: $mklinkOutput"}
    $nested2 = Join-Path $junctionAncestor 'nested';New-Item -ItemType Directory -Path $nested2 -Force | Out-Null
    $results += Invoke-Case 'junction ancestor' $nested2 'REPARSE_REJECTED' 'CREATED' $true $junctionAncestor
  } catch { $results += Not-TestedCase 'junction ancestor' $junctionAncestor 'REPARSE_REJECTED' $_.Exception.Message }

  $unverifiableFile = Join-Path $root 'unverifiable-file'
  New-Item -ItemType File -Path $unverifiableFile -Force | Out-Null
  $unverifiable = Join-Path $unverifiableFile 'child'
  $results += Invoke-Case 'unverifiable component' $unverifiable 'COMPONENT_UNVERIFIABLE' 'CREATED' $true $unverifiableFile
  $results | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $evidence 'results.json') -Encoding UTF8
  $results | Format-Table TestId,FixtureStatus,HelperInvoked,Expected,Actual,Result -AutoSize
  $pass=(@($results|Where-Object Result -eq 'PASS').Count);$fail=(@($results|Where-Object Result -eq 'FAIL').Count);$notTested=(@($results|Where-Object Result -eq 'NOT_TESTED').Count)
  Write-Output "SUMMARY PASS=$pass FAIL=$fail NOT_TESTED=$notTested EVIDENCE=$evidence"
  if($fail -gt 0){$preserve=$true;exit 1}
  if($notTested -gt 0){$preserve=$true;exit 2}
} catch {
  $preserve=$true;$_ | Out-File (Join-Path $evidence 'harness-failure.txt') -Encoding UTF8;Write-Output "HARNESS_FAILURE_EVIDENCE=$evidence";exit 1
} finally {
  if(-not $preserve -and (Test-Path -LiteralPath $root)){Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue}
}
