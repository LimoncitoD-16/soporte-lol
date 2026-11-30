@echo off
rem Soporte LoL - Instalador (no necesita permisos de administrador)
set "SL_SRC=%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "iex (((Get-Content -LiteralPath '%~f0' -Raw -Encoding UTF8) -split ('#PS'+'#'))[1])"
exit /b
#PS#
$ErrorActionPreference = 'Stop'
$ws = New-Object -ComObject WScript.Shell
try {
  $src = $env:SL_SRC
  $exe = Join-Path $src 'SoporteLoL.exe'
  if (-not (Test-Path -LiteralPath $exe)) { $ws.Popup("No encuentro SoporteLoL.exe junto a este archivo.`nAsegúrate de abrir 'Instalar' desde la carpeta completa de Soporte LoL.", 0, 'Soporte LoL', 16) | Out-Null; exit 1 }
  $dest = Join-Path $env:LOCALAPPDATA 'Programs\Soporte LoL'
  New-Item -ItemType Directory -Force -Path $dest | Out-Null
  $target = Join-Path $dest 'SoporteLoL.exe'
  # copia (reintenta por si la versión anterior se está cerrando)
  for ($i = 0; $i -lt 5; $i++) { try { Copy-Item -LiteralPath $exe -Destination $target -Force; break } catch { Start-Sleep -Seconds 1; if ($i -eq 4) { throw } } }
  foreach ($f in 'Desinstalar.bat', 'Crear acceso directo.bat', 'LEEME.txt') { $p = Join-Path $src $f; if (Test-Path -LiteralPath $p) { Copy-Item -LiteralPath $p -Destination $dest -Force } }
  function New-Lnk($path, $tgt, $desc) { $l = $ws.CreateShortcut($path); $l.TargetPath = $tgt; $l.WorkingDirectory = $dest; $l.IconLocation = "$target,0"; $l.Description = $desc; $l.Save() }
  $desktop = [Environment]::GetFolderPath('Desktop')
  New-Lnk (Join-Path $desktop 'Soporte LoL.lnk') $target 'Soporte LoL'
  $menu = Join-Path ([Environment]::GetFolderPath('Programs')) 'Soporte LoL'
  New-Item -ItemType Directory -Force -Path $menu | Out-Null
  New-Lnk (Join-Path $menu 'Soporte LoL.lnk') $target 'Soporte LoL'
  New-Lnk (Join-Path $menu 'Desinstalar Soporte LoL.lnk') (Join-Path $dest 'Desinstalar.bat') 'Desinstalar Soporte LoL'
  # aparece en Configuración > Aplicaciones instaladas
  $ver = ((Get-Item -LiteralPath $target).VersionInfo.ProductVersion) -replace "\.0$", ""
  $k = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\SoporteLoL'
  New-Item -Path $k -Force | Out-Null
  $props = @{ DisplayName = 'Soporte LoL'; DisplayVersion = "$ver"; Publisher = 'César Sánchez'; DisplayIcon = "$target,0"; InstallLocation = $dest; UninstallString = "`"$dest\Desinstalar.bat`""; NoModify = 1; NoRepair = 1; EstimatedSize = [int]((Get-Item -LiteralPath $target).Length / 1KB) }
  foreach ($n in $props.Keys) { $t = if ($props[$n] -is [int]) { 'DWord' } else { 'String' }; New-ItemProperty -Path $k -Name $n -Value $props[$n] -PropertyType $t -Force | Out-Null }
  Start-Process -FilePath $target -WorkingDirectory $dest
  $ws.Popup("Soporte LoL $ver quedó instalado.`n`n- Acceso directo en tu Escritorio y en el menú Inicio.`n- Para quitarlo usa 'Desinstalar' (o Configuración > Aplicaciones).`n`nLa primera vez tarda unos segundos en abrir.", 12, 'Soporte LoL', 64) | Out-Null
} catch {
  $ws.Popup("No se pudo instalar:`n$($_.Exception.Message)", 0, 'Soporte LoL', 16) | Out-Null
}
