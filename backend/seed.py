"""
Demo Data Seeder
Populates database and Ethereum blockchain with:
- 5 Demo Accounts (Admin, Manufacturer, Supplier, Distributor, Retailer, Customer)
- Password: Password123!
- 5 Sample Products with real on-chain registrations
- Multi-hop supply chain transfer journey for 2 products
- Sample authentication logs and scan metrics
"""
import sys
import os
import uuid
import time
from datetime import datetime, timezone

# Add root directory to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.database.db import db_manager
from backend.authentication.auth import hash_password
from backend.services.blockchain_service import blockchain_service, HARDHAT_ACCOUNTS
from backend.services.qr_service import (
    compute_canonical_metadata_hash,
    generate_product_qr_code
)

DEMO_PASSWORD = "Password123!"

DEMO_USERS = [
    {
        "user_id": "USR-ADMIN-01",
        "name": "Alex Admin",
        "email": "admin@example.com",
        "role": "ADMIN",
        "wallet_address": HARDHAT_ACCOUNTS["ADMIN"]["address"],
        "private_key": HARDHAT_ACCOUNTS["ADMIN"]["private_key"],
    },
    {
        "user_id": "USR-MFG-01",
        "name": "Maria Manufacturer (BioHarvest Ltd)",
        "email": "manufacturer@example.com",
        "role": "MANUFACTURER",
        "wallet_address": HARDHAT_ACCOUNTS["MANUFACTURER"]["address"],
        "private_key": HARDHAT_ACCOUNTS["MANUFACTURER"]["private_key"],
    },
    {
        "user_id": "USR-SUP-01",
        "name": "Sam Supplier (Global Logistics)",
        "email": "supplier@example.com",
        "role": "SUPPLIER",
        "wallet_address": HARDHAT_ACCOUNTS["SUPPLIER"]["address"],
        "private_key": HARDHAT_ACCOUNTS["SUPPLIER"]["private_key"],
    },
    {
        "user_id": "USR-DIS-01",
        "name": "David Distributor (Apex Transit)",
        "email": "distributor@example.com",
        "role": "DISTRIBUTOR",
        "wallet_address": HARDHAT_ACCOUNTS["DISTRIBUTOR"]["address"],
        "private_key": HARDHAT_ACCOUNTS["DISTRIBUTOR"]["private_key"],
    },
    {
        "user_id": "USR-RET-01",
        "name": "Rachel Retailer (GreenMart Supermarkets)",
        "email": "retailer@example.com",
        "role": "RETAILER",
        "wallet_address": HARDHAT_ACCOUNTS["RETAILER"]["address"],
        "private_key": HARDHAT_ACCOUNTS["RETAILER"]["private_key"],
    },
    {
        "user_id": "USR-CUST-01",
        "name": "Charlie Customer",
        "email": "customer@example.com",
        "role": "CUSTOMER",
        "wallet_address": HARDHAT_ACCOUNTS["CUSTOMER"]["address"],
        "private_key": HARDHAT_ACCOUNTS["CUSTOMER"]["private_key"],
    }
]

