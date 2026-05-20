# """
# FaceVault — FastAPI Backend
# Endpoints: /health /reload /scan /match /gallery /images /faces /persons /face-search
# """
# from __future__ import annotations
# import os, json, time, logging, warnings, tempfile
# from pathlib import Path
# from typing import Optional

# os.environ.update({
#     "TF_CPP_MIN_LOG_LEVEL":"3","TF_ENABLE_ONEDNN_OPTS":"0",
#     "TF_FORCE_GPU_ALLOW_GROWTH":"true","AUTOGRAPH_VERBOSITY":"0",
#     # DeepFace requires Keras 2 API; TF 2.16+ defaults to Keras 3 without this
#     "TF_USE_LEGACY_KERAS":"1",
# })
# warnings.filterwarnings("ignore")
# logging.getLogger("tensorflow").setLevel(logging.ERROR)
# logging.getLogger("deepface").setLevel(logging.ERROR)

# import numpy as np
# from PIL import Image, ImageOps
# from fastapi import FastAPI, File, UploadFile, HTTPException
# from fastapi.middleware.cors import CORSMiddleware
# from fastapi.responses import FileResponse

# MODEL_NAME       = "ArcFace"
# DETECTOR_BACKEND = "retinaface"
# COSINE_THRESHOLD = 0.45
# MAX_IMAGE_SIZE   = 1280

# ROOT         = Path(__file__).resolve().parent.parent
# IMAGES_DIR   = ROOT / "images"
# DATA_DIR     = ROOT / "data"
# FACES_DIR    = DATA_DIR / "faces"
# EMBEDDINGS_F = DATA_DIR / "embeddings.json"
# FACE_MAP_F   = DATA_DIR / "face_map.json"

# logging.basicConfig(level=logging.INFO,
#     format="%(asctime)s | %(levelname)-8s | %(message)s", datefmt="%H:%M:%S")
# log = logging.getLogger("facevault.api")

# app = FastAPI(title="FaceVault API", version="2.1")
# app.add_middleware(CORSMiddleware,
#     allow_origins=["*"],
#     allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

# _DF = None
# def get_deepface():
#     global _DF
#     if _DF is None:
#         from deepface import DeepFace
#         _DF = DeepFace
#     return _DF

# def extract_face_embeddings(img_path: str) -> list[dict]:
#     """Extract ArcFace embeddings; tries retinaface then opencv as fallback."""
#     df = get_deepface()
#     backends = [DETECTOR_BACKEND, "opencv", "mtcnn"]
#     last_err: Optional[Exception] = None
#     for backend in backends:
#         try:
#             results = df.represent(
#                 img_path=img_path,
#                 model_name=MODEL_NAME,
#                 detector_backend=backend,
#                 enforce_detection=False,
#                 align=True,
#                 normalization="ArcFace",
#             ) or []
#             if results:
#                 log.info(f"Face extract OK via {backend}: {len(results)} face(s)")
#                 return results
#         except Exception as e:
#             last_err = e
#             log.warning(f"Face extract failed ({backend}): {e}")
#     if last_err:
#         log.warning(f"All detectors failed: {last_err}")
#     return []

# _embeddings_cache: list[dict] = []
# _face_map_cache: dict = {}

# def load_embeddings():
#     global _embeddings_cache, _face_map_cache
#     _embeddings_cache = json.loads(EMBEDDINGS_F.read_text()) if EMBEDDINGS_F.exists() else []
#     _face_map_cache   = json.loads(FACE_MAP_F.read_text())   if FACE_MAP_F.exists()   else {}
#     log.info(f"Loaded {len(_embeddings_cache)} embeddings, {len(_face_map_cache)} persons")

# @app.on_event("startup")
# async def startup():
#     load_embeddings()
#     try:
#         import tensorflow as tf
#         for gpu in tf.config.list_physical_devices("GPU"):
#             tf.config.experimental.set_memory_growth(gpu, True)
#     except Exception: pass

# def cosine_sim(a, b):
#     va, vb = np.array(a, dtype=np.float32), np.array(b, dtype=np.float32)
#     n = np.linalg.norm(va) * np.linalg.norm(vb)
#     return float(np.dot(va, vb) / n) if n > 0 else 0.0

