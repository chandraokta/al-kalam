@echo off
REM Al-Kalam · jalankan server lokal lalu buka di browser
cd /d "%~dp0"

start "Al-Kalam server" /min cmd /c "node serve.cjs 8787"
timeout /t 2 >nul
start "" "http://127.0.0.1:8787/"

echo.
echo Al-Kalam berjalan di http://127.0.0.1:8787/
echo Tutup jendela "Al-Kalam server" (di taskbar) untuk mematikan server.
timeout /t 3 >nul
