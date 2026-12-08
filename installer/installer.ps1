# 采购录入管理系统 · Windows 一键安装程序
# 用法：右键「使用 PowerShell 运行」，或在 cmd 中执行 installer.ps1
# 也可由「安装.cmd」自动调用（推荐，双击即可）

$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$MetaPath  = Join-Path $ScriptDir 'version.json'
$Version   = '20261208'
if (Test-Path $MetaPath) {
    try { $Version = (Get-Content $MetaPath -Raw -Encoding UTF8 | ConvertFrom-Json).version } catch { }
}

$AppName   = '采购录入管理系统'
$ExeName   = 'ProcureSystem.exe'
$SrcExe    = Join-Path $ScriptDir $ExeName
$DefaultDir = Join-Path $env:LOCALAPPDATA 'ProcureSystem'
$Target    = $DefaultDir
$Desktop   = [Environment]::GetFolderPath('Desktop')
$StartMenu = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'

function Write-Title {
    Clear-Host
    Write-Host ''
    Write-Host '  ==========================================================' -ForegroundColor Cyan
    Write-Host "    $AppName  安装程序" -ForegroundColor White
    Write-Host "    版本 v$Version  ·  Windows 一键部署" -ForegroundColor DarkGray
    Write-Host '  ==========================================================' -ForegroundColor Cyan
    Write-Host ''
}

function Write-Step($n, $text) {
    Write-Host "  [$n] $text" -ForegroundColor Yellow
}

function Write-Ok($text) {
    Write-Host "        $text" -ForegroundColor Green
}

function Write-Warn($text) {
    Write-Host "        $text" -ForegroundColor DarkYellow
}

function Make-Shortcut($folder) {
    if (-not (Test-Path $folder)) { New-Item -ItemType Directory -Path $folder -Force | Out-Null }
    $lnkPath = Join-Path $folder ($AppName + '.lnk')
    $ws = New-Object -ComObject WScript.Shell
    $sc = $ws.CreateShortcut($lnkPath)
    $sc.TargetPath = Join-Path $Target $ExeName
    $sc.WorkingDirectory = $Target
    $sc.Description = "$AppName v$Version"
    $sc.IconLocation = (Join-Path $Target $ExeName) + ',0'
    $sc.Save()
    return $lnkPath
}

