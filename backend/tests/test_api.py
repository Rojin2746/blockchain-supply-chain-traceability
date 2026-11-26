"""
Automated Backend API and Blockchain Integration Tests
Covers all 12 core test scenarios specified in Prompt Section 16:
1. Successful login
2. Unauthorized login
3. Product registration (with MetaMask tx_hash fallback when node offline)
4. Duplicate product registration
5. QR code generation
6. Product ownership transfer
7. Unauthorized transfer rejection
8. Valid product authentication
9. Invalid Product ID detection
10. Metadata tampering detection
11. Product history retrieval
12. Admin statistics

NOTE:
  - Tests 03, 06, 08, 10, 11 require a live Hardhat node when blockchain signing is used server-side.
  - Tests 03 and 06 gracefully fall back to the MetaMask (client tx_hash) flow when the node is offline.
  - Tests 08, 10, 11 are automatically skipped when the Hardhat node is unreachable.
"""
import pytest
from fastapi.testclient import TestClient
from backend.main import app
from backend.database.db import db_manager
from backend.services.blockchain_service import blockchain_service

client = TestClient(app)

DEMO_PASSWORD = "Password123!"

def _hardhat_is_live():
    """Return True only if the Hardhat node at 127.0.0.1:8545 is reachable."""
    return blockchain_service.w3.is_connected() and blockchain_service.contract is not None

