@echo off
rem Soporte LoL - Desinstalador
rem Si se ejecuta desde la carpeta instalada, se copia a TEMP para poder borrar esa carpeta.
if /i "%~dp0"=="%LOCALAPPDATA%\Programs\Soporte LoL\" if /i not "%~1"=="--temp" (
  copy /y "%~f0" "%TEMP%\SoporteLoL-Desinstalar.bat" >nul
  start "" cmd /c ""%TEMP%\SoporteLoL-Desinstalar.bat" --temp"
  exit /b
)
powershell -NoProfile -ExecutionPolicy Bypass -Command "iex (((Get-Content -LiteralPath '%~f0' -Raw -Encoding UTF8) -split ('#PS'+'#'))[1])"
exit /b
#PS#
$ws = New-Object -ComObject WScript.Shell
if ($ws.Popup("¿Quieres desinstalar Soporte LoL de esta computadora?", 0, 'Soporte LoL', 4 + 32) -ne 6) { exit }
$keepData = $ws.Popup("¿Borrar también tus datos (ajustes, notas, historial de partidas)?`n`nSí = borrar todo`nNo = conservarlos por si lo vuelves a instalar", 0, 'Soporte LoL', 4 + 32) -ne 6
# 1) cerrar la app
Get-Process -Name 'Soporte LoL', 'SoporteLoL' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2
# 2) quitar el inicio con Windows
$run = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
$vals = Get-ItemProperty -Path $run -ErrorAction SilentlyContinue
if ($vals) { foreach ($p in $vals.PSObject.Properties) { if ($p.Name -like '*Soporte LoL*' -or "$($p.Value)" -like '*SoporteLoL*') { Remove-ItemProperty -Path $run -Name $p.Name -ErrorAction SilentlyContinue } } }
# 3) accesos directos
Remove-Item -LiteralPath (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Soporte LoL.lnk') -Force -ErrorAction SilentlyContinue
Remove-Item -LiteralPath (Join-Path ([Environment]::GetFolderPath('Programs')) 'Soporte LoL') -Recurse -Force -ErrorAction SilentlyContinue
# 4) programa y archivos preparados
Remove-Item -LiteralPath (Join-Path $env:LOCALAPPDATA 'Programs\Soporte LoL') -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item -LiteralPath (Join-Path $env:LOCALAPPDATA 'SoporteLoL') -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\SoporteLoL' -Recurse -Force -ErrorAction SilentlyContinue
# 5) datos (opcional)
if (-not $keepData) { Remove-Item -LiteralPath (Join-Path $env:APPDATA 'SoporteLoL-Hextech') -Recurse -Force -ErrorAction SilentlyContinue }
$msg = if ($keepData) { "Soporte LoL se desinstaló. Tus datos se conservaron." } else { "Soporte LoL se desinstaló por completo." }
$ws.Popup($msg, 10, 'Soporte LoL', 64) | Out-Null
