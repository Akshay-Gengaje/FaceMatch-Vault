@echo off
REM ╔═══════════════════════════════════════════════════════════╗
REM ║  FaceVault Python Backend — Installation Script (Windows) ║
REM ║  Automated setup: Python env, dependencies, data dirs    ║
REM ╚═══════════════════════════════════════════════════════════╝

setlocal enabledelayedexpansion

cd /d "%~dp0"
set ROOT=%cd%

color 0A
cls

echo.
echo ╔═══════════════════════════════════════════════════════════╗
echo ║  FaceVault Python Backend Installation                   ║
echo ╚═══════════════════════════════════════════════════════════╝
echo.

REM Check Python is installed
echo [*] Checking System Requirements...
python --version >nul 2>&1
if errorlevel 1 (
    echo [X] Python 3 is not installed
    echo     Install Python 3.9+ from https://www.python.org/downloads/
    pause
    exit /b 1
)

for /f "tokens=2" %%i in ('python --version 2^>^&1') do set PYTHON_VERSION=%%i
echo [OK] Python %PYTHON_VERSION% found

pip --version >nul 2>&1
if errorlevel 1 (
    echo [X] pip is not installed
    pause
    exit /b 1
)
echo [OK] pip is available

REM Create or activate virtual environment
echo.
echo [*] Setting up Virtual Environment...
if not exist "backend\.venv" (
    echo     Creating virtual environment...
    python -m venv backend\.venv
    echo [OK] Virtual environment created
) else (
    echo [OK] Virtual environment already exists
)

REM Activate virtual environment
echo     Activating virtual environment...
call backend\.venv\Scripts\activate.bat
echo [OK] Virtual environment activated

REM Upgrade pip
echo.
echo [*] Updating pip, setuptools, and wheel...
python -m pip install --upgrade pip setuptools wheel
echo [OK] pip, setuptools, and wheel updated

REM Install dependencies
echo.
echo [*] Installing Python Dependencies...
echo     This may take 5-10 minutes (TensorFlow installation is large^)...
if not exist "requirements.txt" (
    echo [X] requirements.txt not found
    pause
    exit /b 1
)

pip install -r requirements.txt
if errorlevel 1 (
    echo [X] Failed to install dependencies
    pause
    exit /b 1
)
echo [OK] All dependencies installed

REM Create required directories
echo.
echo [*] Creating Required Directories...
if not exist "data\faces" mkdir data\faces
if not exist "images" mkdir images
echo [OK] Created data\ and images\ directories

REM Initialize embeddings files if they don't exist
if not exist "data\embeddings.json" (
    echo []. > data\embeddings.json
    echo [OK] Created data\embeddings.json
)

if not exist "data\face_map.json" (
    echo {}. > data\face_map.json
    type nul > data\face_map.json
    echo [OK] Created data\face_map.json
)

REM Summary
echo.
echo ╔═══════════════════════════════════════════════════════════╗
echo ║  Installation Complete!                                  ║
echo ╚═══════════════════════════════════════════════════════════╝
echo.
echo FaceVault Python Backend is ready to use.
echo.
echo Next steps:
echo   1. Start the backend:
echo      - Open PowerShell in this directory
echo      - Run: backend\.venv\Scripts\activate.ps1
echo      - Then: python -m uvicorn backend.main:app --reload
echo.
echo   2. Or use the start script:
echo      - Run: start.sh (requires Git Bash or WSL)
echo.
echo   3. API will be available at:
echo      - http://localhost:8000/docs
echo.

pause
