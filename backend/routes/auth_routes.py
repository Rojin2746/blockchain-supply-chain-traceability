"""
Authentication Routes: Register, Login, Current User Profile
"""
import uuid
import secrets
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, HTTPException, status, Depends
from eth_account import Account
from eth_account.messages import encode_defunct
from web3 import Web3
from backend.database.db import db_manager
from backend.authentication.auth import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_user
)
from backend.schemas.schemas import (
    UserRegisterRequest,
    UserLoginRequest,
    TokenResponse,
    UserResponse,
    WalletChallengeRequest,
    WalletChallengeResponse,
    WalletUpdateRequest
)
from backend.services.blockchain_service import HARDHAT_ACCOUNTS, blockchain_service

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

@router.post("/register", response_model=TokenResponse)
async def register(req: UserRegisterRequest):
    # Check if email exists
    existing = db_manager.users.find_one({"email": req.email.lower()})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Account with email {req.email} already exists."
        )

    role_upper = req.role.upper()
    valid_roles = ["ADMIN", "MANUFACTURER", "SUPPLIER", "DISTRIBUTOR", "RETAILER", "CUSTOMER"]
    if role_upper not in valid_roles:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid role '{req.role}'. Must be one of {valid_roles}."
        )

    # Resolve wallet address or assign from hardhat accounts if demo, or generate a fresh key
    wallet_address = req.wallet_address
    private_key = None
    if not wallet_address:
        if role_upper in HARDHAT_ACCOUNTS:
            wallet_address = HARDHAT_ACCOUNTS[role_upper]["address"]
            private_key = HARDHAT_ACCOUNTS[role_upper]["private_key"]
        else:
            # Generate deterministic or random wallet
            w3 = Web3()
            new_acct = w3.eth.account.create()
            wallet_address = new_acct.address
            private_key = new_acct.key.hex()
            # Fund wallet with 2 ETH so it can execute transactions
            try:
                blockchain_service.fund_account_if_needed(wallet_address, 2.0)
            except Exception:
                pass

    user_id = f"USR-{uuid.uuid4().hex[:8].upper()}"
    user_doc = {
        "user_id": user_id,
        "name": req.name,
        "email": req.email.lower(),
        "password_hash": hash_password(req.password),
        "role": role_upper,
        "wallet_address": Web3.to_checksum_address(wallet_address),
        "private_key": private_key,
        "status": "ACTIVE",
        "created_at": datetime.now(timezone.utc).isoformat()
    }

    db_manager.users.insert_one(user_doc)

    access_token = create_access_token({"sub": user_doc["email"], "role": user_doc["role"], "user_id": user_doc["user_id"]})
    user_resp = UserResponse(
        user_id=user_doc["user_id"],
        name=user_doc["name"],
        email=user_doc["email"],
        role=user_doc["role"],
        wallet_address=user_doc["wallet_address"],
        status=user_doc["status"],
        created_at=user_doc["created_at"]
    )

    return TokenResponse(access_token=access_token, user=user_resp)

@router.post("/login", response_model=TokenResponse)
async def login(req: UserLoginRequest):
    user = db_manager.users.find_one({"email": req.email.lower()})
    if not user or not verify_password(req.password, user.get("password_hash", "")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password."
        )

    access_token = create_access_token({"sub": user["email"], "role": user["role"], "user_id": user["user_id"]})
    user_resp = UserResponse(
        user_id=user["user_id"],
        name=user["name"],
        email=user["email"],
        role=user["role"],
        wallet_address=user["wallet_address"],
        status=user["status"],
        created_at=user.get("created_at", datetime.now(timezone.utc).isoformat())
    )

    return TokenResponse(access_token=access_token, user=user_resp)

@router.get("/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return UserResponse(
        user_id=current_user["user_id"],
        name=current_user["name"],
        email=current_user["email"],
        role=current_user["role"],
        wallet_address=current_user["wallet_address"],
        status=current_user.get("status", "ACTIVE"),
        created_at=current_user.get("created_at", "")
    )

@router.post("/wallet/challenge", response_model=WalletChallengeResponse)
async def create_wallet_challenge(
    req: WalletChallengeRequest,
    current_user: dict = Depends(get_current_user)
):
    try:
        checksummed = Web3.to_checksum_address(req.wallet_address)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid Ethereum wallet address format."
        )

    nonce = secrets.token_urlsafe(32)
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=5)

    message = (
        "TraceChain Wallet Verification\n"
        f"User ID: {current_user['user_id']}\n"
        f"Wallet Address: {checksummed}\n"
        f"Nonce: {nonce}\n"
        f"Expires At: {expires_at.isoformat()}\n"
        "Sign this message to prove ownership of this wallet. "
        "This signature does not authorize any blockchain transaction."
    )

    db_manager.users.update_one(
        {"user_id": current_user["user_id"]},
        {
            "$set": {
                "wallet_link_message": message,
                "wallet_link_expires_at": expires_at.isoformat()
            }
        }
    )

    return WalletChallengeResponse(message=message)


@router.post("/wallet", response_model=UserResponse)
async def update_wallet(
    req: WalletUpdateRequest,
    current_user: dict = Depends(get_current_user)
):
    try:
        checksummed = Web3.to_checksum_address(req.wallet_address)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid Ethereum wallet address format."
        )

    stored_message = current_user.get("wallet_link_message")
    expires_at_text = current_user.get("wallet_link_expires_at")

    if not stored_message or not expires_at_text:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active wallet verification challenge. Please request a new one."
        )

    if req.message != stored_message:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Wallet verification message does not match."
        )

    try:
        expires_at = datetime.fromisoformat(expires_at_text)
        if datetime.now(timezone.utc) >= expires_at:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Wallet verification challenge expired. Please request a new one."
            )

        recovered_address = Account.recover_message(
            encode_defunct(text=req.message),
            signature=req.signature
        )

        recovered_address = Web3.to_checksum_address(recovered_address)

        if recovered_address != checksummed:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="MetaMask signature does not match the requested wallet."
            )

    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid wallet signature. Please sign the verification message again."
        )

    db_manager.users.update_one(
        {"user_id": current_user["user_id"]},
        {
            "$set": {
                "wallet_address": checksummed,
                "wallet_link_message": None,
                "wallet_link_expires_at": None
            }
        }
    )

    return UserResponse(
        user_id=current_user["user_id"],
        name=current_user["name"],
        email=current_user["email"],
        role=current_user["role"],
        wallet_address=checksummed,
        status=current_user.get("status", "ACTIVE"),
        created_at=current_user.get("created_at", "")
    )