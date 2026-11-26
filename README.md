# Blockchain-Based Supply Chain Traceability and Product Authentication System (TraceChain)

A full-stack, enterprise-grade decentralized supply chain traceability and anti-counterfeiting platform developed for Computer Science Engineering. The platform tracks authentic products across multi-hop lifecycles: **Manufacturer → Supplier → Distributor → Retailer → Customer**, anchoring cryptographic SHA-256 metadata proofs to an EVM-compatible Ethereum smart contract.

---

## 1. Technology Stack

- **Frontend**:
  - React.js (v18.3)
  - Vite (v6.1)
  - JavaScript (ES2022)
  - Tailwind CSS (v3.4)
  - React Router DOM (v6.28)
  - Axios
  - Recharts (Interactive SVG Data Visualizations)
  - Lucide React (Icons)
  - `html5-qrcode` & `qrcode.react` (Camera & Canvas QR Engine)
- **Backend**:
  - Python (3.14)
  - FastAPI (High-performance Async ASGI Framework)
  - MongoDB (PyMongo) with automatic transparent SQLite fallback (`supply_chain.db`)
  - JWT Authentication (PyJWT + bcrypt)
  - Python `qrcode[pil]`
  - Web3.py (v8.0)
- **Blockchain**:
  - Solidity (v0.8.20, optimizer runs=200, viaIR enabled)
  - Hardhat (v2.22) & `@nomicfoundation/hardhat-toolbox`
  - Local Ethereum Development Network (`http://127.0.0.1:8545`, Chain ID: 31337)
  - Smart Contract: `SupplyChain.sol`

---

## 2. Key Features

1. **Role-Based Workspaces**:
   - **ADMIN**: System overview, transaction monitoring, user directory, threat & anomaly metrics.
   - **MANUFACTURER**: Mint new products with canonical SHA-256 proofs, generate high-res QR packaging labels, transfer to suppliers.
   - **SUPPLIER**: Accept incoming freight, verify batches, and forward custody to regional distributors.
   - **DISTRIBUTOR**: Warehouse stock management, cold-chain shipment updates, and retail dispatch.
   - **RETAILER**: Receive store inventory, manage shelf stock, mark items available for customer purchase.
   - **CUSTOMER**: Interactive camera QR scanner, instant authenticity decision (Green/Yellow/Red), complete origin history inspection.
2. **Cryptographic Metadata Integrity**:
   - Deterministic canonical SHA-256 hashing over product metadata fields.
   - Smart contract checks hashes via `verifyProduct()`.
   - Modifying database attributes (e.g. batch number or expiry) immediately triggers `YELLOW - WARNING` on client verification.
3. **Anti-Counterfeiting & Anomaly Detection**:
   - `GREEN - VERIFIED`: Product is registered and checked blockchain records and metadata are consistent.
   - `RED - INVALID`: Unregistered product ID or counterfeit detected.
   - `YELLOW - WARNING`: Metadata mismatch, inconsistent ownership, or rapid duplicate scan pattern detected (indicating potential QR screenshot sharing).
4. **Physical Security Limitation Disclosure**:
   - As documented in the UI and engineering reports, a digital QR code alone cannot prevent physical counterfeiting because it can be copied or photographed. The platform integrates temporal and geographic duplicate-scan anomaly detection to flag suspicious patterns without claiming proof of physical duplication.
5. **Database Fallback Resilience**:
   - Automatically detects whether MongoDB is running. If MongoDB is unavailable, cleanly falls back to a local SQLite database (`supply_chain.db`) without silent failures or disruption.

---

## 3. Demo Credentials

All development demo accounts use the standard password: `Password123!`

