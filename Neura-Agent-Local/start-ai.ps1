$secret = Read-Host 'API key (hidden)' -AsSecureString
if ($secret.Length -eq 0) { exit 1 }
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
try { $env:NEURA_API_KEY = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr); $secret.Dispose() }
try {
    $python = (Get-Command python -ErrorAction Stop).Source
    $server = Start-Process -FilePath $python -ArgumentList 'server.py' -WorkingDirectory $PSScriptRoot -NoNewWindow -PassThru
    Start-Sleep -Milliseconds 1000
    if ($server.HasExited) { throw 'Neura server startup failed.' }
    Start-Process 'http://127.0.0.1:8765'
    Write-Host 'Neura is running. Close this window to stop.'
    Wait-Process -Id $server.Id
}
finally { Remove-Item Env:NEURA_API_KEY -ErrorAction SilentlyContinue }