# def prep_image(path, max_size=MAX_IMAGE_SIZE):
#     img = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
#     w, h = img.size
#     if max(w, h) > max_size:
#         s = max_size / max(w, h)
#         img = img.resize((int(w*s), int(h*s)), Image.LANCZOS)
#     tmp = tempfile.NamedTemporaryFile(suffix=".jpg", delete=False)
#     img.save(tmp.name, "JPEG", quality=92); return tmp.name

# def find_best_match(embedding):
#     best_sim, best_rec = -1.0, None
#     for rec in _embeddings_cache:
#         sim = cosine_sim(embedding, rec["embedding"])
#         if sim > best_sim: best_sim, best_rec = sim, rec
#     return ({**best_rec, "similarity": round(best_sim,4)} if best_sim >= COSINE_THRESHOLD and best_rec else None)

# def find_all_matches(embedding, top_k: int = 5):
#     """Return top-K matched person IDs with their similarity scores."""
#     scored = []
#     for rec in _embeddings_cache:
#         sim = cosine_sim(embedding, rec["embedding"])
#         if sim >= COSINE_THRESHOLD:
#             scored.append({**rec, "similarity": round(sim, 4)})
#     scored.sort(key=lambda x: x["similarity"], reverse=True)
#     # Deduplicate by personId, keep highest similarity per person
#     seen: set[str] = set()
#     unique = []
#     for r in scored:
#         pid = r.get("personId")
#         if pid and pid not in seen:
#             seen.add(pid)
#             unique.append(r)
#         if len(unique) >= top_k:
#             break
#     return unique

# @app.get("/health")
# async def health():
#     return {"status":"ok","embeddings_loaded":len(_embeddings_cache),
#             "persons_known":len(_face_map_cache),"model":MODEL_NAME,"detector":DETECTOR_BACKEND}

# @app.post("/reload")
# async def reload():
#     load_embeddings()
#     return {"status":"reloaded","count":len(_embeddings_cache)}

# @app.post("/scan")
# async def scan(file: UploadFile = File(...)):
#     if not (file.content_type or "").startswith("image/"):
#         raise HTTPException(400, "File must be an image")
#     tmp = tempfile.NamedTemporaryFile(suffix=".jpg", delete=False)
#     prep = None
#     try:
#         tmp.write(await file.read()); tmp.flush(); tmp.close()
#         prep = prep_image(tmp.name)
#         results = extract_face_embeddings(prep)
#         log.info(f"/scan: found {len(results)} face(s)")
#         faces = [{"embedding":fd.get("embedding",[]),"region":fd.get("facial_area",{}),
#                   "confidence":round(fd.get("face_confidence",1.0),4)} for fd in results]
#         return {"faces":faces,"count":len(faces)}
#     finally:
#         if prep:
#             try: os.unlink(prep)
#             except: pass
#         try: os.unlink(tmp.name)
#         except: pass

# @app.post("/match")
# async def match(payload: dict):
#     emb = payload.get("embedding")
#     if not emb or len(emb) < 64: raise HTTPException(400,"Invalid embedding")
#     t0 = time.time()
#     result = find_best_match(emb)
#     ms = round((time.time()-t0)*1000,1)
#     if result:
#         pid = result["personId"]
#         photos = _face_map_cache.get(pid,{}).get("photos",[])
#         return {"matched":True,"personId":pid,"similarity":result["similarity"],
#                 "image":result.get("image"),"photos":photos,"photoCount":len(photos),"searchMs":ms}
#     return {"matched":False,"personId":None,"similarity":0.0,"searchMs":ms}

# # ─── MOBILE FACE-SEARCH ───────────────────────────────────────────────────────
# # Single endpoint for the mobile app:
# #   1. Receives selfie image upload
# #   2. Extracts face embedding (DeepFace / ArcFace)
# #   3. Matches against all processed embeddings
# #   4. Returns matched person's photos (no selfie is stored anywhere)
# @app.post("/face-search")
# async def face_search(file: UploadFile = File(...)):
#     """
#     Mobile guest face-search.
#     Upload a selfie → get back matched photos from the event gallery.
#     The selfie is NEVER written to disk permanently; only processed in memory.
#     """
#     if not (file.content_type or "").startswith("image/"):
#         raise HTTPException(400, "File must be an image")

