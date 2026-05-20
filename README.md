# FaceVault — AI Face Recognition Photo Platform

A full-stack platform where photographers upload event photos, and guests scan their face to find themselves in any photo.

---

## Tech Stack

| Layer     | Technology                                              |
|-----------|---------------------------------------------------------|
| Frontend  | Next.js 14 (App Router), TypeScript, Tailwind CSS       |
| Backend   | NestJS, TypeScript, Prisma ORM                          |
| Database  | PostgreSQL                                              |
| Cache/Queue | Redis + BullMQ                                        |
| Storage   | Cloudflare R2 (S3-compatible)                           |
| Auth      | JWT (access + refresh), Google OAuth, Phone OTP         |

---

## Quick Start

### 1. Clone and configure

```bash
git clone <repo>
cd facevault

# Backend
cp backend/.env.example backend/.env
# Edit backend/.env with your credentials

# Frontend  
cp frontend/.env.example frontend/.env.local
```

### 2. Run with Docker Compose

```bash
docker compose up -d
```

Services start at:
- Frontend → http://localhost:3000
- Backend  → http://localhost:3001/api/v1
- Postgres → localhost:5432
- Redis    → localhost:6379

### 3. Seed the database

```bash
cd backend
npx prisma migrate dev
npx ts-node prisma/seed.ts
```

Default credentials after seeding:
- **Company Admin**: `admin@facevault.com` / `Admin@1234`
- **Photographer**: `photographer@demo.com` / `Photo@1234`

---

## Manual Setup (without Docker)

### Prerequisites
- Node.js 20+
- PostgreSQL 15+
- Redis 7+

### Backend

```bash
cd backend
npm install
npx prisma generate
npx prisma migrate dev
npm run start:dev
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

---

## Project Structure

```
facevault/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma          # Database schema
│   │   └── seed.ts                # Seed data
│   └── src/
│       ├── auth/                  # Auth module (JWT, Google, OTP)
│       │   ├── strategies/        # Passport strategies
│       │   ├── guards/            # JWT + Roles guards
│       │   ├── decorators/        # @CurrentUser, @Roles
│       │   └── dto/               # Validation DTOs
│       ├── users/                 # Users CRUD
│       ├── events/                # Events CRUD + share
│       ├── uploads/               # File upload → R2
│       │   └── storage.service.ts # Cloudflare R2 client
│       ├── jobs/                  # Job status tracking
│       ├── queue/                 # BullMQ processor
│       │   └── processors/
│       │       └── image-processing.processor.ts
│       └── prisma/                # Global Prisma service
│
└── frontend/
    └── src/
        ├── app/
        │   ├── page.tsx           # Landing page
        │   ├── auth/              # Sign in (Google, Phone OTP, Company)
        │   │   └── callback/      # OAuth redirect handler
        │   ├── dashboard/         # Protected photographer/company area
        │   │   ├── layout.tsx     # Sidebar layout
        │   │   ├── page.tsx       # Dashboard home
        │   │   ├── events/        # Event list, create, detail + upload
        │   │   ├── photographers/ # Company: manage photographers
        │   │   └── jobs/          # Company: queue monitor
        │   └── event/
        │       └── [shareToken]/  # Public guest page (face scan)
        ├── components/
        │   └── StatusBadge.tsx    # Reusable status indicator
        ├── lib/
        │   └── api.ts             # Axios client + typed API helpers
        └── stores/
            └── auth.store.ts      # Zustand auth state
