# #!/usr/bin/env python3
# """
# ╔══════════════════════════════════════════════════════════════╗
# ║        FaceVault  —  Image Processor  (GPU Edition)         ║
# ║  Detector : RetinaFace  (highest accuracy)                  ║
# ║  Embedder : ArcFace / Facenet512 (512-dim vectors)          ║
# ║  Device   : GPU (auto) → CPU fallback                       ║
# ╚══════════════════════════════════════════════════════════════╝

# Features
# --------
#   • RetinaFace face detection with landmark alignment
#   • Multiple augmentation passes (original + flipped + brightened)
#     to catch faces missed in the first pass
#   • Face region cropping saved to /data/faces/ for visual mapping
#   • Cosine-similarity identity clustering
#   • Full GPU acceleration via TensorFlow
#   • Detailed progress + ETA + per-image confidence scores
#   • embeddings.json  →  used by FastAPI at runtime
#   • face_map.json    →  human-readable identity map

# Usage
# -----
#   python3 backend/scripts/process_images.py
#   python3 backend/scripts/process_images.py --model ArcFace
#   python3 backend/scripts/process_images.py --threshold 0.40
#   python3 backend/scripts/process_images.py --test
#   python3 backend/scripts/process_images.py --augment      # extra passes
#   python3 backend/scripts/process_images.py --debug        # verbose logs
# """

# from __future__ import annotations

# import os, sys, json, time, argparse, logging, warnings, shutil
# from pathlib import Path
# from concurrent.futures import ThreadPoolExecutor, as_completed
# from typing import Optional

# # ── Silence all TF/CUDA noise before any TF import ────────────────────────────
# os.environ.update({
#     "TF_CPP_MIN_LOG_LEVEL":         "3",
#     "TF_ENABLE_ONEDNN_OPTS":        "0",
#     "TF_FORCE_GPU_ALLOW_GROWTH":    "true",
#     "AUTOGRAPH_VERBOSITY":          "0",
#     "TF_GPU_THREAD_MODE":           "gpu_private",
# })
# warnings.filterwarnings("ignore")
# logging.getLogger("tensorflow").setLevel(logging.ERROR)
# logging.getLogger("deepface").setLevel(logging.ERROR)

# import numpy as np
# from PIL import Image, ImageOps, ImageEnhance

# logging.basicConfig(
#     level=logging.INFO,
#     format="%(asctime)s | %(levelname)-8s | %(message)s",
#     datefmt="%H:%M:%S",
# )
# log = logging.getLogger("facevault")

# # ═══════════════════════════════════════════════════════════════════════════════
# #  CONSTANTS
# # ═══════════════════════════════════════════════════════════════════════════════

# SUPPORTED_EXTS   = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tiff",
#                     ".JPG", ".JPEG", ".PNG", ".WEBP"}
# MODEL_NAME       = "ArcFace"          # ArcFace | Facenet512 | Facenet
# DETECTOR         = "retinaface"       # retinaface is the gold standard
# FALLBACK_DETS    = ["mtcnn", "opencv"]
# COSINE_THRESHOLD = 0.45               # ≥0.45 → same person
# MAX_IMAGE_SIZE   = 960                # large enough to catch small faces
# MIN_FACE_CONF    = 0.85               # ignore low-confidence detections
# PREP_WORKERS     = 4                  # parallel image preprocessing threads
# BATCH_SIZE       = 6                  # images per batch
# TMP_DIR          = Path("/tmp/fv_prep")


# # ═══════════════════════════════════════════════════════════════════════════════
# #  GPU  SETUP
# # ═══════════════════════════════════════════════════════════════════════════════

# def configure_gpu() -> bool:
#     import tensorflow as tf
#     gpus = tf.config.list_physical_devices("GPU")
#     if not gpus:
#         log.warning("No GPU detected — falling back to CPU")
#         return False
#     for gpu in gpus:
#         try:
#             tf.config.experimental.set_memory_growth(gpu, True)
#         except RuntimeError:
#             pass
#     log.info(f"GPU enabled: {len(gpus)} device(s) — {[g.name for g in gpus]}")
#     return True


# # ═══════════════════════════════════════════════════════════════════════════════
# #  IMAGE  PREPROCESSING
# # ═══════════════════════════════════════════════════════════════════════════════

# def prep_single(src: str, idx: int, max_size: int = MAX_IMAGE_SIZE) -> str:
#     """
#     Open, EXIF-rotate, resize, and save to a temp JPEG.
#     Returns the temp path (caller must clean up).
#     """
#     TMP_DIR.mkdir(parents=True, exist_ok=True)
#     try:
#         img = Image.open(src)
#         img = ImageOps.exif_transpose(img)   # fix phone-photo rotation
#         img = img.convert("RGB")
#         w, h = img.size
#         if max(w, h) > max_size:
#             scale = max_size / max(w, h)
#             img = img.resize((int(w * scale), int(h * scale)), Image.LANCZOS)
#         out = str(TMP_DIR / f"p{idx:06d}.jpg")
#         img.save(out, "JPEG", quality=92)
#         return out
#     except Exception as e:
#         log.debug(f"prep_single failed ({src}): {e}")
#         return src


# def make_augments(src_prep: str, idx: int) -> list[str]:
#     """
#     Generate augmented versions of a prep image:
#       - horizontal flip       (catches profile faces on the other side)
#       - slight brightness +20% (helps dark images)
#     Returns list of temp paths (same dir as src_prep).
#     """
#     variants = []
#     try:
#         img = Image.open(src_prep).convert("RGB")

#         # flip
#         flipped = img.transpose(Image.FLIP_LEFT_RIGHT)
#         p = str(TMP_DIR / f"p{idx:06d}_flip.jpg")
#         flipped.save(p, "JPEG", quality=92)
#         variants.append(p)

#         # brighten
#         bright = ImageEnhance.Brightness(img).enhance(1.2)
#         p = str(TMP_DIR / f"p{idx:06d}_bright.jpg")
#         bright.save(p, "JPEG", quality=92)
#         variants.append(p)

#     except Exception as e:
#         log.debug(f"augment failed: {e}")

#     return variants


# def preprocess_batch_parallel(paths: list[Path], start: int) -> list[str]:
#     """Resize all images in a batch using a thread pool."""
#     out = [None] * len(paths)
#     with ThreadPoolExecutor(max_workers=PREP_WORKERS) as ex:
#         futs = {ex.submit(prep_single, str(p), start + i): i
#                 for i, p in enumerate(paths)}
#         for f in as_completed(futs):
#             out[futs[f]] = f.result()
#     return out


