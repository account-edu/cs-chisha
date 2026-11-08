@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0" || exit /b 1

where npm.cmd >nul 2>&1
if errorlevel 1 goto :missing_node
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)"
if errorlevel 1 goto :missing_node

echo [1/3] Installing dependencies...
call npm.cmd ci
if errorlevel 1 goto :failed

echo [2/3] Building the website...
call npm.cmd run build
if errorlevel 1 goto :failed

echo [3/3] Starting Chisha. Press Ctrl+C to stop the service.
rem The startup URL appears only after the HTTP server starts listening.
powershell.exe -NoLogo -NoProfile -Command ^
    "[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false); $opened = $false;" ^
    "& npm.cmd start | ForEach-Object {" ^
    "    Write-Host $_;" ^
    "    if (-not $opened -and $_ -match 'http://(?<address>[a-zA-Z0-9_.:%%-]+):(?<port>[1-9][0-9]*)$') {" ^
    "        $opened = $true; $address = $Matches.address; $port = [int]$Matches.port;" ^
    "        if ($address -eq '0.0.0.0') { $address = '127.0.0.1' };" ^
    "        if ($address -eq '::') { $address = '::1' };" ^
    "        $url = ([UriBuilder]::new('http', $address, $port)).Uri.AbsoluteUri;" ^
    "        try { Start-Process $url -ErrorAction Stop; Write-Host ('Opened in browser: ' + $url) }" ^
    "        catch { Write-Warning ('Open this address in your browser: ' + $url) }" ^
    "    }" ^
    "}; exit $LASTEXITCODE"
if errorlevel 1 goto :failed

popd
exit /b 0

:missing_node
echo Node.js 22 or newer with npm is required.

:failed
echo.
echo Startup stopped. Review the error above.
pause
popd
exit /b 1
