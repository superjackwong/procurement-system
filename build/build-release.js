/* 打包 Windows 一键安装包
   用法：node build/build-release.js
   产物：
     dist/ProcureSystem-v<ver>-win-x64.zip   解压后双击 安装.cmd 即可完成安装
*/
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const TMP = path.join(ROOT, '.tmp_zip');
const meta = require('./version.json');
const VERSION = meta.version;
const EXE = 'ProcureSystem-v' + VERSION + '-win-x64.exe';

const log = (m) => console.log('  ' + m);

function main() {
  console.log('\n  打包安装包 v' + VERSION + '\n');

  const srcExe = path.join(DIST, EXE);
  if (!fs.existsSync(srcExe)) {
    console.error('  未找到 ' + EXE + '，请先运行 node build/build-exe.js');
    process.exit(1);
  }

  fs.rmSync(TMP, { recursive: true, force: true });
  const pkgDir = path.join(TMP, 'ProcureSystem');
  fs.mkdirSync(pkgDir, { recursive: true });

  fs.copyFileSync(srcExe, path.join(pkgDir, 'ProcureSystem.exe'));
  fs.copyFileSync(path.join(ROOT, "installer", "安装.cmd"), path.join(pkgDir, "安装.cmd"));
  fs.copyFileSync(path.join(ROOT, "installer", "installer.ps1"), path.join(pkgDir, "installer.ps1"));
  fs.copyFileSync(path.join(ROOT, 'installer', '启动服务.bat'), path.join(pkgDir, '启动服务.bat'));
  fs.copyFileSync(path.join(ROOT, 'installer', '安装说明.md'), path.join(pkgDir, '安装说明.md'));
  fs.writeFileSync(path.join(pkgDir, 'version.json'), JSON.stringify({ version: VERSION }, null, 2));
  log('已收集 6 个文件');

  // 用 PowerShell 压缩，避免依赖任何第三方包
  const zipName = 'ProcureSystem-v' + VERSION + '-win-x64.zip';
  const zipPath = path.join(DIST, zipName);
  if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);
  const ps = [
    "$ErrorActionPreference='Stop'",
    'Add-Type -AssemblyName System.IO.Compression.FileSystem',
    "[System.IO.Compression.ZipFile]::CreateFromDirectory('" + pkgDir.replace(/'/g, "''") + "','" + zipPath.replace(/'/g, "''") + "',[System.IO.Compression.CompressionLevel]::Optimal,$true)"
  ].join('; ');
  execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', ps], { stdio: 'inherit' });
  log('已压缩');

  const size = (fs.statSync(zipPath).size / 1024 / 1024).toFixed(1);
  console.log('\n  打包完成：dist\\' + zipName + '（' + size + ' MB）\n');
}

main();