class TestSupplyChainAPI:
    admin_token = None
    mfg_token = None
    sup_token = None
    dis_token = None
    created_product_id = None

    @classmethod
    def setup_class(cls):
        res_admin = client.post("/api/auth/login", json={"email": "admin@example.com", "password": DEMO_PASSWORD})
        assert res_admin.status_code == 200, f"Admin login failed: {res_admin.text}"
        cls.admin_token = res_admin.json()["access_token"]

        res_mfg = client.post("/api/auth/login", json={"email": "manufacturer@example.com", "password": DEMO_PASSWORD})
        assert res_mfg.status_code == 200, f"Manufacturer login failed: {res_mfg.text}"
        cls.mfg_token = res_mfg.json()["access_token"]

        res_sup = client.post("/api/auth/login", json={"email": "supplier@example.com", "password": DEMO_PASSWORD})
        assert res_sup.status_code == 200, f"Supplier login failed: {res_sup.text}"
        cls.sup_token = res_sup.json()["access_token"]

        res_dis = client.post("/api/auth/login", json={"email": "distributor@example.com", "password": DEMO_PASSWORD})
        assert res_dis.status_code == 200, f"Distributor login failed: {res_dis.text}"
        cls.dis_token = res_dis.json()["access_token"]

    def test_01_successful_login(self):
        """Test Case 1: Successful login returns valid JWT token and user info"""
        res = client.post("/api/auth/login", json={"email": "manufacturer@example.com", "password": DEMO_PASSWORD})
        assert res.status_code == 200
        data = res.json()
        assert "access_token" in data
        assert data["user"]["role"] == "MANUFACTURER"
        assert data["user"]["email"] == "manufacturer@example.com"

    def test_02_unauthorized_login(self):
        """Test Case 2: Unauthorized login with wrong password rejected"""
        res = client.post("/api/auth/login", json={"email": "manufacturer@example.com", "password": "WrongPassword999!"})
        assert res.status_code == 401
        assert "Invalid email or password" in res.json()["detail"]

    def test_03_product_registration(self):
        """
        Test Case 3: Manufacturer registers a new product.
        - If Hardhat node is live: uses server-side blockchain signing.
        - If Hardhat node is offline: uses MetaMask client tx_hash flow (simulating frontend MetaMask signing).
        """
        # Remove any leftover product from a previous test run
        db_manager.products.delete_one({"batch_number": f"AVO-{hash(DEMO_PASSWORD) % 10000}"})

        payload = {
            "product_name": "Test Avocado Oil",
            "category": "Organic Food",
            "batch_number": f"AVO-{hash(DEMO_PASSWORD) % 10000}",
            "manufacturing_date": "2026-06-01",
            "expiry_date": "2027-06-01",
            "description": "Cold-pressed extra virgin avocado oil.",
            "quantity": 300,
            "manufacturing_location": "Michoacan, Mexico"
        }

        if not _hardhat_is_live():
            # Simulate MetaMask client-side signing: provide a fake tx_hash and block_number
            payload["tx_hash"] = "0x" + "a" * 64
            payload["block_number"] = 100
            payload["metadata_hash"] = "c" * 64

        res = client.post(
            "/api/products",
            json=payload,
            headers={"Authorization": f"Bearer {self.mfg_token}"}
        )
        assert res.status_code == 201, f"Product registration failed: {res.text}"
        data = res.json()
        assert "product" in data
        assert "blockchain_tx" in data
        assert data["product"]["product_name"] == "Test Avocado Oil"
        assert data["blockchain_tx"]["status"] == 1  # EVM transaction success
        TestSupplyChainAPI.created_product_id = data["product"]["product_id"]

    def test_04_duplicate_product_registration_rejection(self):
        """Test Case 4: Duplicate product ID is rejected with 400"""
        pid = TestSupplyChainAPI.created_product_id
        if not pid:
            pytest.skip("No product was created in test_03")

        # Re-attempt registration with the same product_id — must be rejected
        payload = {
            "product_id": pid,
            "product_name": "Duplicate Oil",
            "category": "Organic Food",
            "batch_number": "BATCH-DUP-001",
            "manufacturing_date": "2026-06-01",
            "expiry_date": "2027-06-01",
            "description": "Should be rejected.",
            "quantity": 1,
            "manufacturing_location": "Nowhere",
            "tx_hash": "0x" + "b" * 64,
            "block_number": 101,
            "metadata_hash": "d" * 64
        }
        res = client.post(
            "/api/products",
            json=payload,
            headers={"Authorization": f"Bearer {self.mfg_token}"}
        )
        assert res.status_code == 400, f"Expected 400, got {res.status_code}: {res.text}"
        assert "already exists" in res.json()["detail"]

    def test_05_qr_code_generation(self):
        """Test Case 5: QR code generation returns valid data URI and verify URL"""
        pid = TestSupplyChainAPI.created_product_id or "PRD-COF-1001"
        res = client.post(f"/api/qr/generate/{pid}")
        assert res.status_code == 200
        data = res.json()
        assert "qr_data_uri" in data
        assert data["qr_data_uri"].startswith("data:image/png;base64,")
        assert "verification_url" in data
        assert pid in data["verification_url"]

    def test_06_product_ownership_transfer(self):
        """Test Case 6: Current owner transfers product to Supplier (MetaMask or server-side)"""
        pid = TestSupplyChainAPI.created_product_id
        if not pid:
            pytest.skip("No created product ID available")

        payload = {
            "receiver_id": "USR-SUP-01",
            "location": "Veracruz Shipping Terminal",
            "notes": "Loaded onto refrigerated shipping container"
        }

        if not _hardhat_is_live():
            payload["tx_hash"] = "0x" + "e" * 64
            payload["block_number"] = 102

        res = client.post(
            f"/api/products/{pid}/transfer",
            json=payload,
            headers={"Authorization": f"Bearer {self.mfg_token}"}
        )
        assert res.status_code == 200, f"Transfer failed: {res.text}"
        data = res.json()
        assert "tx_hash" in data
        assert "current_owner" in data
        assert data["status"] == "InTransit"

    def test_07_unauthorized_transfer_rejection(self):
        """Test Case 7: Non-owner cannot transfer the product — must return 403.

        Uses PRD-METAMASK-TEST-001 which is currently owned by USR-SUP-01 (Supplier).
        The Manufacturer token cannot transfer a product it does not own.
        If test_06 ran and transferred created_product_id to Supplier, that also works.
        """
        # PRD-METAMASK-TEST-001 is owned by Supplier (USR-SUP-01) in DB — manufacturer cannot transfer it
        pid = "PRD-METAMASK-TEST-001"
        if TestSupplyChainAPI.created_product_id:
            # If test_06 ran successfully, the created product is now owned by Supplier
            pid = TestSupplyChainAPI.created_product_id

        payload = {
            "receiver_id": "USR-DIS-01",
            "location": "Some Hub",
            "notes": "Unauthorized attempt",
            "tx_hash": "0x" + "f" * 64,
            "block_number": 103
        }
        res = client.post(
            f"/api/products/{pid}/transfer",
            json=payload,
            # Manufacturer is NOT current owner → must receive 403
            headers={"Authorization": f"Bearer {self.mfg_token}"}
        )
        assert res.status_code == 403, f"Expected 403 Forbidden, got {res.status_code}: {res.text}"
        assert "Unauthorized" in res.json()["detail"]

    def test_08_valid_product_authentication(self):
        """Test Case 8: Authenticating valid on-chain product returns GREEN - VERIFIED"""
        if not _hardhat_is_live():
            pytest.skip("Hardhat node is offline — on-chain verification requires live contract")

        res = client.get("/api/products/PRD-COF-1001/verify")
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "GREEN - VERIFIED"
        assert data["status_code"] == "VERIFIED"
        assert data["is_authentic"] is True
        assert data["exists_on_chain"] is True
        assert data["metadata_match"] is True

    def test_09_invalid_product_detection(self):
        """Test Case 9: Authenticating unknown/fake product returns RED - INVALID"""
        res = client.get("/api/products/PRD-NONEXISTENT-99999/verify")
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "RED - INVALID"
        assert data["status_code"] == "INVALID"
        assert data["is_authentic"] is False
        assert data["exists_on_chain"] is False

    def test_10_metadata_tampering_detection(self):
        """Test Case 10: Modifying metadata in database triggers YELLOW - WARNING on verification"""
        if not _hardhat_is_live():
            pytest.skip("Hardhat node is offline — tampering detection requires live blockchain comparison")

        prod = db_manager.products.find_one({"product_id": "PRD-ALM-5005"})
        if not prod:
            pytest.skip("Seed product PRD-ALM-5005 not found in database")

        original_batch = prod.get("batch_number")
        # Tamper the batch number in database
        db_manager.products.update_one({"product_id": "PRD-ALM-5005"}, {"$set": {"batch_number": "TAMPERED-BATCH-FAKE"}})

        try:
            res = client.get("/api/products/PRD-ALM-5005/verify")
            assert res.status_code == 200
            data = res.json()
            assert data["status"] == "YELLOW - WARNING"
            assert data["metadata_match"] is False
        finally:
            # Always restore original data
            db_manager.products.update_one({"product_id": "PRD-ALM-5005"}, {"$set": {"batch_number": original_batch}})

    def test_11_product_history_retrieval(self):
        """Test Case 11: Retrieve complete chronological supply chain journey"""
        if not _hardhat_is_live():
            pytest.skip("Hardhat node is offline — history retrieval requires live blockchain records")

        res = client.get("/api/products/PRD-COF-1001/history")
        assert res.status_code == 200
        data = res.json()
        assert data["product_id"] == "PRD-COF-1001"
        assert "timeline" in data
        assert len(data["timeline"]) >= 3
        assert data["timeline"][0]["role"] == "Manufacturer"

    def test_12_admin_statistics(self):
        """Test Case 12: Admin statistics endpoint returns aggregate metrics and charts"""
        res = client.get(
            "/api/admin/statistics",
            headers={"Authorization": f"Bearer {self.admin_token}"}
        )
        assert res.status_code == 200
        data = res.json()
        assert "metrics" in data
        metrics = data["metrics"]
        assert metrics["total_products"] >= 5
        assert metrics["total_manufacturers"] >= 1
        assert metrics["total_suppliers"] >= 1
        assert metrics["total_distributors"] >= 1
        assert metrics["total_retailers"] >= 1
        assert metrics["total_transactions"] >= 5
        assert "charts" in data