# # ═══════════════════════════════════════════════════════════════════════════════
# #  DEEPFACE  WRAPPER
# # ═══════════════════════════════════════════════════════════════════════════════

# _DF = None

# def get_deepface():
#     global _DF
#     if _DF is None:
#         from deepface import DeepFace
#         _DF = DeepFace
#     return _DF


# def _represent(img_path: str, detector: str, model: str) -> list[dict]:
#     """Single call to DeepFace.represent with full settings."""
#     DF = get_deepface()
#     return DF.represent(
#         img_path          = img_path,
#         model_name        = model,
#         detector_backend  = detector,
#         enforce_detection = True,
#         align             = True,
#         normalization     = "ArcFace" if model == "ArcFace" else "base",
#     ) or []


# def extract_faces(prep_path: str, model: str,
#                   forced_det: Optional[str] = None,
#                   augment: bool = False,
#                   idx: int = 0) -> tuple[list[dict], str]:
#     """
#     Run face extraction with automatic detector fallback.
#     If augment=True, retry failed images with flipped/brightened variants.
#     Returns (face_list, detector_used).
#     """
#     detectors = [forced_det] if forced_det else [DETECTOR] + FALLBACK_DETS

#     # ── Pass 1: try each detector on the original ──────────────────────────
#     for det in detectors:
#         try:
#             faces = _represent(prep_path, det, model)
#             if faces:
#                 return faces, det
#         except Exception as e:
#             log.debug(f"  [{det}] original failed: {e}")

#     # ── Pass 2: augmented variants ──────────────────────────────────────────
#     if augment:
#         for aug_path in make_augments(prep_path, idx):
#             for det in detectors:
#                 try:
#                     faces = _represent(aug_path, det, model)
#                     if faces:
#                         log.debug(f"  Found face in augmented variant ({aug_path})")
#                         # Clean up other augments
#                         try: os.remove(aug_path)
#                         except: pass
#                         return faces, det + "+aug"
#                 except Exception as e:
#                     log.debug(f"  [{det}] augment failed: {e}")
#             try: os.remove(aug_path)
#             except: pass

#     return [], None


# # ═══════════════════════════════════════════════════════════════════════════════
# #  FACE  CROP  SAVER  (visual map)
# # ═══════════════════════════════════════════════════════════════════════════════

# def save_face_crop(src_image: str, region: dict, person_id: str,
#                    face_idx: int, faces_dir: Path):
#     """
#     Crop the detected face region from the original image and save it to
#     /data/faces/{personId}/  for visual inspection.
#     """
#     try:
#         faces_dir.mkdir(parents=True, exist_ok=True)
#         person_dir = faces_dir / person_id
#         person_dir.mkdir(exist_ok=True)

#         img = Image.open(src_image).convert("RGB")
#         img = ImageOps.exif_transpose(img)

#         x  = region.get("x",  region.get("left",   0))
#         y  = region.get("y",  region.get("top",    0))
#         w  = region.get("w",  region.get("width",  100))
#         h  = region.get("h",  region.get("height", 100))

#         # Add 20% padding around the face
#         pad_x = int(w * 0.20)
#         pad_y = int(h * 0.20)
#         iw, ih = img.size
#         x1 = max(0, x - pad_x)
#         y1 = max(0, y - pad_y)
#         x2 = min(iw, x + w + pad_x)
#         y2 = min(ih, y + h + pad_y)

#         crop = img.crop((x1, y1, x2, y2))
#         crop = crop.resize((160, 160), Image.LANCZOS)

#         stem = Path(src_image).stem
#         out  = person_dir / f"{stem}_f{face_idx}.jpg"
#         crop.save(str(out), "JPEG", quality=88)
#     except Exception as e:
#         log.debug(f"Face crop save failed: {e}")


# # ═══════════════════════════════════════════════════════════════════════════════
# #  IDENTITY  CLUSTERING
# # ═══════════════════════════════════════════════════════════════════════════════

# class IdentityClusterer:
#     """Greedy cosine-similarity clustering with running centroid updates."""

#     def __init__(self, threshold: float):
#         self.threshold = threshold
#         self.clusters: list[dict] = []

#     def _sim(self, a: np.ndarray, b: np.ndarray) -> float:
#         n = np.linalg.norm(a) * np.linalg.norm(b)
#         return float(np.dot(a, b) / n) if n > 0 else 0.0

#     def add(self, embedding: list) -> tuple[str, float]:
#         emb = np.array(embedding, dtype=np.float32)
#         best_idx, best_sim = None, -1.0

#         for i, c in enumerate(self.clusters):
#             sim = self._sim(emb, np.array(c["centroid"], dtype=np.float32))
#             if sim > best_sim:
#                 best_sim, best_idx = sim, i

#         if best_idx is not None and best_sim >= self.threshold:
#             c   = self.clusters[best_idx]
#             n   = c["count"]
#             new = (np.array(c["centroid"]) * n + emb) / (n + 1)
#             c["centroid"] = new.tolist()
#             c["count"]   += 1
#             return c["personId"], best_sim

#         pid = f"p{len(self.clusters) + 1}"
#         self.clusters.append({
#             "personId": pid,
#             "centroid": embedding[:],
#             "count":    1,
#         })
#         return pid, 1.0

#     def summary(self) -> dict[str, int]:
#         return {c["personId"]: c["count"] for c in self.clusters}


# # ═══════════════════════════════════════════════════════════════════════════════
# #  TEST  MODE
# # ═══════════════════════════════════════════════════════════════════════════════

# def run_test(images_dir: Path, model: str):
#     imgs = sorted(p for p in images_dir.rglob("*")
#                   if p.suffix in SUPPORTED_EXTS and not p.name.startswith("."))
#     if not imgs:
#         log.error(f"No images in {images_dir}")
#         sys.exit(1)

#     configure_gpu()
#     _ = get_deepface()

#     test_img = str(imgs[0])
#     tmp      = prep_single(test_img, 0)

#     log.info("=" * 60)
#     log.info(f"TEST MODE")
#     log.info(f"  Image : {imgs[0].name}")
#     log.info(f"  Model : {model}")
#     log.info("=" * 60)

