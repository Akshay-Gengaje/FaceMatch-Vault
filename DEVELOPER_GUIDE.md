# 📚 FaceVault Developer Quick Reference

Quick reference guide for common development tasks.

---

## 🚀 Getting Started in 5 Minutes

```bash
# 1. Clone repo
git clone <repo> && cd facevault

# 2. Copy environment file
cp .env.example .env

# 3. Start everything
docker compose --profile full up -d

# 4. Wait for services to be healthy
# Check: http://localhost:3001/health

# 5. Initialize database
docker compose exec backend npm run prisma:migrate deploy
```

---

## 📋 Common Commands

### Docker Commands

```bash
# Start all services
docker compose --profile full up -d

# View logs
docker compose logs -f backend

# Stop all
docker compose down

# View running containers
docker compose ps

# Execute command
docker compose exec backend npm run build

# Rebuild image
docker compose build --no-cache backend
```

### Database Commands

```bash
# Migrations
docker compose exec backend npm run prisma:migrate dev --name "describe_change"

# View database UI
docker compose exec backend npm run prisma:studio

# Seed data
docker compose exec backend npm run prisma:seed

# Access psql directly
docker compose exec postgres psql -U postgres -d facevault
```

### Backend Commands

```bash
# Build project
docker compose exec backend npm run build

# Start dev server
docker compose exec backend npm run start:dev

# Run tests
docker compose exec backend npm run test

# Lint code
docker compose exec backend npm run lint

# Format code
docker compose exec backend npm run format
```

### Python Backend Commands

```bash
# Check if running
docker compose logs python-backend

# Rebuild (if dependencies changed)
docker compose build --no-cache python-backend

# Test health
curl http://localhost:5000/health

# View API docs
curl http://localhost:5000/docs
```

---

## 🔍 Debugging

### View Logs

```bash
# All services
docker compose logs -f

# Specific service
docker compose logs -f backend
docker compose logs -f python-backend
docker compose logs -f postgres

# Last 50 lines, follow new
docker compose logs -f --tail 50 backend

# Show timestamps
docker compose logs -f --timestamps backend
```

### Access Databases

```bash
# PostgreSQL
docker compose exec postgres psql -U postgres -d facevault
# Common commands:
# \dt              - List tables
# SELECT * FROM "User";
# \q               - Quit

# Redis
docker compose exec redis redis-cli
# PING             - Check connection
# KEYS *           - List all keys
# DEL key-name     - Delete key
# FLUSHALL         - Clear everything
```

### Check Service Status

```bash
# All containers
docker compose ps

# Check specific port
lsof -i :3001      # Backend
lsof -i :5000      # Python backend
lsof -i :5432      # PostgreSQL
lsof -i :6379      # Redis

# View network
docker network ls
docker network inspect facevault-network
```

---

## 💻 Development Workflow

### Making Backend Changes

```typescript
// Edit: backend/src/events/events.service.ts
export class EventsService {
  async createEvent(dto: CreateEventDto) {
    // Your changes here
  }
}

// Changes auto-reload thanks to volume mount
// Check logs: docker compose logs -f backend
```

### Making Python Backend Changes

```python
# Edit: python-backend/backend/main.py
@app.post("/scan")
async def scan_faces(image: UploadFile):
    # Your changes here
    return {"status": "ok"}

# Changes auto-reload thanks to --reload flag
# Check logs: docker compose logs -f python-backend
```

### Database Schema Changes

```bash
# 1. Edit backend/prisma/schema.prisma
model NewEntity {
  id String @id @default(uuid())
  # Add fields...
}

# 2. Generate Prisma client
docker compose exec backend npm run prisma:generate

# 3. Create migration
docker compose exec backend npm run prisma:migrate dev --name "add_new_entity"

# 4. Verify
docker compose exec backend npm run prisma:studio
```

---

## 🧪 Testing

### API Testing with cURL

```bash
# Health check
curl http://localhost:3001/health

# Register user
curl -X POST http://localhost:3001/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "Test123!",
    "name": "Test User"
  }'

# List events
curl http://localhost:3001/api/v1/events \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# Upload image
curl -X POST http://localhost:3001/api/v1/uploads/images \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "files=@/path/to/image.jpg"
```

