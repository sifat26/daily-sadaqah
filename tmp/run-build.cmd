@echo off
cd /d "%~dp0..\apps\web"
call npx --no-install next build > "..\..\tmp\build.log" 2>&1
echo exit=%ERRORLEVEL% > "..\..\tmp\build-done.txt"
