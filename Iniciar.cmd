@echo off
setlocal
cd /d "%~dp0"
if not exist node_modules\.bin\vite.cmd (
  call npm.cmd ci
  if errorlevel 1 goto falha
)
if not exist apps\dashboard\dist\index.html (
  call npm.cmd run build
  if errorlevel 1 goto falha
)
echo Abra no navegador o endereco exibido abaixo. Para encerrar pressione Ctrl+C.
node apps/api/server.ts
if not errorlevel 1 exit /b 0
:falha
echo Nao foi possivel iniciar. Confira o Node.js e se o Companion ja esta aberto.
pause
exit /b 1