### API Testing with Postman

```
1. Open Postman
2. Create new collection "FaceVault"
3. Add requests:
   - POST /auth/register
   - POST /auth/login
   - GET /events
   - POST /events
   - etc.

4. Use {{BASE_URL}} variable: http://localhost:3001/api/v1
5. Store JWT in Postman environment for Authorization header
```

### Python Backend Testing

```bash
# Test face detection
curl -X POST http://localhost:5000/scan \
  -F "image=@/path/to/test/image.jpg"

# Test health
curl http://localhost:5000/health

# View Swagger docs
# Visit: http://localhost:5000/docs
```

---

## 🐛 Common Issues & Fixes

### Backend won't start
```bash
# Check logs
docker compose logs backend

# Clear and rebuild
docker compose down -v
docker compose build --no-cache backend
docker compose up -d backend postgres redis
```

### PostgreSQL won't connect
```bash
# Check if running
docker compose ps postgres

# Check logs
docker compose logs postgres

# Restart
docker compose restart postgres

# Verify connection
docker compose exec postgres pg_isready -U postgres
```

### Redis connection failed
```bash
# Check if running
docker compose ps redis

# Restart
docker compose restart redis

# Verify
docker compose exec redis redis-cli ping
```

### Python backend taking too long
```bash
# ML models download on first run (1-2GB, 2-5 min)
# Check progress:
docker compose logs -f python-backend

# Expected output:
# Downloading arcface model...
# Model loaded successfully
```

### Port already in use
```bash
# Find what's using port
lsof -i :3001

# Kill process
kill -9 <PID>

# Or change port in docker-compose.yml:
# ports:
#   - '3002:3001'
```

### Out of memory
```bash
# Increase Docker memory limit
# Docker Desktop → Settings → Resources → Memory: 6-8GB

# Or scale down services
docker compose down
docker compose up -d postgres redis backend  # Skip python-backend
```

---

## 📦 Dependency Management

### Backend Dependencies

```bash
# Add new package
docker compose exec backend npm install package-name

# Update package
docker compose exec backend npm update package-name

# Remove package
docker compose exec backend npm uninstall package-name

# Check for vulnerabilities
docker compose exec backend npm audit

# Rebuild dependencies
docker compose build --no-cache backend
```

### Python Dependencies

```bash
# Add to requirements.txt
echo "new-package==1.0.0" >> python-backend/requirements.txt

# Rebuild image
docker compose build --no-cache python-backend

# Reinstall in running container
docker compose exec python-backend pip install -r requirements.txt
```

---

## 🔐 Security Checklist

- [ ] Never commit `.env` file
- [ ] Use `.env.example` as template
- [ ] Generate strong JWT secrets (32+ chars)
- [ ] Keep dependencies updated (`npm audit`, `pip freeze`)
- [ ] Use HTTPS in production
- [ ] Validate all user inputs
- [ ] Sanitize database queries (Prisma ORM does this)
- [ ] Use environment variables for secrets
- [ ] Enable CORS only for trusted origins
- [ ] Rate limit API endpoints
- [ ] Monitor suspicious login attempts
- [ ] Hash passwords (bcryptjs already does this)
- [ ] Encrypt sensitive data at rest

---

## 📊 Performance Tips

### Backend Optimization

```typescript
// ✅ DO: Use indexes
@@index([email])

// ❌ DON'T: Full table scans
// Always filter by indexed column

// ✅ DO: Paginate results
@Query(() => [Event])
getEvents(@Args('skip') skip: number, @Args('take') take: number)

// ❌ DON'T: Return all records
SELECT * FROM events;

// ✅ DO: Cache frequently accessed data
@Cacheable()
getEventById(id: string)

// ❌ DON'T: Query database every time
```

### Database Optimization

```sql
-- Add indexes for common queries
CREATE INDEX idx_event_photographerId ON event(photographer_id);
CREATE INDEX idx_job_status ON job(status);

-- Analyze query plans
EXPLAIN ANALYZE SELECT * FROM image WHERE event_id = '...';

-- Monitor slow queries
SET log_min_duration_statement = 1000;  -- Log queries > 1s
```

