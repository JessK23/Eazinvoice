$ExpectedRoot = 'C:\Users\Jess\Documents\eazinvoice'
$ExpectedHead = '276183ef1335572d0b1ed87157dbbf3b1e69509f'
$Manifest = Join-Path $ExpectedRoot 'docs/EAZINVOICE-DEVELOPMENT-BASELINE-STAGING-MANIFEST.json'
if ((Get-Location).Path -ne $ExpectedRoot) { throw 'wrong repository root' }
if ((git rev-parse HEAD) -ne $ExpectedHead) { throw 'unexpected HEAD' }
$spec = Get-Content -Raw -LiteralPath $Manifest | ConvertFrom-Json
foreach ($row in $spec.paths | Where-Object disposition -eq 'INCLUDE') { if ($row.sha256) { $actual=(Get-FileHash -LiteralPath (Join-Path $ExpectedRoot $row.path) -Algorithm SHA256).Hash; if ($actual -ne $row.sha256) { throw "checksum mismatch: $($row.path)" } }; git add --intent-to-add -- $row.path }
throw 'DRY-RUN ONLY: owner approval required before replacing intent-to-add with exact staging commands'
