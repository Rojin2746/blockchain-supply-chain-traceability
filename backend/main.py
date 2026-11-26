"""
FastAPI Application Entry Point
Blockchain-Based Supply Chain Traceability and Product Authentication System
"""
import os
import sys
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

# Add root directory to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.database.db import db_manager
from backend.services.blockchain_service import blockchain_service
from backend.routes.auth_routes import router as auth_router
from backend.routes.product_routes import router as product_router
from backend.routes.qr_routes import router as qr_router
from backend.routes.admin_routes import router as admin_router

app = FastAPI(
    title="TraceChain API",
    description="Decentralized Supply Chain Traceability and Product Authentication System Powered by Ethereum & FastAPI",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# Enable CORS for frontend applications
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount uploads directory for QR code images
uploads_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "uploads"))
os.makedirs(uploads_dir, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=uploads_dir), name="uploads")

# Include Routers
app.include_router(auth_router)
app.include_router(product_router)
app.include_router(qr_router)
app.include_router(admin_router)

@app.on_event("startup")
async def startup_event():
    print("================================================================")
    print("  TraceChain Backend Initialized")
    print(f"  Database Engine: {db_manager.engine_name}")
    print(f"  Database Status: {db_manager.connection_message}")
    print(f"  Blockchain RPC: {blockchain_service.w3.is_connected()}")
    print(f"  Contract: {blockchain_service.contract_address}")
    print("  Swagger UI available at: http://localhost:8000/docs")
    print("================================================================")

@app.get("/")
async def root():
    return {
        "title": "Blockchain-Based Supply Chain Traceability and Product Authentication System",
        "version": "1.0.0",
        "status": "online",
        "docs_url": "/docs",
        "database": db_manager.get_status(),
        "blockchain": blockchain_service.get_status()
    }

@app.get("/api/health")
async def health():
    return {
        "status": "healthy",
        "database_connected": db_manager.is_connected,
        "database_engine": db_manager.engine_name,
        "blockchain_connected": blockchain_service.w3.is_connected()
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)
