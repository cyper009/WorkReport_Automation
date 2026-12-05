[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('claude', 'gemini')]
    [string]$Provider,
    [switch]$Check
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$commandName = if ($Provider -eq 'gemini') { 'gemini.cmd' } else { 'claude.exe' }
$command = Get-Command $commandName -ErrorAction Stop
$exitCode = 1
Push-Location -LiteralPath $projectRoot
try {
    foreach ($file in @('AGENTS.md', 'wiki/index.md', 'CLAUDE.md', 'GEMINI.md')) {
        if (-not (Test-Path -LiteralPath $file -PathType Leaf)) {
            throw "Missing project context: $file"
        }
    }
    if ($Check) {
        & $command.Source --version
    } else {
        & python (Join-Path $PSScriptRoot 'ai_collaboration.py') session --owner $Provider
    }
    $exitCode = $LASTEXITCODE
} finally {
    Pop-Location
}
exit $exitCode
