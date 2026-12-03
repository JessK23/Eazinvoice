$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
param([Parameter(Mandatory)][string]$CredentialPath)
. (Join-Path $PSScriptRoot 'phase-3a-recovery-r2-acl.ps1')

if (-not [IO.Path]::IsPathRooted($CredentialPath) -or [IO.Path]::GetFileName($CredentialPath) -ne '.env.phase3a-recovery-r2' -or -not (Test-Path -LiteralPath $CredentialPath -PathType Leaf)) { throw 'R2 credential path is invalid' }
$ids = Get-RestrictedCredentialIdentities
$acl = Get-Acl -LiteralPath $CredentialPath
Test-RestrictedCredentialAcl -Acl $acl -CurrentUserSid $ids.CurrentUserSid -SystemSid $ids.SystemSid | Out-Null
[pscustomobject]@{ status = 'PASS'; credentialPath = [IO.Path]::GetFileName($CredentialPath); ownerSid = $ids.CurrentUserSid.Value; systemSid = $ids.SystemSid.Value; readOnly = $true } | ConvertTo-Json -Compress
