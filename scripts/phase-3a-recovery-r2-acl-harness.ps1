$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'phase-3a-recovery-r2-acl.ps1')
$root = Join-Path ([IO.Path]::GetTempPath()) ('eazinvoice-r2-acl-harness-' + [Guid]::NewGuid().ToString('N'))
$evidence = Join-Path $root 'failure-evidence.txt'
$created = $false
$preserve = $false
function Result($name, $ok, $detail, $statusOverride) { [pscustomobject]@{ Check=$name; Result=if($statusOverride){$statusOverride}elseif($ok){'PASS'}else{'FAIL'}; Detail=$detail } }
function Invoke-NodeAcl($mode, $file, $sid) {
  $code = "import { applyR2AuthorizationAcl, verifyR2AuthorizationAcl } from './scripts/phase-3a-recovery-r2-authorization-cli.mjs'; const [m,f,s]=process.argv.slice(1); (m==='apply'?applyR2AuthorizationAcl(f,s):verifyR2AuthorizationAcl(f,s)).then(()=>process.exit(0)).catch(e=>{console.error(e.message);process.exit(1)});"
  $diagnostic = (& node --input-type=module -e $code $mode $file $sid 2>&1 | Out-String)
  $exitCode = $LASTEXITCODE
  if ($exitCode -ne 0) { throw "ACL helper failed: $mode; exitCode=$exitCode; diagnostic=$diagnostic" }
}
try {
  if ($PSVersionTable.PSVersion.Major -ne 5 -or $PSVersionTable.PSVersion.Minor -ne 1) { throw 'PowerShell 5.1 is required' }
  $ids = Get-RestrictedCredentialIdentities
  New-Item -ItemType Directory -Path $root -Force | Out-Null; $created = $true
  $staging = Join-Path $root 'synthetic-staging.json'; $final = Join-Path $root 'synthetic-published.json'
  $results = @()
  '{"synthetic":true,"runtimeAcceptable":false}' | Set-Content -LiteralPath $staging -Encoding UTF8
  Invoke-NodeAcl apply $staging $ids.CurrentUserSid.Value
  Invoke-NodeAcl verify $staging $ids.CurrentUserSid.Value
  $acl = Get-Acl -LiteralPath $staging
  $results += Result 'Current user SID resolved' ($null -ne $ids.CurrentUserSid) $ids.CurrentUserSid.Value
  $results += Result 'SYSTEM SID resolved' ($null -ne $ids.SystemSid) $ids.SystemSid.Value
  $results += Result 'Owner is current user' (($acl.GetOwner([Security.Principal.SecurityIdentifier])).Value -eq $ids.CurrentUserSid.Value) 'SID comparison'
  $results += Result 'Inheritance disabled' $acl.AreAccessRulesProtected ([string]$acl.AreAccessRulesProtected)
  $identities = @($acl.Access | ForEach-Object { $_.IdentityReference.Translate([Security.Principal.SecurityIdentifier]).Value } | Sort-Object -Unique)
  $results += Result 'Allowed identities only' (($identities -contains $ids.CurrentUserSid.Value) -and ($identities -contains $ids.SystemSid.Value) -and $identities.Count -eq 2) ($identities -join ',')
  New-Item -ItemType File -Path $final -Force | Out-Null; Remove-Item -LiteralPath $final -Force
  New-Item -ItemType HardLink -Path $final -Target $staging | Out-Null
  $results += Result 'Hard-link publication' (Test-Path -LiteralPath $final) 'synthetic destination'
  $before = (Get-Content -Raw -LiteralPath $final)
  Remove-Item -LiteralPath $staging -Force
  $results += Result 'Published file survives staging removal' ((Test-Path $final) -and ((Get-Content -Raw -LiteralPath $final) -eq $before)) 'contents preserved'
  $collision = $false; try { New-Item -ItemType HardLink -Path $final -Target $final | Out-Null } catch { $collision = $true }
  $results += Result 'Existing destination cannot be overwritten' $collision 'collision rejected'
  $negative = @()
  $negative += Result 'Negative ACL mutation cases' $false 'Harness does not weaken ACLs automatically; run approved mutations only in a disposable copy.' 'NOT TESTED'
  $results += $negative
  $results | Tee-Object -Variable all | Format-Table -AutoSize
  if ($results.Result -contains 'FAIL') { $all | Out-File -LiteralPath $evidence -Encoding UTF8; exit 1 }
  'PASS: synthetic ACL and hard-link checks completed; negative mutation cases are explicitly NOT TESTED.'
} catch {
  $preserve = $true
  $_ | Out-File -LiteralPath $evidence -Encoding UTF8
  Write-Output "FAILURE_EVIDENCE=$root"
  Write-Error $_
  exit 1
} finally {
  if (-not $preserve -and $created -and (Test-Path -LiteralPath $root)) {
    $resolved = [IO.Path]::GetFullPath($root)
    if ($resolved.StartsWith([IO.Path]::GetFullPath([IO.Path]::GetTempPath()), [StringComparison]::OrdinalIgnoreCase)) { Remove-Item -LiteralPath $resolved -Recurse -Force -ErrorAction SilentlyContinue }
  }
}
