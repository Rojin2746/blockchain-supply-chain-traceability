# Unified Modeling Language (UML) Diagrams

## 1. Use Case Diagram

```mermaid
flowchart LR
    subgraph Actors
        Admin((Admin))
        Mfg((Manufacturer))
        Sup((Supplier))
        Dis((Distributor))
        Ret((Retailer))
        Cust((Customer))
    end

    subgraph TraceChainPlatform["TraceChain Supply System"]
        UC1(["Manage Users & Permissions"])
        UC2(["View Global Analytics & Threats"])
        UC3(["Register New Product Batch"])
        UC4(["Generate Verification QR Code"])
        UC5(["Transfer Product Custody"])
        UC6(["Receive & Forward Shipments"])
        UC7(["Update Shelf Availability"])
        UC8(["Scan & Verify Product QR"])
        UC9(["Inspect Complete Supply Journey"])
    end

    Admin --> UC1
    Admin --> UC2
    Admin --> UC9

    Mfg --> UC3
    Mfg --> UC4
    Mfg --> UC5
    Mfg --> UC9

    Sup --> UC6
    Sup --> UC5
    Sup --> UC9

    Dis --> UC6
    Dis --> UC5
    Dis --> UC9

    Ret --> UC6
    Ret --> UC7
    Ret --> UC8
    Ret --> UC9

    Cust --> UC8
    Cust --> UC9
```

---

## 2. Sequence Diagram: Product Registration & Multi-Hop Transfer

```mermaid
sequenceDiagram
    autonumber
    actor M as Manufacturer
    actor S as Supplier
    participant FE as React Frontend
    participant BE as FastAPI Backend
    participant DB as MongoDB / SQLite
    participant BC as SupplyChain.sol (EVM)

    %% Registration
    Note over M,BC: 1. Product Registration Phase
    M->>FE: Fill batch details (Coffee, Batch #1001, Exp 2027)
    FE->>BE: POST /api/products
    BE->>BE: Compute SHA-256 metadata_hash
    BE->>BC: registerProduct(id, name, cat, batch, mfg, exp, hash, loc)
    BC-->>BE: Receipt (TxHash: 0x458b..., Block #1)
    BE->>DB: Save product document + initial TX
    BE->>BE: Generate QR Code (Base64 PNG)
    BE-->>FE: Return Product Doc, TxHash, QR Code
    FE-->>M: Display confirmation, download QR

    %% Transfer
    Note over M,BC: 2. Custody Transfer Phase (Mfg -> Supplier)
    M->>FE: Initiate transfer to Supplier
    FE->>BE: POST /api/products/{id}/transfer
    BE->>BC: transferProduct(id, supplierWallet, "SUPPLIER", loc, notes)
    BC-->>BE: Receipt (TxHash: 0x7a2f..., Status: 1)
    BE->>DB: Update current_owner, record shipment
    BE-->>FE: Ownership transferred successfully
    FE-->>S: Received notification in Supplier Dashboard
```

---

## 3. Sequence Diagram: Customer QR Verification & Anomaly Detection

```mermaid
sequenceDiagram
    autonumber
    actor C as Customer
    participant FE as React Verification Portal
    participant BE as FastAPI Backend
    participant DB as MongoDB / SQLite
    participant BC as SupplyChain.sol (EVM)

    C->>FE: Scan packaging QR code with camera
    FE->>BE: GET /api/products/{id}/verify
    BE->>DB: Fetch previous scan logs for {id}
    BE->>BE: Run detect_scan_anomalies(logs, currentTime)
    BE->>DB: Query product metadata document
    BE->>BE: Recompute canonical SHA-256 hash
    BE->>BC: verifyProduct(id, computedHash)
    BC-->>BE: Returns (exists: true, isValid: true, owner, status)
    BE->>BC: getProductHistory(id)
    BC-->>BE: Returns all chronological ownership handoffs
    BE->>DB: Insert new scan attempt into auth_logs
    alt Exists and Hash Matches and No Anomaly
        BE-->>FE: GREEN - VERIFIED (100% Authentic)
    else Exists and Hash Matches but Anomaly Detected
        BE-->>FE: YELLOW - WARNING (High scan frequency alert)
    else Exists but Hash Mismatches
        BE-->>FE: YELLOW - WARNING (Metadata tampering detected)
    else Does Not Exist on Blockchain
        BE-->>FE: RED - INVALID (Unregistered / Counterfeit alert)
    end
    FE-->>C: Display colored badge, metrics table & journey timeline
```

---

## 4. Activity Diagram: Supply Chain Custody Lifecycle

```mermaid
stateDiagram-v2
    [*] --> BatchRegistered: Manufacturer registers product on Ethereum
    BatchRegistered --> QRGenerated: QR Code label generated and attached
    QRGenerated --> InTransitToSupplier: Transferred to Supplier
    InTransitToSupplier --> SupplierReceived: Supplier accepts shipment
    SupplierReceived --> InTransitToDistributor: Forwarded to Regional Distributor
    InTransitToDistributor --> DistributorWarehouse: Stored in cold-chain warehouse
    DistributorWarehouse --> InTransitToRetailer: Dispatched to Retail Store
    InTransitToRetailer --> RetailShelfStock: Stocked on shelves
    RetailShelfStock --> AvailableForSale: Marked available for purchase
    AvailableForSale --> CustomerAuthenticated: Customer scans QR & verifies
    CustomerAuthenticated --> Sold: Purchased by consumer
    Sold --> [*]
```
