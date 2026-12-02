[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$identity = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$grant = $identity + ':(OI)(CI)F'
$privateFolder = Join-Path $PSScriptRoot '.local'
New-Item -ItemType Directory -Path $privateFolder -Force | Out-Null
& icacls.exe $privateFolder /inheritance:r /grant:r $grant 'SYSTEM:(OI)(CI)F' /T | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Could not restrict the private lab folder ACL.' }
$envFile = Join-Path $PSScriptRoot '.env'
if (Test-Path $envFile) {
    & icacls.exe $envFile /inheritance:r /grant:r ($identity + ':F') 'SYSTEM:F' | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Could not restrict the lab environment file ACL.' }
}
Write-Output 'Lab credentials and environment files are restricted to this Windows account and SYSTEM.'
