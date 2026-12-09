[CmdletBinding()]
param([switch]$CodexStopped)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$runner = Join-Path $PSScriptRoot 'ai_collaboration.py'
Push-Location -LiteralPath $projectRoot
try {
    if (-not (Test-Path -LiteralPath '.ai-work/handoff.md' -PathType Leaf)) {
        throw 'No handoff checkpoint. Create .ai-work/handoff.md using collaboration/handoff-template.md first.'
    }
    if ($CodexStopped -and (Test-Path -LiteralPath '.ai-work/writer.lock')) {
        $lock = Get-Content -LiteralPath '.ai-work/writer.lock' -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($lock.owner -ne 'codex') { throw 'Only a stopped Codex lock can be released here.' }
        & python $runner release --token $lock.token
        if ($LASTEXITCODE -ne 0) { throw 'Cannot release the old lock. Check for an active review.' }
    }
    & python $runner session --owner claude --handoff
    $result = $LASTEXITCODE
} finally {
    Pop-Location
}
exit $result