#     t_start = time.time()
#     tmp = tempfile.NamedTemporaryFile(suffix=".jpg", delete=False)
#     prep_path: Optional[str] = None

#     try:
#         # Write upload to a temp file (deleted right after embedding extraction)
#         tmp.write(await file.read()); tmp.flush(); tmp.close()

#         # Pre-process (EXIF rotation, resize)
#         prep_path = prep_image(tmp.name)

#         results = extract_face_embeddings(prep_path)
#         log.info(f"/face-search: detected {len(results)} face(s) in selfie")

#     finally:
#         # Delete both temp files immediately — selfie never persists
#         try: os.unlink(tmp.name)
#         except: pass
#         if prep_path:
#             try: os.unlink(prep_path)
#             except: pass

#     if not results:
#         return {
#             "matched": False,
#             "message": "No face detected in the selfie. Please try again with better lighting.",
#             "persons": [],
#             "totalPhotos": 0,
#             "searchMs": round((time.time() - t_start) * 1000, 1),
#         }

#     # Use the highest-confidence face if multiple detected
#     best_face = max(results, key=lambda f: f.get("face_confidence", 0))
#     embedding = best_face.get("embedding", [])

#     if not embedding or len(embedding) < 64:
#         return {
#             "matched": False,
#             "message": "Could not extract face features. Please try again.",
#             "persons": [],
#             "totalPhotos": 0,
#             "searchMs": round((time.time() - t_start) * 1000, 1),
#         }

#     # Match against all stored embeddings
#     matches = find_all_matches(embedding, top_k=5)

#     if not matches:
#         return {
#             "matched": False,
#             "message": "No matching photos found. You may not be in the processed photos yet.",
#             "persons": [],
#             "totalPhotos": 0,
#             "searchMs": round((time.time() - t_start) * 1000, 1),
#         }

#     # Build result with photo URLs for each matched person
#     persons = []
#     total_photos = 0
#     for rec in matches:
#         pid = rec.get("personId")
#         if not pid:
#             continue
#         person_data = _face_map_cache.get(pid, {})
#         photos = person_data.get("photos", [])
#         total_photos += len(photos)
#         persons.append({
#             "personId": pid,
#             "similarity": rec["similarity"],
#             "photos": photos,
#             "photoCount": len(photos),
#             "thumbnail": photos[0] if photos else None,
#         })

#     search_ms = round((time.time() - t_start) * 1000, 1)
#     log.info(f"/face-search: matched {len(persons)} person(s), {total_photos} photos in {search_ms}ms")

#     return {
#         "matched": True,
#         "message": f"Found {total_photos} photo(s) of you!",
#         "persons": persons,
#         "totalPhotos": total_photos,
#         "searchMs": search_ms,
#         "faceConfidence": round(best_face.get("face_confidence", 1.0), 4),
#     }

# @app.get("/gallery")
# async def gallery():
#     persons = [{"personId":pid,"photoCount":d.get("photoCount",len(d.get("photos",[])))
#                 ,"photos":d.get("photos",[]),"thumbnail":(d.get("photos") or [None])[0]}
#                for pid,d in _face_map_cache.items()]
#     persons.sort(key=lambda x:x["photoCount"],reverse=True)
#     return {"persons":persons,"total":len(persons)}

# @app.get("/images/person/{person_id}")
# async def images_for_person(person_id: str):
#     data = _face_map_cache.get(person_id)
#     if not data: raise HTTPException(404,f"Person '{person_id}' not found")
#     return {"personId":person_id,"photos":data.get("photos",[]),"photoCount":data.get("photoCount",0)}

# @app.get("/images/{filename}")
# async def serve_image(filename: str):
#     path = IMAGES_DIR / filename
#     if not path.exists(): raise HTTPException(404,f"Image '{filename}' not found")
#     return FileResponse(str(path))

# @app.get("/faces/{person_id}/{filename}")
# async def serve_face(person_id: str, filename: str):
#     path = FACES_DIR / person_id / filename
#     if not path.exists(): raise HTTPException(404,"Face crop not found")
#     return FileResponse(str(path))

