"""
QR Code Service: Generation, Encoding, Anomaly Detection & Metadata Integrity Hashing.
"""
import os
import io
import base64
import hashlib
import json
import qrcode
from PIL import Image
from typing import Dict, Any, Tuple
from datetime import datetime

UPLOADS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "uploads", "qr_codes"))
os.makedirs(UPLOADS_DIR, exist_ok=True)

FRONTEND_VERIFY_BASE_URL = os.getenv("FRONTEND_VERIFY_BASE_URL", "http://localhost:5173/verify")

def compute_canonical_metadata_hash(metadata: Dict[str, Any]) -> str:
    """
    Computes a deterministic SHA-256 hash over canonical product metadata.
    Fields included: product_id, product_name, category, batch_number, manufacturing_date, expiry_date, manufacturer_id
    """
    canonical_dict = {
        "product_id": str(metadata.get("product_id", "")).strip(),
        "product_name": str(metadata.get("product_name", "")).strip(),
        "category": str(metadata.get("category", "")).strip(),
        "batch_number": str(metadata.get("batch_number", "")).strip(),
        "manufacturing_date": str(metadata.get("manufacturing_date", "")).strip(),
        "expiry_date": str(metadata.get("expiry_date", "")).strip(),
        "manufacturer_id": str(metadata.get("manufacturer_id", "")).strip(),
    }
    canonical_json = json.dumps(canonical_dict, sort_keys=True, separators=(',', ':'))
    return hashlib.sha256(canonical_json.encode('utf-8')).hexdigest()

def generate_product_qr_code(product_id: str, verify_url: str = None) -> Tuple[str, str, str]:
    """
    Generates high-resolution QR code containing product verification URL.
    Returns: (file_path, base64_image_data_uri, verification_url)
    """
    url = verify_url or f"{FRONTEND_VERIFY_BASE_URL}?product_id={product_id}"

    qr = qrcode.QRCode(
        version=1,
        error_correction=qrcode.constants.ERROR_CORRECT_H,
        box_size=10,
        border=4,
    )
    qr.add_data(url)
    qr.make(fit=True)

    img = qr.make_image(fill_color="#0f172a", back_color="#ffffff")

    file_name = f"{product_id}.png"
    file_path = os.path.join(UPLOADS_DIR, file_name)
    img.save(file_path)

    # Convert to base64 Data URI
    buffered = io.BytesIO()
    img.save(buffered, format="PNG")
    b64_str = base64.b64encode(buffered.getvalue()).decode("utf-8")
    data_uri = f"data:image/png;base64,{b64_str}"

    return file_path, data_uri, url

def detect_scan_anomalies(previous_logs: list, current_timestamp: float) -> Tuple[bool, str]:
    """
    Analyzes historical scans for rapid repeated scans or suspicious duplicate patterns.
    Note: As noted in project requirements, scanning anomalies indicate potential duplication
    or shared QR screenshots, not conclusive proof of physical counterfeiting.
    """
    if not previous_logs:
        return False, "First recorded verification scan."

    recent_scans = [
        log for log in previous_logs
        if (current_timestamp - float(log.get("scan_timestamp", 0))) < 120 # within 2 minutes
    ]

    if len(recent_scans) >= 3:
        return True, "High-frequency duplicate scans detected within 2 minutes (potential QR duplication or replay attempt)."

    if len(previous_logs) > 50:
        return True, f"Unusually high scan count ({len(previous_logs)} scans) for this individual unit."

    return False, "Normal scan pattern."
