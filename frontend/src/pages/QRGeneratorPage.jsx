import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { productApi, qrApi } from '../services/api';
import { QrCode, Download, Copy, Check, ExternalLink, Package } from 'lucide-react';

export const QRGeneratorPage = () => {
  const [searchParams] = useSearchParams();
  const initialPid = searchParams.get('product_id') || '';

  const [products, setProducts] = useState([]);
  const [selectedProductId, setSelectedProductId] = useState(initialPid);
  const [qrData, setQrData] = useState(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    productApi.getProducts().then((res) => {
      const prods = res.data.products || [];
      setProducts(prods);
      if (!selectedProductId && prods.length > 0) {
        setSelectedProductId(prods[0].product_id);
      }
    });
  }, []);

  useEffect(() => {
    if (selectedProductId) {
      setLoading(true);
      qrApi.generateQR(selectedProductId)
        .then((res) => setQrData(res.data))
        .catch((err) => console.error(err))
        .finally(() => setLoading(false));
    }
  }, [selectedProductId]);

  const handleCopyLink = () => {
    if (qrData?.verification_url) {
      navigator.clipboard.writeText(qrData.verification_url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = () => {
    if (!qrData?.qr_data_uri) return;
    const link = document.createElement('a');
    link.href = qrData.qr_data_uri;
    link.download = `${selectedProductId}-QRCode.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const selectedProd = products.find(p => p.product_id === selectedProductId);

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">QR Code Label Studio</h1>
        <p className="text-xs text-slate-500 mt-1">
          Generate, preview, and download cryptographically linked verification QR codes for product packaging.
        </p>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 md:p-8 space-y-6">
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
            Select Product Batch
          </label>
          <select
            value={selectedProductId}
            onChange={(e) => setSelectedProductId(e.target.value)}
            className="w-full text-xs p-3 border border-slate-300 rounded-xl bg-white font-semibold text-slate-800"
          >
            {products.map((p) => (
              <option key={p.product_id} value={p.product_id}>
                {p.product_name} ({p.product_id}) - Batch: {p.batch_number}
              </option>
            ))}
          </select>
        </div>

        {qrData && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center bg-slate-50 p-6 rounded-2xl border border-slate-200/80">
            {/* QR Card */}
            <div className="flex flex-col items-center text-center p-6 bg-white rounded-2xl shadow-xs border border-slate-100">
              <img
                src={qrData.qr_data_uri}
                alt="Product QR Label"
                className="w-56 h-56 rounded-xl border border-slate-100 p-2 shadow-xs"
              />
              <div className="mt-4 font-mono text-xs font-extrabold text-slate-900">
                {selectedProductId}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Scan with any smartphone or camera
              </div>

              <div className="mt-4 flex gap-2 w-full">
                <button
                  onClick={handleDownload}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-blue-600 text-white font-bold text-xs hover:bg-blue-700 shadow-md shadow-blue-600/20"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PNG</span>
                </button>
                <button
                  onClick={handleCopyLink}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-200 text-slate-700 font-semibold text-xs hover:bg-slate-50"
                  title="Copy verification link"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy URL'}</span>
                </button>
              </div>
            </div>

            {/* Product Metadata & Packaging Guidelines */}
            <div className="space-y-4 text-xs">
              <div>
                <h4 className="font-bold text-slate-900 text-sm">Packaging & Affixing Instructions</h4>
                <p className="text-slate-500 mt-1 leading-relaxed text-[11px]">
                  Print the QR code directly onto tamper-evident outer packaging or bottle labels.
                  When scanned by consumers, this QR redirects to the instant verification engine.
                </p>
              </div>

              {selectedProd && (
                <div className="bg-white p-4 rounded-xl border border-slate-200/70 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Product:</span>
                    <span className="font-bold text-slate-800">{selectedProd.product_name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Category:</span>
                    <span className="font-semibold text-slate-800">{selectedProd.category}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Manufacturer:</span>
                    <span className="text-slate-800">{selectedProd.manufacturer_name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Manufacturing Date:</span>
                    <span className="text-slate-800">{selectedProd.manufacturing_date}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Expiry Date:</span>
                    <span className="text-slate-800">{selectedProd.expiry_date}</span>
                  </div>
                </div>
              )}

              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Verification URL</span>
                <div className="font-mono text-[11px] text-blue-600 break-all bg-white p-2 rounded-lg border border-slate-200 mt-1">
                  {qrData.verification_url}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
