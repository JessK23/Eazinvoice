param(
    [Parameter(Mandatory = $true)]
    [string]$InspectionRole,
    [Parameter(Mandatory = $true)]
    [string]$ApprovedInspectionRole,
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^[0-9a-fA-F]{64}$')]
    [string]$ApprovedIdentitySha256,
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^[0-9a-fA-F]{64}$')]
    [string]$ApprovedInventorySha256,
    [Parameter(Mandatory = $true)]
    [string]$PsqlPath,
    [string]$IdentitySql = (Join-Path $PSScriptRoot 'dev-startup-25b-r2a-identity.sql'),
    [string]$InventorySql = (Join-Path $PSScriptRoot 'dev-startup-25b-r2a-inventory.sql')
)

$ErrorActionPreference = 'Stop'

# Source-derived candidates only; none is selected or approved automatically.
# The operator must supply an explicitly approved role through -InspectionRole
# and -ApprovedInspectionRole.

if (-not (Test-Path -LiteralPath $PsqlPath -PathType Leaf) -or
    [IO.Path]::GetExtension($PsqlPath) -ine '.exe') {
    throw 'The explicitly approved psql.exe path is missing or invalid.'
}
$resolvedPsql = (Resolve-Path -LiteralPath $PsqlPath).Path
$commandPsql = (Get-Command -Name $resolvedPsql -CommandType Application -ErrorAction Stop).Source
if ([IO.Path]::GetFullPath($commandPsql) -ine [IO.Path]::GetFullPath($resolvedPsql)) {
    throw 'The resolved psql.exe path does not match the explicitly approved path.'
}
$psqlVersionOutput = & $resolvedPsql '--version' 2>&1
$psqlVersionExitCode = $LASTEXITCODE
function Test-PostgreSql17VersionOutput {
    param([object[]]$Output)

    if ($null -eq $Output -or $Output.Count -ne 1) {
        return $false
    }
    return ([string]$Output[0]) -match '^psql \(PostgreSQL\) 17\.\d+$'
}
if ($psqlVersionExitCode -ne 0 -or -not (Test-PostgreSql17VersionOutput -Output $psqlVersionOutput)) {
    throw 'The explicitly approved psql.exe is not verified as PostgreSQL 17.x.'
}

$ambientPgVariables = @(
    'PGHOST','PGHOSTADDR','PGPORT','PGDATABASE','PGUSER','PGSERVICE','PGSERVICEFILE',
    'PGPASSFILE','PGPASSWORD','PGOPTIONS','PGSSLMODE','PGREQUIRESSL','PGSSLCERT',
    'PGSSLKEY','PGSSLROOTCERT','PGSSLCRL','PGSSLCRLDIR','PGCONNECT_TIMEOUT',
    'PGTARGETSESSIONATTRS','PGLOADBALANCE','PGSYSCONFDIR','PGAPPNAME'
)
foreach ($variable in $ambientPgVariables) {
    if (-not [string]::IsNullOrEmpty([Environment]::GetEnvironmentVariable($variable))) {
        throw "Ambient PostgreSQL configuration variable is forbidden: $variable"
    }
}

if ($InspectionRole -ne $ApprovedInspectionRole) {
    throw 'Inspection role does not match the separately approved role.'
}
if ([string]::IsNullOrWhiteSpace($InspectionRole) -or
    $InspectionRole -match '^<.*>$' -or
    $InspectionRole -notmatch '^eazinvoice_[a-z0-9_]+$') {
    throw 'Inspection role is missing, placeholder or invalid.'
}

$forbiddenRoles = @('postgres', 'eazinvoice_provisioner', 'eazinvoice_dev_acceptance_owner')
if ($forbiddenRoles -contains $InspectionRole) {
    throw 'Inspection role is not an approved non-privileged inventory identity.'
}

$pgHost = '127.0.0.1'
$pgPort = '5432'
$pgDatabase = 'postgres'

if ($pgHost -ne '127.0.0.1' -or $pgPort -ne '5432' -or $pgDatabase -ne 'postgres') {
    throw 'Inventory endpoint is invalid.'
}
if (-not (Test-Path -LiteralPath $IdentitySql -PathType Leaf)) {
    throw "Identity SQL file is missing: $IdentitySql"
}
if (-not (Test-Path -LiteralPath $InventorySql -PathType Leaf)) {
    throw "Inventory SQL file is missing: $InventorySql"
}

$identityHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $IdentitySql).Hash
$inventoryHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $InventorySql).Hash
if ($identityHash -ine $ApprovedIdentitySha256) { throw 'Identity SQL checksum mismatch.' }
if ($inventoryHash -ine $ApprovedInventorySha256) { throw 'Inventory SQL checksum mismatch.' }

$evidenceRoot = Join-Path (Get-Location) 'evidence\dev-startup-25b-r2a-role-inventory'
if (Test-Path -LiteralPath $evidenceRoot) {
    throw "Evidence directory already exists; refusing to reuse or modify it: $evidenceRoot"
}
New-Item -ItemType Directory -Path $evidenceRoot | Out-Null

function Invoke-ReviewedPsql {
    param([string]$SqlPath, [string]$OutputPath)

    $args = @(
        '-X',
        '-v', 'ON_ERROR_STOP=1',
        '--command=SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY',
        '-v', "approved_inventory_role=$InspectionRole",
        "--host=$pgHost",
        "--port=$pgPort",
        "--username=$InspectionRole",
        "--dbname=$pgDatabase",
        "--file=$SqlPath"
    )

    & $resolvedPsql @args 1> $OutputPath 2> ($OutputPath + '.err')
    $exitCode = $LASTEXITCODE
    if ($exitCode -ne 0) {
        throw "Reviewed PostgreSQL operation failed with exit code $exitCode."
    }
}

$identityOutput = Join-Path $evidenceRoot 'identity.out'
$inventoryOutput = Join-Path $evidenceRoot 'inventory.out'

# Identity preflight must succeed before the inventory command is started.
Invoke-ReviewedPsql -SqlPath $IdentitySql -OutputPath $identityOutput
Invoke-ReviewedPsql -SqlPath $InventorySql -OutputPath $inventoryOutput

Write-Output 'ROLE_INVENTORY_READY_FOR_REVIEW'
Write-Output "Evidence directory: $evidenceRoot"
