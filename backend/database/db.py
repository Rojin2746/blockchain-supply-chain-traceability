"""
Database Connection & Abstraction Layer
Supports MongoDB with automatic transparent SQLite fallback.
Clearly logs which database is connected and provides status diagnostics.
"""
import os
import json
import sqlite3
import logging
from typing import Dict, Any, List, Optional
from datetime import datetime
import pymongo
from pymongo.errors import ConnectionFailure, ServerSelectionTimeoutError

logger = logging.getLogger("supply_chain_db")
logging.basicConfig(level=logging.INFO)

MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
DATABASE_NAME = os.getenv("DATABASE_NAME", "supply_chain_db")
SQLITE_DB_PATH = os.path.join(os.path.dirname(__file__), "..", "supply_chain.db")

class SQLiteCollection:
    def __init__(self, table_name: str, db_path: str):
        self.table_name = table_name
        self.db_path = db_path

    def _get_conn(self):
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def find_one(self, query: Optional[Dict[str, Any]] = None) -> Optional[Dict[str, Any]]:
        conn = self._get_conn()
        cursor = conn.cursor()
        cursor.execute(f"SELECT id, data FROM {self.table_name}")
        rows = cursor.fetchall()
        conn.close()

        if not query:
            return json.loads(rows[0]["data"]) if rows else None

        for r in rows:
            doc = json.loads(r["data"])
            matches = True
            for k, v in query.items():
                if k == "_id":
                    k = "id"
                if k == "id" and r["id"] == str(v):
                    continue
                if doc.get(k) != v and r["id"] != str(v):
                    matches = False
                    break
            if matches:
                return doc
        return None

    def find(self, query: Optional[Dict[str, Any]] = None, sort: Optional[List] = None, limit: Optional[int] = None) -> List[Dict[str, Any]]:
        conn = self._get_conn()
        cursor = conn.cursor()
        cursor.execute(f"SELECT id, data FROM {self.table_name} ORDER BY rowid DESC")
        rows = cursor.fetchall()
        conn.close()

        results = []
        for r in rows:
            doc = json.loads(r["data"])
            if not query:
                results.append(doc)
                continue

            matches = True
            if "$or" in query:
                or_matched = False
                for subq in query["$or"]:
                    sub_match = True
                    for sk, sv in subq.items():
                        if doc.get(sk) != sv and r["id"] != str(sv):
                            sub_match = False
                            break
                    if sub_match:
                        or_matched = True
                        break
                if not or_matched:
                    matches = False
            else:
                for k, v in query.items():
                    if k == "_id":
                        k = "id"
                    if k == "id" and r["id"] == str(v):
                        continue
                    if doc.get(k) != v and r["id"] != str(v):
                        matches = False
                        break
            if matches:
                results.append(doc)

        if sort:
            for field, direction in reversed(sort):
                results.sort(key=lambda d: d.get(field, ""), reverse=(direction < 0))
        if limit:
            results = results[:limit]
        return results

    def insert_one(self, doc: Dict[str, Any]) -> Dict[str, Any]:
        conn = self._get_conn()
        cursor = conn.cursor()
        doc_copy = dict(doc)
        doc_id = doc_copy.get("product_id") or doc_copy.get("user_id") or doc_copy.get("shipment_id") or doc_copy.get("transaction_id") or doc_copy.get("log_id") or str(datetime.utcnow().timestamp())
        data_json = json.dumps(doc_copy)

        # Primary key lookup column value
        cursor.execute(
            f"INSERT OR REPLACE INTO {self.table_name} (id, data) VALUES (?, ?)",
            (doc_id, data_json)
        )
        conn.commit()
        conn.close()
        return doc_copy

    def update_one(self, query: Dict[str, Any], update: Dict[str, Any]) -> bool:
        doc = self.find_one(query)
        if not doc:
            return False

        # Handle $set operator or raw dict
        set_data = update.get("$set", update)
        doc.update(set_data)

        doc_id = doc.get("product_id") or doc.get("user_id") or doc.get("shipment_id") or doc.get("transaction_id") or doc.get("log_id") or list(query.values())[0]
        conn = self._get_conn()
        cursor = conn.cursor()
        cursor.execute(
            f"UPDATE {self.table_name} SET data = ? WHERE id = ?",
            (json.dumps(doc), doc_id)
        )
        conn.commit()
        conn.close()
        return True

    def delete_one(self, query: Dict[str, Any]) -> bool:
        doc = self.find_one(query)
        if not doc:
            return False
        doc_id = doc.get("product_id") or doc.get("user_id") or doc.get("shipment_id") or doc.get("transaction_id") or doc.get("log_id") or list(query.values())[0]
        conn = self._get_conn()
        cursor = conn.cursor()
        cursor.execute(f"DELETE FROM {self.table_name} WHERE id = ?", (doc_id,))
        conn.commit()
        conn.close()
        return True

    def count_documents(self, query: Optional[Dict[str, Any]] = None) -> int:
        return len(self.find(query))


