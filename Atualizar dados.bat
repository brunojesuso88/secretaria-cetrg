@echo off
chcp 65001 >nul
node "%~dp0site_secretaria\atualizar\atualizar.js" %*
echo.
pause
