"""
Product Routes: Registration, Listing, Details, Ownership Transfer, History, Verification
"""
import logging
logger = logging.getLogger(__name__)
import uuid
import time
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, status, Depends, Request
from backend.database.db import db_manager
from backend.authentication.auth import get_current_user, require_roles
from backend.schemas.schemas import (
    ProductCreateRequest,
    ProductTransferRequest,
    ProductStatusUpdateRequest,
    VerificationResponse,
    OwnershipTimelineItem
)
from backend.services.blockchain_service import blockchain_service, HARDHAT_ACCOUNTS
from backend.services.qr_service import (
    compute_canonical_metadata_hash,
    generate_product_qr_code,
    detect_scan_anomalies
)

router = APIRouter(prefix="/api/products", tags=["Products"])

@router.post("", status_code=status.HTTP_201_CREATED)
async def create_product(
    req: ProductCreateRequest,
    current_user: dict = Depends(require_roles(["MANUFACTURER", "ADMIN"]))
):
    # 1. Generate or use client product ID
    if req.product_id:
        product_id = req.product_id
    else:
        clean_batch = req.batch_number.replace(" ", "").upper()
        product_id = f"PRD-{clean_batch}-{uuid.uuid4().hex[:6].upper()}"

    # Check for duplicate
    existing_db = db_manager.products.find_one({"product_id": product_id})
    if existing_db:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Product with ID {product_id} already exists."
        )

    # 2. Parse timestamps
    try:
        mfg_dt = datetime.fromisoformat(req.manufacturing_date)
        exp_dt = datetime.fromisoformat(req.expiry_date)
        mfg_ts = int(mfg_dt.timestamp())
        exp_ts = int(exp_dt.timestamp())
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid date format (expected YYYY-MM-DD): {e}"
        )

    if exp_ts <= mfg_ts:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Expiry date must be after manufacturing date."
        )

    # 3. Compute Canonical Metadata Hash (SHA-256)
    canonical_payload = {
        "product_id": product_id,
        "product_name": req.product_name,
        "category": req.category,
        "batch_number": req.batch_number,
        "manufacturing_date": req.manufacturing_date,
        "expiry_date": req.expiry_date,
        "manufacturer_id": current_user["user_id"]
    }
    metadata_hash = compute_canonical_metadata_hash(canonical_payload)

    # 4. Execute or Record Blockchain Transaction
    if req.tx_hash:
        # Transaction was already signed and broadcast directly by client via MetaMask
        chain_tx = {
            "tx_hash": req.tx_hash,
            "block_number": req.block_number or 0,
            "gas_used": 0,
            "status": 1,
            "sender": current_user["wallet_address"]
        }
    else:
        caller_role = str(current_user.get("role", "MANUFACTURER")).strip().upper()
        caller_key = current_user.get("private_key")

        try:
            chain_tx = blockchain_service.register_product(
                product_id=product_id,
                name=req.product_name,
                category=req.category,
                batch_number=req.batch_number,
                mfg_date_ts=mfg_ts,
                exp_date_ts=exp_ts,
                metadata_hash=metadata_hash,
                location=req.manufacturing_location,
                caller_role=caller_role,
                caller_key=caller_key
            )
        except Exception as chain_err:
            # Prompt requirement: If blockchain registration fails, do not report successful blockchain registration.
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Blockchain transaction failed: {str(chain_err)}. Product registration aborted."
            )

    # 5. Generate QR Code
    qr_file_path, qr_data_uri, verify_url = generate_product_qr_code(product_id)

    # 6. Save in Database
    product_doc = {
        "product_id": product_id,
        "product_name": req.product_name,
        "category": req.category,
        "batch_number": req.batch_number,
        "manufacturer_id": current_user["user_id"],
        "manufacturer_name": current_user["name"],
        "manufacturer_wallet": current_user["wallet_address"],
        "current_owner_id": current_user["user_id"],
        "current_owner_name": current_user["name"],
        "current_owner_wallet": current_user["wallet_address"],
        "current_owner_role": current_user["role"],
        "manufacturing_date": req.manufacturing_date,
        "expiry_date": req.expiry_date,
        "description": req.description,
        "quantity": req.quantity,
        "manufacturing_location": req.manufacturing_location,
        "current_location": req.manufacturing_location,
        "metadata_hash": metadata_hash,
        "qr_code_url": verify_url,
        "qr_data_uri": qr_data_uri,
        "blockchain_tx": chain_tx["tx_hash"],
        "block_number": chain_tx["block_number"],
        "status": "Registered",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    db_manager.products.insert_one(product_doc)

    # 7. Record Blockchain Transaction in Database
    tx_doc = {
        "transaction_id": f"TX-{uuid.uuid4().hex[:8].upper()}",
        "product_id": product_id,
        "product_name": req.product_name,
        "tx_hash": chain_tx["tx_hash"],
        "sender": current_user["wallet_address"],
        "receiver": current_user["wallet_address"],
        "action": "Product Registered",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "block_number": chain_tx["block_number"],
        "status": "CONFIRMED"
    }
    db_manager.transactions.insert_one(tx_doc)

    return {
        "message": "Product successfully registered on Ethereum blockchain and local database.",
        "product": product_doc,
        "blockchain_tx": chain_tx
    }


@router.get("")
async def get_products(current_user: dict = Depends(get_current_user)):
    user_role = current_user.get("role", "").upper()
    user_id = current_user.get("user_id")

    if user_role == "ADMIN" or user_role == "CUSTOMER":
        raw_products = db_manager.products.find(
            sort=[("created_at", -1)]
        )

    elif user_role == "MANUFACTURER":
        raw_products = db_manager.products.find(
            {"manufacturer_id": user_id},
            sort=[("created_at", -1)]
        )

    elif user_role in ["SUPPLIER", "DISTRIBUTOR", "RETAILER"]:
        raw_products = db_manager.products.find(
            {"current_owner_id": user_id},
            sort=[("created_at", -1)]
        )

        user_shipments = db_manager.shipments.find({
            "$or": [
                {"receiver_id": user_id},
                {"sender_id": user_id}
            ]
        })

        handled_product_ids = {
            s["product_id"]
            for s in user_shipments
            if s.get("product_id")
        }

        for pid in handled_product_ids:
            product = db_manager.products.find_one(
                {"product_id": pid}
            )
            if product:
                raw_products.append(product)

    else:
        raw_products = []

    # Keep the record with the highest recorded blockchain block.
    # Use creation time only to break ties.
    latest_products = {}

    for product in raw_products:
        pid = product.get("product_id")

        if not pid:
            continue

        try:
            block_number = int(product.get("block_number") or 0)
        except (TypeError, ValueError):
            block_number = 0

        tx_hash = str(product.get("blockchain_tx") or "").lower()
        has_valid_tx = (
            bool(tx_hash)
            and tx_hash != "0x" + "0" * 64
        )

        created_at = str(product.get("created_at") or "")

        score = (
            block_number,
            int(has_valid_tx),
            created_at
        )

        existing = latest_products.get(pid)

        if existing is None or score > existing["_selection_score"]:
            product["_selection_score"] = score
            latest_products[pid] = product

    products = list(latest_products.values())

    # Remove the internal selection field before returning API data.
    for product in products:
        product.pop("_selection_score", None)
        return {
        "products": products,
        "count": len(products)
    }
@router.get("/{product_id}")
async def get_product_details(product_id: str):
    product = db_manager.products.find_one({"product_id": product_id})
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Product with ID '{product_id}' not found."
        )

    # Sync with live blockchain state
    chain_record = blockchain_service.get_product(product_id)
    return {
        "product": product,
        "blockchain_record": chain_record
    }

