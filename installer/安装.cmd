@echo off
setlocal
cd /d "%~dp0"

rem 采购录入管理系统 · Windows 一键安装入口
rem 实际逻辑在 installer.ps1（PowerShell 处理中文更可靠）

if not exist "%~dp0installer.ps1" (
  echo.
  echo   安装包不完整：未找到 installer.ps1
  echo   请从 Release 页面下载完整压缩包后解压再运行。
  echo.
  pause
  exit /b 1
)

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0installer.ps1"
if errorlevel 1 (
  echo.
  echo   安装程序异常退出，请尝试右键 installer.ps1 选择「使用 PowerShell 运行」。
  pause
)