#     any_ok = False
#     for det in [DETECTOR] + FALLBACK_DETS:
#         t0 = time.time()
#         try:
#             faces = _represent(tmp, det, model)
#             dt    = time.time() - t0
#             if faces:
#                 dim  = len(faces[0]["embedding"])
#                 conf = faces[0].get("face_confidence", 1.0)
#                 log.info(f"  ✅  [{det:<12}]  {len(faces)} face(s)  dim={dim}  conf={conf:.3f}  {dt:.2f}s")
#                 any_ok = True
#             else:
#                 log.info(f"  ✗   [{det:<12}]  no faces  {dt:.2f}s")
#         except Exception as e:
#             dt = time.time() - t0
#             log.info(f"  ✗   [{det:<12}]  error: {e}  {dt:.2f}s")

#     if tmp != test_img and os.path.exists(tmp):
#         os.remove(tmp)

#     log.info("=" * 60)
#     if any_ok:
#         log.info("Test passed! Run without --test to process all images.")
#     else:
#         log.warning("All detectors failed. Check that the image has a clear frontal face.")


# # ═══════════════════════════════════════════════════════════════════════════════
# #  MAIN
# # ═══════════════════════════════════════════════════════════════════════════════

# def main():
#     parser = argparse.ArgumentParser(
#         description="FaceVault Image Processor — RetinaFace + ArcFace + GPU"
#     )
#     parser.add_argument("--images-dir",  default="images",
#                         help="Folder containing source images (default: images/)")
#     parser.add_argument("--data-dir",    default="data",
#                         help="Output folder for embeddings.json (default: data/)")
#     parser.add_argument("--model",       default=MODEL_NAME,
#                         choices=["ArcFace","Facenet512","Facenet","DeepFace","SFace"],
#                         help="Embedding model (default: ArcFace)")
#     parser.add_argument("--detector",    default=None,
#                         choices=["retinaface","mtcnn","opencv","ssd"],
#                         help="Force a detector (default: auto retinaface→mtcnn→opencv)")
#     parser.add_argument("--threshold",   type=float, default=COSINE_THRESHOLD,
#                         help="Cosine similarity threshold (default: 0.45)")
#     parser.add_argument("--batch-size",  type=int,   default=BATCH_SIZE,
#                         help="Images preprocessed per batch (default: 6)")
#     parser.add_argument("--min-conf",    type=float, default=MIN_FACE_CONF,
#                         help="Minimum face confidence to keep (default: 0.85)")
#     parser.add_argument("--augment",     action="store_true",
#                         help="Retry failed images with flipped/brightened variants")
#     parser.add_argument("--save-crops",  action="store_true",
#                         help="Save face crops to data/faces/{personId}/")
#     parser.add_argument("--test",        action="store_true",
#                         help="Test all detectors on the first image and exit")
#     parser.add_argument("--debug",       action="store_true",
#                         help="Show verbose per-detector logs")
#     args = parser.parse_args()

#     if args.debug:
#         log.setLevel(logging.DEBUG)

#     images_dir = Path(args.images_dir).resolve()
#     data_dir   = Path(args.data_dir).resolve()
#     faces_dir  = data_dir / "faces"
#     data_dir.mkdir(parents=True, exist_ok=True)
#     TMP_DIR.mkdir(parents=True, exist_ok=True)

#     # ── Test mode ──────────────────────────────────────────────────────────────
#     if args.test:
#         run_test(images_dir, args.model)
#         return

#     # ── Collect images ─────────────────────────────────────────────────────────
#     image_paths = sorted(
#         p for p in images_dir.rglob("*")
#         if p.suffix in SUPPORTED_EXTS and not p.name.startswith(".")
#         and "_prep" not in p.name
#     )
#     if not image_paths:
#         log.error(f"No images found in {images_dir}")
#         log.error(f"Supported formats: {', '.join(SUPPORTED_EXTS)}")
#         sys.exit(1)

#     # ── GPU + models ───────────────────────────────────────────────────────────
#     use_gpu = configure_gpu()

#     log.info("╔" + "═" * 58 + "╗")
#     log.info(f"║  Images    : {len(image_paths):<44}║")
#     log.info(f"║  Model     : {args.model:<44}║")
#     log.info(f"║  Detector  : {args.detector or 'auto (retinaface → mtcnn → opencv)':<44}║")
#     log.info(f"║  Threshold : {args.threshold:<44}║")
#     log.info(f"║  Min conf  : {args.min_conf:<44}║")
#     log.info(f"║  Augment   : {str(args.augment):<44}║")
#     log.info(f"║  Device    : {'GPU ✓' if use_gpu else 'CPU':<44}║")
#     log.info("╚" + "═" * 58 + "╝")

#     log.info("Loading DeepFace + model weights (first run ~200 MB) ...")
#     t_load = time.time()
#     _ = get_deepface()
#     log.info(f"Models loaded in {time.time() - t_load:.1f}s")
#     log.info("Starting extraction ...")
#     log.info("-" * 60)

#     # ── Main processing loop ───────────────────────────────────────────────────
#     records:      list[dict] = []
#     clusterer  = IdentityClusterer(threshold=args.threshold)
#     t0         = time.time()
#     total      = len(image_paths)
#     detected   = 0
#     skipped    = 0
#     low_conf   = 0

#     for batch_start in range(0, total, args.batch_size):
#         batch = image_paths[batch_start: batch_start + args.batch_size]

#         # Parallel preprocessing
#         prep_paths = preprocess_batch_parallel(batch, batch_start)

#         for i, (orig, prep) in enumerate(zip(batch, prep_paths)):
#             gidx = batch_start + i + 1
#             name = orig.name

#             try:
#                 faces, used_det = extract_faces(
#                     prep, args.model, args.detector,
#                     augment=args.augment, idx=batch_start + i
#                 )

#                 if not faces:
#                     log.info(f"  [{gidx:>3}/{total}] {name:<40}  ✗ no face")
#                     skipped += 1
#                     continue

#                 # Filter low-confidence detections
#                 faces_ok = [f for f in faces
#                             if f.get("face_confidence", 1.0) >= args.min_conf]
#                 if not faces_ok:
#                     log.info(f"  [{gidx:>3}/{total}] {name:<40}  ✗ low confidence")
#                     low_conf += 1
#                     skipped  += 1
#                     continue

#                 detected += len(faces_ok)
#                 avg_conf  = sum(f.get("face_confidence", 1.0) for f in faces_ok) / len(faces_ok)
#                 log.info(
#                     f"  [{gidx:>3}/{total}] {name:<40}"
#                     f"  ✓ {len(faces_ok)} face(s)"
#                     f"  [{used_det}]"
#                     f"  conf={avg_conf:.2f}"
#                 )