# @app.get("/persons")
# async def list_persons():
#     return {"persons":list(_face_map_cache.keys())}

"""
FaceVault — FastAPI Backend
Endpoints: /health /reload /scan /match /gallery /images /thumbnails /compressed /faces /persons /face-search
"""
from __future__ import annotations
import os, json, time, logging, warnings, tempfile
from pathlib import Path
from typing import Optional

os.environ.update({
    "TF_CPP_MIN_LOG_LEVEL":"3","TF_ENABLE_ONEDNN_OPTS":"0",
    "TF_FORCE_GPU_ALLOW_GROWTH":"true","AUTOGRAPH_VERBOSITY":"0",
    # DeepFace requires Keras 2 API; TF 2.16+ defaults to Keras 3 without this
    "TF_USE_LEGACY_KERAS":"1",
})
warnings.filterwarnings("ignore")
logging.getLogger("tensorflow").setLevel(logging.ERROR)
logging.getLogger("deepface").setLevel(logging.ERROR)

import numpy as np
from PIL import Image, ImageOps
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from .photographer import router as photographer_router, configure as configure_photographer

MODEL_NAME       = "ArcFace"
DETECTOR_BACKEND = "retinaface"
COSINE_THRESHOLD = 0.45
MAX_IMAGE_SIZE   = 1280

ROOT           = Path(__file__).resolve().parent.parent
IMAGES_DIR     = ROOT / "images"
DATA_DIR       = ROOT / "data"
FACES_DIR      = DATA_DIR / "faces"
THUMBNAILS_DIR = DATA_DIR / "thumbnails"
COMPRESSED_DIR = DATA_DIR / "compressed"
EMBEDDINGS_F   = DATA_DIR / "embeddings.json"
FACE_MAP_F     = DATA_DIR / "face_map.json"

