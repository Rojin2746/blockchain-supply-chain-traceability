"""
Pydantic Schemas for Request Validation and Response Serialization
"""
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any

class UserRegisterRequest(BaseModel):
    name: str = Field(..., min_length=2)
    email: str = Field(..., min_length=3)
    password: str = Field(..., min_length=6)
    role: str = Field(...)
    wallet_address: Optional[str] = None

class UserLoginRequest(BaseModel):
    email: str = Field(..., min_length=3)
    password: str = Field(...)

class WalletChallengeRequest(BaseModel):
    wallet_address: str = Field(..., min_length=42, max_length=42)


class WalletChallengeResponse(BaseModel):
    message: str


class WalletUpdateRequest(BaseModel):
    wallet_address: str = Field(..., min_length=42, max_length=42)
    message: str = Field(..., min_length=1)
    signature: str = Field(..., min_length=1)
class UserResponse(BaseModel):
    user_id: str
    name: str
    email: str
    role: str
    wallet_address: str
    status: str
    created_at: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class ProductCreateRequest(BaseModel):
    product_name: str = Field(..., min_length=2, example="Organic Coffee")
    category: str = Field(..., min_length=2, example="Beverages")
    batch_number: str = Field(..., min_length=2, example="BATCH-COF-2026")
    manufacturing_date: str = Field(..., example="2026-05-10")
    expiry_date: str = Field(..., example="2027-05-10")
    description: str = Field(..., example="Single origin fair-trade roasted coffee beans.")
    quantity: int = Field(..., gt=0, example=500)
    manufacturing_location: str = Field(..., example="Valle del Cauca, Colombia")
    product_id: Optional[str] = None
    tx_hash: Optional[str] = None
    block_number: Optional[int] = None
    metadata_hash: Optional[str] = None

class ProductTransferRequest(BaseModel):
    receiver_id: str = Field(..., example="USR-SUP-01")
    receiver_wallet: Optional[str] = None
    location: str = Field(..., example="Distribution Center - North Bay")
    notes: Optional[str] = Field(default="", example="Dispatched batch via climate-controlled truck")
    tx_hash: Optional[str] = None
    block_number: Optional[int] = None

class ProductStatusUpdateRequest(BaseModel):
    new_status: str
    location: Optional[str] = "Facility"
    notes: Optional[str] = ""
    tx_hash: Optional[str] = None
    block_number: Optional[int] = None

class QRScanRequest(BaseModel):
    raw_content: Optional[str] = None
    product_id: Optional[str] = None
    user_agent: Optional[str] = None
    ip_address: Optional[str] = None
    geo_location: Optional[str] = None

class OwnershipTimelineItem(BaseModel):
    owner_address: str
    owner_name: Optional[str] = None
    role: str
    location: str
    notes: Optional[str] = None
    timestamp: int
    date_formatted: str
    tx_hash: Optional[str] = None

class VerificationResponse(BaseModel):
    product_id: str
    status: str # "GREEN - VERIFIED" | "RED - INVALID" | "YELLOW - WARNING"
    status_code: str # "VERIFIED" | "INVALID" | "WARNING"
    message: str
    is_authentic: bool
    exists_on_chain: bool
    metadata_match: bool
    anomaly_detected: bool
    anomaly_reason: Optional[str] = None
    product_details: Optional[Dict[str, Any]] = None
    blockchain_record: Optional[Dict[str, Any]] = None
    history: List[OwnershipTimelineItem] = []
    scans_count: int = 1
