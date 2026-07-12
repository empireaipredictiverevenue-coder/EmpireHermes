$orphans = Get-Process | Where-Object {
    ($_.ProcessName -match '^(hermes|python)$') -and
    ($_.Id -ne $PID)
} | ForEach-Object {
    $cmd = (Get-CimInstance Win32_Process -Filter "ProcessId = $($_.Id)" -ErrorAction SilentlyContinue).CommandLine
    [PSCustomObject]@{
        Id = $_.Id
        Name = $_.ProcessName
        StartTime = $_.StartTime
        CPU = $_.CPU
        WSMem = [math]::Round($_.WorkingSet64/1MB, 1)
        Cmd = ($cmd -split ' ', 4)[0..2] -join ' '
    }
}
$orphans | Format-Table -AutoSize
Write-Host "count: $($orphans.Count)"
