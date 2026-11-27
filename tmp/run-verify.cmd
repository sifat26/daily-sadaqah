@echo off
cd /d "%~dp0..\apps\web"
echo [typecheck] > "..\..\tmp\verify.log" 2>&1
call npx --no-install tsc --noEmit >> "..\..\tmp\verify.log" 2>&1
echo tsc-exit=%ERRORLEVEL% >> "..\..\tmp\verify.log"
echo [build] >> "..\..\tmp\verify.log"
call npx --no-install next build >> "..\..\tmp\verify.log" 2>&1
echo build-exit=%ERRORLEVEL% >> "..\..\tmp\verify.log"
cd /d "%~dp0.."
echo [smoke] >> "tmp\verify.log"
node tmp\smoke-web.mjs >> "tmp\verify.log" 2>&1
echo smoke-exit=%ERRORLEVEL% >> "tmp\verify.log"
echo DONE >> "tmp\verify.log"
