# Database Architecture & Entity Relationship (ER) Specification

## 1. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    USERS ||--o{ PRODUCTS : "manufactures / owns"
    USERS ||--o{ SHIPMENTS : "sends / receives"
    PRODUCTS ||--o{ SHIPMENTS : "carried_in"
    PRODUCTS ||--o{ TRANSACTIONS : "recorded_in"
    PRODUCTS ||--o{ AUTHENTICATION_LOGS : "verified_via"

    USERS {
        string user_id PK "Unique user identifier (USR-XXX)"
        string name "Full participant or organization name"
        string email UK "User login email address"
        string password_hash "Salted bcrypt hash (60 chars)"
        string role "ADMIN | MANUFACTURER | SUPPLIER | DISTRIBUTOR | RETAILER | CUSTOMER"
        string wallet_address "Ethereum checksum address (0x...)"
        string status "ACTIVE | SUSPENDED"
        string created_at "ISO-8601 UTC timestamp"
    }

    PRODUCTS {
        string product_id PK "Unique Product ID (PRD-XXX)"
        string product_name "Human-readable item title"
        string category "Product classification"
        string batch_number "Manufacturer batch reference"
        string manufacturer_id FK "Reference to USERS.user_id"
        string current_owner_id FK "Reference to current owner USERS.user_id"
        string current_owner_wallet "Ethereum wallet of current owner"
        string manufacturing_date "YYYY-MM-DD"
        string expiry_date "YYYY-MM-DD"
        string description "Detailed product notes and specs"
        int quantity "Batch unit quantity"
        string manufacturing_location "Geographic origin"
        string current_location "Current physical location"
        string metadata_hash "SHA-256 canonical hash stored on chain"
        string qr_code_url "Verification redirect URL"
        string qr_data_uri "Base64 encoded PNG data URI"
        string blockchain_tx "Transaction hash of minting"
        int block_number "Ethereum block height"
        string status "Registered | InTransit | Received | AvailableForSale | Sold"
        string created_at "ISO-8601 UTC timestamp"
    }

    SHIPMENTS {
        string shipment_id PK "Unique shipment code (SHP-XXX)"
        string product_id FK "Reference to PRODUCTS.product_id"
        string sender_id FK "Reference to USERS.user_id (previous owner)"
        string receiver_id FK "Reference to USERS.user_id (new owner)"
        string source_location "Origin dispatch terminal"
        string destination "Target warehouse or store"
        string delivery_status "InTransit | Completed"
        string notes "Logistics carrier notes"
        string tx_hash "Blockchain transfer transaction hash"
        string timestamp "ISO-8601 UTC timestamp"
    }

    TRANSACTIONS {
        string transaction_id PK "Unique internal ledger ID (TX-XXX)"
        string product_id FK "Associated product identifier"
        string tx_hash UK "Immutable Ethereum 64-char hex hash"
        string sender "Ethereum address of initiator"
        string receiver "Ethereum address of recipient"
        string action "Product Registered | Ownership Transferred"
        int block_number "Ethereum block number"
        string status "CONFIRMED"
        string timestamp "ISO-8601 UTC timestamp"
    }

    AUTHENTICATION_LOGS {
        string log_id PK "Unique verification attempt ID (LOG-XXX)"
        string product_id FK "Target product scanned"
        string scan_time "ISO-8601 UTC timestamp"
        float scan_timestamp "Unix epoch seconds"
        string result "GREEN - VERIFIED | RED - INVALID | YELLOW - WARNING"
        string reason "Detailed explanation of cryptographic decision"
        string ip_address "Client IP address"
        string user_agent "Client browser / device user agent"
    }
```

---

## 2. Hybrid Persistence Engine Architecture

The platform provides a dual-mode persistence architecture:

1. **MongoDB Primary Engine**:
   - Connection URI: `mongodb://localhost:27017`
   - Database: `supply_chain_db`
   - Collections: `users`, `products`, `shipments`, `transactions`, `auth_logs`.
   - All PyMongo documents are automatically wrapped with `MongoCollectionWrapper` to sanitize BSON `ObjectId` fields into serializable JSON strings.

2. **Documented SQLite Local Fallback**:
   - Database File: `backend/supply_chain.db`
   - Activated automatically if MongoDB is unreachable or down, logging:
     ```
     [DATABASE] MongoDB connection failed or MongoDB service is not running locally. Cleanly falling back to local SQLite database: supply_chain.db
     ```
   - Tables: Each collection is represented as a structured table (`id TEXT PRIMARY KEY, data TEXT NOT NULL, created_at TIMESTAMP`).
   - JSON extraction and indexing provide identical query capabilities.

3. **Security Standards**:
   - **Password Security**: Passwords are never stored in plaintext; all credentials use salted `bcrypt` hashes (`bcrypt.hashpw`).
   - **Private Key Isolation**: Private keys for user wallets are never leaked over public API endpoints.
