import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { productApi } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';
import {
  PlusCircle,
  Package,
  QrCode,
  ArrowRight,
  Truck,
  Calendar,
  CheckCircle,
  ExternalLink
} from 'lucide-react';

export const ManufacturerDashboardPage = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    productApi.getProducts()
      .then((res) => setProducts(res.data.products || []))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-blue-900 to-indigo-900 rounded-3xl p-8 text-white relative overflow-hidden shadow-xl shadow-blue-900/10">
        <div className="relative z-10 max-w-2xl">
          <span className="px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-blue-500/30 text-blue-200 border border-blue-400/30">
            Manufacturer Operations Console
          </span>
          <h1 className="text-3xl font-black mt-3 tracking-tight">Product Minting & Origin Cryptography</h1>
          <p className="mt-2 text-sm text-blue-200/90 leading-relaxed">
            Register new authentic batches to the Ethereum blockchain, commit SHA-256 metadata proofs,
            and dispatch shipments to certified suppliers.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/products/new"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-500 hover:bg-blue-400 text-white font-bold text-xs shadow-lg shadow-blue-500/30 transition-all"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Register New Product Batch</span>
            </Link>
            <Link
              to="/qr/generate"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs border border-white/20 transition-all"
            >
              <QrCode className="w-4 h-4" />
              <span>Generate QR Code Labels</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Manufactured Batches</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{products.length}</div>
          <div className="text-[11px] text-slate-500 mt-1">Confirmed on Hardhat Ethereum Ledger</div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">In-Transit / Dispatched</div>
          <div className="text-2xl font-black text-amber-600 mt-1">
            {products.filter(p => p.status === 'InTransit' || p.current_owner_role !== 'MANUFACTURER').length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Forwarded along the supply chain</div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Active Cryptographic QR Codes</div>
          <div className="text-2xl font-black text-emerald-600 mt-1">{products.length}</div>
          <div className="text-[11px] text-slate-500 mt-1">Anti-tamper verification endpoints</div>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Registered Products & Origin Ledger</h3>
            <p className="text-[11px] text-slate-400">Manage batches, initiate transfer to suppliers, or download QR</p>
          </div>
          <Link to="/products" className="text-xs font-bold text-blue-600 hover:text-blue-700">
            View All ({products.length})
          </Link>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-400">Loading products...</div>
        ) : products.length === 0 ? (
          <div className="p-8 text-center">
            <Package className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700">No products registered yet</p>
            <p className="text-xs text-slate-400 mt-1">Register your first batch to initiate blockchain tracking</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  <th className="px-5 py-3">Product Name</th>
                  <th className="px-5 py-3">Product ID / Batch</th>
                  <th className="px-5 py-3">Manufacturing Date</th>
                  <th className="px-5 py-3">Current Custody</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {products.map((p) => (
                  <tr key={p.product_id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5 font-bold text-slate-900">
                      <div>{p.product_name}</div>
                      <div className="text-[11px] text-slate-400 font-normal">{p.category}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-mono font-semibold text-blue-600">{p.product_id}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{p.batch_number}</div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      <div>{p.manufacturing_date}</div>
                      <div className="text-[10px] text-slate-400">Exp: {p.expiry_date}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-800">{p.current_owner_name || p.manufacturer_name}</div>
                      <div className="text-[10px] text-slate-400">{p.current_location || p.manufacturing_location}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-2">
                      <Link
                        to={`/tracking?product_id=${p.product_id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold text-[11px]"
                      >
                        <Truck className="w-3 h-3 text-slate-500" />
                        <span>Track</span>
                      </Link>
                      <Link
                        to={`/qr/generate?product_id=${p.product_id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-semibold text-[11px]"
                      >
                        <QrCode className="w-3 h-3" />
                        <span>QR Code</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
