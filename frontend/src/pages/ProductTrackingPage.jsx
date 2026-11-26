import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { productApi } from '../services/api';
import { RoleBadge, StatusBadge } from '../components/StatusBadge';
import {
  Truck,
  Search,
  MapPin,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  ShieldCheck,
  Building2,
  Layers,
  Store,
  Box
} from 'lucide-react';

export const ProductTrackingPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialProductId = searchParams.get('product_id') || 'PRD-COF-1001';

  const [productIdInput, setProductIdInput] = useState(initialProductId);
  const [activeProductId, setActiveProductId] = useState(initialProductId);
  const [productDetails, setProductDetails] = useState(null);
  const [historyData, setHistoryData] = useState(null);
  const [verificationResult, setVerificationResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const sampleQuickIds = ['PRD-COF-1001', 'PRD-HON-2002', 'PRD-TEA-3003', 'PRD-RIC-4004', 'PRD-ALM-5005'];

  const fetchTracking = async (pid) => {
    if (!pid) return;
    setLoading(true);
    setError('');
    setVerificationResult(null);
    try {
      const [prodRes, histRes] = await Promise.all([
        productApi.getProduct(pid),
        productApi.getProductHistory(pid),
      ]);
      setProductDetails(prodRes.data.product);
      setHistoryData(histRes.data);
      try {
          const verifyRes = await productApi.verifyProduct(pid, false);
          setVerificationResult(verifyRes.data);
      } catch (verifyErr) {
          console.error('Product verification lookup failed:', verifyErr);
          setVerificationResult(null);
      }
      setSearchParams({ product_id: pid });
    } catch (err) {
      setError(err.response?.data?.detail || `No tracking history found for ID '${pid}'.`);
      setProductDetails(null);

      setVerificationResult(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeProductId) {
      fetchTracking(activeProductId);
    }
  }, [activeProductId]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (productIdInput.trim()) {
      setActiveProductId(productIdInput.trim());
    }
  };

  const getRoleIcon = (role) => {
    switch (role?.toUpperCase()) {
      case 'MANUFACTURER':
        return Building2;
      case 'SUPPLIER':
        return Truck;
      case 'DISTRIBUTOR':
        return Layers;
      case 'RETAILER':
        return Store;
      default:
        return Box;
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Decentralized Supply Chain Journey</h1>
        <p className="text-xs text-slate-500 mt-1">
          Cryptographically reconstructed timeline from immutable Ethereum smart contract event logs.
        </p>
      </div>

      {/* Product Search & Quick Pills */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-4">
        <form onSubmit={handleSearch} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={productIdInput}
              onChange={(e) => setProductIdInput(e.target.value)}
              placeholder="Enter Product ID (e.g. PRD-COF-1001)..."
              className="w-full text-xs pl-10 pr-3 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-mono font-bold"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-600/20"
          >
            Track Product
          </button>
        </form>

        <div className="flex items-center gap-2 flex-wrap text-xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase">Quick Demo Products:</span>
          {sampleQuickIds.map((pid) => (
            <button
              key={pid}
              onClick={() => {
                setProductIdInput(pid);
                setActiveProductId(pid);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold transition-all ${
                activeProductId === pid
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {pid}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          {error}
        </div>
      )}

      {loading && (
        <div className="p-12 text-center text-xs text-slate-400">
          Querying Ethereum smart contract history records...
        </div>
      )}

      {/* Product Overview Card */}
      {productDetails && !loading && (
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
                  {productDetails.category}
                </span>
                <span className="font-mono text-xs font-bold text-slate-400">
                  {productDetails.product_id}
                </span>
              </div>
              <h2 className="text-xl font-black text-slate-900 mt-1">{productDetails.product_name}</h2>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge
                  status={verificationResult?.status || productDetails.status}
              />
              <Link
                to={`/verify?product_id=${productDetails.product_id}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Verify Proof</span>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 text-xs">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase">Manufacturer</span>
              <div className="font-semibold text-slate-800 mt-0.5">{productDetails.manufacturer_name}</div>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase">Batch Number</span>
              <div className="font-mono text-slate-800 mt-0.5">{productDetails.batch_number}</div>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase">Manufacturing Date</span>
              <div className="text-slate-800 mt-0.5">{productDetails.manufacturing_date}</div>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase">Current Custody</span>
              <div className="font-bold text-blue-600 mt-0.5">{productDetails.current_owner_name}</div>
            </div>
          </div>
        </div>
      )}

      {/* Chronological History Timeline */}
      {historyData && !loading && (
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 md:p-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-base font-bold text-slate-900">Immutable Product Journey</h3>
              <p className="text-xs text-slate-400">Chronological ownership handoffs confirmed on Ethereum</p>
            </div>
            <span className="text-xs font-bold text-slate-500 bg-slate-100 px-3 py-1 rounded-full">
              {historyData.timeline?.length || 0} Blockchain Hops
            </span>
          </div>

          <div className="relative pl-6 sm:pl-8 space-y-8 before:absolute before:left-3 sm:before:left-4 before:top-3 before:bottom-3 before:w-0.5 before:bg-blue-100">
            {historyData.timeline?.map((step, idx) => {
              const RoleIcon = getRoleIcon(step.role);
              const isLast = idx === historyData.timeline.length - 1;

              return (
                <div key={idx} className="relative group">
                  {/* Step Dot Icon */}
                  <div className={`absolute -left-6 sm:-left-8 top-1 w-6 sm:w-8 h-6 sm:h-8 rounded-full border-2 flex items-center justify-center transition-all ${
                    isLast
                      ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-500/30'
                      : 'bg-white border-blue-400 text-blue-600'
                  }`}>
                    <RoleIcon className="w-3 sm:w-4 h-3 sm:h-4" />
                  </div>

                  {/* Step Content Card */}
                  <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-200/70 hover:border-blue-200 transition-colors">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          Step {step.step}: {step.role} Handshake
                        </span>
                        <RoleBadge role={step.role} />
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-400 text-[11px] font-mono">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{step.date_formatted}</span>
                      </div>
                    </div>

                    <div className="mt-2 text-xs space-y-1.5">
                      <div className="flex items-start gap-1.5 text-slate-700">
                        <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                        <span className="font-medium">{step.location}</span>
                      </div>

                      {step.notes && (
                        <div className="text-slate-600 pl-5.5 italic bg-white/70 p-2 rounded-lg border border-slate-100">
                          "{step.notes}"
                        </div>
                      )}

                      <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/60 font-mono text-[11px]">
                        <div className="text-slate-500 truncate max-w-xs">
                          Participant: <span className="font-bold text-slate-800">{step.owner_name}</span> ({step.owner_address.slice(0, 6)}...{step.owner_address.slice(-4)})
                        </div>
                        {step.tx_hash && (
                          <div className="text-blue-600 font-semibold truncate max-w-xs" title={step.tx_hash}>
                            Tx: {step.tx_hash.slice(0, 14)}...{step.tx_hash.slice(-6)}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
