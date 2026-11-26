"""
MetaMask Integration Automated Tests
Verifies that:
1. Product registration accepts client-broadcast MetaMask transaction (tx_hash, block_number, metadata_hash)
2. Product ownership transfer accepts client-broadcast MetaMask transaction
3. Product status updates work via /api/products/{id}/status
4. Authenticated users can link their MetaMask wallet address via /api/auth/wallet
5. Invalid wallet addresses are rejected
6. Canonical SHA-256 metadata hashing deterministic integrity
"""
import pytest
from fastapi.testclient import TestClient
from backend.main import app
from backend.database.db import db_manager
from backend.services.qr_service import compute_canonical_metadata_hash

client = TestClient(app)
DEMO_PASSWORD = "Password123!"

class TestMetaMaskIntegration:
    mfg_token = None
    admin_token = None
    created_product_id = None

    @classmethod
    def setup_class(cls):
        res_mfg = client.post("/api/auth/login", json={"email": "manufacturer@example.com", "password": DEMO_PASSWORD})
        assert res_mfg.status_code == 200
        cls.mfg_token = res_mfg.json()["access_token"]

        res_admin = client.post("/api/auth/login", json={"email": "admin@example.com", "password": DEMO_PASSWORD})
        assert res_admin.status_code == 200
        cls.admin_token = res_admin.json()["access_token"]

    def test_01_link_metamask_wallet(self):
        """User can link their connected MetaMask wallet address"""
        test_wallet = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8"
        res = client.post(
            "/api/auth/wallet",
            json={"wallet_address": test_wallet},
            headers={"Authorization": f"Bearer {self.mfg_token}"}
        )
        assert res.status_code == 200
        data = res.json()
        assert data["wallet_address"] == test_wallet

    def test_02_invalid_wallet_format_rejected(self):
        """Invalid Ethereum address formats are rejected"""
        res = client.post(
            "/api/auth/wallet",
            json={"wallet_address": "invalid-not-an-eth-address"},
            headers={"Authorization": f"Bearer {self.mfg_token}"}
        )
        assert res.status_code in [400, 422]

    def test_03_create_product_with_metamask_tx(self):
        """Product registration records client-broadcast MetaMask transaction and metadata hash"""
        dummy_pid = "PRD-METAMASK-TEST-001"
        dummy_tx_hash = "0x" + "a" * 64
        dummy_block = 42

        # Clean up if existing
        db_manager.products.delete_one({"product_id": dummy_pid})

        payload = {
            "product_id": dummy_pid,
            "product_name": "MetaMask Certified Olive Oil",
            "category": "Organic Food",
            "batch_number": "BATCH-MM-999",
            "manufacturing_date": "2026-07-01",
            "expiry_date": "2027-07-01",
            "description": "Minted and signed via MetaMask on Hardhat Local.",
            "quantity": 250,
            "manufacturing_location": "Jaen, Spain",
            "tx_hash": dummy_tx_hash,
            "block_number": dummy_block,
            "metadata_hash": "b" * 64
        }

        res = client.post(
            "/api/products",
            json=payload,
            headers={"Authorization": f"Bearer {self.mfg_token}"}
        )
        assert res.status_code == 201, f"Failed: {res.text}"
        data = res.json()
        assert data["product"]["product_id"] == dummy_pid
        assert data["product"]["blockchain_tx"] == dummy_tx_hash
        assert data["product"]["block_number"] == dummy_block
        assert data["product"]["qr_data_uri"].startswith("data:image/png;base64,")
        TestMetaMaskIntegration.created_product_id = dummy_pid

    def test_04_transfer_product_with_metamask_tx(self):
        """Ownership transfer records client-broadcast MetaMask transfer transaction"""
        pid = TestMetaMaskIntegration.created_product_id or "PRD-METAMASK-TEST-001"
        transfer_tx_hash = "0x" + "c" * 64

        payload = {
            "receiver_id": "USR-SUP-01",
            "receiver_wallet": "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
            "location": "Madrid Logistics Hub",
            "notes": "Transferred using MetaMask signer",
            "tx_hash": transfer_tx_hash,
            "block_number": 43
        }

        res = client.post(
            f"/api/products/{pid}/transfer",
            json=payload,
            headers={"Authorization": f"Bearer {self.mfg_token}"}
        )
        assert res.status_code == 200, f"Transfer failed: {res.text}"
        data = res.json()
        assert data["tx_hash"] == transfer_tx_hash
        assert data["status"] == "InTransit"

        # Check DB updated
        prod = db_manager.products.find_one({"product_id": pid})
        assert prod["current_owner_id"] == "USR-SUP-01"
        assert prod["status"] == "InTransit"

    def test_05_update_product_status_with_metamask_tx(self):
        """Product status update commits state transition with MetaMask transaction hash"""
        pid = TestMetaMaskIntegration.created_product_id or "PRD-METAMASK-TEST-001"
        status_tx_hash = "0x" + "d" * 64

        payload = {
            "new_status": "AvailableForSale",
            "location": "Shelf A4, GreenMart Store",
            "notes": "Shelved for retail purchase",
            "tx_hash": status_tx_hash,
            "block_number": 44
        }

        # Admin has authority to update status on any product
        res = client.post(
            f"/api/products/{pid}/status",
            json=payload,
            headers={"Authorization": f"Bearer {self.admin_token}"}
        )
        assert res.status_code == 200, f"Status update failed: {res.text}"
        data = res.json()
        assert data["status"] == "AvailableForSale"
        assert data["tx_hash"] == status_tx_hash

        # Check DB updated
        prod = db_manager.products.find_one({"product_id": pid})
        assert prod["status"] == "AvailableForSale"

    def test_06_canonical_hash_determinism(self):
        """Canonical SHA-256 metadata hashing is deterministic regardless of key insertion order"""
        dict_a = {
            "product_id": "PRD-TEST-123",
            "product_name": "Organic Honey",
            "category": "Food",
            "batch_number": "B1",
            "manufacturing_date": "2026-01-01",
            "expiry_date": "2027-01-01",
            "manufacturer_id": "USR-MFG-01"
        }
        dict_b = {
            "manufacturer_id": "USR-MFG-01",
            "expiry_date": "2027-01-01",
            "manufacturing_date": "2026-01-01",
            "batch_number": "B1",
            "category": "Food",
            "product_name": "Organic Honey",
            "product_id": "PRD-TEST-123"
        }
        assert compute_canonical_metadata_hash(dict_a) == compute_canonical_metadata_hash(dict_b)
