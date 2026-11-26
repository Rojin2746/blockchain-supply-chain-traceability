"""
QR Code Routes: Generation and Scanning
"""
import re
from urllib.parse import urlparse, parse_qs
from fastapi import APIRouter, HTTPException, status, Request
from backend.database.db import db_manager
from backend.services.qr_service import generate_product_qr_code
from backend.schemas.schemas import QRScanRequest, VerificationResponse
from backend.routes.product_routes import verify_product

router = APIRouter(prefix="/api/qr", tags=["QR Code"])

@router.post("/generate/{product_id}")
async def generate_qr(product_id: str):
    product = db_manager.products.find_one({"product_id": product_id})
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Product with ID '{product_id}' not found."
        )

    file_path, qr_data_uri, verify_url = generate_product_qr_code(product_id)

    # Update product record with QR details if missing
    db_manager.products.update_one(
        {"product_id": product_id},
        {"$set": {"qr_code_url": verify_url, "qr_data_uri": qr_data_uri}}
    )

    return {
        "product_id": product_id,
        "qr_data_uri": qr_data_uri,
        "verification_url": verify_url,
        "file_path": file_path
    }

@router.post("/scan", response_model=VerificationResponse)
async def scan_qr(req: QRScanRequest, request: Request):
    product_id = req.product_id

    # If raw content from scanner was passed (e.g., "http://localhost:5173/verify?product_id=PRD-101")
    if req.raw_content and not product_id:
        content = req.raw_content.strip()
        if "product_id=" in content:
            parsed = urlparse(content)
            params = parse_qs(parsed.query)
            if "product_id" in params:
                product_id = params["product_id"][0]
        elif content.startswith("PRD-") or "PRD" in content:
            # Extract pattern PRD-...
            match = re.search(r"PRD-[A-Za-z0-9\-]+", content)
            if match:
                product_id = match.group(0)
            else:
                product_id = content
        else:
            product_id = content

    if not product_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unable to extract valid Product ID from scan content."
        )

    return await verify_product(product_id=product_id, request=request)