#                 for fi, fd in enumerate(faces_ok):
#                     emb    = fd.get("embedding", [])
#                     region = fd.get("facial_area", {})
#                     conf   = fd.get("face_confidence", 1.0)

#                     if not emb:
#                         continue

#                     pid, cluster_sim = clusterer.add(emb)

#                     records.append({
#                         "image":       name,
#                         "personId":    pid,
#                         "faceIndex":   fi,
#                         "embedding":   emb,
#                         "region":      region,
#                         "confidence":  round(conf, 4),
#                         "clusterSim":  round(cluster_sim, 4),
#                         "detector":    used_det,
#                         "model":       args.model,
#                     })

#                     if args.save_crops:
#                         save_face_crop(str(orig), region, pid, fi, faces_dir)

#             except Exception as e:
#                 log.warning(f"  [{gidx:>3}/{total}] {name}  ERROR: {e}")
#                 skipped += 1

#             finally:
#                 if prep != str(orig) and os.path.exists(prep):
#                     try: os.remove(prep)
#                     except: pass

#         # Batch summary + ETA
#         done    = batch_start + len(batch)
#         elapsed = time.time() - t0
#         rate    = done / elapsed if elapsed > 0 else 0
#         eta     = (elapsed / done) * (total - done) if done > 0 else 0
#         log.info(f"  ── {done}/{total} done │ {rate:.1f} img/s │ ETA {eta:.0f}s ──")

#     # ── Clean up temp dir ──────────────────────────────────────────────────────
#     try:
#         shutil.rmtree(str(TMP_DIR), ignore_errors=True)
#     except: pass

#     # ── Save embeddings.json ───────────────────────────────────────────────────
#     out_path = data_dir / "embeddings.json"
#     with open(out_path, "w") as f:
#         json.dump(records, f, indent=2)

#     # ── Save face_map.json (human-readable identity map) ──────────────────────
#     summary    = clusterer.summary()
#     pid_images: dict[str, list] = {}
#     for r in records:
#         pid_images.setdefault(r["personId"], [])
#         if r["image"] not in pid_images[r["personId"]]:
#             pid_images[r["personId"]].append(r["image"])

#     face_map = {
#         pid: {
#             "photoCount": count,
#             "photos":     pid_images.get(pid, []),
#         }
#         for pid, count in sorted(summary.items())
#     }
#     with open(data_dir / "face_map.json", "w") as f:
#         json.dump(face_map, f, indent=2)

#     # ── Final report ───────────────────────────────────────────────────────────
#     elapsed = time.time() - t0
#     log.info("╔" + "═" * 58 + "╗")
#     log.info(f"║  ✅  DONE in {elapsed:.0f}s  ({elapsed / total:.1f}s/image){'':>26}║")
#     log.info("╠" + "═" * 58 + "╣")
#     log.info(f"║  Faces detected   : {detected:<38}║")
#     log.info(f"║  Images skipped   : {skipped:<38}║")
#     log.info(f"║  Unique persons   : {len(summary):<38}║")
#     log.info(f"║  Output           : {str(out_path):<38}║")
#     log.info("╠" + "═" * 58 + "╣")
#     for pid, count in sorted(summary.items()):
#         photos = ", ".join(pid_images.get(pid, [])[:3])
#         if len(pid_images.get(pid, [])) > 3:
#             photos += f" (+{len(pid_images[pid])-3} more)"
#         log.info(f"║  {pid:<8} : {count:>3} photo(s)  {photos:<30}║"[:62] + "║")
#     log.info("╚" + "═" * 58 + "╝")

#     if detected == 0:
#         log.warning("")
#         log.warning("⚠  Zero faces detected. Troubleshooting steps:")
#         log.warning("   1. python3 backend/scripts/process_images.py --test")
#         log.warning("   2. python3 backend/scripts/process_images.py --augment")
#         log.warning("   3. python3 backend/scripts/process_images.py --min-conf 0.5")
#         log.warning("   4. Ensure images have clear, well-lit frontal faces")


# if __name__ == "__main__":
#     main()

#!/usr/bin/env python3
"""
╔══════════════════════════════════════════════════════════════╗
║        FaceVault  —  Image Processor  (GPU Edition)         ║
║  Detector : RetinaFace  (highest accuracy)                  ║
║  Embedder : ArcFace / Facenet512 (512-dim vectors)          ║
║  Device   : GPU (auto) → CPU fallback                       ║
╚══════════════════════════════════════════════════════════════╝

Features
--------
  • RetinaFace face detection with landmark alignment
  • Multiple augmentation passes (original + flipped + brightened)
    to catch faces missed in the first pass
  • Generates thumbnails (320px) & compressed web images (1280px)
    to dramatically speed up frontend rendering
  • Face region cropping saved to /data/faces/ for visual mapping
  • Cosine-similarity identity clustering
  • Full GPU acceleration via TensorFlow
  • Detailed progress + ETA + per-image confidence scores
  • embeddings.json  →  used by FastAPI at runtime
  • face_map.json    →  human-readable identity map

Usage
-----
  python process_images.py
  python process_images.py --model ArcFace
  python process_images.py --threshold 0.40
  python process_images.py --skip-web-assets
  python process_images.py --test
  python process_images.py --augment      # extra passes
  python process_images.py --debug        # verbose logs
"""

from __future__ import annotations

import os, sys, json, time, argparse, logging, warnings, shutil, tempfile
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Callable, Optional

# ── Silence all TF/CUDA noise before any TF import ────────────────────────────
os.environ.update({
    "TF_CPP_MIN_LOG_LEVEL":         "3",
    "TF_ENABLE_ONEDNN_OPTS":        "0",
    "TF_FORCE_GPU_ALLOW_GROWTH":    "true",
    "AUTOGRAPH_VERBOSITY":          "0",
    "TF_GPU_THREAD_MODE":           "gpu_private",
})
warnings.filterwarnings("ignore")
logging.getLogger("tensorflow").setLevel(logging.ERROR)
logging.getLogger("deepface").setLevel(logging.ERROR)

import numpy as np
from PIL import Image, ImageOps, ImageEnhance

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(message)s",
    datefmt="%H:%M:%S",
)
log = logging.getLogger("facevault")

# ═══════════════════════════════════════════════════════════════════════════════
#  CONSTANTS
# ═══════════════════════════════════════════════════════════════════════════════

SUPPORTED_EXTS   = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tiff",
                    ".JPG", ".JPEG", ".PNG", ".WEBP"}