@router.post("/{product_id}/transfer")
async def transfer_product(
    product_id: str,
    req: ProductTransferRequest,
    current_user: dict = Depends(require_roles(["MANUFACTURER", "SUPPLIER", "DISTRIBUTOR", "RETAILER", "ADMIN"]))
):
    product = db_manager.products.find_one({"product_id": product_id})
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Product with ID {product_id} not found."
        )

    # Validate current ownership: caller must be current owner or admin
    if current_user["role"] != "ADMIN" and product.get("current_owner_id") != current_user["user_id"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Unauthorized: Only the current registered owner can initiate an ownership transfer."
        )

    # Resolve recipient participant
    receiver = db_manager.users.find_one({"user_id": req.receiver_id})
    if not receiver:
        receiver = db_manager.users.find_one({"email": req.receiver_id.lower()})
    if not receiver:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Recipient participant '{req.receiver_id}' not found in the system."
        )

    new_owner_wallet = req.receiver_wallet or receiver.get("wallet_address")
    if not new_owner_wallet:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Recipient does not have a registered Ethereum wallet address."
        )

    # Check that transfer is not to self
    if receiver["user_id"] == current_user["user_id"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot transfer product to yourself."
        )
    transfer_notes = req.notes or f"Transferred to {receiver['name']}"


    # Execute or verify blockchain ownership transfer
    if req.tx_hash:
        # MetaMask transaction: verify it before updating MongoDB.
        try:
            chain_tx = blockchain_service.verify_transfer_transaction(
                tx_hash=req.tx_hash,
                expected_product_id=product_id,
                expected_sender=current_user["wallet_address"],
                expected_new_owner=new_owner_wallet,
                expected_role=receiver.get("role", "Unknown"),
                expected_location=req.location,
                expected_notes=transfer_notes,
                expected_previous_owner=product.get("current_owner_wallet")
            )

            if not chain_tx.get("verified"):
                raise ValueError("Blockchain transaction verification failed.")

        except Exception as chain_err:
            logger.warning(
                "Rejected unverified transfer for %s: %s",
                product_id,
                str(chain_err)
            )
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Blockchain transfer verification failed: {str(chain_err)}"
            )

    else:
        # Backend-signed transaction
        caller_role = current_user.get("role", "MANUFACTURER")
        caller_key = current_user.get("private_key")
        logger.info(
            "TRANSFER DEBUG: role=%s, product_id=%s",
            caller_role,
            product_id
        )

        try:
            chain_tx = blockchain_service.transfer_product(
                product_id=product_id,
                new_owner_address=new_owner_wallet,
                new_owner_role=receiver.get("role", "Unknown"),
                location=req.location,
                notes=transfer_notes,
                caller_role=caller_role,
                caller_key=caller_key
            )
        except Exception as chain_err:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Blockchain ownership transfer failed: {str(chain_err)}"
            )
 # Update database product status and current owner
    new_status = "InTransit" if receiver.get("role") != "RETAILER" else "AvailableForSale"
    update_data = {
        "current_owner_id": receiver["user_id"],
        "current_owner_name": receiver["name"],
        "current_owner_wallet": new_owner_wallet,
        "current_owner_role": receiver["role"],
        "current_location": req.location,
        "status": new_status,
        "last_updated": datetime.now(timezone.utc).isoformat()
    }
    update_result = db_manager.products.update_one(
        {"product_id": product_id},
        {"$set": update_data}
    )

    if update_result.matched_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found in database."
        )

    if update_result.modified_count == 0:
        logger.warning(
            "Product %s was not modified in MongoDB after blockchain transfer %s",
            product_id,
            chain_tx["tx_hash"]
        )
    # Record shipment
    shipment_id = f"SHP-{uuid.uuid4().hex[:8].upper()}"
    shipment_doc = {
        "shipment_id": shipment_id,
        "product_id": product_id,
        "product_name": product.get("product_name"),
        "sender_id": current_user["user_id"],
        "sender_name": current_user["name"],
        "sender_role": current_user["role"],
        "receiver_id": receiver["user_id"],
        "receiver_name": receiver["name"],
        "receiver_role": receiver["role"],
        "source_location": product.get("current_location", "Origin"),
        "destination": req.location,
        "notes": transfer_notes,
        "delivery_status": "Completed",
        "tx_hash": chain_tx["tx_hash"],
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    db_manager.shipments.insert_one(shipment_doc)

    # Record transaction
    tx_doc = {
        "transaction_id": f"TX-{uuid.uuid4().hex[:8].upper()}",
        "product_id": product_id,
        "product_name": product.get("product_name"),
        "tx_hash": chain_tx["tx_hash"],
        "sender": current_user["wallet_address"],
        "receiver": new_owner_wallet,
        "action": f"Ownership Transferred to {receiver['role']}",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "block_number": chain_tx["block_number"],
        "status": "CONFIRMED"
    }
    db_manager.transactions.insert_one(tx_doc)

    return {
        "message": f"Ownership successfully transferred to {receiver['name']} ({receiver['role']}).",
        "tx_hash": chain_tx["tx_hash"],
        "block_number": chain_tx["block_number"],
        "shipment_id": shipment_id,
        "current_owner": receiver["name"],
        "status": new_status
    }

@router.post("/{product_id}/status")
async def update_product_status(
    product_id: str,
    req: ProductStatusUpdateRequest,
    current_user: dict = Depends(require_roles(["MANUFACTURER", "SUPPLIER", "DISTRIBUTOR", "RETAILER", "ADMIN"]))
):
    product = db_manager.products.find_one({"product_id": product_id})
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Product with ID {product_id} not found."
        )

    # Validate current ownership: caller must be current owner or admin
    if current_user["role"] != "ADMIN" and product.get("current_owner_id") != current_user["user_id"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Unauthorized: Only the current registered owner or admin can update status."
        )

    if req.tx_hash:
        chain_tx = {
            "tx_hash": req.tx_hash,
            "block_number": req.block_number or 0,
            "gas_used": 0,
            "status": 1,
            "sender": current_user["wallet_address"],
            "new_status": req.new_status
        }
    else:
        caller_role = current_user.get("role", "MANUFACTURER")
        caller_key = current_user.get("private_key")
        try:
            chain_tx = blockchain_service.update_product_status(
                product_id=product_id,
                new_status=req.new_status,
                caller_role=caller_role,
                caller_key=caller_key
            )
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Blockchain status update failed: {str(e)}"
            )

    # Update DB
    update_result = db_manager.products.update_one(
        {"product_id": product_id},
        {"$set": {
            "status": req.new_status,
            "current_location": req.location or product.get("current_location"),
            "last_updated": datetime.now(timezone.utc).isoformat()
        }}
    )

    # Record transaction
    tx_doc = {
        "transaction_id": f"TX-{uuid.uuid4().hex[:8].upper()}",
        "product_id": product_id,
        "product_name": product.get("product_name"),
        "tx_hash": chain_tx["tx_hash"],
        "sender": current_user["wallet_address"],
        "receiver": current_user["wallet_address"],
        "action": f"Status Updated: {req.new_status}",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "block_number": chain_tx["block_number"],
        "status": "CONFIRMED"
    }
    db_manager.transactions.insert_one(tx_doc)

    return {
        "message": f"Product status updated to {req.new_status}.",
        "tx_hash": chain_tx["tx_hash"],
        "block_number": chain_tx["block_number"],
        "status": req.new_status
    }


