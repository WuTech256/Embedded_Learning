@echo off
rem Mo khoa hoc kem lab build/chay driver that tren Windows (can Docker Desktop).
rem   start.bat                  mo http://localhost:8000
rem   start.bat test bt03 [DIR]  chay test bai bt03
rem   start.bat shell [DIR]      mo shell trong may ao
setlocal
cd /d "%~dp0"
set IMAGE=ldd-bbb-lab

where docker >nul 2>nul
if errorlevel 1 (
  echo Chua cai Docker Desktop: https://www.docker.com/products/docker-desktop/
  echo Cai xong, mo Docker Desktop roi chay lai start.bat.
  echo Trong luc cho, ban van hoc duoc voi board ao: dang mo index.html ...
  start "" "%~dp0index.html"
  pause
  exit /b 1
)
docker info >nul 2>nul
if errorlevel 1 (
  echo Docker Desktop chua chay. Mo Docker Desktop, doi bieu tuong ca voi chuyen xanh roi chay lai.
  pause
  exit /b 1
)

docker image inspect %IMAGE% >nul 2>nul
if errorlevel 1 (
  echo Lan dau: tao image %IMAGE% ^(Debian 13 + kernel headers + QEMU, tai khoang 400 MB, vai phut^)...
  docker build -t %IMAGE% lab
) else (
  docker build -q -t %IMAGE% lab >nul
)
if errorlevel 1 ( pause & exit /b 1 )

if "%~1"=="" goto server
set D=
if /i "%~1"=="test"  if not "%~3"=="" set D=%~f3
if /i "%~1"=="shell" if not "%~2"=="" set D=%~f2
if defined D (
  if /i "%~1"=="test" ( docker run --rm -it -v "%cd%":/course -v "%D%":/work:ro %IMAGE% bash lab/lab.sh test %2 /work ) else ( docker run --rm -it -v "%cd%":/course -v "%D%":/work:ro %IMAGE% bash lab/lab.sh shell /work )
) else (
  docker run --rm -it -v "%cd%":/course %IMAGE% bash lab/lab.sh %*
)
exit /b %errorlevel%

:server
echo Mo http://localhost:8000/  (Ctrl+C de dung)
start "" cmd /c "timeout /t 5 /nobreak >nul & start http://localhost:8000/"
docker run --rm -it -p 127.0.0.1:8000:8000 -v "%cd%":/course %IMAGE%
