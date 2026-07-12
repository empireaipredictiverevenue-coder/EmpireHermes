$ids = @(13164, 4716, 14140)
foreach ($p in $ids) {
    Write-Host "==== PID $p ===="
    $proc = Get-CimInstance Win32_Process -Filter "ProcessId = $p" -ErrorAction SilentlyContinue
    if ($proc) {
        Write-Host "  Cmd   : $($proc.CommandLine)"
        Write-Host "  PPID  : $($proc.ParentProcessId)"
    }
}

# Get env of PID 13164 - powershell alternative: read process info from WMI
Write-Host ""
Write-Host "==== Trying to get env via Process cmdline + parent shell ===="

# Look at parent processes
$hermes13164 = Get-CimInstance Win32_Process -Filter "ProcessId = 13164" -ErrorAction SilentlyContinue
if ($hermes13164) {
    $parent = Get-CimInstance Win32_Process -Filter "ProcessId = $($hermes13164.ParentProcessId)" -ErrorAction SilentlyContinue
    if ($parent) {
        Write-Host "Parent of 13164 ($($hermes13164.ParentProcessId)): $($parent.CommandLine)"
    }
}
