# FaceVault — Python FastAPI Backend

A powerful face detection, recognition, and matching API built with **FastAPI** and **DeepFace**. FaceVault enables you to detect faces in images, extract embeddings, match faces against a gallery, and organize people with automatic face recognition.

## 🚀 Features

- **Face Detection**: Detect faces in images using multiple backends (RetinaFace, OpenCV, MTCNN)
- **Face Recognition**: Extract face embeddings using ArcFace model
- **Face Matching**: Compare faces and find similar faces in the gallery
- **Gallery Management**: Store and organize detected faces by person
- **Batch Processing**: Upload multiple images and process them in background jobs
- **RESTful API**: Easy-to-use HTTP endpoints with comprehensive documentation
- **CORS Support**: Ready for frontend integration
- **GPU Support**: Optional GPU acceleration with TensorFlow

## 📋 Prerequisites

- **Python 3.9+** (3.10+ recommended)
- **pip** (Python package manager)
- **4GB+ RAM** (8GB+ recommended for face processing)
- **Optional: CUDA 11.8+** for GPU acceleration (NVIDIA GPUs only)

## 🔧 Installation

### Quick Start (Automated)

**On Linux/macOS:**
```bash
chmod +x install.sh
./install.sh
```

**On Windows:**
Double-click `install.bat` or run in Command Prompt:
```cmd
install.bat
```

### Manual Installation

1. **Create virtual environment:**
```bash
python3 -m venv backend/.venv

# Activate it:
# On Linux/macOS:
source backend/.venv/bin/activate
# On Windows:
backend\.venv\Scripts\activate
```

2. **Upgrade pip:**
```bash
pip install --upgrade pip setuptools wheel
```

3. **Install dependencies:**
```bash
pip install -r requirements.txt
```

4. **Create required directories:**
```bash
mkdir -p data/faces images
echo "[]" > data/embeddings.json
echo "{}" > data/face_map.json
```

## 📚 Project Structure

```
python-backend/
├── backend/
│   ├── __init__.py           # Package initialization
│   ├── main.py               # FastAPI app and core endpoints
│   ├── photographer.py       # Image upload and processing routes
│   ├── processing_jobs.py    # Background job management
│   └── scripts/
│       ├── __init__.py
│       └── process_images.py # Batch image processing script
├── data/                     # Generated at runtime
│   ├── embeddings.json       # Stored face embeddings
│   ├── face_map.json         # Face-to-person mapping
│   └── faces/                # Detected face images
├── images/                   # User-uploaded images
├── requirements.txt          # Python dependencies
├── install.sh               # Installation script (Linux/macOS)
├── install.bat              # Installation script (Windows)
├── start.sh                 # Startup script
└── README.md               # This file
```

## 🚀 Running the Backend

### Option 1: Direct with uvicorn

```bash
# Activate virtual environment
source backend/.venv/bin/activate  # Linux/macOS
# or
backend\.venv\Scripts\activate     # Windows PowerShell

# Start server
python -m uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

### Option 2: Using start script

```bash
./start.sh
```

### Option 3: Run with custom port

```bash
python -m uvicorn backend.main:app --reload --host 0.0.0.0 --port 8080
```

## 📖 API Documentation

Once the server is running, visit:
- **Swagger UI**: http://localhost:8000/docs
- **ReDoc**: http://localhost:8000/redoc

### Key Endpoints

#### Health Check
```
GET /health
```
Check if API is running.

#### Scan Images
```
POST /scan
```
Extract faces from uploaded images and store embeddings.

**Request:**
- `files`: Multiple image files (jpg, png, webp, bmp, tiff)
- `person_id` (optional): Assign to a specific person

**Response:**
```json
{
  "detected": 5,
  "processed": 5,
  "skipped": 0,
  "faces": ["face1.jpg", "face2.jpg", ...],
  "gallery_size": 42
}
```

#### Match Face
```
POST /match
```
Find similar faces in the gallery.

**Request:**
- `file`: Image file with a face to match
- `threshold` (optional): Similarity threshold (default: 0.45)

**Response:**
```json
{
  "matches": [
    {
      "face_id": "face123.jpg",
      "person_id": "person1",
      "similarity": 0.92,
      "distance": 0.08
    }
  ],
  "query_embedding": [...]
}
```

#### Get Gallery
```
GET /gallery
```
List all faces and people in the gallery.

#### Get Person Details
```
GET /persons/{person_id}
```
Get all faces belonging to a person.

#### Search Face
```
POST /face-search
```
Advanced face search with filters.

#### Get Image
```
GET /images/{filename}
```
Retrieve an uploaded image.

#### Get Face
```
GET /faces/{filename}
```
Retrieve a detected face image.

## ⚙️ Configuration

Key configuration in `backend/main.py`:

```python
MODEL_NAME       = "ArcFace"           # Face recognition model
DETECTOR_BACKEND = "retinaface"        # Face detection backend
COSINE_THRESHOLD = 0.45                # Default similarity threshold
MAX_IMAGE_SIZE   = 1280                # Max image dimension
```

### Face Detection Backends

- **retinaface** (default, fastest & most accurate)
- **opencv** (fallback, requires face cascades)
- **mtcnn** (fallback, good for faces at various scales)

## 🎓 Usage Examples

### Upload Images and Extract Faces

```bash
curl -X POST "http://localhost:8000/scan" \
  -F "files=@image1.jpg" \
  -F "files=@image2.jpg" \
  -F "person_id=person1"
