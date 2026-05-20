# 🏗️ FaceVault Architecture & System Design

## Table of Contents
1. [System Architecture](#system-architecture)
2. [Service Communication](#service-communication)
3. [Data Flow](#data-flow)
4. [Database Schema](#database-schema)
5. [API Endpoints](#api-endpoints)
6. [Queue System](#queue-system)
7. [Authentication Flow](#authentication-flow)
8. [Deployment Considerations](#deployment-considerations)

---

## System Architecture

### High-Level Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          FACEVAULT SYSTEM                               │
└─────────────────────────────────────────────────────────────────────────┘
                                   │
                ┌──────────────────┼──────────────────┐
                │                  │                  │
                ▼                  ▼                  ▼
        ┌──────────────┐   ┌──────────────┐   ┌──────────────┐
        │   MOBILE     │   │   BACKEND    │   │   DATA       │
        │   (Expo)     │   │   (NestJS)   │   │   LAYER      │
        │              │   │              │   │              │
        │ • Face Scan  │   │ • API        │   │ • PostgreSQL │
        │ • Camera UI  │   │ • Auth       │   │ • Redis      │
        │ • Results    │   │ • Jobs       │   │ • R2 Storage │
        │ • Photo View │   │ • Queue      │   └──────────────┘
        └──────────────┘   │ • S3 Upload  │
                │          │              │
                │          └──────────────┘
                │                  │
                │                  ▼
                │          ┌──────────────────┐
                │          │ PYTHON BACKEND   │
                │          │ (FastAPI + AI)   │
                │          │                  │
                │          │ • Face Detection │
                │          │ • Recognition    │
                │          │ • Matching       │
                │          │ • Embeddings     │
                │          └──────────────────┘
                │                  △
                └──────────────────┘
                    (Internal API)
```

### Components

| Component | Technology | Role |
|-----------|-----------|------|
| **Mobile App** | Expo + React Native | Guest-facing interface for face scanning |
| **Backend API** | NestJS + TypeScript | Main business logic, user mgmt, job orchestration |
| **AI/ML Engine** | FastAPI + DeepFace | Face detection, recognition, matching |
| **Database** | PostgreSQL | Persistent data storage |
| **Cache & Queue** | Redis + BullMQ | Session caching, async job processing |
| **Storage** | Cloudflare R2 | Photo uploads and retrieval |

---

## Service Communication

### Inter-Service Communication Map

```
Mobile App (Expo)
  │
  ├─► Backend API (3001)
  │   ├─► PostgreSQL (5432)
  │   ├─► Redis (6379)
  │   ├─► Python Backend (5000)
  │   ├─► Cloudflare R2 (S3-compatible)
  │   └─► Twilio API (SMS OTP)
  │
  └─► Direct connection to Backend only
      (Mobile cannot reach Python/DB directly)

Python Backend (5000)
  ├─ Called by: Backend API
  ├─ Returns: Face detection results, embeddings
  └─ Does NOT access: Database directly
     (Backend handles all data persistence)

Redis (6379)
  ├─ Used by: Backend API, BullMQ
  ├─ Purpose: Sessions, cache, job queue
  └─ Not exposed to: Mobile or external clients

PostgreSQL (5432)
  ├─ Used by: Backend API only
  ├─ Purpose: Persistent data
  └─ Not exposed to: Mobile or external clients
```

### Protocol & Format

```
Mobile ──HTTP/HTTPS──► Backend API
           JSON

Backend ──HTTP/REST──► Python Backend
           JSON

Backend ──TCP──► PostgreSQL
           SQL

Backend ──TCP──► Redis
           RESP protocol

Backend ──HTTPS──► Cloudflare R2
           AWS Signature V4
```

---

## Data Flow

### 1. User Registration & Authentication Flow

```
User (Mobile)
  │
  1. Submits email/password
  │
  ▼
Backend API: POST /api/v1/auth/register
  │
  2. Validate email format
  3. Hash password with bcryptjs
  4. Create User record in PostgreSQL
  │
  ▼
PostgreSQL
  │
  4. Return user ID
  │
  ▼
Backend generates JWT tokens
  │
  5. Return {accessToken, refreshToken}
  │
  ▼
Mobile App
  │
  6. Store tokens in AsyncStorage
  7. Redirect to dashboard
```

### 2. Photo Upload & Processing Pipeline

```
Photographer (Mobile)
  │
  1. Uploads batch of photos
  │
  ▼
Backend API: POST /api/v1/uploads/images
  │
  2. Validate images (format, size)
  3. Upload to Cloudflare R2
  4. Create Image records in DB
  5. Create Job record (status: QUEUED)
  │
  ▼
PostgreSQL
  │
  5. Job stored with metadata
  │
  ▼
BullMQ Queue (Redis)
  │
  6. Job enqueued
  │
  ▼
Backend Job Processor
  │
  7. Dequeue job from Redis
  8. Fetch images from R2
  9. Call Python Backend /scan endpoint
  │
  ▼
Python Backend: POST /scan
  │
  10. Face detection using RetinaFace
  11. Extract embeddings using ArcFace
  12. Return detected faces + embeddings
  │
  ▼
Backend
  │
  13. Store face data & embeddings in PostgreSQL
  14. Update Job status: COMPLETED
  15. Update Event status: PROCESSING → COMPLETED
  │
  ▼
Event Ready for Guests
```

### 3. Guest Face Scanning & Matching

```
Guest (Mobile)
  │
  1. Open event
  2. Tap "Scan My Face"
  │
  ▼
Mobile Camera
  │
  3. Capture face photo
  │
  ▼
Backend API: POST /api/v1/events/:eventId/scan
  │
  4. Upload face image
  │
  ▼
Python Backend: POST /match
  │
  5. Extract embedding from guest face
  6. Compare against all event embeddings
  7. Find matches (cosine similarity > threshold)
  │
  ▼
Backend
  │
  8. Fetch matching image metadata from DB
  9. Return image URLs + metadata
  │
  ▼
Mobile App
  │
  10. Display matching photos to guest
  11. Guest can save/share
```

---

## Database Schema

### Core Tables

```sql
-- Users table
table User {
  id: UUID (PK)
  email: String (unique, nullable)
  phone: String (unique, nullable)
  passwordHash: String (nullable)
  name: String (nullable)
  avatar: String (nullable - image URL)
  googleId: String (unique, nullable)
  role: Enum (company, photographer, guest)
  isActive: Boolean (default: true)
  createdAt: Timestamp
  updatedAt: Timestamp
  
  relationships:
    events: Event[]       -- for photographers
    refreshTokens: RefreshToken[]
}

-- Events table
table Event {
  id: UUID (PK)
  name: String
  description: String (nullable)
  coverImage: String (nullable)
  photographerId: UUID (FK -> User)
  status: Enum (pending, processing, completed, failed)
  shareToken: UUID (unique) -- for guest link sharing
  totalImages: Int
  processedImages: Int
  createdAt: Timestamp
  updatedAt: Timestamp
  
  relationships:
    images: Image[]
    jobs: Job[]
}

-- Images table
table Image {
  id: UUID (PK)
  eventId: UUID (FK -> Event)
  fileName: String
  fileUrl: String (R2 URL)
  size: Int (bytes)
  dimensions: String (e.g., "1920x1080")
  createdAt: Timestamp
  
  relationships:
    faces: Face[]
}

-- Faces table (detected faces in images)
table Face {
  id: UUID (PK)
  imageId: UUID (FK -> Image)
  personId: UUID (nullable, FK -> Person)
  embedding: Vector (1024 dimensions) -- ArcFace embedding
  boundingBox: JSON ({x, y, width, height})
  confidence: Float (0-1) -- detection confidence
  createdAt: Timestamp
}

-- People table (identified individuals)
table Person {
  id: UUID (PK)
  eventId: UUID (FK -> Event)
  name: String (nullable) -- optional user-provided name
  detectionCount: Int -- how many times detected
  createdAt: Timestamp
  
  relationships:
    faces: Face[]
}

-- Jobs table (background processing)
table Job {
  id: UUID (PK)
  eventId: UUID (FK -> Event)
  type: Enum (face_detection, face_recognition, etc)
  status: Enum (queued, processing, completed, failed)
  progress: Int (0-100)
  errorMessage: String (nullable)
  startedAt: Timestamp (nullable)
  completedAt: Timestamp (nullable)
  createdAt: Timestamp
}

-- Refresh tokens table
table RefreshToken {
  id: UUID (PK)
  token: String (unique)
  userId: UUID (FK -> User)
  expiresAt: Timestamp
  createdAt: Timestamp
}
```

### Indexes for Performance

```sql
-- Fast user lookups
CREATE INDEX idx_user_email ON User(email);
CREATE INDEX idx_user_phone ON User(phone);
CREATE INDEX idx_user_googleId ON User(googleId);

-- Fast event lookups
CREATE INDEX idx_event_photographerId ON Event(photographerId);
CREATE INDEX idx_event_status ON Event(status);
CREATE INDEX idx_event_shareToken ON Event(shareToken);

-- Fast image lookups
CREATE INDEX idx_image_eventId ON Image(eventId);

-- Fast face lookups
CREATE INDEX idx_face_imageId ON Face(imageId);
CREATE INDEX idx_face_personId ON Face(personId);

-- Fast job lookups
CREATE INDEX idx_job_eventId ON Job(eventId);
CREATE INDEX idx_job_status ON Job(status);

-- Fast token lookups
CREATE INDEX idx_refreshToken_token ON RefreshToken(token);
CREATE INDEX idx_refreshToken_userId ON RefreshToken(userId);
```

---

## API Endpoints

### Authentication Endpoints

```
POST   /api/v1/auth/register
  ├─ Body: { email, password, name }
  ├─ Response: { accessToken, refreshToken, user }
  └─ Role: public

POST   /api/v1/auth/login
  ├─ Body: { email, password }
  ├─ Response: { accessToken, refreshToken, user }
  └─ Role: public

POST   /api/v1/auth/google
  ├─ Redirect to Google OAuth
  └─ Callback: /auth/google/callback

POST   /api/v1/auth/refresh
  ├─ Body: { refreshToken }
  ├─ Response: { accessToken, refreshToken }
  └─ Role: authenticated

POST   /api/v1/auth/logout
  ├─ Deletes refresh token
  └─ Role: authenticated
```

### Events Endpoints

```
GET    /api/v1/events
  ├─ Query: ?page=1&limit=10&status=completed
  ├─ Response: { events: Event[] }
  └─ Role: authenticated

POST   /api/v1/events
  ├─ Body: { name, description, coverImage }
  ├─ Response: { event: Event }
  └─ Role: photographer

GET    /api/v1/events/:eventId
  ├─ Response: { event: Event, images: Image[] }
  └─ Role: public (with shareToken) / photographer

PUT    /api/v1/events/:eventId
  ├─ Body: { name, description }
  └─ Role: photographer (owner)

DELETE /api/v1/events/:eventId
  └─ Role: photographer (owner)

GET    /api/v1/events/:eventId/share/:shareToken
  ├─ Public endpoint for guest access
  └─ Returns event details for guest scanning
```

### Uploads Endpoints

```
POST   /api/v1/uploads/images
  ├─ Body: FormData with files
  ├─ Response: { jobId, uploadedCount }
  └─ Role: photographer

GET    /api/v1/uploads/status/:jobId
  ├─ Response: { status, progress, errorMessage }
  └─ Role: photographer (owner)

GET    /api/v1/events/:eventId/images
  ├─ Response: { images: Image[] }
  └─ Role: photographer / guest (with shareToken)
```

### Face Scanning Endpoints

```
POST   /api/v1/events/:eventId/scan
  ├─ Body: FormData with face image
  ├─ Response: { matches: Image[] }
  └─ Role: public

GET    /api/v1/events/:eventId/faces
  ├─ Response: { faces: Face[] }
  └─ Role: photographer
```

### Python Backend Endpoints

```
POST   /scan
  ├─ Body: FormData with image(s)
  ├─ Response: { faces: [{ bbox, embedding, confidence }] }
  └─ Purpose: Detect faces + extract embeddings

POST   /match
  ├─ Body: { queryEmbedding, galleryEmbeddings, threshold }
  ├─ Response: { matches: [{ similarity, index }] }
  └─ Purpose: Find similar faces

GET    /health
  ├─ Response: { status: "ok", models_ready: true }
  └─ Purpose: Health check
```

---

## Queue System

### BullMQ Setup

```typescript
// Queue configuration in backend
const imageProcessingQueue = createQueue('image-processing', {
  redis: {
    host: 'redis',
    port: 6379,
  }
});

// Job data structure
interface ImageProcessingJob {
  eventId: string;
  jobId: string;
  imageUrls: string[];
  photographer: {
    id: string;
    email: string;
  };
}

// Processing pipeline
imageProcessingQueue.process(async (job: Job<ImageProcessingJob>) => {
  1. Download images from R2
  2. Send to Python backend /scan
  3. Store results in database
  4. Update job progress (0-100)
  5. Mark job complete
  
  // If error:
  job.moveToFailed(error, true)  // Retry with backoff
});

// Job events
imageProcessingQueue.on('completed', (job) => {
  // Send notification to photographer
});

imageProcessingQueue.on('failed', (job, error) => {
  // Alert photographer of failure
});
```

### Retry & Backoff Strategy

```
Attempt 1: Immediate
Attempt 2: 5 seconds
Attempt 3: 10 seconds
Attempt 4: 30 seconds
Attempt 5: 60 seconds

Max attempts: 5
Move to dead letter queue after failure
```

---

## Authentication Flow

### JWT Token Structure

```javascript
// Access Token (15 minutes)
{
  iss: "facevault",
  sub: "user-id",
  email: "user@example.com",
  role: "photographer",
  iat: 1234567890,
  exp: 1234570890
}

// Refresh Token (7 days)
{
  iss: "facevault",
  sub: "user-id",
  type: "refresh",
  iat: 1234567890,
  exp: 1234572890
}
```

### Auth Guard Implementation

```typescript
@UseGuards(JwtAuthGuard)
@Controller('api/v1/events')
export class EventsController {
  // Only authenticated users can access
  
  @Post()
  @Roles(Role.PHOTOGRAPHER)  // Only photographers
  createEvent(@CurrentUser() user: User) {
    // Create event
  }
  
  @Get(':eventId')
  @Public()  // Allows guest access with share token
  getEvent(@Param('eventId') eventId: string) {
    // Get event (public)
  }
}
```

---

## Deployment Considerations

### Environment Differences

| Factor | Development | Production |
|--------|-------------|-----------|
| Node Environment | development | production |
| CORS | Allow all | Whitelist URLs |
| Database | Local volume | RDS/Managed |
| Redis | Local volume | ElastiCache/Managed |
| File Storage | Local `/uploads` | Cloudflare R2 |
| SSL/TLS | HTTP | HTTPS (required) |
| Logging | Console | Centralized (Sentry) |
| Rate Limiting | Lenient | Strict |
| ML Model Cache | Local | Persistent volume |

### Scaling Strategy

```
Single Instance:
  Backend + Python Backend + PostgreSQL + Redis
  Good for: Development, testing
  Capacity: ~1000 concurrent users

Horizontal Scaling:
  ├─ Multiple Backend instances
  │  └─ Behind load balancer
  ├─ Dedicated Python Backend pool
  │  └─ Load balanced with auto-scaling
  ├─ Managed PostgreSQL (RDS/Azure)
  ├─ Managed Redis (ElastiCache/Azure)
  └─ CDN for image delivery (CloudFront/Cloudflare)

Vertical Scaling:
  ├─ Increase Backend CPU/RAM
  ├─ Increase Python Backend GPU (if available)
  └─ PostgreSQL: Add more connections + read replicas
```

### High Availability

```
Load Balancer (Nginx/HAProxy)
  │
  ├─► Backend Instance 1 (3001)
  ├─► Backend Instance 2 (3001)
  └─► Backend Instance 3 (3001)
        │
        ├─► PostgreSQL Primary
        │   └─► PostgreSQL Replica (read-only)
        │
        ├─► Redis Cluster
        │   ├─ Node 1
        │   ├─ Node 2
        │   └─ Node 3
        │
        └─► Python Backend Pool
            ├─► Instance 1
            ├─► Instance 2
            └─► Instance 3 (GPU-enabled)
```

---

## Performance Metrics

### Expected Response Times

| Operation | Time | Bottleneck |
|-----------|------|-----------|
| User Login | 200ms | JWT generation |
| Event List | 500ms | Database query + join |
| Image Upload (1MB) | 2s | R2 upload + file processing |
| Face Detection (1 image) | 400ms | Python backend |
| Face Matching (vs 1000 faces) | 100ms | Cosine similarity calculation |
| Photo Gallery Load | 300ms | Database query + R2 metadata |

### Resource Usage

```
Backend (NestJS)
  ├─ Memory: 200-400MB
  ├─ CPU: 0-50% (idle) → 100% (processing)
  └─ Connections: 1-10 (PostgreSQL), 1 (Redis)

Python Backend (FastAPI + ML)
  ├─ Memory: 1-3GB (models in VRAM)
  ├─ CPU: 50-100% (face detection)
  ├─ GPU: Optional, 4-8GB VRAM
  └─ Startup: 2-5 minutes (first run)

PostgreSQL
  ├─ Memory: 256MB-1GB
  ├─ Disk: ~5GB per 100K photos
  └─ Connections: 20-50

Redis
  ├─ Memory: 100-500MB
  ├─ TTL: Session cache 1 hour
  └─ Queue: Bulk job data
```

---

## Security Considerations

### Input Validation

```typescript
// Backend validates all inputs
class CreateEventDto {
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  name: string;
  
  @IsOptional()
  @IsUrl()
  coverImage?: string;
}

// Frontend also validates (UX)
// Python backend validates image format
```

### Data Protection

- **Passwords**: Bcryptjs with salt rounds 10
- **Tokens**: HS256 JWT signed with secrets
- **Images**: Stored on R2, not accessible without auth
- **Database**: PostgreSQL connection over TCP
- **CORS**: Restricted to frontend domain in production

### Rate Limiting

```
API Endpoints:
  ├─ General: 100 requests/minute per IP
  ├─ Auth: 5 requests/minute (login attempts)
  ├─ Uploads: 10 requests/minute
  └─ Face scanning: 30 requests/minute
```

---

## Monitoring & Debugging

### Key Metrics to Monitor

1. **Backend API**
   - Request latency (p50, p95, p99)
   - Error rate (4xx, 5xx)
   - Active connections
   - Memory usage

2. **Python Backend**
   - Model load time
   - Face detection time per image
   - Memory usage (GPU/CPU)
   - Queue depth

3. **Database**
   - Query latency
   - Connection pool usage
   - Disk space
   - Slow queries

4. **Redis**
   - Memory usage
   - Evictions
   - Hit rate
   - Command latency

### Logging Strategy

```
Application Logs:
  ├─ Console (development)
  ├─ File (production)
  └─ Centralized (Sentry, Datadog)

Levels:
  ├─ ERROR: Application failures
  ├─ WARN: Potential issues
  ├─ INFO: Important events
  └─ DEBUG: Detailed execution
```

---

## Troubleshooting Guide

### Common Issues

| Issue | Cause | Solution |
|-------|-------|----------|
| Face detection failing | Python backend not responding | Check logs, restart service |
| Job queue not processing | Redis not available | Restart Redis, check connection |
| Photos not uploading | R2 credentials invalid | Verify R2 config, test upload |
| High memory usage | ML models loaded multiple times | Check Python backend replicas |
| Database slow | Too many connections | Adjust connection pool, optimize queries |

---

**Last Updated**: May 2026  
**Version**: 1.0.0
