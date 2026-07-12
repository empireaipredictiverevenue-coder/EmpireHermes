$scopes = @('Process','User','Machine')
$keys = @('HERMES_HOME','HERMES_REAL_HOME','UV_PYTHON','UV_PROJECT_ENVIRONMENT','UV_CACHE_DIR','HERMES_GIT_BASH_PATH')
foreach ($scope in $scopes) {
    Write-Host "==== $scope ===="
    foreach ($k in $keys) {
        $v = [Environment]::GetEnvironmentVariable($k, $scope)
        if ($v) { Write-Host "  $k = $v" }
    }
}
