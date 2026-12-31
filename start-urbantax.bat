@echo off
REM ============================================================
REM  Urban Tax WebGIS - start all services
REM  Each service opens in its own window. Close a window to stop it,
REM  or run stop-urbantax.bat to stop them all.
REM ============================================================

REM --- paths (edit GEOSERVER_HOME to your GeoServer install folder) ---
set "PROJECT=I:\urban-tax-webgis"
set "PGBIN=C:\Program Files\PostgreSQL\18\bin"
set "GEOSERVER_HOME=C:\Program Files\GeoServer"

echo.
echo === Urban Tax WebGIS: starting services ===
echo.

REM --- 1. PostgreSQL (start the Windows service if it is not running) ---
echo [1/5] Ensuring PostgreSQL service is running...
net start postgresql-x64-18 >nul 2>&1
if errorlevel 1 net start postgresql-18 >nul 2>&1
echo      (if neither service name matched, start PostgreSQL manually from Services)

REM --- 2. PostgREST (data API, port 3005) ---
echo [2/5] Starting PostgREST on http://localhost:3005 ...
start "UrbanTax - PostgREST 3005" cmd /k "cd /d "%PROJECT%" && postgrest .\postgrest\postgrest.conf"

REM --- 3. Express tax service (port 4500) ---
echo [3/5] Starting Tax API on http://localhost:4500 ...
start "UrbanTax - Tax API 4500" cmd /k "cd /d "%PROJECT%\backend" && npm run dev"

REM --- 4. GeoServer (port 8595) ---
echo [4/5] Starting GeoServer on http://localhost:8595/geoserver ...
if exist "%GEOSERVER_HOME%\bin\startup.bat" (
    start "UrbanTax - GeoServer 8595" cmd /k "cd /d "%GEOSERVER_HOME%\bin" && set JETTY_PORT=8595 && startup.bat"
) else (
    echo      !! GeoServer not found at "%GEOSERVER_HOME%".
    echo      !! Edit GEOSERVER_HOME at the top of this file, or start GeoServer yourself.
)

REM --- 5. Frontend (Vite dev, port 5173) ---
echo [5/5] Starting Frontend on http://localhost:5173 ...
start "UrbanTax - Frontend 5173" cmd /k "cd /d "%PROJECT%\frontend" && npm run dev"

echo.
echo All services launching in separate windows.
echo Opening the app in your browser shortly...
timeout /t 10 >nul
start "" http://localhost:5173
echo.
echo Done. Log in with admin / admin123
echo (This window can be closed.)
