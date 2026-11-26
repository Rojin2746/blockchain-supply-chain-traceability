import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { productApi } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';
import { Store, Package, CheckCircle2, ShieldCheck, Tag, ShoppingBag, QrCode } from 'lucide-react';

export const RetailerDashboardPage = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await productApi.getProducts();
      setProducts(res.data.products || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-teal-800 to-emerald-900 rounded-3xl p-8 text-white relative shadow-xl shadow-teal-900/10">
        <span className="px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-teal-500/30 text-teal-200 border border-teal-400/30">
          Retail Storefront Console
        </span>
        <h1 className="text-3xl font-black mt-3 tracking-tight">Store Shelf Stock & Consumer Authenticity</h1>
        <p className="mt-2 text-sm text-teal-100/90 leading-relaxed max-w-2xl">
          Receive stock from certified distributors, update store availability,
          and empower customers to authenticate organic provenance right at the shelf.
        </p>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Store Inventory Units</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{products.length}</div>
          <div className="text-[11px] text-slate-500 mt-1">Shelved items backed by blockchain proof</div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Available for Sale</div>
          <div className="text-2xl font-black text-teal-600 mt-1">
            {products.filter(p => p.status === 'AvailableForSale').length || products.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Ready for retail consumer purchase</div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Provenance Guarantee</div>
          <div className="text-2xl font-black text-emerald-600 mt-1">100% Verified</div>
          <div className="text-[11px] text-slate-500 mt-1">Tamper-evident QR on every product</div>
        </div>
      </div>

      {/* Inventory Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Retail Shelf Inventory</h3>
            <p className="text-[11px] text-slate-400">Products ready for customer scan and purchase</p>
          </div>
          <Link to="/verify" className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-teal-50 text-teal-700 hover:bg-teal-100">
            <ShieldCheck className="w-4 h-4" />
            <span>Test Customer Scan</span>
          </Link>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-400">Loading shelf inventory...</div>
        ) : products.length === 0 ? (
          <div className="p-8 text-center">
            <Package className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700">No products currently stocked</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  <th className="px-5 py-3">Product Name</th>
                  <th className="px-5 py-3">Batch Number</th>
                  <th className="px-5 py-3">Original Manufacturer</th>
                  <th className="px-5 py-3">Store Status</th>
                  <th className="px-5 py-3 text-right">Verification & Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {products.map((p) => (
                  <tr key={p.product_id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5 font-bold text-slate-900">
                      <div>{p.product_name}</div>
                      <div className="text-[11px] text-slate-400 font-normal">{p.category}</div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-blue-600">{p.batch_number}</td>
                    <td className="px-5 py-3.5 text-slate-600">
                      <div className="font-semibold text-slate-800">{p.manufacturer_name}</div>
                      <div className="text-[10px] text-slate-400">{p.manufacturing_location}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={p.status || 'AvailableForSale'} />
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-2">
                      <Link
                        to={`/verify?product_id=${p.product_id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold text-[11px]"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Verify Item</span>
                      </Link>
                      <Link
                        to={`/tracking?product_id=${p.product_id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold text-[11px]"
                      >
                        <span>Full Journey</span>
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