MODEL_NAME       = "ArcFace"          # ArcFace | Facenet512 | Facenet
DETECTOR         = "retinaface"       # retinaface is the gold standard
FALLBACK_DETS    = ["mtcnn", "opencv"]
COSINE_THRESHOLD = 0.45               # ≥0.45 → same person
MAX_IMAGE_SIZE   = 960                # large enough to catch small faces
PREP_WORKERS     = 4                  # parallel image preprocessing threads
BATCH_SIZE       = 6                  # images per batch
MIN_FACE_CONF    = 0.85               # ignore low-confidence detections
TMP_DIR          = Path(tempfile.gettempdir()) / "fv_prep"

# Web Asset Sizes
THUMB_SIZE       = 320                # Max pixels for UI grids
COMPRESS_SIZE    = 1280               # Max pixels for full image view


# ═══════════════════════════════════════════════════════════════════════════════
#  GPU  SETUP
# ═══════════════════════════════════════════════════════════════════════════════

def configure_gpu() -> bool:
    import tensorflow as tf
    gpus = tf.config.list_physical_devices("GPU")
    if not gpus:
        log.warning("No GPU detected — falling back to CPU")
        return False
    for gpu in gpus:
        try:
            tf.config.experimental.set_memory_growth(gpu, True)
        except RuntimeError:
            pass
    log.info(f"GPU enabled: {len(gpus)} device(s) — {[g.name for g in gpus]}")
    return True


# ═══════════════════════════════════════════════════════════════════════════════
#  IMAGE  PREPROCESSING & WEB ASSETS
# ═══════════════════════════════════════════════════════════════════════════════

def prep_single(src: str, idx: int, data_dir: Optional[Path] = None, max_size: int = MAX_IMAGE_SIZE) -> str:
    """
    Open, EXIF-rotate, resize, and save to a temp JPEG.
    If data_dir is provided, also generates and saves thumbnails & compressed versions.
    Returns the temp path (caller must clean up).
    """
    TMP_DIR.mkdir(parents=True, exist_ok=True)
    try:
        img = Image.open(src)
        img = ImageOps.exif_transpose(img)   # fix phone-photo rotation
        img = img.convert("RGB")

        # --- Generate Web Assets (Thumbnails & Compressed) ---
        if data_dir:
            stem = Path(src).stem
            thumb_dir = data_dir / "thumbnails"
            comp_dir  = data_dir / "compressed"
            
            thumb_path = thumb_dir / f"{stem}.jpg"
            comp_path  = comp_dir / f"{stem}.jpg"

            if not (thumb_path.exists() and comp_path.exists()):
                # Compressed Version (for detailed viewing)
                comp_img = img.copy()
                comp_img.thumbnail((COMPRESS_SIZE, COMPRESS_SIZE), Image.LANCZOS)
                comp_img.save(comp_path, "JPEG", quality=85)

                # Thumbnail Version (for grids/fast loading)
                thumb_img = comp_img.copy()
                thumb_img.thumbnail((THUMB_SIZE, THUMB_SIZE), Image.LANCZOS)
                thumb_img.save(thumb_path, "JPEG", quality=80)
        # -----------------------------------------------------

        w, h = img.size
        if max(w, h) > max_size:
            scale = max_size / max(w, h)
            img = img.resize((int(w * scale), int(h * scale)), Image.LANCZOS)
        out = str(TMP_DIR / f"p{idx:06d}.jpg")
        img.save(out, "JPEG", quality=92)
        return out
    except Exception as e:
        log.debug(f"prep_single failed ({src}): {e}")
        return src


def make_augments(src_prep: str, idx: int) -> list[str]:
    """
    Generate augmented versions of a prep image:
      - horizontal flip       (catches profile faces on the other side)
      - slight brightness +20% (helps dark images)
    Returns list of temp paths (same dir as src_prep).
    """
    variants = []
    try:
        img = Image.open(src_prep).convert("RGB")

        # flip
        flipped = img.transpose(Image.FLIP_LEFT_RIGHT)
        p = str(TMP_DIR / f"p{idx:06d}_flip.jpg")
        flipped.save(p, "JPEG", quality=92)
        variants.append(p)

        # brighten
        bright = ImageEnhance.Brightness(img).enhance(1.2)
        p = str(TMP_DIR / f"p{idx:06d}_bright.jpg")
        bright.save(p, "JPEG", quality=92)
        variants.append(p)

    except Exception as e:
        log.debug(f"augment failed: {e}")

    return variants


def preprocess_batch_parallel(paths: list[Path], start: int, data_dir: Optional[Path] = None) -> list[str]:
    """Resize all images in a batch and generate web assets using a thread pool."""
    out = [None] * len(paths)
    with ThreadPoolExecutor(max_workers=PREP_WORKERS) as ex:
        futs = {ex.submit(prep_single, str(p), start + i, data_dir): i
                for i, p in enumerate(paths)}
        for f in as_completed(futs):
            out[futs[f]] = f.result()
    return out


# ═══════════════════════════════════════════════════════════════════════════════
#  DEEPFACE  WRAPPER
# ═══════════════════════════════════════════════════════════════════════════════

_DF = None

def get_deepface():
    global _DF
    if _DF is None:
        from deepface import DeepFace
        _DF = DeepFace
    return _DF


def _represent(img_path: str, detector: str, model: str) -> list[dict]:
    """Single call to DeepFace.represent with full settings."""
    DF = get_deepface()
    return DF.represent(
        img_path          = img_path,
        model_name        = model,
        detector_backend  = detector,
        enforce_detection = True,
        align             = True,
        normalization     = "ArcFace" if model == "ArcFace" else "base",
    ) or []


def extract_faces(prep_path: str, model: str,
                  forced_det: Optional[str] = None,
                  augment: bool = False,
                  idx: int = 0) -> tuple[list[dict], str]:
    """
    Run face extraction with automatic detector fallback.
    If augment=True, retry failed images with flipped/brightened variants.
    Returns (face_list, detector_used).
    """
    detectors = [forced_det] if forced_det else [DETECTOR] + FALLBACK_DETS

    # ── Pass 1: try each detector on the original ──────────────────────────
    for det in detectors:
        try:
            faces = _represent(prep_path, det, model)
            if faces:
                return faces, det
        except Exception as e:
            log.debug(f"  [{det}] original failed: {e}")

    # ── Pass 2: augmented variants ──────────────────────────────────────────
    if augment:
        for aug_path in make_augments(prep_path, idx):
            for det in detectors:
                try:
                    faces = _represent(aug_path, det, model)
                    if faces:
                        log.debug(f"  Found face in augmented variant ({aug_path})")
                        # Clean up other augments
                        try: os.remove(aug_path)
                        except: pass
                        return faces, det + "+aug"
                except Exception as e:
                    log.debug(f"  [{det}] augment failed: {e}")
            try: os.remove(aug_path)
            except: pass

    return [], None


