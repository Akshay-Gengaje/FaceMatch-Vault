# 🚀 FaceVault — Docker Setup Guide

This guide will help you get FaceVault running locally using Docker Compose.

---

## ⚙️ Prerequisites

Before starting, ensure you have:

| Requirement | Version | Download |
|------------|---------|----------|
| **Docker** | 20.10+ | https://www.docker.com/products/docker-desktop |
| **Docker Compose** | 1.29+ | Included with Docker Desktop |
| **RAM** | 4GB+ | For ML models in Python backend |
| **Disk Space** | 2GB+ | For Docker images and ML models |

**Check your installation:**
```bash
docker --version
docker compose --version
```

---

## 📋 Step 1: Clone & Configure

```bash
# Clone the repository
git clone <your-repo-url> facevault
cd facevault

# Create environment file from template
cp .env.example .env
```

---

## 🔐 Step 2: Generate Secrets

You need to generate strong JWT secrets:

```bash
# On macOS/Linux
openssl rand -base64 32

# On Windows PowerShell
[Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes((Get-Random -SetSeed $PID | ForEach-Object { [char](Get-Random -Minimum 33 -Maximum 127) } | Measure-Object).Count -join ""))
```

Or use an online generator: https://generate-secret.now.sh/

**Update `.env` file with:**
```bash
JWT_ACCESS_SECRET=<paste-first-secret-here>
JWT_REFRESH_SECRET=<paste-second-secret-here>
```

---

## 🔑 Step 3: Configure OAuth & API Credentials

### Google OAuth Setup

1. Go to https://console.cloud.google.com
2. Create a new project (if needed)
3. Enable Google+ API
4. Create OAuth 2.0 credentials:
   - Application type: **Web application**
   - Authorized redirect URIs: `http://localhost:3001/api/v1/auth/google/callback`
5. Copy Client ID and Client Secret to `.env`:

```bash
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
```

### Cloudflare R2 Setup (Optional - for local dev)

For local development, you can skip R2 and use local file storage. For production:

1. Go to https://dash.cloudflare.com
2. Go to R2 → Create bucket → `facevault-photos`
3. Generate API token (Account → API Tokens)
4. Copy to `.env`:

```bash
R2_ACCOUNT_ID=your-account-id
R2_ACCESS_KEY_ID=your-access-key
R2_SECRET_ACCESS_KEY=your-secret-key
R2_BUCKET_NAME=facevault-photos
R2_PUBLIC_URL=https://photos.yourdomain.com
```

### Twilio Setup (Optional - for SMS OTP)

1. Sign up at https://www.twilio.com
2. Get Account SID and Auth Token from dashboard
3. Get a phone number for SMS
4. Copy to `.env`:

```bash
TWILIO_ACCOUNT_SID=your-account-sid
TWILIO_AUTH_TOKEN=your-auth-token
TWILIO_PHONE_NUMBER=+1234567890
```

---

## 🐳 Step 4: Start Services

### Option A: Start All Services (Full Stack)

```bash
# Start backend, python-backend, postgres, redis
docker compose --profile full up -d

# View logs
docker compose logs -f
```

### Option B: Start Backend Only

```bash
# Backend + database + redis (no Python AI backend)
docker compose --profile backend-only up -d
```

### Option C: Start Python Backend Only

```bash
# Just the AI/ML service
docker compose --profile python-backend-only up -d
```

### Option D: Individual Services

```bash
# Start specific service
docker compose up -d postgres
docker compose up -d redis
docker compose up -d backend
docker compose up -d python-backend
```

---

## ✅ Step 5: Verify Services

```bash
# Check all containers are running
docker compose ps

# Backend API health check
curl http://localhost:3001/health

# Python backend health check
curl http://localhost:5000/health

# Database is running
docker compose exec postgres psql -U postgres -c "SELECT 1"

# Redis is running
docker compose exec redis redis-cli ping
```