### Python Backend Optimization

```python
# ✅ DO: Batch process images
faces = detect_faces_batch(images)

# ❌ DON'T: Process one-by-one
for image in images:
    faces = detect_faces(image)

# ✅ DO: Cache models in memory
model = load_model()  # Once on startup

# ❌ DON'T: Reload model each request
model = load_model()  # Every request
```

---

## 🌍 Environment Variables

### Required

```bash
JWT_ACCESS_SECRET=<32+ random chars>
JWT_REFRESH_SECRET=<32+ random chars>
GOOGLE_CLIENT_ID=<from Google Cloud Console>
GOOGLE_CLIENT_SECRET=<from Google Cloud Console>
```

### Optional

```bash
TWILIO_ACCOUNT_SID=<for SMS OTP>
TWILIO_AUTH_TOKEN=<for SMS OTP>
R2_ACCOUNT_ID=<for Cloudflare storage>
R2_ACCESS_KEY_ID=<for Cloudflare storage>
```

### Development Defaults

```bash
NODE_ENV=development
PORT=3001
DATABASE_URL=postgresql://postgres:password@postgres:5432/facevault
REDIS_HOST=redis
PYTHON_BACKEND_URL=http://python-backend:5000
```

---

## 📚 File Structure Quick Reference

```
backend/
  src/
    auth/              ← Authentication logic
    users/             ← User management
    events/            ← Event management
    uploads/           ← File uploads
    jobs/              ← Job processing
    queue/             ← Queue configuration
    prisma/            ← Database service
  prisma/
    schema.prisma      ← Database schema
    migrations/        ← Schema versions

python-backend/
  backend/
    main.py            ← FastAPI app entry
    photographer.py    ← Photo upload routes
    processing_jobs.py ← Background processing
    scripts/           ← Utility scripts

mobile/
  app/
    auth/              ← Login/register flows
    (photographer)/    ← Photographer screens
    (tabs)/            ← Main app screens
  src/
    lib/               ← API client, utils
    stores/            ← State management
```

---

## 🔗 Useful Resources

### Documentation
- NestJS: https://docs.nestjs.com/
- FastAPI: https://fastapi.tiangolo.com/
- Prisma: https://www.prisma.io/docs/
- React Native: https://reactnative.dev/docs/
- Expo: https://docs.expo.dev/
- DeepFace: https://github.com/serengp/deepface
- PostgreSQL: https://www.postgresql.org/docs/
- Redis: https://redis.io/documentation
- Docker: https://docs.docker.com/

### Tools
- Postman: https://www.postman.com/downloads/
- DBeaver: https://dbeaver.io/ (Database GUI)
- Redis Desktop Manager: https://rdm.dev/ (Redis GUI)
- VS Code Extensions:
  - REST Client
  - Thunder Client
  - Prisma
  - Python
  - JavaScript/TypeScript

---

## 💡 Pro Tips

1. **Use `npm run` shortcuts** instead of long commands
2. **Set up VS Code debugger** for faster debugging
3. **Use Prisma Studio** to visualize database
4. **Test API locally** before pushing changes
5. **Read error messages carefully** - they often hint at solutions
6. **Keep logs open** while developing
7. **Use Git branches** for features
8. **Document your changes** in commit messages
9. **Run tests before PR** (when tests are added)
10. **Ask for help** in team channels early

---

## ❓ When Things Go Wrong

```
Step 1: Check logs
  docker compose logs -f <service>

Step 2: Verify service is running
  docker compose ps

Step 3: Check connectivity
  docker compose exec <service> curl http://other-service:port/health

Step 4: Restart service
  docker compose restart <service>

Step 5: Rebuild service
  docker compose build --no-cache <service>

Step 6: Start fresh
  docker compose down -v
  docker compose --profile full up -d

Step 7: Ask team / Check docs
  DOCKER_SETUP.md
  ARCHITECTURE.md
  PRODUCT_README.md
```

---

**Last Updated**: May 2026  
**Version**: 1.0.0