SAMPLE_PRODUCTS = [
    {
        "product_id": "PRD-COF-1001",
        "product_name": "Organic Coffee",
        "category": "Beverages",
        "batch_number": "BATCH-COF-2026",
        "manufacturing_date": "2026-03-10",
        "expiry_date": "2027-03-10",
        "description": "Premium 100% Arabica shade-grown organic coffee from high-altitude volcanic estates.",
        "quantity": 1000,
        "manufacturing_location": "Valle del Cauca, Colombia"
    },
    {
        "product_id": "PRD-HON-2002",
        "product_name": "Premium Honey",
        "category": "Organic Food",
        "batch_number": "BATCH-HON-2026",
        "manufacturing_date": "2026-04-01",
        "expiry_date": "2028-04-01",
        "description": "Pure unpasteurized raw Manuka honey certified MGO 550+ from pristine native forests.",
        "quantity": 650,
        "manufacturing_location": "Waikato, New Zealand"
    },
    {
        "product_id": "PRD-TEA-3003",
        "product_name": "Natural Green Tea",
        "category": "Beverages",
        "batch_number": "BATCH-TEA-2026",
        "manufacturing_date": "2026-04-15",
        "expiry_date": "2027-10-15",
        "description": "Single-estate steamed Sencha green tea leaves loaded with natural antioxidants.",
        "quantity": 800,
        "manufacturing_location": "Shizuoka, Japan"
    },
    {
        "product_id": "PRD-RIC-4004",
        "product_name": "Organic Rice",
        "category": "Grains & Cereals",
        "batch_number": "BATCH-RIC-2026",
        "manufacturing_date": "2026-02-20",
        "expiry_date": "2028-02-20",
        "description": "Aromatic long-grain aged Himalayan Basmati rice cultivated using regenerative farming.",
        "quantity": 2500,
        "manufacturing_location": "Dehradun Valley, India"
    },
    {
        "product_id": "PRD-ALM-5005",
        "product_name": "Packaged Almonds",
        "category": "Nuts & Snacks",
        "batch_number": "BATCH-ALM-2026",
        "manufacturing_date": "2026-05-01",
        "expiry_date": "2027-05-01",
        "description": "Crunchy dry-roasted Nonpareil California almonds lightly dusted with sea salt.",
        "quantity": 1200,
        "manufacturing_location": "Central Valley, California, USA"
    }
]

