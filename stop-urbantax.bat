@echo off
REM ============================================================
REM  Urban Tax WebGIS - stop all services
REM  Closes the service windows started by start-urbantax.bat.
REM  (Leaves the PostgreSQL Windows service running.)
REM ============================================================

echo Stopping Urban Tax WebGIS service windows...

taskkill /FI "WINDOWTITLE eq UrbanTax - PostgREST 3005*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq UrbanTax - Tax API 4500*"  /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq UrbanTax - GeoServer 8595*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq UrbanTax - Frontend 5173*"  /T /F >nul 2>&1

echo.
echo Stopped. (PostgreSQL service left running - stop it from Services if you want it off.)
timeout /t 3 >nul