function Test-Admin {
    $id = [Security.Principal.WindowsIdentity]::GetCurrent()
    $p = New-Object Security.Principal.WindowsPrincipal($id)
    return $p.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Add-FirewallRule {
    try {
        $existing = Get-NetFirewallRule -DisplayName 'ProcureSystem-8888' -ErrorAction SilentlyContinue
        if ($existing) { Write-Ok '防火墙规则已存在'; return }
        New-NetFirewallRule -DisplayName 'ProcureSystem-8888' -Direction Inbound -Protocol TCP `
            -LocalPort 8888 -Action Allow -Profile Any -ErrorAction Stop | Out-Null
        Write-Ok '已放行 TCP 8888 端口'
    } catch {
        Write-Warn '未获得管理员权限，局域网访问可能被防火墙拦截'
        Write-Warn '可手动执行：netsh advfirewall firewall add rule name=ProcureSystem-8888 dir=in action=allow protocol=TCP localport=8888'
    }
}

function Invoke-Install {
    Write-Host ''
    if (-not (Test-Path $SrcExe)) {
        Write-Host "        安装包不完整：未找到 $ExeName" -ForegroundColor Red
        Write-Host '        请从 Release 页面下载完整压缩包后解压再运行。' -ForegroundColor Red
        Read-Host '        按回车返回菜单'
        return
    }

    Write-Step '1/4' '创建安装目录…'
    if (-not (Test-Path $Target)) { New-Item -ItemType Directory -Path $Target -Force | Out-Null }
    Write-Ok $Target

    Write-Step '2/4' '复制程序文件…'
    $destExe = Join-Path $Target $ExeName
    try {
        Copy-Item $SrcExe $destExe -Force
        $bat = Join-Path $ScriptDir '启动服务.bat'
        if (Test-Path $bat) { Copy-Item $bat (Join-Path $Target '启动服务.bat') -Force }
        Write-Ok '程序文件已就绪'
    } catch {
        Write-Warn "复制失败：$($_.Exception.Message)"
        Write-Warn '目标文件可能正在运行，请先退出程序后重试'
        Read-Host '        按回车返回菜单'
        return
    }

    Write-Step '3/4' '创建快捷方式…'
    try {
        Make-Shortcut $Desktop | Out-Null
        Write-Ok '桌面快捷方式已创建'
    } catch { Write-Warn "桌面快捷方式创建失败：$($_.Exception.Message)" }
    try {
        Make-Shortcut $StartMenu | Out-Null
        Write-Ok '开始菜单快捷方式已创建'
    } catch { Write-Warn "开始菜单快捷方式创建失败：$($_.Exception.Message)" }

    Write-Step '4/4' '配置防火墙…'
    if (Test-Admin) { Add-FirewallRule } else { Write-Warn '当前非管理员，跳过防火墙配置（本机仍可正常使用）' }

    Write-Host ''
    Write-Host '  ==========================================================' -ForegroundColor Green
    Write-Host '     安装完成' -ForegroundColor Green
    Write-Host '  ==========================================================' -ForegroundColor Green
    Write-Host "     程序位置：$destExe"
    Write-Host "     数据文件：$(Join-Path $env:LOCALAPPDATA 'ProcureSystem\procure.db')"
    Write-Host ''
    Write-Host "     启动方式：桌面「$AppName」图标，或运行 $Target\启动服务.bat"
    Write-Host '     访问地址：http://localhost:8888'
    Write-Host '     默认账号：admin / admin'
    Write-Host ''
    $run = Read-Host '     现在启动程序？[Y/n]'
    if ($run -ne 'n' -and $run -ne 'N') {
        Start-Process -FilePath $destExe -WorkingDirectory $Target
        Start-Sleep -Seconds 3
        Start-Process 'http://localhost:8888'
    }
    Read-Host '     按回车返回菜单'
}

function Invoke-Uninstall {
    Write-Host ''
    $destExe = Join-Path $Target $ExeName
    if (-not (Test-Path $destExe)) {
        Write-Host "        在 $Target 未找到 $ExeName，可能尚未安装。" -ForegroundColor DarkYellow
        Read-Host '        按回车返回菜单'
        return
    }
    $confirm = Read-Host '     将删除程序文件与快捷方式（数据库默认保留）。确认卸载？[y/N]'
    if ($confirm -ne 'y' -and $confirm -ne 'Y') { return }

    Write-Step '1/3' '结束正在运行的程序…'
    Get-Process -Name ([IO.Path]::GetFileNameWithoutExtension($ExeName)) -ErrorAction SilentlyContinue |
        Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Milliseconds 600
    Write-Ok '已结束'

    Write-Step '2/3' '删除程序文件与快捷方式…'
    Remove-Item $destExe -Force -ErrorAction SilentlyContinue
    Remove-Item (Join-Path $Target '启动服务.bat') -Force -ErrorAction SilentlyContinue
    Remove-Item (Join-Path $Desktop ($AppName + '.lnk')) -Force -ErrorAction SilentlyContinue
    Remove-Item (Join-Path $StartMenu ($AppName + '.lnk')) -Force -ErrorAction SilentlyContinue
    Write-Ok '已删除'

    Write-Step '3/3' '清理防火墙规则…'
    if (Test-Admin) {
        Remove-NetFirewallRule -DisplayName 'ProcureSystem-8888' -ErrorAction SilentlyContinue
        Write-Ok '已清理'
    } else { Write-Warn '非管理员，跳过' }

    Write-Host ''
    Write-Host "     卸载完成。数据库仍保留在 $(Join-Path $env:LOCALAPPDATA 'ProcureSystem')" -ForegroundColor Green
    $delAll = Read-Host '     是否一并删除数据库？此操作不可恢复 [y/N]'
    if ($delAll -eq 'y' -or $delAll -eq 'Y') {
        Remove-Item (Join-Path $env:LOCALAPPDATA 'ProcureSystem') -Recurse -Force -ErrorAction SilentlyContinue
        Write-Host '     数据目录已删除。' -ForegroundColor Green
    }
    Read-Host '     按回车返回菜单'
}

# ---------- 主循环 ----------
while ($true) {
    Write-Title
    Write-Host "     安装目录：$Target" -ForegroundColor DarkGray
    if (Test-Path (Join-Path $Target $ExeName)) {
        Write-Host '     状态：已安装' -ForegroundColor Green
    }
    Write-Host ''
    Write-Host '     [1] 立即安装（推荐）'
    Write-Host '     [2] 更改安装目录'
    Write-Host '     [3] 仅创建桌面快捷方式（已安装过）'
    Write-Host '     [4] 卸载'
    Write-Host '     [5] 退出'
    Write-Host ''
    $choice = Read-Host '    请选择 [1-5] 后回车'

    switch ($choice) {
        '1' { Invoke-Install }
        '2' {
            Write-Host ''
            $input2 = Read-Host "    请输入安装目录（直接回车使用默认 $DefaultDir）"
            if ([string]::IsNullOrWhiteSpace($input2)) { $Target = $DefaultDir } else { $Target = $input2.Trim('"') }
        }
        '3' {
            if (-not (Test-Path (Join-Path $Target $ExeName))) {
                Write-Host ''
                Write-Host '        目标目录没有找到程序，请先执行 [1] 立即安装。' -ForegroundColor DarkYellow
                Read-Host '        按回车返回菜单'
            } else {
                try {
                    Make-Shortcut $Desktop | Out-Null
                    Write-Host '        桌面快捷方式已创建。' -ForegroundColor Green
                } catch { Write-Host "        创建失败：$($_.Exception.Message)" -ForegroundColor Red }
                Read-Host '        按回车返回菜单'
            }
        }
        '4' { Invoke-Uninstall }
        '5' { return }
        default { }
    }
}
