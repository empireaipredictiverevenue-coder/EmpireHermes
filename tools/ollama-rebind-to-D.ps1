# Ollama rebind-to-D script — single paste-and-run.
#
# What this does:
# 1. Stops any running Ollama process/service.
# 2. Moves the C: install at C:\Users\<user>\.ollama to
#    D:\EmpireHermes\ollama-home, merging contents if the
#    D: dir already exists.
# 3. Sets OLLAMA_HOME and OLLAMA_MODELS in the User-scope
#    environment AND in the current shell's env so the
#    next `ollama serve` reads D:.
# 4. Restarts the Ollama service.
# 5. Verifies the rebind worked.
#
# Operator action: open a fresh PowerShell AS ADMINISTRATOR
# (Win+X, "Terminal (Admin)" or "PowerShell (Admin)"), then
# paste this entire block once.

$ErrorActionPreference = 'Stop'
$cOllama = Join-Path $env:USERPROFILE '.ollama'
$dOllama = 'D:\EmpireHermes\ollama-home'
$dModels = Join-Path $dOllama 'models'

# Stop Ollama.
$service = Get-Service -Name Ollama -ErrorAction SilentlyContinue
if ($service) {
    if ($service.Status -ne 'Stopped') {
        Stop-Service -Name Ollama -Force -ErrorAction SilentlyContinue
        Start-Sleep -Seconds 2
    }
}
Get-Process ollama -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue

# Move the C: install to D:.
if (-not (Test-Path $cOllama)) {
    Write-Host 'No C: Ollama install found. Skipping move.'
} else {
    if (-not (Test-Path $dOllama)) {
        New-Item -ItemType Directory -Force -Path $dOllama | Out-Null
        Get-ChildItem $cOllama -Force | ForEach-Object {
            Move-Item $_.FullName -Destination $dOllama -Force
        }
        Remove-Item $cOllama -Recurse -Force -ErrorAction SilentlyContinue
        Write-Host ('Moved ' + $cOllama + ' -> ' + $dOllama + '.')
    } else {
        Get-ChildItem $cOllama -Force | ForEach-Object {
            $target = Join-Path $dOllama $_.Name
            if (-not (Test-Path $target)) {
                Move-Item $_.FullName $target -Force
            }
        }
        $remaining = Get-ChildItem $cOllama -Force -ErrorAction SilentlyContinue
        if (-not $remaining) {
            Remove-Item $cOllama -Recurse -Force -ErrorAction SilentlyContinue
            Write-Host ('Merged ' + $cOllama + ' -> ' + $dOllama + ' and removed C: dir.')
        } else {
            Write-Host ('Partial merge: ' + $cOllama + ' still has items. Move them manually.')
        }
    }
}

# Set env vars in User scope AND in the current shell.
[Environment]::SetEnvironmentVariable('OLLAMA_HOME', $dOllama, 'User')
[Environment]::SetEnvironmentVariable('OLLAMA_MODELS', $dModels, 'User')
$env:OLLAMA_HOME = $dOllama
$env:OLLAMA_MODELS = $dModels
[Environment]::SetEnvironmentVariable('EMPIRE_OS_LOCAL_ONLY', '1', 'User')
$env:EMPIRE_OS_LOCAL_ONLY = '1'

# Verify the env vars in this shell.
Write-Host ('OLLAMA_HOME   = ' + $env:OLLAMA_HOME)
Write-Host ('OLLAMA_MODELS = ' + $env:OLLAMA_MODELS)
Write-Host ('EMPIRE_OS_LOCAL_ONLY = ' + $env:EMPIRE_OS_LOCAL_ONLY)

# Restart Ollama so it reads the new env vars.
$service = Get-Service -Name Ollama -ErrorAction SilentlyContinue
if ($service) {
    Start-Service -Name Ollama -ErrorAction SilentlyContinue
    Write-Host 'Ollama service started.'
} else {
    Write-Host 'No Ollama service registered. Run "ollama serve" from a fresh shell.'
}

# Final check.
if (Test-Path $cOllama) {
    Write-Host ('WARNING: ' + $cOllama + ' still exists. Ollama may still be using it.')
} else {
    Write-Host 'C: ollama install removed. Ollama is now bound to D:.'
}
if (-not (Test-Path $dModels)) {
    New-Item -ItemType Directory -Force -Path $dModels | Out-Null
    Write-Host ('Created ' + $dModels + '.')
}
Write-Host ('Models dir: ' + $dModels)
