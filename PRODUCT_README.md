# 📸 FaceVault — AI Face Recognition Photo Platform

A cutting-edge full-stack platform that revolutionizes event photography. Photographers upload event photos, and guests can scan their face to instantly find themselves in any photo — powered by advanced AI face recognition technology.

---

## 🎯 Product Overview

**FaceVault** solves the post-event photo discovery problem:

- **Photographers** upload event photos to a secure platform
- **Guests** use their mobile device to scan their face once
- **AI engine** instantly matches guests against all event photos
- **Seamless experience** — guests find themselves in seconds without browsing hundreds of photos

### Key Use Cases
- 📅 Corporate events & conferences
- 💍 Weddings & receptions
- 🎓 Graduation ceremonies
- 🎉 Birthday parties & celebrations
- 🏆 Sports events & tournaments

---

## 🏗️ Architecture Overview

FaceVault is built with **three core components**:

```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│  📱 MOBILE (Expo React Native)                              │
│  • Guest face scanning                                      │
│  • Real-time face detection UI                              │
│  • Photo gallery viewing                                    │
│                                                             │
│  ↓                                                          │
│                                                             │
│  🔙 BACKEND (NestJS + PostgreSQL + Redis)                   │
│  • User authentication (JWT, Google OAuth, Phone OTP)       │
│  • Event management                                        │
│  • Photo uploads (Cloudflare R2)                            │
│  • Queue job processing (BullMQ)                            │
│  • API orchestration                                        │
│                                                             │
│  ↓                                                          │
│                                                             │
│  🧠 PYTHON BACKEND (FastAPI + DeepFace)                     │
│  • AI face detection & recognition                          │
│  • Face embedding extraction (ArcFace)                      │
│  • Face matching algorithms                                 │
│  • Batch image processing                                   │
│  • ML model management                                      │
│                                                             │
│  ↓                                                          │
│                                                             │
│  🗄️ DATA LAYER                                              │
│  • PostgreSQL (User, Events, Photos, Jobs)                  │
│  • Redis (Caching, Job Queue, Sessions)                     │
│  • Cloudflare R2 (S3-compatible Photo Storage)              │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## 🛠️ Tech Stack

| Component | Technology | Purpose |
|-----------|-----------|---------|
| **Backend** | NestJS 10 + TypeScript | REST API, business logic, user management |
| **Mobile** | Expo 54 + React Native + TypeScript | Guest face scanning app |
| **AI/ML** | FastAPI + DeepFace + TensorFlow | Face detection, recognition, matching |
| **Database** | PostgreSQL 16 | Persistent data (users, events, photos) |
| **Cache/Queue** | Redis 7 + BullMQ | Session caching, async job processing |
| **Storage** | Cloudflare R2 (S3-compatible) | Photo uploads & retrieval |
| **Authentication** | JWT (access + refresh) + Google OAuth + Twilio OTP | Multi-factor auth support |
| **Container** | Docker + Docker Compose | Local development & production deployment |

---

## 🚀 Quick Start — Docker Setup

### Prerequisites
- **Docker** & **Docker Compose** (v1.29+)
- **4GB+ RAM** for ML models in Python backend
- **.env file** with API credentials (see below)

### 1️⃣ Clone & Setup Environment

```bash
# Clone repository
git clone <your-repo> facevault
cd facevault

# Create environment file
cp .env.example .env

# Edit .env with your credentials
# See "Environment Variables" section below
```

### 2️⃣ Start All Services

```bash
# Start all containers in background
docker compose up -d

# View logs
docker compose logs -f

# Stop services
docker compose down
```

### 3️⃣ Verify Services

```bash
# Backend API (health check)
curl http://localhost:3001/health

# Python AI Backend
curl http://localhost:5000/health

# Database is ready on localhost:5432
# Redis is ready on localhost:6379
```

### 4️⃣ Initialize Database

```bash
# Run migrations and seed data
docker compose exec backend npm run prisma:seed
```

---

## 📋 Environment Variables

Create a `.env` file in the root directory:

```bash
# ═══════════════════════════════════════════════════════════
# DATABASE & CACHE
# ═══════════════════════════════════════════════════════════
DATABASE_URL=postgresql://postgres:password@postgres:5432/facevault
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_PASSWORD=

# ═══════════════════════════════════════════════════════════
# AUTHENTICATION
# ═══════════════════════════════════════════════════════════
JWT_ACCESS_SECRET=your-secret-key-here-min-32-chars
JWT_REFRESH_SECRET=your-refresh-secret-key-min-32-chars
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d

# Google OAuth (get from https://console.cloud.google.com)
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_CALLBACK_URL=http://localhost:3001/api/v1/auth/google/callback