@router.get("/{product_id}/history")
async def get_product_history(product_id: str):
    product = db_manager.products.find_one({"product_id": product_id})

    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Product with ID '{product_id}' not found."
        )

    # Fetch ownership history and transaction hashes directly from blockchain
    chain_history = blockchain_service.get_product_history(product_id)

    # Fetch users to map wallet addresses to human names
    all_users = db_manager.users.find()
    address_to_user = {
        u["wallet_address"].lower(): u
        for u in all_users
        if u.get("wallet_address")
    }

    timeline = []

    for idx, record in enumerate(chain_history):
        owner_addr = record["owner"]
        owner_user = address_to_user.get(owner_addr.lower())

        owner_name = (
            owner_user["name"]
            if owner_user
            else f"Account {owner_addr[:6]}...{owner_addr[-4:]}"
        )

        # Use the genuine transaction hash retrieved from blockchain events
        tx_hash = record.get("tx_hash")

        dt_str = datetime.fromtimestamp(
            record["timestamp"],
            timezone.utc
        ).strftime("%Y-%m-%d %H:%M:%S UTC")

        timeline.append({
            "step": idx + 1,
            "owner_address": owner_addr,
            "owner_name": owner_name,
            "role": record["role"],
            "location": record["location"],
            "notes": record["notes"],
            "timestamp": record["timestamp"],
            "date_formatted": dt_str,
            "tx_hash": tx_hash
        })

    return {
        "product_id": product_id,
        "product_name": product.get("product_name"),
        "total_steps": len(timeline),
        "timeline": timeline
    }


