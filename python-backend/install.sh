#!/usr/bin/env bash
# ╔═══════════════════════════════════════════════════════════╗
# ║  FaceVault Python Backend — Installation Script          ║
# ║  Automated setup: Python env, dependencies, data dirs    ║
# ╚═══════════════════════════════════════════════════════════╝

set -e

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

C='\033[0;36m'; G='\033[0;32m'; Y='\033[0;33m'
R='\033[0;31m'; D='\033[2m';    N='\033[0m'

print_header() {
    echo -e "\n${C}═══════════════════════════════════════════════════════════${N}"
    echo -e "${C}$1${N}"
    echo -e "${C}═══════════════════════════════════════════════════════════${N}\n"
}

print_success() {
    echo -e "${G}✓ $1${N}"
}

print_info() {
    echo -e "${D}→ $1${N}"
}

print_warning() {
    echo -e "${Y}⚠ $1${N}"
}

print_error() {
    echo -e "${R}✗ $1${N}"
}

# Check Python is installed
print_header "Checking System Requirements"
if ! command -v python3 &> /dev/null; then
    print_error "Python 3 is not installed"
    echo "Install Python 3.9+ from https://www.python.org/downloads/"
    exit 1
fi

PYTHON_VERSION=$(python3 --version | awk '{print $2}')
print_success "Python $PYTHON_VERSION found"

# Check pip
if ! command -v pip3 &> /dev/null; then
    print_error "pip3 is not installed"
    exit 1
fi
print_success "pip3 is available"

# Create or activate virtual environment
print_header "Setting up Virtual Environment"
if [[ ! -d "backend/.venv" ]]; then
    print_info "Creating virtual environment..."
    python3 -m venv backend/.venv
    print_success "Virtual environment created"
else
    print_info "Virtual environment already exists"
fi

# Activate virtual environment
print_info "Activating virtual environment..."
source backend/.venv/bin/activate
print_success "Virtual environment activated"

# Upgrade pip
print_header "Updating pip, setuptools, and wheel"
pip install --upgrade pip setuptools wheel
print_success "pip, setuptools, and wheel updated"

# Install dependencies
print_header "Installing Python Dependencies"
if [[ ! -f "requirements.txt" ]]; then
    print_error "requirements.txt not found"
    exit 1
fi

print_info "This may take 5-10 minutes (TensorFlow installation is large)..."
pip install -r requirements.txt
print_success "All dependencies installed"

# Create required directories
print_header "Creating Required Directories"
mkdir -p data/faces
mkdir -p images
print_success "Created data/ and images/ directories"

# Initialize embeddings files if they don't exist
if [[ ! -f "data/embeddings.json" ]]; then
    echo "[]" > data/embeddings.json
    print_success "Created data/embeddings.json"
fi

if [[ ! -f "data/face_map.json" ]]; then
    echo "{}" > data/face_map.json
    print_success "Created data/face_map.json"
fi

# Summary
print_header "Installation Complete!"
echo -e "${G}FaceVault Python Backend is ready to use.${N}\n"
echo -e "${C}Next steps:${N}"
echo -e "  1. ${G}Start the backend:${N}"
echo -e "     ${D}source backend/.venv/bin/activate${N}     # Activate virtual env"
echo -e "     ${D}python -m uvicorn backend.main:app --reload${N}"
echo -e ""
echo -e "  2. ${G}Or use the start script:${N}"
echo -e "     ${D}./start.sh${N}"
echo -e ""
echo -e "  3. ${G}API will be available at:${N}"
echo -e "     ${D}http://localhost:8000/docs${N}"
echo -e ""
