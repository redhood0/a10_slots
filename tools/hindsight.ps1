#requires -Version 7.2
# Run from PowerShell on Windows. The bank ID and DPAPI-protected key stay outside Git.
param(
    [Parameter(Mandatory, Position=0)]
    [ValidateSet('Setup', 'Recall', 'Retain')]
    [string] $Action,
    [Parameter(Mandatory, Position=1)]
    [ValidateLength(1, 1000)]
    [string] $Text
)

$ErrorActionPreference = 'Stop'
if (!$IsWindows) { throw 'Windows DPAPI is required for local credential storage.' }
$directory = Join-Path $env:LOCALAPPDATA 'Codex/Hindsight'
$config = Join-Path $directory 'slots.xml'
$endpoint = 'https://api.hindsight.ai/v1/default/banks'
$tag = 'project:slots'
if (!$Text.Trim() -or $Text -match 'hsk_|sk-[a-z0-9_-]{15,}|bearer\s+|-----BEGIN|(?:password|token|api[_-]?key|密码|密钥)\s*[:=：]|[a-z]:[\\/]') {
    throw 'Use a nonempty summary without credentials or local paths.'
}
$Text = $Text.Trim()

if ($Action -eq 'Setup') {
    # Text is the target bank ID. Never accept the API key on the command line.
    $credential = [pscredential]::new($Text, (Read-Host 'Hindsight API key' -AsSecureString))
} else {
    if (!(Test-Path -LiteralPath $config)) { throw 'Run ./tools/hindsight.ps1 Setup <bank-id> first.' }
    $credential = Import-Clixml -LiteralPath $config
}
$bank = [uri]::EscapeDataString($credential.UserName)
$uri = "$endpoint/$bank/memories"
$request = @{
    Authentication = 'Bearer'
    Token = $credential.Password
    MaximumRedirection = 0
    TimeoutSec = 45
    Method = 'Post'
    ContentType = 'application/json; charset=utf-8'
}
if ($Action -eq 'Retain') {
    # Replaying an identical summary targets the same source document.
    $bytes = [Text.Encoding]::UTF8.GetBytes($Text)
    $hash = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($bytes))
    $payload = @{
        async = $false
        items = @(@{
            document_id = "slots-$hash"
            content = $Text
            context = 'slots / 夜上海'
            tags = @($tag)
        })
    }
} else {
    $uri += '/recall'
    $payload = @{
        query = if ($Action -eq 'Setup') { 'slots' } else { $Text }
        budget = 'low'
        max_tokens = 1200
        tags = @($tag)
        tags_match = 'all_strict'
    }
}
try {
    $response = Invoke-RestMethod @request -Uri $uri -Body ($payload | ConvertTo-Json -Depth 5 -Compress)
} catch {
    throw "Hindsight $Action failed (HTTP $([int]$_.Exception.Response.StatusCode))."
}
if ($Action -eq 'Retain') {
    if (!$response.success -or $response.async) { throw 'Hindsight did not confirm synchronous storage.' }
    'Saved to Hindsight.'
} elseif ($null -eq $response.results) {
    throw 'Unexpected recall response.'
} elseif ($Action -eq 'Setup') {
    New-Item -Path $directory -ItemType Directory -Force | Out-Null
    $credential | Export-Clixml -LiteralPath $config
    'Hindsight connected.'
} else {
    $results = @($response.results | Where-Object { $_.tags -ccontains $tag } | Select-Object -ExpandProperty text)
    ConvertTo-Json -InputObject $results
}