def seed_database_and_blockchain():
    print("==================================================")
    print("Starting Supply Chain Demo Data Seeding...")
    print(f"Database Engine: {db_manager.engine_name}")
    print(f"Blockchain RPC: {blockchain_service.w3.is_connected()}")
    print("==================================================")

    # 1. Seed Users
    print("\n[1/4] Seeding Demo Users...")
    pw_hash = hash_password(DEMO_PASSWORD)
    user_map = {}
    for u in DEMO_USERS:
        doc = {
            "user_id": u["user_id"],
            "name": u["name"],
            "email": u["email"],
            "password_hash": pw_hash,
            "role": u["role"],
            "wallet_address": u["wallet_address"],
            "private_key": u["private_key"],
            "status": "ACTIVE",
            "is_demo": True,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        db_manager.users.insert_one(doc)
        user_map[u["role"]] = doc
        print(f"  + User: {u['name']} ({u['email']}) - Role: {u['role']}")

    mfg_user = user_map["MANUFACTURER"]
    sup_user = user_map["SUPPLIER"]
    dis_user = user_map["DISTRIBUTOR"]
    ret_user = user_map["RETAILER"]

    # 2. Seed Products on Blockchain and Database
    print("\n[2/4] Registering 5 Products on Blockchain...")
    for prod in SAMPLE_PRODUCTS:
        pid = prod["product_id"]

        # Canonical hash
        canonical = {
            "product_id": pid,
            "product_name": prod["product_name"],
            "category": prod["category"],
            "batch_number": prod["batch_number"],
            "manufacturing_date": prod["manufacturing_date"],
            "expiry_date": prod["expiry_date"],
            "manufacturer_id": mfg_user["user_id"]
        }
        meta_hash = compute_canonical_metadata_hash(canonical)

        mfg_dt = datetime.fromisoformat(prod["manufacturing_date"])
        exp_dt = datetime.fromisoformat(prod["expiry_date"])

        # Check if already registered on chain
        existing_chain = blockchain_service.get_product(pid)
        tx_hash = "0x" + "0" * 64
        block_num = 1

        if not existing_chain:
            try:
                chain_res = blockchain_service.register_product(
                    product_id=pid,
                    name=prod["product_name"],
                    category=prod["category"],
                    batch_number=prod["batch_number"],
                    mfg_date_ts=int(mfg_dt.timestamp()),
                    exp_date_ts=int(exp_dt.timestamp()),
                    metadata_hash=meta_hash,
                    location=prod["manufacturing_location"],
                    caller_role="MANUFACTURER",
                    caller_key=mfg_user["private_key"]
                )
                tx_hash = chain_res["tx_hash"]
                block_num = chain_res["block_number"]
                print(f"  + Registered on Chain: {pid} ({prod['product_name']}) - Tx: {tx_hash[:16]}...")
            except Exception as e:
                print(f"  ! Chain registration skipped/failed for {pid}: {e}")
        else:
            print(f"  * Already on chain: {pid}")

        # QR code
        _, qr_uri, qr_url = generate_product_qr_code(pid)

        # DB document
        product_doc = {
            "product_id": pid,
            "product_name": prod["product_name"],
            "category": prod["category"],
            "batch_number": prod["batch_number"],
            "manufacturer_id": mfg_user["user_id"],
            "manufacturer_name": mfg_user["name"],
            "manufacturer_wallet": mfg_user["wallet_address"],
            "current_owner_id": mfg_user["user_id"],
            "current_owner_name": mfg_user["name"],
            "current_owner_wallet": mfg_user["wallet_address"],
            "current_owner_role": mfg_user["role"],
            "manufacturing_date": prod["manufacturing_date"],
            "expiry_date": prod["expiry_date"],
            "description": prod["description"],
            "quantity": prod["quantity"],
            "manufacturing_location": prod["manufacturing_location"],
            "current_location": prod["manufacturing_location"],
            "metadata_hash": meta_hash,
            "qr_code_url": qr_url,
            "qr_data_uri": qr_uri,
            "blockchain_tx": tx_hash,
            "block_number": block_num,
            "status": "Registered",
            "is_demo": True,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        db_manager.products.insert_one(product_doc)

        # Record Initial Transaction
        tx_doc = {
            "transaction_id": f"TX-{uuid.uuid4().hex[:8].upper()}",
            "product_id": pid,
            "product_name": prod["product_name"],
            "tx_hash": tx_hash,
            "sender": mfg_user["wallet_address"],
            "receiver": mfg_user["wallet_address"],
            "action": "Product Registered",
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "block_number": block_num,
            "status": "CONFIRMED"
        }
        db_manager.transactions.insert_one(tx_doc)

    # 3. Simulate Complete Multi-Hop Supply Chain Journey for 2 Products
    print("\n[3/4] Simulating Supply Chain Journeys...")

    # Journey 1: PRD-COF-1001: Manufacturer -> Supplier -> Distributor -> Retailer
    cof_id = "PRD-COF-1001"
    print(f"  -> Journey for {cof_id} (Organic Coffee): Full Cycle")

    chain_cof = blockchain_service.get_product(cof_id)
    curr_owner = chain_cof["current_owner"].lower() if chain_cof else mfg_user["wallet_address"].lower()

    try:
        # Hop 1: Mfg -> Supplier
        if curr_owner == mfg_user["wallet_address"].lower():
            t1 = blockchain_service.transfer_product(
                product_id=cof_id,
                new_owner_address=sup_user["wallet_address"],
                new_owner_role="SUPPLIER",
                location="Port of Cartagena Logistics Center",
                notes="Transferred container #COF-88 to maritime freight supplier",
                caller_role="MANUFACTURER",
                caller_key=mfg_user["private_key"]
            )
            db_manager.shipments.insert_one({
                "shipment_id": f"SHP-{uuid.uuid4().hex[:8].upper()}",
                "product_id": cof_id,
                "sender_id": mfg_user["user_id"],
                "sender_name": mfg_user["name"],
                "receiver_id": sup_user["user_id"],
                "receiver_name": sup_user["name"],
                "source_location": "Valle del Cauca, Colombia",
                "destination": "Port of Cartagena Logistics Center",
                "notes": "Export cleared, loaded onto vessel",
                "delivery_status": "Completed",
                "tx_hash": t1["tx_hash"],
                "timestamp": datetime.now(timezone.utc).isoformat()
            })
            curr_owner = sup_user["wallet_address"].lower()
            print("    + Hop 1 (Mfg -> Supplier) completed!")

        # Hop 2: Supplier -> Distributor
        if curr_owner == sup_user["wallet_address"].lower():
            t2 = blockchain_service.transfer_product(
                product_id=cof_id,
                new_owner_address=dis_user["wallet_address"],
                new_owner_role="DISTRIBUTOR",
                location="East Coast Regional Hub, Newark NJ",
                notes="Customs cleared; dispatched to regional cold-chain distribution center",
                caller_role="SUPPLIER",
                caller_key=sup_user["private_key"]
            )
            db_manager.shipments.insert_one({
                "shipment_id": f"SHP-{uuid.uuid4().hex[:8].upper()}",
                "product_id": cof_id,
                "sender_id": sup_user["user_id"],
                "sender_name": sup_user["name"],
                "receiver_id": dis_user["user_id"],
                "receiver_name": dis_user["name"],
                "source_location": "Port of Cartagena Logistics Center",
                "destination": "East Coast Regional Hub, Newark NJ",
                "notes": "Delivered to distributor",
                "delivery_status": "Completed",
                "tx_hash": t2["tx_hash"],
                "timestamp": datetime.now(timezone.utc).isoformat()
            })
            curr_owner = dis_user["wallet_address"].lower()
            print("    + Hop 2 (Supplier -> Distributor) completed!")

        # Hop 3: Distributor -> Retailer
        if curr_owner == dis_user["wallet_address"].lower():
            t3 = blockchain_service.transfer_product(
                product_id=cof_id,
                new_owner_address=ret_user["wallet_address"],
                new_owner_role="RETAILER",
                location="GreenMart Flagship Store, Manhattan NYC",
                notes="Stocked in organic aisle, ready for consumer purchase",
                caller_role="DISTRIBUTOR",
                caller_key=dis_user["private_key"]
            )
            db_manager.shipments.insert_one({
                "shipment_id": f"SHP-{uuid.uuid4().hex[:8].upper()}",
                "product_id": cof_id,
                "sender_id": dis_user["user_id"],
                "sender_name": dis_user["name"],
                "receiver_id": ret_user["user_id"],
                "receiver_name": ret_user["name"],
                "source_location": "East Coast Regional Hub, Newark NJ",
                "destination": "GreenMart Flagship Store, Manhattan NYC",
                "notes": "On shelves for sale",
                "delivery_status": "Completed",
                "tx_hash": t3["tx_hash"],
                "timestamp": datetime.now(timezone.utc).isoformat()
            })
            print("    + Hop 3 (Distributor -> Retailer) completed!")

        # Update product state
        db_manager.products.update_one(
            {"product_id": cof_id},
            {"$set": {
                "current_owner_id": ret_user["user_id"],
                "current_owner_name": ret_user["name"],
                "current_owner_wallet": ret_user["wallet_address"],
                "current_owner_role": ret_user["role"],
                "current_location": "GreenMart Flagship Store, Manhattan NYC",
                "status": "AvailableForSale"
            }}
        )
        print("    + Completed 3-hop transfer for Organic Coffee!")
    except Exception as e:
        print(f"    ! Error transferring coffee: {e}")

    # Journey 2: PRD-HON-2002: Manufacturer -> Supplier -> Distributor (In-transit)
    hon_id = "PRD-HON-2002"
    print(f"  -> Journey for {hon_id} (Premium Honey): Partial Cycle")
    chain_hon = blockchain_service.get_product(hon_id)
    hon_owner = chain_hon["current_owner"].lower() if chain_hon else mfg_user["wallet_address"].lower()

    try:
        if hon_owner == mfg_user["wallet_address"].lower():
            th1 = blockchain_service.transfer_product(
                product_id=hon_id,
                new_owner_address=sup_user["wallet_address"],
                new_owner_role="SUPPLIER",
                location="Auckland International Freight Terminal",
                notes="Air cargo dispatched to North American hub",
                caller_role="MANUFACTURER",
                caller_key=mfg_user["private_key"]
            )
            db_manager.shipments.insert_one({
                "shipment_id": f"SHP-{uuid.uuid4().hex[:8].upper()}",
                "product_id": hon_id,
                "sender_id": mfg_user["user_id"],
                "sender_name": mfg_user["name"],
                "receiver_id": sup_user["user_id"],
                "receiver_name": sup_user["name"],
                "source_location": "Waikato, New Zealand",
                "destination": "Auckland International Freight Terminal",
                "notes": "Air cargo dispatched",
                "delivery_status": "Completed",
                "tx_hash": th1["tx_hash"],
                "timestamp": datetime.now(timezone.utc).isoformat()
            })
            hon_owner = sup_user["wallet_address"].lower()
            print("    + Hop 1 (Mfg -> Supplier) for Honey completed!")

        if hon_owner == sup_user["wallet_address"].lower():
            th2 = blockchain_service.transfer_product(
                product_id=hon_id,
                new_owner_address=dis_user["wallet_address"],
                new_owner_role="DISTRIBUTOR",
                location="Pacific Logistics Hub, Los Angeles CA",
                notes="Received at central distribution hub",
                caller_role="SUPPLIER",
                caller_key=sup_user["private_key"]
            )
            db_manager.shipments.insert_one({
                "shipment_id": f"SHP-{uuid.uuid4().hex[:8].upper()}",
                "product_id": hon_id,
                "sender_id": sup_user["user_id"],
                "sender_name": sup_user["name"],
                "receiver_id": dis_user["user_id"],
                "receiver_name": dis_user["name"],
                "source_location": "Auckland International Freight Terminal",
                "destination": "Pacific Logistics Hub, Los Angeles CA",
                "notes": "Arrived at logistics hub",
                "delivery_status": "InTransit",
                "tx_hash": th2["tx_hash"],
                "timestamp": datetime.now(timezone.utc).isoformat()
            })
            print("    + Hop 2 (Supplier -> Distributor) for Honey completed!")

        db_manager.products.update_one(
            {"product_id": hon_id},
            {"$set": {
                "current_owner_id": dis_user["user_id"],
                "current_owner_name": dis_user["name"],
                "current_owner_wallet": dis_user["wallet_address"],
                "current_owner_role": dis_user["role"],
                "current_location": "Pacific Logistics Hub, Los Angeles CA",
                "status": "InTransit"
            }}
        )
        print("    + Completed 2-hop transfer for Premium Honey!")
    except Exception as e:
        print(f"    ! Error transferring honey: {e}")

    # 4. Seed Verification Logs
    print("\n[4/4] Generating Sample Authentication Logs...")
    sample_logs = [
        {
            "log_id": f"LOG-{uuid.uuid4().hex[:8].upper()}",
            "product_id": cof_id,
            "scan_time": datetime.now(timezone.utc).isoformat(),
            "scan_timestamp": time.time() - 3600,
            "result": "GREEN - VERIFIED",
            "reason": "Authentic Product: Blockchain ledger record and cryptographic metadata hash are 100% verified.",
            "ip_address": "192.168.1.101",
            "user_agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)"
        },
        {
            "log_id": f"LOG-{uuid.uuid4().hex[:8].upper()}",
            "product_id": hon_id,
            "scan_time": datetime.now(timezone.utc).isoformat(),
            "scan_timestamp": time.time() - 1800,
            "result": "GREEN - VERIFIED",
            "reason": "Authentic Product: Blockchain ledger record and cryptographic metadata hash are 100% verified.",
            "ip_address": "192.168.1.102",
            "user_agent": "Mozilla/5.0 (Android 14; Mobile)"
        },
        {
            "log_id": f"LOG-{uuid.uuid4().hex[:8].upper()}",
            "product_id": "PRD-FAKE-9999",
            "scan_time": datetime.now(timezone.utc).isoformat(),
            "scan_timestamp": time.time() - 900,
            "result": "RED - INVALID",
            "reason": "Product ID is not registered on the blockchain or database.",
            "ip_address": "203.0.113.42",
            "user_agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"
        },
        {
            "log_id": f"LOG-{uuid.uuid4().hex[:8].upper()}",
            "product_id": "PRD-SUSPICIOUS-77",
            "scan_time": datetime.now(timezone.utc).isoformat(),
            "scan_timestamp": time.time() - 300,
            "result": "YELLOW - WARNING",
            "reason": "High-frequency duplicate scans detected within 2 minutes (potential QR duplication or replay attempt).",
            "ip_address": "198.51.100.88",
            "user_agent": "Mozilla/5.0 (X11; Linux x86_64)"
        }
    ]
    for log in sample_logs:
        db_manager.auth_logs.insert_one(log)

    print("\n==================================================")
    print("Seed Complete!")
    print(f"Users: {db_manager.users.count_documents({})}")
    print(f"Products: {db_manager.products.count_documents({})}")
    print(f"Shipments: {db_manager.shipments.count_documents({})}")
    print(f"Transactions: {db_manager.transactions.count_documents({})}")
    print(f"Auth Logs: {db_manager.auth_logs.count_documents({})}")
    print("==================================================")

if __name__ == "__main__":
    seed_database_and_blockchain()
