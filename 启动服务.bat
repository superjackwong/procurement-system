@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在启动采购录入管理系统...
node server\index.js
pause