@router.get("/{product_id}/verify", response_model=VerificationResponse)
async def verify_product(
    product_id: str,
    request: Request,
    record_scan: bool = True
):
    # 1. Collect request information
    client_ip = request.client.host if request.client else "unknown"
    user_agent = request.headers.get("user-agent", "unknown")
    scan_now_ts = time.time()

    # 2. Retrieve database and previous scan records
    db_product = db_manager.products.find_one({"product_id": product_id})
    previous_logs = db_manager.auth_logs.find({"product_id": product_id})

    # 3. Detect duplicate scans only for actual customer scans
    if record_scan:
        anomaly_detected, anomaly_reason = detect_scan_anomalies(
            previous_logs, scan_now_ts
        )
    else:
        anomaly_detected = False
        anomaly_reason = "Read-only blockchain verification."

    # 4. Always check blockchain, including read-only requests
    chain_product = blockchain_service.get_product(product_id)

    # 5. Handle missing blockchain or database records
    if not chain_product or not db_product:

        if not chain_product:
            message = (
                "Counterfeit or Unregistered: This product ID "
                "was not found on the blockchain ledger."
            )
            exists_on_chain = False
        else:
            message = (
                "Invalid Product: Blockchain record exists, "
                "but the corresponding database record is missing."
            )
            exists_on_chain = True

        log_doc = {
            "log_id": f"LOG-{uuid.uuid4().hex[:8].upper()}",
            "product_id": product_id,
            "scan_time": datetime.now(timezone.utc).isoformat(),
            "scan_timestamp": scan_now_ts,
            "result": "RED - INVALID",
            "reason": message,
            "ip_address": client_ip,
            "user_agent": user_agent
        }

        if record_scan:
            db_manager.auth_logs.insert_one(log_doc)

        return VerificationResponse(
            product_id=product_id,
            status="RED - INVALID",
            status_code="INVALID",
            message=message,
            is_authentic=False,
            exists_on_chain=exists_on_chain,
            metadata_match=False,
            anomaly_detected=anomaly_detected,
            anomaly_reason=anomaly_reason if anomaly_detected else None,
            product_details=db_product,
            blockchain_record=chain_product,
            history=[],
            scans_count=len(previous_logs) + (1 if record_scan else 0)
        )

    # 6. Compute canonical metadata hash
    canonical_payload = {
        "product_id": db_product["product_id"],
        "product_name": db_product["product_name"],
        "category": db_product["category"],
        "batch_number": db_product["batch_number"],
        "manufacturing_date": db_product["manufacturing_date"],
        "expiry_date": db_product["expiry_date"],
        "manufacturer_id": db_product.get("manufacturer_id", "")
    }

    computed_hash = compute_canonical_metadata_hash(canonical_payload)

    # 7. Verify blockchain metadata
    chain_verif = blockchain_service.verify_product(
        product_id, computed_hash
    )

    chain_record = blockchain_service.get_product(product_id)
    history_records = blockchain_service.get_product_history(product_id)

    # 8. Reconstruct ownership timeline
    all_users = db_manager.users.find()

    address_to_user = {
        u["wallet_address"].lower(): u
        for u in all_users
        if u.get("wallet_address")
    }

    timeline = []

    for idx, r in enumerate(history_records):
        u = address_to_user.get(r["owner"].lower())

        timeline.append(
            OwnershipTimelineItem(
                owner_address=r["owner"],
                owner_name=u["name"] if u else "Participant",
                role=r["role"],
                location=r["location"],
                notes=r["notes"],
                timestamp=r["timestamp"],
                date_formatted=datetime.fromtimestamp(
                    r["timestamp"], timezone.utc
                ).strftime("%Y-%m-%d %H:%M:%S UTC"),
                tx_hash=r.get("tx_hash")
            )
        )

    # 9. Evaluate final verification status
    if not chain_verif.get("exists", False):
        final_status = "RED - INVALID"
        status_code = "INVALID"
        message = (
            "Unregistered Product: No matching cryptographic "
            "record on the blockchain."
        )
        is_auth = False

    elif not chain_verif.get("is_valid", False):
        final_status = "YELLOW - WARNING"
        status_code = "WARNING"
        message = (
            "Integrity Warning: Database metadata hash differs "
            "from the immutable blockchain hash."
        )
        is_auth = False

    elif anomaly_detected:
        final_status = "YELLOW - WARNING"
        status_code = "WARNING"
        message = f"Warning: {anomaly_reason}"
        is_auth = True

    else:
        final_status = "GREEN - VERIFIED"
        status_code = "VERIFIED"
        message = (
            "Authentic Product: Blockchain ledger record and "
            "cryptographic metadata hash are verified."
        )
        is_auth = True

    # 10. Construct authentication log
    log_doc = {
        "log_id": f"LOG-{uuid.uuid4().hex[:8].upper()}",
        "product_id": product_id,
        "scan_time": datetime.now(timezone.utc).isoformat(),
        "scan_timestamp": scan_now_ts,
        "result": final_status,
        "reason": message,
        "ip_address": client_ip,
        "user_agent": user_agent
    }

    # Save logs only for actual customer scans
    if record_scan:
        db_manager.auth_logs.insert_one(log_doc)

    # 11. Return verification result
    return VerificationResponse(
        product_id=product_id,
        status=final_status,
        status_code=status_code,
        message=message,
        is_authentic=is_auth,
        exists_on_chain=chain_verif.get("exists", False),
        metadata_match=chain_verif.get("is_valid", False),
        anomaly_detected=anomaly_detected,
        anomaly_reason=anomaly_reason if anomaly_detected else None,
        product_details=db_product,
        blockchain_record=chain_record,
        history=timeline,
        scans_count=len(previous_logs) + (1 if record_scan else 0)
    )
