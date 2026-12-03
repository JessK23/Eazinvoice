. (Join-Path $PSScriptRoot '..\scripts\session-acceptance-safety.ps1')
$id = 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789'
$json = @{ Id = $id; Name = '/owned'; Config = @{ Labels = @{ 'eazinvoice.phase1.owner' = 'session-http-acceptance' } } } | ConvertTo-Json -Depth 5
$passed = 0
function Expect-Fail([scriptblock]$Action) { try { & $Action; throw 'Expected failure did not occur.' } catch { if ($_.Exception.Message -notmatch 'verification|invalid|no data') { throw } } }
ConvertTo-VerifiedOwnedContainer $json $id 'owned' 'session-http-acceptance' | Out-Null; $passed++
foreach ($case in @(
  @{ id = 'wrong'; name = 'owned'; owner = 'session-http-acceptance' },
  @{ id = $id; name = 'other'; owner = 'session-http-acceptance' },
  @{ id = $id; name = 'owned'; owner = '' },
  @{ id = $id; name = 'owned'; owner = 'other' }
)) { Expect-Fail { ConvertTo-VerifiedOwnedContainer $json $case.id $case.name $case.owner | Out-Null }; $passed++ }
Expect-Fail { ConvertTo-VerifiedOwnedContainer '' $id 'owned' 'session-http-acceptance' | Out-Null }; $passed++
Write-Output "DOCKER_OWNERSHIP_NEGATIVE_PASS: cases=$passed"
