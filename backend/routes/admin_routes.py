"""
Admin & Analytics Routes: System Statistics, Users, Transactions, and Diagnostic Status
"""
from fastapi import APIRouter, Depends, HTTPException, status
from backend.database.db import db_manager
from backend.authentication.auth import require_roles, get_current_user
from backend.services.blockchain_service import blockchain_service

router = APIRouter(prefix="/api", tags=["Admin & System"])

@router.get("/admin/statistics")
async def get_admin_statistics(current_user: dict = Depends(require_roles(["ADMIN"]))):
    # Fetch all records to build comprehensive metrics
    users = db_manager.users.find()
    products = db_manager.products.find()
    transactions = db_manager.transactions.find()
    auth_logs = db_manager.auth_logs.find()

    # User counts by role
    manufacturers_count = sum(1 for u in users if u.get("role") == "MANUFACTURER")
    suppliers_count = sum(1 for u in users if u.get("role") == "SUPPLIER")
    distributors_count = sum(1 for u in users if u.get("role") == "DISTRIBUTOR")
    retailers_count = sum(1 for u in users if u.get("role") == "RETAILER")
    customers_count = sum(1 for u in users if u.get("role") == "CUSTOMER")

    # Verification counts
    verified_count = sum(1 for log in auth_logs if "VERIFIED" in log.get("result", ""))
    invalid_count = sum(1 for log in auth_logs if "INVALID" in log.get("result", ""))
    warning_count = sum(1 for log in auth_logs if "WARNING" in log.get("result", ""))

    # Product category distribution
    categories = {}
    for p in products:
        cat = p.get("category", "General")
        categories[cat] = categories.get(cat, 0) + 1
    category_chart_data = [{"category": k, "count": v} for k, v in categories.items()]

    # Product stage distribution
    stages = {}
    for p in products:
        st = p.get("status", "Registered")
        stages[st] = stages.get(st, 0) + 1
    stage_chart_data = [{"stage": k, "count": v} for k, v in stages.items()]

    # Transaction activity grouped by day or recent items
    recent_transactions = transactions[:10]
    recent_products = products[:8]
    recent_logs = auth_logs[:10]

    return {
        "metrics": {
            "total_products": len(products),
            "total_manufacturers": manufacturers_count,
            "total_suppliers": suppliers_count,
            "total_distributors": distributors_count,
            "total_retailers": retailers_count,
            "total_customers": customers_count,
            "total_transactions": len(transactions),
            "verified_products_scans": verified_count,
            "invalid_verification_attempts": invalid_count,
            "warning_verification_attempts": warning_count,
        },
        "charts": {
            "category_distribution": category_chart_data,
            "stage_distribution": stage_chart_data,
        },
        "recent_products": recent_products,
        "recent_transactions": recent_transactions,
        "recent_auth_logs": recent_logs,
        "db_status": db_manager.get_status(),
        "blockchain_status": blockchain_service.get_status()
    }

@router.get("/transactions")
async def get_transactions(current_user: dict = Depends(get_current_user)):
    # Admin gets all, other roles get relevant transactions
    user_role = current_user.get("role", "")
    user_wallet = current_user.get("wallet_address", "").lower()

    if user_role == "ADMIN":
        txs = db_manager.transactions.find()
    else:
        txs = [
            t for t in db_manager.transactions.find()
            if t.get("sender", "").lower() == user_wallet or t.get("receiver", "").lower() == user_wallet
        ]
    return {"transactions": txs, "count": len(txs)}

@router.get("/users")
async def get_users(current_user: dict = Depends(get_current_user)):
    # Mask private keys and password hashes before returning
    users = db_manager.users.find()
    sanitized = []
    for u in users:
        doc = dict(u)
        doc.pop("password_hash", None)
        doc.pop("private_key", None)
        sanitized.append(doc)
    return {"users": sanitized, "count": len(sanitized)}

@router.get("/status")
async def get_system_status():
    """
    Returns live health of Database (MongoDB vs SQLite fallback) and Blockchain (Hardhat node & contract).
    """
    return {
        "status": "healthy",
        "database": db_manager.get_status(),
        "blockchain": blockchain_service.get_status(),
        "version": "1.0.0"
    }