class MongoCollectionWrapper:
    def __init__(self, collection):
        self.coll = collection

    def _sanitize(self, doc):
        if doc and "_id" in doc:
            doc["_id"] = str(doc["_id"])
        return doc

    def find_one(self, query=None):
        doc = self.coll.find_one(query or {})
        return self._sanitize(doc)

    def find(self, query=None, sort=None, limit=None):
        q = query or {}
        cursor = self.coll.find(q)
        if sort:
            cursor = cursor.sort(sort)
        if limit:
            cursor = cursor.limit(limit)
        return [self._sanitize(d) for d in cursor]

    def insert_one(self, doc):
        doc_copy = dict(doc)
        res = self.coll.insert_one(doc_copy)
        doc_copy["_id"] = str(res.inserted_id)
        return doc_copy

    def update_one(self, query, update):
        return self.coll.update_one(query, update)

    def delete_one(self, query):
        return self.coll.delete_one(query)

    def count_documents(self, query=None):
        return self.coll.count_documents(query or {})


class DatabaseManager:
    def __init__(self):
        self.engine_name = "unknown"
        self.is_connected = False
        self.connection_message = ""
        self.users = None
        self.products = None
        self.shipments = None
        self.transactions = None
        self.auth_logs = None
        self.init_database()

    def init_database(self):
        # 1. Attempt MongoDB connection if not explicitly using SQLite
        if os.getenv("USE_SQLITE", "0") != "1":
            try:
                client = pymongo.MongoClient(MONGODB_URI, serverSelectionTimeoutMS=500)
                client.admin.command('ping')
                self.mongo_client = client
                self.mongo_db = client[DATABASE_NAME]
                self.users = MongoCollectionWrapper(self.mongo_db["users"])
                self.products = MongoCollectionWrapper(self.mongo_db["products"])
                self.shipments = MongoCollectionWrapper(self.mongo_db["shipments"])
                self.transactions = MongoCollectionWrapper(self.mongo_db["transactions"])
                self.auth_logs = MongoCollectionWrapper(self.mongo_db["auth_logs"])
                self.engine_name = "mongodb"
                self.is_connected = True
                self.connection_message = f"Connected to MongoDB at {MONGODB_URI} (database: {DATABASE_NAME})"
                logger.info(f"==> [DATABASE] {self.connection_message}")
                return
            except Exception as e:
                logger.warning(f"==> [DATABASE] MongoDB unavailable ({e}). Activating SQLite fallback...")

        # 2. SQLite Fallback
        self.engine_name = "sqlite"
        self.is_connected = True
        self.sqlite_path = os.path.abspath(SQLITE_DB_PATH)
        self.connection_message = f"MongoDB not detected. Active fallback: SQLite database at {self.sqlite_path}"
        logger.info(f"==> [DATABASE] {self.connection_message}")

        self._init_sqlite_tables()
        self.users = SQLiteCollection("users", self.sqlite_path)
        self.products = SQLiteCollection("products", self.sqlite_path)
        self.shipments = SQLiteCollection("shipments", self.sqlite_path)
        self.transactions = SQLiteCollection("transactions", self.sqlite_path)
        self.auth_logs = SQLiteCollection("auth_logs", self.sqlite_path)

    def _init_sqlite_tables(self):
        conn = sqlite3.connect(self.sqlite_path)
        cursor = conn.cursor()
        tables = ["users", "products", "shipments", "transactions", "auth_logs"]
        for table in tables:
            cursor.execute(f"""
                CREATE TABLE IF NOT EXISTS {table} (
                    id TEXT PRIMARY KEY,
                    data TEXT NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            """)
        conn.commit()
        conn.close()

    def get_status(self) -> Dict[str, Any]:
        return {
            "engine": self.engine_name,
            "connected": self.is_connected,
            "message": self.connection_message,
            "counts": {
                "users": self.users.count_documents({}),
                "products": self.products.count_documents({}),
                "shipments": self.shipments.count_documents({}),
                "transactions": self.transactions.count_documents({}),
                "auth_logs": self.auth_logs.count_documents({})
            }
        }

db_manager = DatabaseManager()