```

### Find Matching Faces

```bash
curl -X POST "http://localhost:8000/match" \
  -F "file=@query_face.jpg"
```

### Get All People

```bash
curl "http://localhost:8000/gallery"
```

### Get Person's Faces

```bash
curl "http://localhost:8000/persons/person1"
```

## 🔄 Background Job Processing

For batch uploads, the API uses background jobs to process images:

```python
# Check job status
GET /jobs/{job_id}
```

**Response:**
```json
{
  "id": "job-uuid",
  "status": "processing",
  "progress_percent": 60,
  "processed": 3,
  "total": 5,
  "current_file": "image3.jpg",
  "message": "Processing image3.jpg...",
  "faces_detected": 7,
  "persons_found": 2
}
```

## 🖼️ Managing Data

### Embeddings File (`data/embeddings.json`)

Stores face embeddings and metadata:

```json
[
  {
    "face_id": "face001.jpg",
    "person_id": "person1",
    "embedding": [0.123, -0.456, ...],  # 512-dimensional ArcFace vector
    "source_image": "image1.jpg",
    "detected_at": "2024-05-20T10:30:00Z"
  }
]
```

### Face Map File (`data/face_map.json`)

Maps faces to people:

```json
{
  "person1": ["face001.jpg", "face002.jpg", "face003.jpg"],
  "person2": ["face004.jpg", "face005.jpg"]
}
```

### Face Images (`data/faces/`)

Detected faces are saved as individual JPEG images for display.

## 🔍 Troubleshooting

### "TensorFlow not found" or import errors
```bash
# Reinstall dependencies
pip install --force-reinstall -r requirements.txt
```

### Slow face detection
- Ensure you have sufficient RAM (8GB+)
- Consider using a GPU if available
- Reduce image size by setting `MAX_IMAGE_SIZE`

### No faces detected
- Check image quality and lighting
- Try different detector backends in `main.py`
- Ensure faces take up at least 10% of the image

### CUDA/GPU not working
```python
# Check GPU availability in main.py startup:
import tensorflow as tf
print(tf.config.list_physical_devices('GPU'))
```

### Port 8000 already in use
```bash
# Use a different port
python -m uvicorn backend.main:app --port 8001
```

## 🔐 Security Notes

- The API currently allows **CORS from all origins** for development
- **For production**, update CORS settings in `backend/main.py`
- **Uploaded images** are stored on disk—implement disk cleanup as needed
- **Consider adding authentication** for sensitive deployments

## 📊 Performance Tips

1. **Batch uploads** for multiple images (more efficient than individual uploads)
2. **Pre-resize images** to ~1280px max dimension
3. **Use GPU** if available for 5-10x speed improvement
4. **Increase MAX_IMAGE_SIZE** only if needed (slower processing)
5. **Cache embeddings** properly—reload from `embeddings.json` on startup

## 🤝 Dependencies Overview

| Package | Purpose | Version |
|---------|---------|---------|
| `fastapi` | Web framework | ≥0.110.0 |
| `uvicorn` | ASGI server | ≥0.27.0 |
| `deepface` | Face recognition | ≥0.0.93 |
| `tensorflow` | Deep learning | 2.15.0-2.16.x |
| `keras` | Neural networks | 2.15.0-2.x |
| `opencv-python` | Image processing | ≥4.8.0 |
| `numpy` | Numerical computing | ≥1.24.0 |
| `Pillow` | Image library | ≥10.0.0 |
| `retina-face` | Face detection | ≥0.0.14 |
| `mtcnn` | Face detection | ≥0.1.1 |

> **Note:** TensorFlow versions are pinned to maintain DeepFace compatibility.

## 📝 License

[Add your license here]

## 💬 Support

For issues, questions, or contributions, please refer to the main FaceVault repository.

---

**Last Updated:** May 2024  
**Status:** Active Development