Expected output:
```
✓ Backend: {"status":"ok"} (or similar)
✓ Python Backend: 200 OK
✓ PostgreSQL: 1
✓ Redis: PONG
```

---

## 🗄️ Step 6: Initialize Database

```bash
# Run migrations
docker compose exec backend npm run prisma:migrate

# Seed sample data (optional)
docker compose exec backend npm run prisma:seed
```

---

## 🎯 Step 7: Test the System

### 1. Check Backend API

```bash
# Get health status
curl -X GET http://localhost:3001/health

# List users (should be empty initially)
curl -X GET http://localhost:3001/api/v1/users
```

### 2. Test Face Detection (Python Backend)

```bash
# Using a test image
curl -X POST http://localhost:5000/scan \
  -F "image=@/path/to/test/image.jpg"
```

### 3. Access Databases

```bash
# PostgreSQL
docker compose exec postgres psql -U postgres -d facevault

# In psql, try:
# \dt                    -- List tables
# SELECT * FROM "User";  -- List users
# \q                     -- Quit

# Redis CLI
docker compose exec redis redis-cli
# In redis-cli, try:
# PING                   -- Check connection
# KEYS *                 -- List all keys
# exit                   -- Quit
```

---

## 📊 View Logs

```bash
# All services
docker compose logs -f

# Specific service
docker compose logs -f backend
docker compose logs -f python-backend
docker compose logs -f postgres
docker compose logs -f redis

# Last 100 lines
docker compose logs --tail 100 backend

# Follow new logs only
docker compose logs -f backend
```

---

## 🛑 Stop Services

```bash
# Stop all containers (keep data)
docker compose down

# Stop and remove volumes (DELETE all data)
docker compose down -v

# Stop specific service
docker compose stop backend
```

---

## 🔄 Troubleshooting

### 1. Python Backend Won't Start

**Error**: `ImportError: cannot import name 'KerasMetaModel'`

**Solution**: TensorFlow/Keras version mismatch
```bash
# Rebuild with updated requirements
docker compose build --no-cache python-backend
docker compose up -d python-backend
```

### 2. Database Connection Fails

**Error**: `ERROR: psql: could not translate host name "postgres" to address`

**Solution**: Services aren't on same network
```bash
# Check network
docker network ls

# Recreate with profile
docker compose --profile full down
docker compose --profile full up -d
```

### 3. Out of Memory

**Error**: `cannot allocate memory` or `Killed`

**Solution**: Increase Docker Desktop memory
- Docker Desktop → Preferences → Resources → Memory: Set to 6-8GB
- Restart Docker

### 4. Port Already in Use

**Error**: `bind: address already in use`

**Solution**: Change port in docker-compose.yml
```yaml
ports:
  - '3002:3001'  # Use 3002 instead of 3001
```

### 5. Backend Can't Connect to Python Backend

**Error**: `Connection refused` when backend tries to reach python-backend

**Solution**: Ensure both services are on same network
```bash
# Check services are running
docker compose ps

# Check network connectivity
docker compose exec backend curl http://python-backend:5000/health
```

### 6. Models Taking Too Long

**Info**: First startup downloads ~1.2GB of ML models
- **Wait time**: 2-5 minutes (depends on internet)
- **After**: Subsequent startups use cached models
- **Check**: `docker compose logs -f python-backend` to see progress

---

## 💾 Backup & Restore

### Backup Database

```bash
# Create backup
docker compose exec postgres pg_dump -U postgres -d facevault > backup.sql

# Backup with date
docker compose exec postgres pg_dump -U postgres -d facevault > backup-$(date +%Y%m%d).sql
```

### Restore Database

```bash
# Restore from backup
docker compose exec -T postgres psql -U postgres -d facevault < backup.sql
```

### Backup Uploaded Files

```bash
# If using local storage
docker cp facevault-backend:/app/uploads ./backups/uploads-$(date +%Y%m%d)
```

---

## 🌐 Access Services

