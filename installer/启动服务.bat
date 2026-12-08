@echo off
chcp 65001 >nul 2>&1
title 采购录入管理系统

set "APP=%~dp0ProcureSystem.exe"
if not exist "%APP%" (
  echo.
  echo   未找到 ProcureSystem.exe，请先运行本目录下的「安装.cmd」。
  echo.
  pause
  exit /b 1
)

echo.
echo   正在启动采购录入管理系统…
echo   服务启动后会自动打开浏览器；关闭此窗口即停止服务。
echo.

REM 3 秒后打开浏览器（等服务就绪）
start "" /b cmd /c "timeout /t 3 >nul & start http://localhost:8888"

"%APP%"
pause
