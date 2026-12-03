Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot '..\scripts\phase-3a-recovery-r2-acl.ps1')
$user = New-Object System.Security.Principal.SecurityIdentifier('S-1-5-21-100-200-300-1000')
$system = New-Object System.Security.Principal.SecurityIdentifier('S-1-5-18')
function Entry($sid, $rights, $type = 'Allow', $inherited = $false) { [pscustomobject]@{ IdentityReference = $sid; FileSystemRights = $rights; AccessControlType = $type; IsInherited = $inherited } }
function Acl($entries, $owner = $user, $protected = $true) { [pscustomobject]@{ Access = $entries; Owner = $owner; AreAccessRulesProtected = $protected } }
$read = [System.Security.AccessControl.FileSystemRights]::ReadData
$write = [System.Security.AccessControl.FileSystemRights]::WriteData
$ok = Acl @((Entry $user $read), (Entry $user $write), (Entry $system $read))
if (-not (Test-RestrictedCredentialAcl -Acl $ok -CurrentUserSid $user -SystemSid $system)) { throw 'valid ACL rejected' }
foreach ($bad in @(
  (Acl @((Entry $user ($read -bor $write)), (Entry $system $read)) $user $false),
  (Acl @((Entry (New-Object System.Security.Principal.SecurityIdentifier('S-1-1-0')) $read), (Entry $user $write), (Entry $system $read))),
  (Acl @((Entry $user $read 'Deny'), (Entry $user $write), (Entry $system $read))),
  (Acl @((Entry $user $read), (Entry $system $read)) $system $true),
  (Acl @((Entry $user $read), (Entry $system $read)) $user $true)
)) { try { Test-RestrictedCredentialAcl -Acl $bad -CurrentUserSid $user -SystemSid $system | Out-Null; throw 'invalid ACL accepted' } catch { if ($_.Exception.Message -eq 'invalid ACL accepted') { throw } } }
Write-Output 'ACL_TEST_PASS'