| Service | URL | Purpose |
|---------|-----|---------|
| Backend API | http://localhost:3001/api/v1 | REST API |
| API Docs | http://localhost:3001/api/v1/docs | Swagger/OpenAPI |
| Python Backend | http://localhost:5000 | AI/ML endpoints |
| Python Docs | http://localhost:5000/docs | FastAPI docs |
| PostgreSQL | localhost:5432 | Database (use psql client) |
| Redis | localhost:6379 | Cache (use redis-cli) |

---

## 📱 Mobile App Setup

The mobile app is Expo-based and can connect to your local backend:

```bash
cd mobile
npm install
npm start

# Scan QR code with Expo Go app (iOS/Android)
# Or press 'i' for iOS simulator, 'a' for Android emulator

# In app, update API endpoint to your machine's IP:
# http://YOUR_LOCAL_IP:3001/api/v1
```

---

## 🚀 Development Workflow

### Hot Reload for Backend

The docker-compose mounts source code, enabling hot reload:

```bash
# Change is in watched: ./backend/src is mounted as volume
# Restart automatically (nest --watch is enabled in Dockerfile)
docker compose logs -f backend
```

### Hot Reload for Python Backend

```bash
# Changes to /python-backend/backend/*.py reload automatically
# fastapi runs with --reload
docker compose logs -f python-backend
```

### Database Migrations

```bash
# After updating schema.prisma
docker compose exec backend npm run prisma:migrate dev --name add_new_field

# View changes
docker compose exec backend npm run prisma:studio
```

---

## 📝 Environment Variables Reference

| Variable | Default | Purpose |
|----------|---------|---------|
| `NODE_ENV` | development | Environment mode |
| `PORT` | 3001 | Backend port |
| `DATABASE_URL` | postgres://... | PostgreSQL connection |
| `REDIS_HOST` | redis | Redis hostname |
| `JWT_ACCESS_SECRET` | - | **REQUIRED** JWT signing key |
| `JWT_REFRESH_SECRET` | - | **REQUIRED** Refresh token key |
| `GOOGLE_CLIENT_ID` | - | OAuth credentials |
| `GOOGLE_CLIENT_SECRET` | - | OAuth credentials |
| `TWILIO_*` | - | Optional SMS provider |
| `R2_*` | - | Cloudflare storage (optional) |

---

## 🎓 Docker Compose Profiles

The setup uses Docker Compose profiles for flexible service selection:

```bash
# Full stack (all services)
docker compose --profile full up

# Backend only (no Python AI)
docker compose --profile backend-only up

# Python backend only (no NestJS)
docker compose --profile python-backend-only up

# Specific services
docker compose up postgres redis  # Start only these
```

---

## 📚 Additional Resources

- **Docker Docs**: https://docs.docker.com/
- **Docker Compose**: https://docs.docker.com/compose/
- **NestJS Docker**: https://docs.nestjs.com/deployment/docker
- **FastAPI Docker**: https://fastapi.tiangolo.com/deployment/docker/
- **PostgreSQL Docker**: https://hub.docker.com/_/postgres
- **Redis Docker**: https://hub.docker.com/_/redis

---

## ❓ Common Commands

```bash
# View container status
docker compose ps

# View logs with specific filter
docker compose logs --tail 50 -f backend

# Execute command in container
docker compose exec backend npm run prisma:studio

# Scale services (run multiple instances)
docker compose up --scale backend=3

# Rebuild specific service
docker compose build --no-cache backend

# Remove stopped containers
docker compose rm

# Prune unused resources
docker system prune -a

# Check resource usage
docker stats
```

---

## 🎯 Next Steps

1. ✅ Verify all services are running
2. ✅ Test API endpoints
3. ✅ Set up mobile app connection
4. ✅ Upload test images
5. ✅ Run face detection pipeline
6. ✅ Deploy to staging/production

---

**Last Updated**: May 2026  
**Version**: 1.0.0
