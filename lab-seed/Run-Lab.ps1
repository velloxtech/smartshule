[CmdletBinding()]
param(
    [Parameter(Position=0)]
    [ValidateSet('plan','init','seed','verify','start','frontend','backup','restore','test','schema-check')]
    [string]$Command = 'plan',
    [string]$Backup = ''
)
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Install Node.js 24 LTS first.' }
    if ($Command -eq 'test') {
        & node 'tests/run.cjs'
    } elseif ($Command -eq 'schema-check') {
        & node 'build-schema.cjs' '--check'
    } elseif ($Command -eq 'restore') {
        if (-not $Backup) { throw 'Specify -Backup .local/backups/your-lab.dump' }
        & node 'cli.cjs' $Command $Backup
    } else {
        & node 'cli.cjs' $Command
    }
    if ($LASTEXITCODE -ne 0) { throw "SmartShule lab command '$Command' failed. Nothing will be reset automatically." }
} finally {
    Pop-Location
}
