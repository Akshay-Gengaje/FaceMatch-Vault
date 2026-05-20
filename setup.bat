@echo off
REM ═══════════════════════════════════════════════════════════════════
REM FaceVault Docker Quick Start Setup Script (Windows)
REM ═══════════════════════════════════════════════════════════════════
REM This script automates the initial setup of FaceVault with Docker
REM ═══════════════════════════════════════════════════════════════════

setlocal enabledelayedexpansion

REM Color codes (ANSI escape codes)
set "GREEN=[32m"
set "RED=[31m"
set "YELLOW=[33m"
set "BLUE=[34m"
set "NC=[0m"

REM ═══════════════════════════════════════════════════════════════════
REM Functions
REM ═══════════════════════════════════════════════════════════════════

echo.
echo %BLUE%════════════════════════════════════════════════════════════%NC%
echo %BLUE%Welcome to FaceVault Docker Setup%NC%
echo %BLUE%════════════════════════════════════════════════════════════%NC%
echo.

REM Check Docker installation
echo %BLUE%Checking Prerequisites...%NC%
docker --version >nul 2>&1
if errorlevel 1 (
    echo %RED%[X] Docker not found%NC%
    echo Please install Docker Desktop from https://www.docker.com/products/docker-desktop
    pause
    exit /b 1
)
echo %GREEN%[OK]%NC% Docker installed
for /f "tokens=*" %%i in ('docker --version') do set "DOCKER_VERSION=%%i"
echo !DOCKER_VERSION!

REM Check Docker Compose
docker compose version >nul 2>&1
if errorlevel 1 (
    echo %RED%[X] Docker Compose not found%NC%
    pause
    exit /b 1
)
echo %GREEN%[OK]%NC% Docker Compose installed
for /f "tokens=*" %%i in ('docker compose version') do set "COMPOSE_VERSION=%%i"
echo !COMPOSE_VERSION!

REM Check Docker daemon
docker ps >nul 2>&1
if errorlevel 1 (
    echo %RED%[X] Docker daemon is not running%NC%
    echo Please start Docker Desktop
    pause
    exit /b 1
)
echo %GREEN%[OK]%NC% Docker daemon is running
echo.

REM ═══════════════════════════════════════════════════════════════════
REM Setup .env file
REM ═══════════════════════════════════════════════════════════════════

echo %BLUE%Setting Up Environment Variables...%NC%
if exist ".env" (
    echo %YELLOW%[!]%NC% .env file already exists
    set /p overwrite="Do you want to overwrite it? (y/n): "
    if /i not "!overwrite!"=="y" (
        echo Skipping .env setup
        goto :build_images
    )
)

copy .env.example .env >nul
echo %GREEN%[OK]%NC% Created .env file from template
echo %YELLOW%[!]%NC% Edit .env file to add:
echo     - GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET (optional)
echo     - R2_* credentials for Cloudflare storage (optional)
echo     - TWILIO_* credentials for SMS OTP (optional)
echo.

REM ═══════════════════════════════════════════════════════════════════
REM Build images
REM ═══════════════════════════════════════════════════════════════════

:build_images
set /p build="Build Docker images? (y/n): "
if /i not "!build!"=="y" (
    echo Skipping image build
    goto :start_services
)

echo %BLUE%Building Docker Images...%NC%
echo.
echo Building backend image...
docker compose build backend
if errorlevel 1 (
    echo %RED%[X] Failed to build backend image%NC%
    pause
    exit /b 1
)
echo %GREEN%[OK]%NC% Backend built
echo.

echo Building python-backend image...
docker compose build python-backend
if errorlevel 1 (
    echo %RED%[X] Failed to build python-backend image%NC%
    pause
    exit /b 1
)
echo %GREEN%[OK]%NC% Python backend built
echo.

REM ═══════════════════════════════════════════════════════════════════
REM Start services
REM ═══════════════════════════════════════════════════════════════════

:start_services
set /p start="Start all services? (y/n): "
if /i not "!start!"=="y" (
    echo Skipping service startup
    goto :show_summary
)

echo %BLUE%Starting Services...%NC%
echo Starting services with full profile...
docker compose --profile full up -d

if errorlevel 1 (
    echo %RED%[X] Failed to start services%NC%
    pause
    exit /b 1
)

echo %GREEN%[OK]%NC% Services started in background
echo.
echo %BLUE%Waiting for services to be healthy...%NC%
echo This may take 2-3 minutes on first run (downloading ML models)
echo.

