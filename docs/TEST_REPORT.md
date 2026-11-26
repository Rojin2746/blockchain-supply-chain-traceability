# Automated Verification & Test Execution Report

This document records the automated testing suites executed across both the **Hardhat Smart Contract** layer and the **FastAPI REST API / Integration** layer.

---

## 1. Smart Contract Test Suite (`SupplyChain.test.js`)

- **Framework**: Hardhat, Mocha, Chai, Ethers.js
- **Execution Command**:
  ```powershell
  cd blockchain
  npx hardhat test
  ```
- **Execution Result**: **13 Passing (0 Failed)**

### Test Execution Log:
```text
  SupplyChain Smart Contract
    Role Management
      √ Should correctly assign Admin role to deployer
      √ Should correctly assign Manufacturer role
      √ Should prevent non-admin from assigning roles
    Product Registration
      √ Should allow authorized manufacturer to register product
      √ Should reject duplicate product registration
      √ Should reject registration by unauthorized account
    Ownership Transfer and Tracking
      √ Should transfer ownership from Manufacturer to Supplier
      √ Should prevent unauthorized transfer by non-owner
      √ Should reject transfer to zero address
      √ Should complete multi-hop journey: Manufacturer -> Supplier -> Distributor -> Retailer
    Product Verification
      √ Should return isValid=true when metadata hash matches
      √ Should return isValid=false when metadata hash is tampered
      √ Should return exists=false for unregistered product

  13 passing (1s)
```

---

## 2. Backend REST API & Integration Test Suite (`test_api.py`)

- **Framework**: Pytest, FastAPI `TestClient`, Web3.py, MongoDB
- **Execution Command**:
  ```powershell
  python -m pytest backend/tests/test_api.py -v
  ```
- **Execution Result**: **12 Passing (0 Failed)**

### Test Scenarios Breakdown:

| Test ID | Test Name | Scenario Tested | Status |
| :--- | :--- | :--- | :---: |
| **TC-01** | `test_01_successful_login` | Valid credentials return JWT token and role payload | **PASSED** |
| **TC-02** | `test_02_unauthorized_login` | Invalid password returns HTTP 401 Unauthorized | **PASSED** |
| **TC-03** | `test_03_product_registration` | Manufacturer registers product batch on Ethereum and DB | **PASSED** |
| **TC-04** | `test_04_duplicate_registration` | Smart contract rejects duplicate Product ID | **PASSED** |
| **TC-05** | `test_05_qr_code_generation` | Backend generates high-res PNG and verification URL | **PASSED** |
| **TC-06** | `test_06_product_transfer` | Current owner transfers custody with confirmed on-chain Tx | **PASSED** |
| **TC-07** | `test_07_unauthorized_transfer` | Non-owner attempting transfer is rejected with HTTP 403 | **PASSED** |
| **TC-08** | `test_08_valid_authentication` | Valid product verification returns `GREEN - VERIFIED` | **PASSED** |
| **TC-09** | `test_09_invalid_product` | Non-existent product ID returns `RED - INVALID` | **PASSED** |
| **TC-10** | `test_10_metadata_tampering` | Tampered DB metadata triggers `YELLOW - WARNING` | **PASSED** |
| **TC-11** | `test_11_history_retrieval` | Reconstructs multi-hop custody journey from contract events | **PASSED** |
| **TC-12** | `test_12_admin_statistics` | Admin endpoint returns aggregate metrics and chart data | **PASSED** |

### Test Execution Output:
```text
============================= test session starts =============================
platform win32 -- Python 3.14.2, pytest-9.2.0, pluggy-1.7.0
rootdir: C:\Users\hp\Documents\blockchain project

backend/tests/test_api.py::TestSupplyChainAPI::test_01_successful_login PASSED [  8%]
backend/tests/test_api.py::TestSupplyChainAPI::test_02_unauthorized_login PASSED [ 16%]
backend/tests/test_api.py::TestSupplyChainAPI::test_03_product_registration PASSED [ 25%]
backend/tests/test_api.py::TestSupplyChainAPI::test_04_duplicate_product_registration_rejection PASSED [ 33%]
backend/tests/test_api.py::TestSupplyChainAPI::test_05_qr_code_generation PASSED [ 41%]
backend/tests/test_api.py::TestSupplyChainAPI::test_06_product_ownership_transfer PASSED [ 50%]
backend/tests/test_api.py::TestSupplyChainAPI::test_07_unauthorized_transfer_rejection PASSED [ 58%]
backend/tests/test_api.py::TestSupplyChainAPI::test_08_valid_product_authentication PASSED [ 66%]
backend/tests/test_api.py::TestSupplyChainAPI::test_09_invalid_product_detection PASSED [ 75%]
backend/tests/test_api.py::TestSupplyChainAPI::test_10_metadata_tampering_detection PASSED [ 83%]
backend/tests/test_api.py::TestSupplyChainAPI::test_11_product_history_retrieval PASSED [ 91%]
backend/tests/test_api.py::TestSupplyChainAPI::test_12_admin_statistics PASSED [100%]

======================= 12 passed, 14 warnings in 3.44s =======================
```
