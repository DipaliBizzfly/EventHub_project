$ErrorActionPreference = 'Stop'

$securePassword = Read-Host 'PostgreSQL password for erp_user (hidden input)' -AsSecureString
$passwordPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
try {
    $dbPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPtr)
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPtr)
}

if ($dbPassword.Contains("`r") -or $dbPassword.Contains("`n")) {
    throw 'The password cannot contain a newline.'
}

$psql = 'C:\Program Files\PostgreSQL\18\bin\psql.exe'
$createdb = 'C:\Program Files\PostgreSQL\18\bin\createdb.exe'
if (-not (Test-Path -LiteralPath $psql)) {
    throw 'PostgreSQL 18 psql.exe was not found.'
}

$env:PGPASSWORD = $dbPassword
try {
    & $psql -X -w -h 127.0.0.1 -p 5432 -U erp_user -d postgres -Atqc 'SELECT 1'
    if ($LASTEXITCODE -ne 0) {
        throw 'Could not authenticate to PostgreSQL as erp_user. No database changes were made.'
    }

    $dbExists = (& $psql -X -w -h 127.0.0.1 -p 5432 -U erp_user -d postgres -Atqc "SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'event_registration')" 2>$null) -eq 't'
    if (-not $dbExists) {
        & $createdb -w -h 127.0.0.1 -p 5432 -U erp_user event_registration
        if ($LASTEXITCODE -ne 0) {
            throw 'Database is absent and erp_user cannot create it. No existing database was modified; an administrator credential is required.'
        }
        Write-Host 'Created database event_registration.'
    } else {
        Write-Host 'Database event_registration already exists.'
    }

    & $psql -X -w -h 127.0.0.1 -p 5432 -U erp_user -d event_registration -Atqc 'SELECT current_database(), current_user'
    if ($LASTEXITCODE -ne 0) {
        throw 'Database connection check failed.'
    }
} finally {
    Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
}

$escapedPassword = $dbPassword.Replace('\', '\\').Replace('"', '\"')
$randomBytes = New-Object byte[] 32
$randomGenerator = [Security.Cryptography.RandomNumberGenerator]::Create()
$randomGenerator.GetBytes($randomBytes)
$jwtSecret = [Convert]::ToBase64String($randomBytes).TrimEnd('=').Replace('+', '-').Replace('/', '_')
$envLines = @(
    'PORT=3001',
    'FRONTEND_URL=http://localhost:5173',
    'DB_HOST=127.0.0.1',
    'DB_PORT=5432',
    'DB_NAME=event_registration',
    'DB_USER=erp_user',
    ('DB_PASSWORD="' + $escapedPassword + '"'),
    ('JWT_SECRET=' + $jwtSecret),
    'JWT_EXPIRES_IN=7d'
)
[IO.File]::WriteAllLines((Join-Path $PSScriptRoot '.env'), $envLines, [Text.UTF8Encoding]::new($false))
$dbPassword = $null
Write-Host 'backend/.env configured. Secret values were not displayed.'
