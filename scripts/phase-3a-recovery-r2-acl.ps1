function Test-RestrictedCredentialAcl {
  param(
    [Parameter(Mandatory)] $Acl,
    [Parameter(Mandatory)] [System.Security.Principal.SecurityIdentifier] $CurrentUserSid,
    [Parameter(Mandatory)] [System.Security.Principal.SecurityIdentifier] $SystemSid
  )
  if ($null -eq $Acl -or -not $Acl.AreAccessRulesProtected) { throw 'Credential ACL inheritance must be disabled' }
  $ownerSid = try { $Acl.GetOwner([System.Security.Principal.SecurityIdentifier]) } catch { throw 'Credential ACL owner cannot be resolved' }
  if ($ownerSid.Value -ne $CurrentUserSid.Value) { throw 'Credential ACL owner is not the current user' }
  $allowed = @($CurrentUserSid.Value, $SystemSid.Value)
  $seen = @{}
  foreach ($entry in @($Acl.Access)) {
    if ($entry.IsInherited) { throw 'Inherited credential ACL entry is not permitted' }
    if ($entry.AccessControlType -ne [System.Security.AccessControl.AccessControlType]::Allow) { throw 'Credential ACL deny entries are not permitted' }
    $sid = try { $entry.IdentityReference.Translate([System.Security.Principal.SecurityIdentifier]).Value } catch { throw 'Credential ACL identity cannot be resolved' }
    if ($allowed -notcontains $sid) { throw 'Credential ACL contains an unexpected identity' }
    if (-not $seen.ContainsKey($sid)) { $seen[$sid] = @() }
    $seen[$sid] += $entry.FileSystemRights
  }
  if (-not $seen.ContainsKey($CurrentUserSid.Value) -or -not $seen.ContainsKey($SystemSid.Value)) { throw 'Credential ACL must include current user and SYSTEM' }
  $userRights = [System.Security.AccessControl.FileSystemRights]($seen[$CurrentUserSid.Value] -join ',')
  $systemRights = [System.Security.AccessControl.FileSystemRights]($seen[$SystemSid.Value] -join ',')
  if (($userRights -band [System.Security.AccessControl.FileSystemRights]::ReadData) -eq 0 -or ($userRights -band [System.Security.AccessControl.FileSystemRights]::WriteData) -eq 0) { throw 'Current user lacks required credential read/write access' }
  if (($systemRights -band [System.Security.AccessControl.FileSystemRights]::ReadData) -eq 0) { throw 'SYSTEM lacks required credential read access' }
  return $true
}

function Get-RestrictedCredentialIdentities {
  $current = [System.Security.Principal.WindowsIdentity]::GetCurrent()
  if ($null -eq $current.User) { throw 'Current user SID cannot be resolved' }
  $system = New-Object System.Security.Principal.SecurityIdentifier([System.Security.Principal.WellKnownSidType]::LocalSystemSid, $null)
  return @{ CurrentUserSid = $current.User; SystemSid = $system }
}
