# Windows PowerShell 7: -Setup saves or replaces the key. No switch generates audio.
[CmdletBinding()]
param([switch]$Setup)
$ErrorActionPreference = 'Stop'
if (-not $IsWindows) { throw 'Windows DPAPI is required. Use generate-sfx.cjs with ELEVENLABS_API_KEY on other platforms.' }
$directory = Join-Path $env:LOCALAPPDATA 'Codex/slots'
$file = Join-Path $directory 'elevenlabs.dpapi'

if ($Setup) {
    Add-Type -AssemblyName System.Windows.Forms
    Add-Type -AssemblyName System.Drawing
    $f=[Windows.Forms.Form]::new()
    $f.Text='Slots · ElevenLabs'
    $f.StartPosition='CenterScreen'
    $f.ClientSize=[Drawing.Size]::new(510,165)
    $f.FormBorderStyle='FixedDialog'
    $f.TopMost=$true
    $f.Font=[Drawing.Font]::new('Microsoft YaHei UI',10)
    $l=[Windows.Forms.Label]::new()
    $l.SetBounds(18,16,475,45)
    $l.Text="请粘贴已开启 Sound Effects 权限的完整密钥。`n使用 Windows 当前账户加密保存，供本项目后续生成音效。"
    $t=[Windows.Forms.TextBox]::new()
    $t.UseSystemPasswordChar=$true
    $t.SetBounds(18,68,470,30)
    $b=[Windows.Forms.Button]::new()
    $b.SetBounds(372,112,116,35)
    $b.Text='加密保存'
    $b.Add_Click({if ($t.Text.Trim() -cmatch '^sk_[!-~]+$') {$f.DialogResult='OK'} else {$l.Text="这是 Key ID 或格式不正确。请粘贴 sk_ 开头的完整密钥。`n密钥仅在创建或轮换时显示。";$t.SelectAll();$t.Focus() | Out-Null}})
    $c=[Windows.Forms.Button]::new()
    $c.SetBounds(272,112,90,35)
    $c.Text='取消'
    $c.DialogResult='Cancel'
    $f.Controls.AddRange(@($l,$t,$b,$c))
    $f.AcceptButton=$b
    $f.CancelButton=$c
    $f.Add_Shown({$f.Activate();$t.Focus() | Out-Null})
    try {
        if ($f.ShowDialog() -ne 'OK') {Write-Output 'Cancelled';exit 2}
        $secret = ConvertTo-SecureString $t.Text.Trim() -AsPlainText -Force
        $t.Clear()
        [void][IO.Directory]::CreateDirectory($directory)
        [IO.File]::WriteAllText($file, (ConvertFrom-SecureString $secret))
        Write-Output 'Saved for this Windows user.'
    } finally {
        $f.Dispose()
        if ($secret) { $secret.Dispose() }
    }
    exit 0
}

$previous = $env:ELEVENLABS_API_KEY
try {
    if ([string]::IsNullOrWhiteSpace($previous)) {
        if (-not (Test-Path -LiteralPath $file)) { throw 'Run generate-sfx.ps1 -Setup first.' }
        $secret = ConvertTo-SecureString ([IO.File]::ReadAllText($file))
        $env:ELEVENLABS_API_KEY = [Net.NetworkCredential]::new('', $secret).Password
    }
    node (Join-Path $PSScriptRoot 'generate-sfx.cjs')
    exit $LASTEXITCODE
} finally {
    $env:ELEVENLABS_API_KEY = $previous
    if ($secret) { $secret.Dispose() }
}