# Twilio (optional, for OTP - get from https://www.twilio.com)
TWILIO_ACCOUNT_SID=your-account-sid
TWILIO_AUTH_TOKEN=your-auth-token
TWILIO_PHONE_NUMBER=+1234567890

# ═══════════════════════════════════════════════════════════
# STORAGE (Cloudflare R2)
# ═══════════════════════════════════════════════════════════
# Get from Cloudflare R2 dashboard
R2_ACCOUNT_ID=your-account-id
R2_ACCESS_KEY_ID=your-access-key
R2_SECRET_ACCESS_KEY=your-secret-key
R2_BUCKET_NAME=facevault-photos
R2_PUBLIC_URL=https://photos.example.com

# For local S3-compatible storage (MinIO), use:
# AWS_S3_BUCKET=facevault-local
# AWS_S3_REGION=us-east-1
# AWS_S3_ENDPOINT=http://minio:9000

# ═══════════════════════════════════════════════════════════
# APPLICATION
# ═══════════════════════════════════════════════════════════
NODE_ENV=development
PORT=3001
FRONTEND_URL=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:3001/api/v1
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Python backend URL (for internal communication)
PYTHON_BACKEND_URL=http://python-backend:5000

# ═══════════════════════════════════════════════════════════
# LOGGING & DEBUG
# ═══════════════════════════════════════════════════════════
LOG_LEVEL=debug
DEBUG=true
```

---

## 📦 Services Details

### 🔙 Backend (NestJS)

**Port**: `3001`  
**API Base**: `http://localhost:3001/api/v1`

**Key Modules:**
- `auth/` — JWT, Google OAuth, OTP authentication
- `users/` — User profiles, roles (photographer, guest, company)
- `events/` — Event creation, management
- `uploads/` — Photo upload handler
- `jobs/` — Background job tracking
- `queue/` — BullMQ job processor integration

**Endpoints** (Sample):
```
POST   /api/v1/auth/register          Register new user
POST   /api/v1/auth/login             Login
GET    /api/v1/events                 List events
POST   /api/v1/events                 Create event
POST   /api/v1/uploads/images         Upload photos
GET    /api/v1/jobs/:eventId          Check processing status
```

### 📱 Mobile (Expo React Native)

**Available on**: iOS, Android, Web

**Key Features:**
- Face scanning using device camera
- Real-time face detection UI
- Photo gallery with face-matched results
- Authentication flows

**Run locally**:
```bash
cd mobile
npm install
npm start

# iOS
npm run ios

# Android
npm run android

# Web
npm run web
```

### 🧠 Python Backend (FastAPI + AI)

**Port**: `5000`  
**API Base**: `http://localhost:5000`

**Key Endpoints:**
```
GET    /health                        Health check
POST   /scan                          Detect faces in image
POST   /match                         Find faces matching query
GET    /gallery/:eventId              Get event gallery
POST   /photographer/upload           Upload and process batch
GET    /persons/:eventId              List detected people
POST   /face-search                   Search similar faces
```

**Models Used:**
- **ArcFace** (TensorFlow) — Face embeddings/recognition
- **RetinaFace** — Face detection
- **DeepFace** — Unified face recognition framework

### 🗄️ PostgreSQL Database

**Port**: `5432`  
**Credentials**: `postgres:password` (from `.env`)

**Key Tables:**
- `User` — Photographers, guests, companies
- `Event` — Event metadata
- `Image` — Photos uploaded to events
- `Job` — Processing job tracking
- `RefreshToken` — JWT refresh tokens

### ⚡ Redis Cache & Queue

**Port**: `6379`

**Purpose:**
- Session caching
- BullMQ job queue (image processing)
- Real-time notifications
- Rate limiting

---

## 🐳 Docker Compose Services

| Service | Image | Port | Purpose |
|---------|-------|------|---------|
| `postgres` | postgres:16-alpine | 5432 | Main database |
| `redis` | redis:7-alpine | 6379 | Cache & queue broker |
| `backend` | local build | 3001 | NestJS API |
| `python-backend` | local build | 5000 | AI/ML services |

---

## 🔧 Development Workflow

### Running Services Individually

```bash
# Backend only
cd backend
npm install
npm run start:dev

# Python backend only
cd python-backend
source .venv/bin/activate  # or .venv\Scripts\activate on Windows
python backend/main.py

# Mobile only
cd mobile
npm install
npm start
```

### Database Migrations

```bash
# Run migrations
docker compose exec backend npm run prisma:migrate

# View database UI
docker compose exec backend npm run prisma:studio

# Seed sample data
docker compose exec backend npm run prisma:seed
```

