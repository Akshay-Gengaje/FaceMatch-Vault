#!/bin/bash

# ═══════════════════════════════════════════════════════════════════
# FaceVault Docker Quick Start Setup Script
# ═══════════════════════════════════════════════════════════════════
# This script automates the initial setup of FaceVault with Docker
# ═══════════════════════════════════════════════════════════════════

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Functions
print_header() {
    echo -e "\n${BLUE}════════════════════════════════════════════════════════════${NC}"
    echo -e "${BLUE}$1${NC}"
    echo -e "${BLUE}════════════════════════════════════════════════════════════${NC}\n"
}

print_success() {
    echo -e "${GREEN}✓${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

print_info() {
    echo -e "${BLUE}ℹ${NC} $1"
}

# Check prerequisites
check_prerequisites() {
    print_header "Checking Prerequisites"
    
    # Check Docker
    if ! command -v docker &> /dev/null; then
        print_error "Docker not found. Please install Docker Desktop from https://www.docker.com/products/docker-desktop"
        exit 1
    fi
    print_success "Docker installed: $(docker --version)"
    
    # Check Docker Compose
    if ! command -v docker-compose &> /dev/null; then
        print_error "Docker Compose not found. Please install Docker Compose."
        exit 1
    fi
    print_success "Docker Compose installed: $(docker-compose --version)"
    
    # Check if Docker daemon is running
    if ! docker ps &> /dev/null; then
        print_error "Docker daemon is not running. Please start Docker Desktop."
        exit 1
    fi
    print_success "Docker daemon is running"
}

# Create .env file
setup_env() {
    print_header "Setting Up Environment Variables"
    
    if [ -f ".env" ]; then
        print_warning ".env file already exists"
        read -p "Do you want to overwrite it? (y/n) " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            print_info "Skipping .env setup"
            return
        fi
    fi
    
    # Copy template
    cp .env.example .env
    print_success "Created .env file from template"
    
    # Generate JWT secrets
    print_info "Generating JWT secrets..."
    if command -v openssl &> /dev/null; then
        JWT_ACCESS=$(openssl rand -base64 32)
        JWT_REFRESH=$(openssl rand -base64 32)
        
        # Update .env file
        if [[ "$OSTYPE" == "darwin"* ]]; then
            # macOS
            sed -i '' "s|your-super-secret-access-key-minimum-32-characters-long!!!|$JWT_ACCESS|" .env
            sed -i '' "s|your-super-secret-refresh-key-minimum-32-characters-long!!!|$JWT_REFRESH|" .env
        else
            # Linux
            sed -i "s|your-super-secret-access-key-minimum-32-characters-long!!!|$JWT_ACCESS|" .env
            sed -i "s|your-super-secret-refresh-key-minimum-32-characters-long!!!|$JWT_REFRESH|" .env
        fi
        
        print_success "JWT secrets generated and saved to .env"
    else
        print_warning "openssl not found. Please manually update JWT_ACCESS_SECRET and JWT_REFRESH_SECRET in .env"
    fi
    
    print_info "Edit .env file to add:"
    print_info "  - GOOGLE_CLIENT_ID (optional)"
    print_info "  - GOOGLE_CLIENT_SECRET (optional)"
    print_info "  - R2_* credentials (optional)"
    print_info "  - TWILIO_* credentials (optional)"
}

# Build images
build_images() {
    print_header "Building Docker Images"
    
    read -p "Build all images? (y/n) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        print_info "Skipping image build"
        return
    fi
    
    print_info "Building backend..."
    docker compose build backend
    print_success "Backend built"
    
    print_info "Building python-backend..."
    docker compose build python-backend
    print_success "Python backend built"
}

# Start services
start_services() {
    print_header "Starting Services"
    
    read -p "Start all services? (y/n) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        print_info "Skipping service startup"
        return
    fi
    
    print_info "Starting services with full profile..."
    docker compose --profile full up -d
    print_success "Services started in background"
    
    print_info "Waiting for services to be healthy (this may take 2-3 minutes)..."
    
    # Wait for postgres
    max_attempts=30
    attempts=0
    while ! docker compose exec postgres pg_isready -U postgres &> /dev/null && [ $attempts -lt $max_attempts ]; do
        attempts=$((attempts + 1))
        echo -n "."
        sleep 2
    done
    
    if [ $attempts -eq $max_attempts ]; then
        print_error "PostgreSQL failed to start"
        docker compose logs postgres
        exit 1
    fi
    print_success "PostgreSQL is ready"
    
    # Wait for redis
    attempts=0
    while ! docker compose exec redis redis-cli ping &> /dev/null && [ $attempts -lt $max_attempts ]; do
        attempts=$((attempts + 1))
        echo -n "."
        sleep 2
    done
    print_success "Redis is ready"
    
    # Wait for backend
    attempts=0
    while ! curl -s http://localhost:3001/health &> /dev/null && [ $attempts -lt $max_attempts ]; do
        attempts=$((attempts + 1))
        echo -n "."
        sleep 2
    done
    print_success "Backend API is ready"
}

# Initialize database
init_database() {
    print_header "Initializing Database"
    
    read -p "Run migrations and seed data? (y/n) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        print_info "Skipping database initialization"
        return
    fi
    
    print_info "Running migrations..."
    docker compose exec backend npm run prisma:migrate deploy
    print_success "Migrations completed"
    
    read -p "Seed sample data? (y/n) " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        print_info "Seeding database..."
        docker compose exec backend npm run prisma:seed
        print_success "Database seeded"
    fi
}

# Test services
test_services() {
    print_header "Testing Services"
    
    print_info "Testing Backend API..."
    if curl -s http://localhost:3001/health | grep -q "status"; then
        print_success "Backend API is responding"
    else
        print_warning "Backend API not responding yet (may still be starting)"
    fi
    
    print_info "Testing Python Backend..."
    if curl -s http://localhost:5000/health &> /dev/null; then
        print_success "Python Backend is responding"
    else
        print_warning "Python Backend not responding yet (may still be starting)"
    fi
    
    print_info "Testing PostgreSQL..."
    if docker compose exec postgres pg_isready -U postgres &> /dev/null; then
        print_success "PostgreSQL is responding"
    else
        print_error "PostgreSQL is not responding"
    fi
    
    print_info "Testing Redis..."
    if docker compose exec redis redis-cli ping | grep -q "PONG"; then
        print_success "Redis is responding"
    else
        print_error "Redis is not responding"
    fi
}

# Show next steps
show_next_steps() {
    print_header "Setup Complete! 🎉"
    
    echo -e "Your FaceVault services are running:"
    echo
    echo -e "${BLUE}Service Endpoints:${NC}"
    echo -e "  Backend API:    ${GREEN}http://localhost:3001/api/v1${NC}"
    echo -e "  API Docs:       ${GREEN}http://localhost:3001/api/v1/docs${NC}"
    echo -e "  Python Backend: ${GREEN}http://localhost:5000${NC}"
    echo -e "  PostgreSQL:     ${GREEN}localhost:5432${NC}"
    echo -e "  Redis:          ${GREEN}localhost:6379${NC}"
    echo
    echo -e "${BLUE}Useful Commands:${NC}"
    echo -e "  View logs:              ${GREEN}docker compose logs -f${NC}"
    echo -e "  Stop services:          ${GREEN}docker compose down${NC}"
    echo -e "  Access database:        ${GREEN}docker compose exec postgres psql -U postgres -d facevault${NC}"
    echo -e "  Redis CLI:              ${GREEN}docker compose exec redis redis-cli${NC}"
    echo -e "  Prisma Studio:          ${GREEN}docker compose exec backend npm run prisma:studio${NC}"
    echo
    echo -e "${BLUE}Next Steps:${NC}"
    echo -e "  1. Update .env with your API credentials (Google OAuth, R2, etc.)"
    echo -e "  2. Test API endpoints: ${GREEN}curl http://localhost:3001/health${NC}"
    echo -e "  3. Set up mobile app to connect to backend"
    echo -e "  4. Upload test images to test face detection"
    echo
    echo -e "📚 Read more: ${GREEN}cat DOCKER_SETUP.md${NC}"
    echo
}

# ═══════════════════════════════════════════════════════════════════
# Main execution
# ═══════════════════════════════════════════════════════════════════

main() {
    print_header "Welcome to FaceVault Docker Setup"
    
    check_prerequisites
    setup_env
    build_images
    start_services
    init_database
    test_services
    show_next_steps
}

# Run main function
main

print_success "Setup script completed successfully!"
