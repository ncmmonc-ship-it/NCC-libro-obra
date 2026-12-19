@echo off
title Generar LIBRO DE OBRA Portable (.exe) v1.2.0
echo ======================================================
echo   Compilando LIBRO_DE_OBRA_Portable.exe (v1.2.0)
echo ======================================================
echo.
where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js no esta instalado en esta PC.
  echo Descargalo desde https://nodejs.org y vuelve a ejecutar este archivo.
  pause
  exit /b 1
)
call npm install
if errorlevel 1 (
  echo [ERROR] Fallo la instalacion de dependencias.
  pause
  exit /b 1
)
call npm run dist:portable
if errorlevel 1 (
  echo [ERROR] Fallo la generacion del archivo portable .exe.
  pause
  exit /b 1
)
echo.
echo [OK] Ejecutable generado en la carpeta "dist\LIBRO_DE_OBRA_Portable.exe"
start "" "dist"
pause