| Role | Name | Email | Hardhat Address |
| :--- | :--- | :--- | :--- |
| **ADMIN** | Alex Admin | `admin@example.com` | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` |
| **MANUFACTURER** | Maria Manufacturer | `manufacturer@example.com` | `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` |
| **SUPPLIER** | Sam Supplier | `supplier@example.com` | `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` |
| **DISTRIBUTOR** | David Distributor | `distributor@example.com` | `0x90F79bf6EB2c4f870365E785982E1f101E93b906` |
| **RETAILER** | Rachel Retailer | `retailer@example.com` | `0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65` |
| **CUSTOMER** | Charlie Customer | `customer@example.com` | `0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc` |

> **Pro Tip**: The application includes a **1-Click Role Switcher** in the top navigation bar and login card to switch between roles instantly without re-typing credentials.

---

## 4. Preloaded Sample Products

The system includes pre-seeded products with live on-chain history:
1. `PRD-COF-1001` - **Organic Coffee**: Complete 4-step multi-hop journey (Manufacturer → Supplier → Distributor → Retailer). Status: `AvailableForSale` (Verified Authentic).
2. `PRD-HON-2002` - **Premium Honey**: Multi-hop journey (Manufacturer → Supplier → Distributor). Status: `InTransit`.
3. `PRD-TEA-3003` - **Natural Green Tea**: Registered by Manufacturer.
4. `PRD-RIC-4004` - **Organic Rice**: Registered by Manufacturer.
5. `PRD-ALM-5005` - **Packaged Almonds**: Registered by Manufacturer.
6. `PRD-FAKE-9999` - **Simulated Fake Product**: For testing `RED - INVALID` detection.
7. `PRD-SUSPICIOUS-77` - **Simulated Anomaly**: For testing `YELLOW - WARNING` rapid scan anomaly detection.

---

## 5. How to Run the Application

The application consists of three decoupled services running concurrently:

### Step 1: Start the Hardhat Blockchain Node & Deploy Contract
```powershell
# Open Terminal 1
cd "c:\Users\hp\Documents\blockchain project\blockchain"
npx hardhat node
```
In a new terminal, deploy the smart contract to the local node:
```powershell
cd "c:\Users\hp\Documents\blockchain project\blockchain"
npx hardhat run scripts/deploy.js --network localhost
```

### Step 2: Seed the Database and Blockchain
```powershell
cd "c:\Users\hp\Documents\blockchain project"
python backend/seed.py
```

### Step 3: Start the FastAPI Backend Server
```powershell
# Open Terminal 2
cd "c:\Users\hp\Documents\blockchain project"
python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```
- API Base URL: `http://localhost:8000`
- Interactive Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

### Step 4: Start the React Frontend Server
```powershell
# Open Terminal 3
cd "c:\Users\hp\Documents\blockchain project\frontend"
npm run dev -- --host 0.0.0.0 --port 5173
```
- Frontend Application URL: `http://localhost:5173`

---

## 6. Running Automated Tests

### 1. Smart Contract Test Suite (13 tests)
```powershell
cd blockchain
npx hardhat test
```
All 13 tests covering registration, duplicate rejection, unauthorized transfers, zero address rejection, and metadata verification pass.

### 2. Backend API Test Suite (12 tests)
```powershell
python -m pytest backend/tests/test_api.py -v
```
All 12 integration tests covering login, product registration, transfer, history reconstruction, tampering detection, and admin metrics pass.

---

## 7. Interactive API Endpoints

- `POST /api/auth/register` - Register a new user account and auto-fund wallet
- `POST /api/auth/login` - Authenticate and retrieve JWT token
- `GET /api/auth/me` - Retrieve current user profile
- `POST /api/products` - Register new product batch on Ethereum and DB
- `GET /api/products` - Filtered products by participant role
- `GET /api/products/{id}` - Complete product details and live chain record
- `POST /api/products/{id}/transfer` - Transfer product ownership on blockchain
- `GET /api/products/{id}/history` - Retrieve chronological event timeline
- `GET /api/products/{id}/verify` - Cryptographic verification decision (Green/Yellow/Red)
- `POST /api/qr/generate/{id}` - Generate high-resolution PNG QR label
- `POST /api/qr/scan` - Parse QR payload and run verification
- `GET /api/admin/statistics` - Real-time metrics and Recharts chart datasets
- `GET /api/transactions` - Blockchain ledger transactions
- `GET /api/users` - Directory of registered supply chain participants
- `GET /api/status` - Live diagnostics of database engine and Hardhat RPC

---

## 8. Detailed Engineering Documentation

- [System Architecture & DFD Diagram](docs/ARCHITECTURE.md)
- [UML Use Case, Sequence & Activity Diagrams](docs/UML_DIAGRAMS.md)
- [Entity Relationship Diagram & Database Schema](docs/DATABASE_SCHEMA.md)
- [Automated Test Execution Report](docs/TEST_REPORT.md)

---

## 9. Troubleshooting

- **MongoDB connection unavailable**: The backend automatically falls back to SQLite (`backend/supply_chain.db`). Check `GET /api/status` to view the active database engine.
- **Blockchain RPC connection refused**: Ensure `npx hardhat node` is running on port 8545 before starting the backend.
- **Camera scanner access denied**: Check browser permissions for webcam access on `http://localhost:5173`, or use the manual Product ID search or file upload button on the verification page.
