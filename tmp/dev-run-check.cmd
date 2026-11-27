@echo off
REM Detached end-to-end check of the documented dev command.
REM   pnpm dev:web  ->  http://localhost:<WEB_PORT>
REM Overridden to 3100 here only so it can run while another project holds :3000.
cd /d "G:\Personal project\daily-sadaqah-fullstack\daily-sadaqah"
set WEB_PORT=3100
start /b cmd /c "pnpm dev:web > tmp\dev3100.log 2>&1"
powershell -NoProfile -Command "Start-Sleep -Seconds 35"
node tmp\dev-check.mjs http://127.0.0.1:3100 > tmp\dev-smoke.txt 2>&1
echo. >> tmp\dev-smoke.txt
echo check-exit=%errorlevel% >> tmp\dev-smoke.txt
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { $_.CommandLine -like '*daily-sadaqah*' -and $_.CommandLine -like '*3100*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force; 'stopped ' + $_.ProcessId }"
echo DONE >> tmp\dev-smoke.txt