```

---

## API Reference

### Auth
| Method | Endpoint              | Access  | Description               |
|--------|-----------------------|---------|---------------------------|
| GET    | /auth/google          | Public  | Redirect to Google OAuth  |
| GET    | /auth/google/callback | Public  | OAuth callback            |
| POST   | /auth/otp/send        | Public  | Send SMS OTP              |
| POST   | /auth/otp/verify      | Public  | Verify OTP, get tokens    |
| POST   | /auth/company/login   | Public  | Email/password login      |
| POST   | /auth/refresh         | Public  | Refresh access token      |
| POST   | /auth/logout          | Public  | Invalidate refresh token  |

### Events
| Method | Endpoint                          | Access       | Description              |
|--------|-----------------------------------|--------------|--------------------------|
| POST   | /events                           | Photographer | Create event             |
| GET    | /events                           | Auth         | List events              |
| GET    | /events/:id                       | Auth         | Event details            |
| GET    | /events/share/:token              | Public       | Guest event view         |
| GET    | /events/share/:token/images       | Public       | Paginated event images   |

### Uploads
| Method | Endpoint                          | Access       | Description              |
|--------|-----------------------------------|--------------|--------------------------|
| POST   | /uploads/events/:id/images        | Photographer | Upload images            |
| POST   | /uploads/events/:id/presigned-url | Photographer | Get R2 presigned URL     |

### Jobs
| Method | Endpoint              | Access  | Description              |
|--------|-----------------------|---------|--------------------------|
| GET    | /jobs/:id             | Auth    | Job status + progress    |
| GET    | /jobs/event/:eventId  | Auth    | Event job history        |
| GET    | /jobs/queue/stats     | Company | BullMQ queue stats       |

### Users
| Method | Endpoint                    | Access  | Description                |
|--------|-----------------------------|---------|----------------------------|
| GET    | /users/me                   | Auth    | Current user profile       |
| GET    | /users                      | Company | All users (filterable)     |
| POST   | /users/photographers        | Company | Create photographer        |
| PATCH  | /users/:id/toggle-active    | Company | Toggle photographer active |

---

## Environment Variables

### Backend (`backend/.env`)

```env
PORT=3001
DATABASE_URL=postgresql://postgres:password@localhost:5432/facevault
REDIS_HOST=localhost
REDIS_PORT=6379
JWT_ACCESS_SECRET=<strong-secret>
JWT_REFRESH_SECRET=<strong-secret>
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
GOOGLE_CLIENT_ID=<from-google-cloud-console>
GOOGLE_CLIENT_SECRET=<from-google-cloud-console>
GOOGLE_CALLBACK_URL=http://localhost:3001/api/v1/auth/google/callback
TWILIO_ACCOUNT_SID=<optional-for-real-sms>
TWILIO_AUTH_TOKEN=<optional>
TWILIO_PHONE_NUMBER=<optional>
R2_ACCOUNT_ID=<cloudflare-account-id>
R2_ACCESS_KEY_ID=<r2-key>
R2_SECRET_ACCESS_KEY=<r2-secret>
R2_BUCKET_NAME=facevault-images
R2_PUBLIC_URL=https://your-bucket.r2.dev
FRONTEND_URL=http://localhost:3000
```

### Frontend (`frontend/.env.local`)

```env
NEXT_PUBLIC_API_URL=http://localhost:3001/api/v1
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## User Roles & Flow

```
Company Admin (manual create via seed)
  └── Creates Photographers
  └── Monitors all events + queue

Photographer (Google OAuth or Phone OTP)
  └── Creates Events
  └── Uploads Photos → Cloudflare R2
  └── Shares event link / QR code

Guest (no login required)
  └── Opens share link
  └── Scans selfie via webcam
  └── Sees matched photos from event
```

---

## Image Processing Flow

```
Photographer uploads images
  → Images stored in Cloudflare R2
  → Metadata saved to PostgreSQL
  → BullMQ job created
    → Worker processes images
      → Face detection (simulated / plug in AWS Rekognition, Azure Face, or face_recognition lib)
      → Face encodings stored in PostgreSQL
      → Job progress updated in real time
  → Event status → completed

Guest scans selfie
  → Selfie sent to backend (NOT stored)
  → Compare against stored face encodings
  → Return matched image URLs (served from R2 CDN directly)
```

---

## Plugging in Real Face Recognition

Replace the `simulateFaceProcessing` method in:
`backend/src/queue/processors/image-processing.processor.ts`

Options:
- **AWS Rekognition** — `@aws-sdk/client-rekognition`
- **Azure Face API** — REST calls
- **Python microservice** — `face_recognition` library via HTTP
- **Google Vision AI** — Face detection API

---

## Security Features

- JWT access tokens (15 min) + refresh tokens (7 days, rotated on use)
- bcrypt password hashing (cost 10)
- Role-based access control (company / photographer guards)
- Rate limiting (100 req/min globally, 5/min for OTP sends)
- File type + size validation (images only, max 20MB)
- CORS configured for frontend origin only
- Images served from CDN, never proxied through backend
- Guest face scans never stored

---

## License

MIT
