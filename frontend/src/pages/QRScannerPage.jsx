import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { productApi, qrApi } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';
import {
  ScanLine,
  Camera,
  Upload,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ShieldCheck,
  Search,
  Truck,
  MapPin,
  Clock,
  ExternalLink,
  Info,
  RefreshCw
} from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';

export const QRScannerPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlProductId = searchParams.get('product_id') || '';

  const [productIdInput, setProductIdInput] = useState(urlProductId);
  const [scanResult, setScanResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const scannerRef = useRef(null);

  const runVerification = async (pid) => {
    if (!pid) return;
    setLoading(true);
    setError('');
    try {
      const res = await productApi.verifyProduct(pid);
      setScanResult(res.data);
      setSearchParams({ product_id: pid });
    } catch (err) {
      setError(err.response?.data?.detail || 'Verification request failed.');
      setScanResult(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (urlProductId) {
      runVerification(urlProductId);
    }
  }, [urlProductId]);

  const handleManualSearch = (e) => {
    e.preventDefault();
    if (productIdInput.trim()) {
      runVerification(productIdInput.trim());
    }
  };

  const handleStartScanner = async () => {
    setError('');
    setCameraActive(true);
    try {
      const html5QrCode = new Html5Qrcode("reader");
      scannerRef.current = html5QrCode;
      await html5QrCode.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 }
        },
        async (decodedText) => {
          // Successfully scanned QR text
          await html5QrCode.stop();
          setCameraActive(false);
          // Post to qr scan endpoint
          try {
            setLoading(true);
            const res = await qrApi.scanQR({ raw_content: decodedText });
            setScanResult(res.data);
            setProductIdInput(res.data.product_id);
            setSearchParams({ product_id: res.data.product_id });
          } catch (err) {
            setError(err.response?.data?.detail || 'Could not verify scanned QR.');
          } finally {
            setLoading(false);
          }
        },
        (errorMessage) => {
          // ignore scan frame errors
        }
      );
    } catch (err) {
      setError('Could not access camera device. Please use manual ID search or image upload.');
      setCameraActive(false);
    }
  };

  const handleStopScanner = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
      } catch (e) {}
    }
    setCameraActive(false);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const html5QrCode = new Html5Qrcode("reader-hidden");
      const decodedText = await html5QrCode.scanFile(file, true);
      setLoading(true);
      const res = await qrApi.scanQR({ raw_content: decodedText });
      setScanResult(res.data);
      setProductIdInput(res.data.product_id);
      setSearchParams({ product_id: res.data.product_id });
    } catch (err) {
      setError('Could not decode QR code from uploaded image. Try another file or manual search.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Hidden reader for file decode */}
      <div id="reader-hidden" className="hidden"></div>

      {/* Header */}
      <div className="text-center max-w-xl mx-auto">
        <div className="inline-flex p-3 rounded-2xl bg-blue-50 text-blue-600 mb-3 border border-blue-100 shadow-xs">
          <ShieldCheck className="w-8 h-8" />
        </div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Product Provenance Authentication</h1>
        <p className="text-xs text-slate-500 mt-1">
          Scan QR codes or enter product IDs to verify authentic registration on the Ethereum blockchain.
        </p>
      </div>

      {/* Scanner & Lookup Panel */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 md:p-8 space-y-6">
        {/* Active Camera View */}
        {cameraActive && (
          <div className="relative rounded-2xl overflow-hidden border-2 border-blue-500 bg-black max-w-md mx-auto">
            <div id="reader" className="w-full"></div>
            <button
              onClick={handleStopScanner}
              className="absolute top-3 right-3 px-3 py-1 rounded-lg bg-rose-600 text-white font-bold text-xs"
            >
              Cancel Camera
            </button>
          </div>
        )}

        {/* Scan Actions Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            onClick={cameraActive ? handleStopScanner : handleStartScanner}
            className="flex items-center justify-center gap-2 p-4 rounded-2xl border-2 border-dashed border-blue-300 hover:border-blue-500 bg-blue-50/50 hover:bg-blue-50 text-blue-700 font-bold text-xs transition-all"
          >
            <Camera className="w-5 h-5 text-blue-600" />
            <span>{cameraActive ? 'Stop Live Camera' : 'Launch Camera QR Scanner'}</span>
          </button>

          <label className="flex items-center justify-center gap-2 p-4 rounded-2xl border-2 border-dashed border-slate-300 hover:border-slate-400 bg-slate-50/60 hover:bg-slate-50 text-slate-700 font-bold text-xs cursor-pointer transition-all">
            <Upload className="w-5 h-5 text-slate-500" />
            <span>Upload QR Code Image</span>
            <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
          </label>
        </div>

        {/* Manual Lookup Input */}
        <div className="pt-2">
          <form onSubmit={handleManualSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={productIdInput}
                onChange={(e) => setProductIdInput(e.target.value)}
                placeholder="Or enter Product ID (e.g. PRD-COF-1001, PRD-FAKE-9999)..."
                className="w-full text-xs pl-10 pr-3 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-mono font-bold"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-xs"
            >
              Verify ID
            </button>
          </form>

          {/* Test Simulation Buttons */}
          <div className="flex items-center gap-2 flex-wrap mt-3 text-xs">
            <span className="text-[11px] font-bold text-slate-400 uppercase">Test Cases:</span>
            <button
              onClick={() => {
                setProductIdInput('PRD-COF-1001');
                runVerification('PRD-COF-1001');
              }}
              className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold text-[11px] hover:bg-emerald-100"
            >
              ✓ Valid Coffee (Green)
            </button>
            <button
              onClick={() => {
                setProductIdInput('PRD-FAKE-9999');
                runVerification('PRD-FAKE-9999');
              }}
              className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-semibold text-[11px] hover:bg-rose-100"
            >
              ✕ Fake Product (Red)
            </button>
            <button
              onClick={() => {
                setProductIdInput('PRD-SUSPICIOUS-77');
                runVerification('PRD-SUSPICIOUS-77');
              }}
              className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 font-semibold text-[11px] hover:bg-amber-100"
            >
              ⚠ Anomaly / Duplicate Scan (Yellow)
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          {error}
        </div>
      )}

      {loading && (
        <div className="p-12 text-center text-xs text-slate-400">
          Calculating SHA-256 metadata hash and checking Ethereum smart contract...
        </div>
      )}

      {/* Verification Result Showcase */}
      {scanResult && !loading && (
        <div className="space-y-6 animate-fade-in">
          {/* Main Status Banner */}
          <div className={`p-6 rounded-3xl border shadow-sm ${
            scanResult.status_code === 'VERIFIED'
              ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
              : scanResult.status_code === 'WARNING'
              ? 'bg-amber-50/80 border-amber-200 text-amber-900'
              : 'bg-rose-50/80 border-rose-200 text-rose-900'
          }`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className={`p-3 rounded-2xl ${
                  scanResult.status_code === 'VERIFIED'
                    ? 'bg-emerald-100 text-emerald-700'
                    : scanResult.status_code === 'WARNING'
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-rose-100 text-rose-700'
                }`}>
                  {scanResult.status_code === 'VERIFIED' ? (
                    <CheckCircle2 className="w-8 h-8" />
                  ) : scanResult.status_code === 'WARNING' ? (
                    <AlertTriangle className="w-8 h-8" />
                  ) : (
                    <XCircle className="w-8 h-8" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={scanResult.status} size="lg" />
                    <span className="text-xs font-mono font-bold text-slate-500">ID: {scanResult.product_id}</span>
                  </div>
                  <h2 className="text-xl font-extrabold mt-1">{scanResult.message}</h2>
                </div>
              </div>

              {scanResult.product_details && (
                <Link
                  to={`/tracking?product_id=${scanResult.product_id}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 shadow-xs self-start sm:self-center"
                >
                  <Truck className="w-4 h-4" />
                  <span>Full Supply Timeline</span>
                </Link>
              )}
            </div>
          </div>

          {/* Cryptographic Proof Verification Card */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 md:p-8 space-y-6">
            <h3 className="text-base font-bold text-slate-900">Cryptographic Verification Breakdown</h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Blockchain Ledger</span>
                <div className="mt-1 font-bold text-sm text-slate-800 flex items-center gap-1.5">
                  {scanResult.exists_on_chain ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span className="text-emerald-700">Confirmed on Hardhat</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 text-rose-600" />
                      <span className="text-rose-700">Not Found on Ledger</span>
                    </>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">SHA-256 Metadata Proof</span>
                <div className="mt-1 font-bold text-sm text-slate-800 flex items-center gap-1.5">
                  {scanResult.metadata_match ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span className="text-emerald-700">100% Cryptographic Match</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                      <span className="text-amber-700">Hash Mismatch / Unverified</span>
                    </>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Duplicate Scan Detection</span>
                <div className="mt-1 font-bold text-sm text-slate-800 flex items-center gap-1.5">
                  {scanResult.anomaly_detected ? (
                    <>
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                      <span className="text-amber-700">Rapid Scan Flagged</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span className="text-emerald-700">Normal Scan Pattern ({scanResult.scans_count} scans)</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Product Metadata Table */}
            {scanResult.product_details && (
              <div className="border border-slate-100 rounded-2xl overflow-hidden">
                <div className="p-4 bg-slate-50/75 border-b border-slate-100 font-bold text-xs text-slate-800">
                  Certified Product Metadata
                </div>
                <div className="p-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                  <div>
                    <span className="text-slate-400 text-[11px]">Product Name:</span>
                    <div className="font-bold text-slate-900 mt-0.5">{scanResult.product_details.product_name}</div>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[11px]">Category:</span>
                    <div className="font-semibold text-slate-800 mt-0.5">{scanResult.product_details.category}</div>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[11px]">Batch Number:</span>
                    <div className="font-mono text-slate-800 mt-0.5">{scanResult.product_details.batch_number}</div>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[11px]">Manufacturer:</span>
                    <div className="font-semibold text-slate-800 mt-0.5">{scanResult.product_details.manufacturer_name}</div>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[11px]">Manufacturing Date:</span>
                    <div className="text-slate-800 mt-0.5">{scanResult.product_details.manufacturing_date}</div>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[11px]">Expiry Date:</span>
                    <div className="text-slate-800 mt-0.5">{scanResult.product_details.expiry_date}</div>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-400 text-[11px]">Origin Location:</span>
                    <div className="text-slate-800 mt-0.5">{scanResult.product_details.manufacturing_location}</div>
                  </div>
                </div>
              </div>
            )}

            {/* Important Limitation Notice (Prompt Requirement) */}
            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 flex items-start gap-3">
              <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-900 leading-relaxed">
                <span className="font-bold">Physical Security & QR Copy Limitation:</span> A QR code provides digital and cryptographic proof of registration on the blockchain.
                However, a physical QR label alone cannot prevent physical copying or screenshot replication.
                The platform incorporates anomaly detection to flag rapid repeated scans from separate locations, highlighting potential duplication.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