logging.basicConfig(level=logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(message)s", datefmt="%H:%M:%S")
log = logging.getLogger("facevault.api")

app = FastAPI(title="FaceVault API", version="2.1")
app.add_middleware(CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

_DF = None
def get_deepface():
    global _DF
    if _DF is None:
        from deepface import DeepFace
        _DF = DeepFace
    return _DF

def extract_face_embeddings(img_path: str) -> list[dict]:
    """Extract ArcFace embeddings; tries retinaface then opencv as fallback."""
    df = get_deepface()
    backends = [DETECTOR_BACKEND, "opencv", "mtcnn"]
    last_err: Optional[Exception] = None
    for backend in backends:
        try:
            results = df.represent(
                img_path=img_path,
                model_name=MODEL_NAME,
                detector_backend=backend,
                enforce_detection=False,
                align=True,
                normalization="ArcFace",
            ) or []
            if results:
                log.info(f"Face extract OK via {backend}: {len(results)} face(s)")
                return results
        except Exception as e:
            last_err = e
            log.warning(f"Face extract failed ({backend}): {e}")
    if last_err:
        log.warning(f"All detectors failed: {last_err}")
    return []

_embeddings_cache: list[dict] = []
_face_map_cache: dict = {}

def load_embeddings():
    global _embeddings_cache, _face_map_cache
    _embeddings_cache = json.loads(EMBEDDINGS_F.read_text()) if EMBEDDINGS_F.exists() else []
    _face_map_cache   = json.loads(FACE_MAP_F.read_text())   if FACE_MAP_F.exists()   else {}
    log.info(f"Loaded {len(_embeddings_cache)} embeddings, {len(_face_map_cache)} persons")

configure_photographer(IMAGES_DIR, DATA_DIR, on_processing_complete=load_embeddings)
app.include_router(photographer_router)

@app.on_event("startup")
async def startup():
    load_embeddings()
    try:
        import tensorflow as tf
        for gpu in tf.config.list_physical_devices("GPU"):
            tf.config.experimental.set_memory_growth(gpu, True)
    except Exception: pass

def cosine_sim(a, b):
    va, vb = np.array(a, dtype=np.float32), np.array(b, dtype=np.float32)
    n = np.linalg.norm(va) * np.linalg.norm(vb)
    return float(np.dot(va, vb) / n) if n > 0 else 0.0

def prep_image(path, max_size=MAX_IMAGE_SIZE):
    img = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    w, h = img.size
    if max(w, h) > max_size:
        s = max_size / max(w, h)
        img = img.resize((int(w*s), int(h*s)), Image.LANCZOS)
    tmp = tempfile.NamedTemporaryFile(suffix=".jpg", delete=False)
    img.save(tmp.name, "JPEG", quality=92); return tmp.name

def find_best_match(embedding):
    best_sim, best_rec = -1.0, None
    for rec in _embeddings_cache:
        sim = cosine_sim(embedding, rec["embedding"])
        if sim > best_sim: best_sim, best_rec = sim, rec
    return ({**best_rec, "similarity": round(best_sim,4)} if best_sim >= COSINE_THRESHOLD and best_rec else None)

def find_all_matches(embedding, top_k: int = 5):
    """Return top-K matched person IDs with their similarity scores."""
    scored = []
    for rec in _embeddings_cache:
        sim = cosine_sim(embedding, rec["embedding"])
        if sim >= COSINE_THRESHOLD:
            scored.append({**rec, "similarity": round(sim, 4)})
    scored.sort(key=lambda x: x["similarity"], reverse=True)
    # Deduplicate by personId, keep highest similarity per person
    seen: set[str] = set()
    unique = []
    for r in scored:
        pid = r.get("personId")
        if pid and pid not in seen:
            seen.add(pid)
            unique.append(r)
        if len(unique) >= top_k:
            break
    return unique

@app.get("/health")
async def health():
    return {"status":"ok","embeddings_loaded":len(_embeddings_cache),
            "persons_known":len(_face_map_cache),"model":MODEL_NAME,"detector":DETECTOR_BACKEND}

@app.post("/reload")
async def reload():
    load_embeddings()
    return {"status":"reloaded","count":len(_embeddings_cache)}

@app.post("/scan")
async def scan(file: UploadFile = File(...)):
    if not (file.content_type or "").startswith("image/"):
        raise HTTPException(400, "File must be an image")
    tmp = tempfile.NamedTemporaryFile(suffix=".jpg", delete=False)
    prep = None
    try:
        tmp.write(await file.read()); tmp.flush(); tmp.close()
        prep = prep_image(tmp.name)
        results = extract_face_embeddings(prep)
        log.info(f"/scan: found {len(results)} face(s)")
        faces = [{"embedding":fd.get("embedding",[]),"region":fd.get("facial_area",{}),
                  "confidence":round(fd.get("face_confidence",1.0),4)} for fd in results]
        return {"faces":faces,"count":len(faces)}
    finally:
        if prep:
            try: os.unlink(prep)
            except: pass
        try: os.unlink(tmp.name)
        except: pass

@app.post("/match")
async def match(payload: dict):
    emb = payload.get("embedding")
    if not emb or len(emb) < 64: raise HTTPException(400,"Invalid embedding")
    t0 = time.time()
    result = find_best_match(emb)
    ms = round((time.time()-t0)*1000,1)
    if result:
        pid = result["personId"]
        photos = _face_map_cache.get(pid,{}).get("photos",[])
        return {"matched":True,"personId":pid,"similarity":result["similarity"],
                "image":result.get("image"),"photos":photos,"photoCount":len(photos),"searchMs":ms}
    return {"matched":False,"personId":None,"similarity":0.0,"searchMs":ms}

# ─── MOBILE FACE-SEARCH ───────────────────────────────────────────────────────
@app.post("/face-search")
async def face_search(file: UploadFile = File(...)):
    """
    Mobile guest face-search.
    Upload a selfie → get back matched photos from the event gallery.
    The selfie is NEVER written to disk permanently; only processed in memory.
    """
    if not (file.content_type or "").startswith("image/"):
        raise HTTPException(400, "File must be an image")

    t_start = time.time()
    tmp = tempfile.NamedTemporaryFile(suffix=".jpg", delete=False)
    prep_path: Optional[str] = None

    try:
        tmp.write(await file.read()); tmp.flush(); tmp.close()
        prep_path = prep_image(tmp.name)
        results = extract_face_embeddings(prep_path)
        log.info(f"/face-search: detected {len(results)} face(s) in selfie")
    finally:
        try: os.unlink(tmp.name)
        except: pass
        if prep_path:
            try: os.unlink(prep_path)
            except: pass

    if not results:
        return {
            "matched": False,
            "message": "No face detected in the selfie. Please try again with better lighting.",
            "persons": [],
            "totalPhotos": 0,
            "searchMs": round((time.time() - t_start) * 1000, 1),
        }

    best_face = max(results, key=lambda f: f.get("face_confidence", 0))
    embedding = best_face.get("embedding", [])

    if not embedding or len(embedding) < 64:
        return {
            "matched": False,
            "message": "Could not extract face features. Please try again.",
            "persons": [],
            "totalPhotos": 0,
            "searchMs": round((time.time() - t_start) * 1000, 1),
        }

    matches = find_all_matches(embedding, top_k=5)

    if not matches:
        return {
            "matched": False,
            "message": "No matching photos found. You may not be in the processed photos yet.",
            "persons": [],
            "totalPhotos": 0,
            "searchMs": round((time.time() - t_start) * 1000, 1),
        }

    persons = []
    total_photos = 0
    for rec in matches:
        pid = rec.get("personId")
        if not pid:
            continue
        person_data = _face_map_cache.get(pid, {})
        photos = person_data.get("photos", [])
        total_photos += len(photos)
        persons.append({
            "personId": pid,
            "similarity": rec["similarity"],
            "photos": photos,
            "photoCount": len(photos),
            "thumbnail": photos[0] if photos else None,
        })

    search_ms = round((time.time() - t_start) * 1000, 1)
    log.info(f"/face-search: matched {len(persons)} person(s), {total_photos} photos in {search_ms}ms")

    return {
        "matched": True,
        "message": f"Found {total_photos} photo(s) of you!",
        "persons": persons,
        "totalPhotos": total_photos,
        "searchMs": search_ms,
        "faceConfidence": round(best_face.get("face_confidence", 1.0), 4),
    }

@app.get("/gallery")
async def gallery():
    persons = [{"personId":pid,"photoCount":d.get("photoCount",len(d.get("photos",[])))
                ,"photos":d.get("photos",[]),"thumbnail":(d.get("photos") or [None])[0]}
               for pid,d in _face_map_cache.items()]
    persons.sort(key=lambda x:x["photoCount"],reverse=True)
    return {"persons":persons,"total":len(persons)}

@app.get("/images/person/{person_id}")
async def images_for_person(person_id: str):
    data = _face_map_cache.get(person_id)
    if not data: raise HTTPException(404,f"Person '{person_id}' not found")
    return {"personId":person_id,"photos":data.get("photos",[]),"photoCount":data.get("photoCount",0)}

# ─── IMAGE SERVING ENDPOINTS ──────────────────────────────────────────────────

@app.get("/images/{filename}")
async def serve_image(filename: str):
    path = IMAGES_DIR / filename
    if not path.exists(): raise HTTPException(404,f"Image '{filename}' not found")
    return FileResponse(str(path))

@app.get("/thumbnails/{filename}")
async def serve_thumbnail(filename: str):
    # Try thumbnail first, fallback to original if it wasn't generated
    path = THUMBNAILS_DIR / filename
    if not path.exists():
        path = IMAGES_DIR / filename
        if not path.exists():
            raise HTTPException(404, f"Thumbnail '{filename}' not found")
    return FileResponse(str(path))

@app.get("/compressed/{filename}")
async def serve_compressed(filename: str):
    # Try compressed first, fallback to original if it wasn't generated
    path = COMPRESSED_DIR / filename
    if not path.exists():
        path = IMAGES_DIR / filename
        if not path.exists():
            raise HTTPException(404, f"Compressed image '{filename}' not found")
    return FileResponse(str(path))

@app.get("/faces/{person_id}/{filename}")
async def serve_face(person_id: str, filename: str):
    path = FACES_DIR / person_id / filename
    if not path.exists(): raise HTTPException(404,"Face crop not found")
    return FileResponse(str(path))

@app.get("/persons")
async def list_persons():
    return {"persons":list(_face_map_cache.keys())}