setlocal enabledelayedexpansion
set "wait_time=0"
:wait_postgres
if !wait_time! geq 60 (
    echo %RED%[X] PostgreSQL failed to start%NC%
    docker compose logs postgres
    pause
    exit /b 1
)
docker compose exec postgres pg_isready -U postgres >nul 2>&1
if errorlevel 1 (
    set /a wait_time=!wait_time!+1
    timeout /t 1 /nobreak >nul
    goto :wait_postgres
)
echo %GREEN%[OK]%NC% PostgreSQL is ready

set "wait_time=0"
:wait_redis
if !wait_time! geq 60 (
    echo %RED%[X] Redis failed to start%NC%
    pause
    exit /b 1
)
docker compose exec redis redis-cli ping 2>nul | find "PONG" >nul
if errorlevel 1 (
    set /a wait_time=!wait_time!+1
    timeout /t 1 /nobreak >nul
    goto :wait_redis
)
echo %GREEN%[OK]%NC% Redis is ready

set "wait_time=0"
:wait_backend
if !wait_time! geq 120 (
    echo %YELLOW%[!]%NC% Backend taking longer than expected (ML models downloading)
    goto :test_services
)
curl -s http://localhost:3001/health >nul 2>&1
if errorlevel 1 (
    set /a wait_time=!wait_time!+1
    timeout /t 1 /nobreak >nul
    goto :wait_backend
)
echo %GREEN%[OK]%NC% Backend API is ready

REM ═══════════════════════════════════════════════════════════════════
REM Test services
REM ═══════════════════════════════════════════════════════════════════

:test_services
echo.
echo %BLUE%Testing Services...%NC%

curl -s http://localhost:3001/health >nul 2>&1
if errorlevel 1 (
    echo %YELLOW%[!]%NC% Backend API not responding yet
) else (
    echo %GREEN%[OK]%NC% Backend API is responding
)

docker compose exec postgres pg_isready -U postgres >nul 2>&1
if errorlevel 1 (
    echo %RED%[X] PostgreSQL is not responding%NC%
) else (
    echo %GREEN%[OK]%NC% PostgreSQL is responding
)

docker compose exec redis redis-cli ping 2>nul | find "PONG" >nul
if errorlevel 1 (
    echo %RED%[X] Redis is not responding%NC%
) else (
    echo %GREEN%[OK]%NC% Redis is responding
)

set /p migrations="Run migrations and seed data? (y/n): "
if /i "!migrations!"=="y" (
    echo %BLUE%Initializing Database...%NC%
    docker compose exec backend npm run prisma:migrate deploy
    if errorlevel 0 (
        echo %GREEN%[OK]%NC% Migrations completed
        
        set /p seed="Seed sample data? (y/n): "
        if /i "!seed!"=="y" (
            docker compose exec backend npm run prisma:seed
            echo %GREEN%[OK]%NC% Database seeded
        )
    )
)

REM ═══════════════════════════════════════════════════════════════════
REM Show summary
REM ═══════════════════════════════════════════════════════════════════

:show_summary
echo.
echo %BLUE%════════════════════════════════════════════════════════════%NC%
echo %BLUE%Setup Complete! (Emoji would be here) %NC%
echo %BLUE%════════════════════════════════════════════════════════════%NC%
echo.
echo %BLUE%Service Endpoints:%NC%
echo   Backend API:    %GREEN%http://localhost:3001/api/v1%NC%
echo   API Docs:       %GREEN%http://localhost:3001/api/v1/docs%NC%
echo   Python Backend: %GREEN%http://localhost:5000%NC%
echo   PostgreSQL:     %GREEN%localhost:5432%NC%
echo   Redis:          %GREEN%localhost:6379%NC%
echo.
echo %BLUE%Useful Commands:%NC%
echo   View logs:              %GREEN%docker compose logs -f%NC%
echo   Stop services:          %GREEN%docker compose down%NC%
echo   Access database:        %GREEN%docker compose exec postgres psql -U postgres -d facevault%NC%
echo   Redis CLI:              %GREEN%docker compose exec redis redis-cli%NC%
echo.
echo %BLUE%Next Steps:%NC%
echo   1. Update .env with your API credentials
echo   2. Test API endpoints: %GREEN%curl http://localhost:3001/health%NC%
echo   3. Read DOCKER_SETUP.md for detailed guidance
echo.

echo %GREEN%[OK]%NC% Setup script completed successfully!
echo.

pause
