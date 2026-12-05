@echo off
REM Al-Kalam · jalankan server lokal (+ akses dari HP di Wi-Fi yang sama)
cd /d "%~dp0"

start "Al-Kalam server" /min cmd /c "node serve.cjs 8787"
timeout /t 2 >nul
start "" "http://127.0.0.1:8787/"

echo.
echo Al-Kalam berjalan:
echo   komputer ini : http://127.0.0.1:8787/
echo   HP / Wi-Fi   : lihat alamat LAN di jendela "Al-Kalam server"
echo.
echo Jika HP tidak bisa membuka: izinkan Node.js atau port 8787 di Windows Firewall
echo   (jalankan sebagai Administrator):
echo   netsh advfirewall firewall add rule name="Al-Kalam 8787" dir=in action=allow protocol=TCP localport=8787
echo.
timeout /t 6 >nul
