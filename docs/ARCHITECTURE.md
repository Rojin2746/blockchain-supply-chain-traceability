# System Architecture & Technical Specification

## 1. High-Level System Architecture

The **TraceChain** platform is an intermediate-level Computer Science Engineering architecture combining an EVM-compatible Ethereum smart contract, an asynchronous Python FastAPI REST backend, MongoDB (with automatic SQLite fallback), and a React Vite frontend with live QR scanning and analytics.

```mermaid
flowchart TD
    subgraph ClientLayer["Frontend Client Layer (React + Vite + Tailwind CSS)"]
        UI_Admin["Admin Operations Dashboard"]
        UI_Mfg["Manufacturer Batch Minting"]
        UI_Sup["Supplier Logistics Console"]
        UI_Dis["Distributor Warehouse Portal"]
        UI_Ret["Retail Storefront Inventory"]
        UI_Cust["Consumer QR Verification Portal"]
    end

    subgraph APILayer["Backend REST API Gateway (FastAPI + Python)"]
        AuthRouter["/api/auth (JWT + bcrypt + RBAC)"]
        ProdRouter["/api/products (Registration & Transfer)"]
        QRRouter["/api/qr (Generation & Scans)"]
        AdminRouter["/api/admin (Metrics & Diagnostics)"]
        HashService["SHA-256 Canonical Metadata Engine"]
        AnomalyEngine["Duplicate Scan Anomaly Detector"]
    end

    subgraph DataLayer["Persistence Layer (Hybrid)"]
        MongoDB[("MongoDB (Primary NoSQL Engine)")]
        SQLite[("SQLite (Documented Offline Fallback)")]
    end

    subgraph BlockchainLayer["Blockchain Ledger Layer (Ethereum / Hardhat)"]
        HardhatNode["Hardhat Local EVM Node (Chain ID: 31337)"]
        SmartContract["SupplyChain.sol (0x5FbDB...80aa3)"]
        EventLogs["EVM Events (ProductRegistered, OwnershipTransferred)"]
    end

    UI_Admin & UI_Mfg & UI_Sup & UI_Dis & UI_Ret & UI_Cust -->|Axios REST / Bearer JWT| APILayer
    APILayer -->|PyMongo Client| MongoDB
    APILayer -.->|Automatic Fallback| SQLite
    APILayer -->|Web3.py RPC Transactions| HardhatNode
    HardhatNode --> SmartContract
    SmartContract --> EventLogs
```

---

## 2. Cryptographic Integrity & Metadata Hashing

To ensure immutable provenance without storing unbounded strings on the blockchain, each product metadata record is transformed into a deterministic canonical JSON string and hashed using SHA-256 before invoking the smart contract:

$$\text{MetadataHash} = \text{SHA-256}\Big(\text{JSON}_{\text{canonical}}(\text{product\_id}, \text{product\_name}, \text{category}, \text{batch\_number}, \text{mfg\_date}, \text{exp\_date}, \text{manufacturer\_id})\Big)$$

```mermaid
flowchart LR
    A["Raw Product Form Input"] --> B["Canonical Key-Sorted JSON String"]
    B --> C["SHA-256 Cryptographic Hash"]
    C --> D["Smart Contract registerProduct(..., metadataHash)"]
    C --> E["Saved in Database Record"]
    D --> F["Emitted in Blockchain Event & On-Chain State"]
```

During verification, the backend reconstructs the canonical hash from the current database state and compares it with the immutable on-chain hash via `verifyProduct()`. Any unauthorized alteration of batch numbers or expiration dates immediately triggers a `YELLOW - WARNING` tampering alert.

---

## 3. Data Flow Diagram (DFD Level 1)

```mermaid
flowchart TD
    M[Manufacturer] -->|1. Submit Batch Form| API[FastAPI Gateway]
    API -->|2. Compute SHA-256| Hash[Hash Engine]
    Hash -->|3. Return Digest| API
    API -->|4. Sign & Send registerProduct| BC[Hardhat EVM]
    BC -->|5. Confirmed Receipt & Block #| API
    API -->|6. Save Product Doc| DB[(Database: MongoDB/SQLite)]
    API -->|7. Generate QR Label| QR[QR Service]
    QR -->|8. Return Base64 PNG + TxHash| M

    S[Supplier / Distributor / Retailer] -->|9. Sign transferProduct| API
    API -->|10. Execute Ownership Transfer| BC
    BC -->|11. Emit OwnershipTransferred Event| API
    API -->|12. Update Custody State| DB

    C[Customer] -->|13. Scan QR Label| UI[Consumer Portal]
    UI -->|14. GET /api/products/ID/verify| API
    API -->|15. Check On-Chain getProduct & verifyProduct| BC
    API -->|16. Read DB Record & Scan Logs| DB
    API -->|17. Evaluate Anomaly & Authenticity| API
    API -->|18. Return GREEN/RED/YELLOW Status| C
```
