@echo off
rem Soporte LoL - Crear acceso directo en el Escritorio
set "SL_SRC=%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "iex (((Get-Content -LiteralPath '%~f0' -Raw -Encoding UTF8) -split ('#PS'+'#'))[1])"
exit /b
#PS#
$ws = New-Object -ComObject WScript.Shell
$installed = Join-Path $env:LOCALAPPDATA 'Programs\Soporte LoL\SoporteLoL.exe'
$here = Join-Path $env:SL_SRC 'SoporteLoL.exe'
$target = if (Test-Path -LiteralPath $installed) { $installed } elseif (Test-Path -LiteralPath $here) { $here } else { $null }
if (-not $target) { $ws.Popup("No encuentro Soporte LoL. Primero usa 'Instalar'.", 0, 'Soporte LoL', 16) | Out-Null; exit 1 }
$path = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Soporte LoL.lnk'
$l = $ws.CreateShortcut($path); $l.TargetPath = $target; $l.WorkingDirectory = (Split-Path $target); $l.IconLocation = "$target,0"; $l.Description = 'Soporte LoL'; $l.Save()
$ws.Popup("Listo: acceso directo 'Soporte LoL' creado en tu Escritorio.", 8, 'Soporte LoL', 64) | Out-Null