# ═══════════════════════════════════════════════════════════════════════════════
#  FACE  CROP  SAVER  (visual map)
# ═══════════════════════════════════════════════════════════════════════════════

def save_face_crop(src_image: str, region: dict, person_id: str,
                   face_idx: int, faces_dir: Path):
    """
    Crop the detected face region from the original image and save it to
    /data/faces/{personId}/  for visual inspection.
    """
    try:
        faces_dir.mkdir(parents=True, exist_ok=True)
        person_dir = faces_dir / person_id
        person_dir.mkdir(exist_ok=True)

        img = Image.open(src_image).convert("RGB")
        img = ImageOps.exif_transpose(img)

        x  = region.get("x",  region.get("left",   0))
        y  = region.get("y",  region.get("top",    0))
        w  = region.get("w",  region.get("width",  100))
        h  = region.get("h",  region.get("height", 100))

        # Add 20% padding around the face
        pad_x = int(w * 0.20)
        pad_y = int(h * 0.20)
        iw, ih = img.size
        x1 = max(0, x - pad_x)
        y1 = max(0, y - pad_y)
        x2 = min(iw, x + w + pad_x)
        y2 = min(ih, y + h + pad_y)

        crop = img.crop((x1, y1, x2, y2))
        crop = crop.resize((160, 160), Image.LANCZOS)

        stem = Path(src_image).stem
        out  = person_dir / f"{stem}_f{face_idx}.jpg"
        crop.save(str(out), "JPEG", quality=88)
    except Exception as e:
        log.debug(f"Face crop save failed: {e}")


# ═══════════════════════════════════════════════════════════════════════════════
#  IDENTITY  CLUSTERING
# ═══════════════════════════════════════════════════════════════════════════════

class IdentityClusterer:
    """Greedy cosine-similarity clustering with running centroid updates."""

    def __init__(self, threshold: float):
        self.threshold = threshold
        self.clusters: list[dict] = []

    def _sim(self, a: np.ndarray, b: np.ndarray) -> float:
        n = np.linalg.norm(a) * np.linalg.norm(b)
        return float(np.dot(a, b) / n) if n > 0 else 0.0

    def _next_person_id(self) -> str:
        max_n = 0
        for c in self.clusters:
            pid = c["personId"]
            if pid.startswith("p") and pid[1:].isdigit():
                max_n = max(max_n, int(pid[1:]))
        return f"p{max_n + 1}"

    def load_from_records(self, records: list[dict]) -> None:
        """Rebuild cluster centroids from existing embeddings (incremental runs)."""
        by_person: dict[str, list[list]] = {}
        for rec in records:
            pid = rec.get("personId")
            emb = rec.get("embedding")
            if pid and emb:
                by_person.setdefault(pid, []).append(emb)

        def _pid_key(pid: str) -> int:
            return int(pid[1:]) if pid.startswith("p") and pid[1:].isdigit() else 0

        for pid in sorted(by_person.keys(), key=_pid_key):
            embs = by_person[pid]
            centroid = np.mean(
                [np.array(e, dtype=np.float32) for e in embs], axis=0
            ).tolist()
            self.clusters.append({
                "personId": pid,
                "centroid": centroid,
                "count": len(embs),
            })

    def add(self, embedding: list) -> tuple[str, float]:
        emb = np.array(embedding, dtype=np.float32)
        best_idx, best_sim = None, -1.0

        for i, c in enumerate(self.clusters):
            sim = self._sim(emb, np.array(c["centroid"], dtype=np.float32))
            if sim > best_sim:
                best_sim, best_idx = sim, i

        if best_idx is not None and best_sim >= self.threshold:
            c   = self.clusters[best_idx]
            n   = c["count"]
            new = (np.array(c["centroid"]) * n + emb) / (n + 1)
            c["centroid"] = new.tolist()
            c["count"]   += 1
            return c["personId"], best_sim

        pid = self._next_person_id()
        self.clusters.append({
            "personId": pid,
            "centroid": embedding[:],
            "count":    1,
        })
        return pid, 1.0

    def summary(self) -> dict[str, int]:
        return {c["personId"]: c["count"] for c in self.clusters}


# ═══════════════════════════════════════════════════════════════════════════════
#  TEST  MODE
# ═══════════════════════════════════════════════════════════════════════════════

def run_test(images_dir: Path, model: str):
    imgs = sorted(p for p in images_dir.rglob("*")
                  if p.suffix in SUPPORTED_EXTS and not p.name.startswith("."))
    if not imgs:
        log.error(f"No images in {images_dir}")
        sys.exit(1)

    configure_gpu()
    _ = get_deepface()

    test_img = str(imgs[0])
    tmp      = prep_single(test_img, 0)

    log.info("=" * 60)
    log.info(f"TEST MODE")
    log.info(f"  Image : {imgs[0].name}")
    log.info(f"  Model : {model}")
    log.info("=" * 60)

    any_ok = False
    for det in [DETECTOR] + FALLBACK_DETS:
        t0 = time.time()
        try:
            faces = _represent(tmp, det, model)
            dt    = time.time() - t0
            if faces:
                dim  = len(faces[0]["embedding"])
                conf = faces[0].get("face_confidence", 1.0)
                log.info(f"  ✅  [{det:<12}]  {len(faces)} face(s)  dim={dim}  conf={conf:.3f}  {dt:.2f}s")
                any_ok = True
            else:
                log.info(f"  ✗   [{det:<12}]  no faces  {dt:.2f}s")
        except Exception as e:
            dt = time.time() - t0
            log.info(f"  ✗   [{det:<12}]  error: {e}  {dt:.2f}s")

    if tmp != test_img and os.path.exists(tmp):
        os.remove(tmp)

    log.info("=" * 60)
    if any_ok:
        log.info("Test passed! Run without --test to process all images.")
    else:
        log.warning("All detectors failed. Check that the image has a clear frontal face.")


# ═══════════════════════════════════════════════════════════════════════════════
#  PROGRAMMATIC API (used by FastAPI photographer upload)
# ═══════════════════════════════════════════════════════════════════════════════

ProgressCallback = Callable[[int, int, str, str], None]

