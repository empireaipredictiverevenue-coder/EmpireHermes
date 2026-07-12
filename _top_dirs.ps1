$ErrorActionPreference = 'SilentlyContinue'
$targets = @(
    'C:\Users\thepr\AppData\Local\Temp',
    'C:\Users\thepr\AppData\Local\pip\cache',
    'C:\Users\thepr\AppData\Roaming\pip\cache',
    'C:\Users\thepr\AppData\Local\uv\cache',
    'C:\Users\thepr\AppData\Local\hermes',
    'C:\Users\thepr\AppData\Local\CrashDumps',
    'C:\Windows\Temp'
)
foreach ($t in $targets) {
    if (Test-Path $t) {
        $bytes = (Get-ChildItem $t -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum
        [PSCustomObject]@{Path=$t; GB=[math]::Round($bytes/1GB,2); MB=[math]::Round($bytes/1MB,0)}
    }
}