### Debugging

```bash
# View backend logs
docker compose logs -f backend

# View Python backend logs
docker compose logs -f python-backend

# Access PostgreSQL
docker compose exec postgres psql -U postgres -d facevault

# Access Redis CLI
docker compose exec redis redis-cli
```

---

## 🔐 Authentication Flows

### 1. Email/Password (Photographer)

```
Photographer → Register email/password
            → Backend validates & hashes
            → Creates User record
            → Returns JWT access token
```

### 2. Google OAuth (Guest)

```
Guest → Click "Sign in with Google"
     → Google redirects to http://localhost:3001/api/v1/auth/google/callback
     → Backend creates/updates User
     → Returns JWT tokens
     → Mobile redirects to home
```

### 3. Phone OTP (Guest Alternative)

```
Guest → Enter phone number
     → Backend requests Twilio OTP
     → Guest enters 6-digit code
     → Backend verifies
     → Returns JWT tokens
```

---

## 🎯 User Roles

| Role | Permissions | Actions |
|------|------------|---------|
| **Photographer** | Create events, upload photos | • Create events • Upload batch photos • View processing status |
| **Guest** | Scan face, view results | • Scan face • Browse matched photos • Save/share photos |
| **Company** | Manage photographers, view analytics | • Admin dashboard • Team management • Event oversight |

---

## 🔄 Photo Processing Pipeline

```
Photographer Uploads Photos
         ↓
Backend stores files in R2 (Cloudflare)
         ↓
Creates processing Job (queued in Redis)
         ↓
BullMQ picks up job
         ↓
Sends batch to Python backend
         ↓
Python AI engine:
  • Detects faces in each image
  • Extracts face embeddings (ArcFace)
  • Stores embeddings in database
         ↓
Job marked as COMPLETED
         ↓
Event status → "ready for guests"
         ↓
Guests can scan their face and find photos
```

---

## 🚨 Common Issues & Solutions

### Python backend takes too long to start
- **Cause**: First-time ML model download (ArcFace, RetinaFace)
- **Solution**: Be patient (2-5 min), models are cached after first run

### `docker: command not found`
- **Solution**: Install Docker Desktop from https://www.docker.com/products/docker-desktop

### `Insufficient memory`
- **Cause**: Python ML backend needs 4GB+
- **Solution**: Increase Docker Desktop memory in settings → Resources

### Database connection fails
- **Cause**: PostgreSQL not ready
- **Solution**: Check `docker compose logs postgres`

### Python backend won't start
- **Cause**: TensorFlow version conflict
- **Solution**: Check requirements.txt pins TensorFlow 2.15-2.16

---

## 📊 Performance Considerations

- **Face detection**: ~200-500ms per image
- **Face matching**: ~50ms per reference face
- **Batch processing**: Scales with CPU cores (uses multiprocessing)
- **Database**: Indexed on email, phone, googleId, token for fast lookups
- **Cache**: Redis TTL set to reduce DB load

---

## 🚀 Deployment

### Production Checklist

- [ ] Set strong JWT secrets (min 32 chars)
- [ ] Configure real Cloudflare R2 bucket
- [ ] Set up Google OAuth credentials for production domain
- [ ] Configure Twilio for phone OTP (if needed)
- [ ] Use managed PostgreSQL (AWS RDS, Heroku, etc.)
- [ ] Use managed Redis (AWS ElastiCache, Heroku Redis)
- [ ] Set `NODE_ENV=production`
- [ ] Enable HTTPS (use reverse proxy like Nginx)
- [ ] Set up monitoring/alerting (e.g., Sentry, LogRocket)

### Docker Build for Production

```bash
# Build all services
docker compose build

# Push to registry
docker tag facevault-backend:latest your-registry/backend:v1.0
docker tag facevault-python-backend:latest your-registry/python-backend:v1.0
docker push your-registry/backend:v1.0
docker push your-registry/python-backend:v1.0
```

---

## 📞 Support & Resources

- **Documentation**: See individual service READMEs
- **Databases**: 
  - PostgreSQL Docs: https://www.postgresql.org/docs/
  - Prisma Docs: https://www.prisma.io/docs/
- **NestJS**: https://docs.nestjs.com/
- **FastAPI**: https://fastapi.tiangolo.com/
- **DeepFace**: https://github.com/serengp/deepface
- **React Native/Expo**: https://docs.expo.dev/

---

## 📄 License

MIT — See LICENSE file

---

## 👨‍💻 Contributors

Built with ❤️ by the FaceVault team.

---

**Last Updated**: May 2026  
**Version**: 1.0.0