PROCESSED_MANIFEST = "processed_images.json"


def _manifest_path(data_dir: Path) -> Path:
    return data_dir / PROCESSED_MANIFEST


def load_processed_manifest(data_dir: Path) -> dict[str, dict]:
    path = _manifest_path(data_dir)
    if path.exists():
        try:
            return json.loads(path.read_text())
        except Exception:
            pass
    return {}


def get_processed_filenames(data_dir: Path) -> set[str]:
    """Filenames already processed (includes images with no face detected)."""
    processed = set(load_processed_manifest(data_dir).keys())
    emb_path = data_dir / "embeddings.json"
    if emb_path.exists():
        try:
            for rec in json.loads(emb_path.read_text()):
                img = rec.get("image")
                if img:
                    processed.add(img)
        except Exception:
            pass
    return processed


def save_processed_manifest(data_dir: Path, manifest: dict[str, dict]) -> None:
    with open(_manifest_path(data_dir), "w") as f:
        json.dump(manifest, f, indent=2)


def collect_image_paths(images_dir: Path) -> list[Path]:
    return sorted(
        p for p in images_dir.rglob("*")
        if p.is_file()
        and p.suffix in SUPPORTED_EXTS
        and not p.name.startswith(".")
        and "_prep" not in p.name
    )


def select_images_to_process(
    images_dir: Path,
    data_dir: Path,
    *,
    only_files: Optional[list[str]] = None,
    reprocess_all: bool = False,
) -> list[Path]:
    """Return image paths that still need processing."""
    all_by_name = {p.name: p for p in collect_image_paths(images_dir)}
    if not all_by_name:
        return []

    if reprocess_all:
        if only_files:
            return [all_by_name[f] for f in only_files if f in all_by_name]
        return list(all_by_name.values())

    processed = get_processed_filenames(data_dir)

    if only_files:
        return [
            all_by_name[f] for f in only_files
            if f in all_by_name and f not in processed
        ]

    return [p for name, p in sorted(all_by_name.items()) if name not in processed]


def _build_face_map(records: list[dict], summary: dict[str, int]) -> dict:
    pid_images: dict[str, list] = {}
    for r in records:
        pid_images.setdefault(r["personId"], [])
        if r["image"] not in pid_images[r["personId"]]:
            pid_images[r["personId"]].append(r["image"])
    return {
        pid: {
            "photoCount": summary.get(pid, len(pid_images.get(pid, []))),
            "photos": pid_images.get(pid, []),
        }
        for pid in sorted(summary.keys())
    }


def run_processing(
    images_dir: Path,
    data_dir: Path,
    *,
    model: str = MODEL_NAME,
    detector: Optional[str] = None,
    threshold: float = COSINE_THRESHOLD,
    batch_size: int = BATCH_SIZE,
    min_conf: float = MIN_FACE_CONF,
    augment: bool = False,
    save_crops: bool = False,
    skip_web_assets: bool = False,
    on_progress: Optional[ProgressCallback] = None,
    only_files: Optional[list[str]] = None,
    reprocess_all: bool = False,
) -> dict:
    """
    Process images and update embeddings.json + face_map.json.

    By default only processes NEW images (not in processed_images.json / embeddings).
    Pass only_files=[...] to limit to specific uploads.
    Pass reprocess_all=True to re-run on every image and replace the index.
    """
    images_dir = Path(images_dir).resolve()
    data_dir = Path(data_dir).resolve()
    faces_dir = data_dir / "faces"
    data_dir.mkdir(parents=True, exist_ok=True)
    TMP_DIR.mkdir(parents=True, exist_ok=True)

    web_assets_dir = None
    if not skip_web_assets:
        web_assets_dir = data_dir
        (data_dir / "thumbnails").mkdir(parents=True, exist_ok=True)
        (data_dir / "compressed").mkdir(parents=True, exist_ok=True)

    image_paths = select_images_to_process(
        images_dir, data_dir, only_files=only_files, reprocess_all=reprocess_all,
    )
    if not image_paths:
        already = len(get_processed_filenames(data_dir))
        return {
            "total_images": 0,
            "new_images_processed": 0,
            "already_processed": already,
            "faces_detected": 0,
            "images_skipped": 0,
            "persons_found": 0,
            "elapsed_seconds": 0,
            "embeddings_path": str(data_dir / "embeddings.json"),
            "message": "No new images to process — all uploads are already indexed.",
            "incremental": not reprocess_all,
        }

    emb_path = data_dir / "embeddings.json"
    existing_records: list[dict] = []
    if not reprocess_all and emb_path.exists():
        try:
            existing_records = json.loads(emb_path.read_text())
        except Exception:
            existing_records = []

    manifest = {} if reprocess_all else load_processed_manifest(data_dir)

    use_gpu = configure_gpu()

    log.info("╔" + "═" * 58 + "╗")
    log.info(f"║  New images: {len(image_paths):<42}║")
    log.info(f"║  Existing   : {len(existing_records):<42}║")
    log.info(f"║  Model      : {model:<42}║")
    log.info(f"║  Detector   : {detector or 'auto (retinaface → mtcnn → opencv)':<42}║")
    log.info(f"║  Device     : {'GPU ✓' if use_gpu else 'CPU':<42}║")
    log.info("╚" + "═" * 58 + "╝")

    log.info("Loading DeepFace + model weights …")
    t_load = time.time()
    _ = get_deepface()
    log.info(f"Models loaded in {time.time() - t_load:.1f}s")

    new_records: list[dict] = []
    clusterer = IdentityClusterer(threshold=threshold)
    if existing_records and not reprocess_all:
        clusterer.load_from_records(existing_records)

    t0 = time.time()
    total = len(image_paths)
    detected = 0
    skipped = 0
    done_count = 0
    now_iso = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())

    if on_progress:
        on_progress(0, total, "", f"Processing {total} new image(s)…")

    for batch_start in range(0, total, batch_size):
        batch = image_paths[batch_start: batch_start + batch_size]
        prep_paths = preprocess_batch_parallel(batch, batch_start, web_assets_dir)

        for i, (orig, prep) in enumerate(zip(batch, prep_paths)):
            gidx = batch_start + i + 1
            name = orig.name
            stem = orig.stem

            try:
                faces, used_det = extract_faces(
                    prep, model, detector,
                    augment=augment, idx=batch_start + i
                )

                if not faces:
                    log.info(f"  [{gidx:>3}/{total}] {name:<40}  ✗ no face")
                    skipped += 1
                    manifest[name] = {
                        "status": "skipped",
                        "reason": "no_face",
                        "processedAt": now_iso,
                    }
                else:
                    faces_ok = [f for f in faces
                                if f.get("face_confidence", 1.0) >= min_conf]
                    if not faces_ok:
                        log.info(f"  [{gidx:>3}/{total}] {name:<40}  ✗ low confidence")
                        skipped += 1
                        manifest[name] = {
                            "status": "skipped",
                            "reason": "low_confidence",
                            "processedAt": now_iso,
                        }
                    else:
                        detected += len(faces_ok)
                        avg_conf = sum(f.get("face_confidence", 1.0) for f in faces_ok) / len(faces_ok)
                        log.info(
                            f"  [{gidx:>3}/{total}] {name:<40}"
                            f"  ✓ {len(faces_ok)} face(s) [{used_det}] conf={avg_conf:.2f}"
                        )

                        for fi, fd in enumerate(faces_ok):
                            emb = fd.get("embedding", [])
                            region = fd.get("facial_area", {})
                            conf = fd.get("face_confidence", 1.0)
                            if not emb:
                                continue
                            pid, cluster_sim = clusterer.add(emb)
                            new_records.append({
                                "image": name,
                                "thumbnail": f"{stem}.jpg",
                                "compressed": f"{stem}.jpg",
                                "personId": pid,
                                "faceIndex": fi,
                                "embedding": emb,
                                "region": region,
                                "confidence": round(conf, 4),
                                "clusterSim": round(cluster_sim, 4),
                                "detector": used_det,
                                "model": model,
                            })
                            if save_crops:
                                save_face_crop(str(orig), region, pid, fi, faces_dir)
                        manifest[name] = {
                            "status": "ok",
                            "faces": len(faces_ok),
                            "processedAt": now_iso,
                        }

            except Exception as e:
                log.warning(f"  [{gidx:>3}/{total}] {name}  ERROR: {e}")
                skipped += 1
                manifest[name] = {
                    "status": "error",
                    "reason": str(e),
                    "processedAt": now_iso,
                }

            finally:
                done_count += 1
                if on_progress:
                    on_progress(done_count, total, name, f"Processed {done_count}/{total}")
                if prep != str(orig) and os.path.exists(prep):
                    try:
                        os.remove(prep)
                    except OSError:
                        pass

    try:
        shutil.rmtree(str(TMP_DIR), ignore_errors=True)
    except OSError:
        pass

    save_processed_manifest(data_dir, manifest)

    if reprocess_all:
        all_records = new_records
    else:
        if only_files:
            keep = [r for r in existing_records if r.get("image") not in set(only_files)]
        else:
            keep = existing_records
        all_records = keep + new_records

    out_path = data_dir / "embeddings.json"
    with open(out_path, "w") as f:
        json.dump(all_records, f, indent=2)

    summary = clusterer.summary()
    face_map = _build_face_map(all_records, summary)
    with open(data_dir / "face_map.json", "w") as f:
        json.dump(face_map, f, indent=2)

    elapsed = time.time() - t0
    msg = (
        f"Done in {elapsed:.0f}s — {total} new image(s), {detected} faces, "
        f"{len(summary)} persons, {skipped} skipped"
    )
    log.info(msg)

    return {
        "total_images": total,
        "new_images_processed": total,
        "faces_detected": detected,
        "images_skipped": skipped,
        "persons_found": len(summary),
        "elapsed_seconds": round(elapsed, 1),
        "embeddings_path": str(out_path),
        "message": msg,
        "incremental": not reprocess_all,
    }


# ═══════════════════════════════════════════════════════════════════════════════
#  MAIN (CLI)
# ═══════════════════════════════════════════════════════════════════════════════

def main():
    parser = argparse.ArgumentParser(
        description="FaceVault Image Processor — RetinaFace + ArcFace + GPU"
    )
    parser.add_argument("--images-dir",  default="../../images",
                        help="Folder containing source images (default: ../../images)")
    parser.add_argument("--data-dir",    default="../../data",
                        help="Output folder for embeddings.json (default: ../../data)")
    parser.add_argument("--model",       default=MODEL_NAME,
                        choices=["ArcFace","Facenet512","Facenet","DeepFace","SFace"],
                        help="Embedding model (default: ArcFace)")
    parser.add_argument("--detector",    default=None,
                        choices=["retinaface","mtcnn","opencv","ssd"],
                        help="Force a detector (default: auto retinaface→mtcnn→opencv)")
    parser.add_argument("--threshold",   type=float, default=COSINE_THRESHOLD,
                        help="Cosine similarity threshold (default: 0.45)")
    parser.add_argument("--batch-size",  type=int,   default=BATCH_SIZE,
                        help="Images preprocessed per batch (default: 6)")
    parser.add_argument("--min-conf",    type=float, default=MIN_FACE_CONF,
                        help="Minimum face confidence to keep (default: 0.85)")
    parser.add_argument("--augment",     action="store_true",
                        help="Retry failed images with flipped/brightened variants")
    parser.add_argument("--save-crops",  action="store_true",
                        help="Save face crops to data/faces/{personId}/")
    parser.add_argument("--skip-web-assets", action="store_true",
                        help="Skip generating web thumbnails and compressed images")
    parser.add_argument("--test",        action="store_true",
                        help="Test all detectors on the first image and exit")
    parser.add_argument("--debug",       action="store_true",
                        help="Show verbose per-detector logs")
    parser.add_argument("--reprocess-all", action="store_true",
                        help="Reprocess every image and rebuild the full index")
    parser.add_argument("--files",       nargs="*", default=None,
                        help="Only process these filenames (must exist in images dir)")
    args = parser.parse_args()

    if args.debug:
        log.setLevel(logging.DEBUG)

    images_dir = Path(args.images_dir).resolve()
    data_dir   = Path(args.data_dir).resolve()

    if args.test:
        run_test(images_dir, args.model)
        return

    result = run_processing(
        images_dir=images_dir,
        data_dir=data_dir,
        model=args.model,
        detector=args.detector,
        threshold=args.threshold,
        batch_size=args.batch_size,
        min_conf=args.min_conf,
        augment=args.augment,
        save_crops=args.save_crops,
        skip_web_assets=args.skip_web_assets,
        only_files=args.files,
        reprocess_all=args.reprocess_all,
    )
    if result.get("total_images", 0) == 0:
        log.info(result.get("message", "Nothing to process."))


if __name__ == "__main__":
    main()