import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { productApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useWallet } from '../context/WalletContext';
import {
  computeCanonicalMetadataHash,
  registerProductOnChain,
  parseEthersError,
} from '../contracts/contractService';
import {
  Package,
  PlusCircle,
  QrCode,
  Download,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Hash,
  Shield,
  Layers,
  ArrowRight,
  RefreshCw,
  Wallet,
  Clock
} from 'lucide-react';

export const ProductRegistrationPage = () => {
  const { user } = useAuth();
  const {
    account,
    isConnected,
    isCorrectNetwork,
    onChainRole,
    isAdmin,
    connectWallet,
    switchToHardhatNetwork,
    getSigner,
  } = useWallet();

  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    product_name: '',
    category: 'Organic Food',
    batch_number: `BATCH-${new Date().getFullYear()}-${Math.floor(Math.random() * 900 + 100)}`,
    manufacturing_date: new Date().toISOString().split('T')[0],
    expiry_date: new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString().split('T')[0],
    description: '',
    quantity: 500,
    manufacturing_location: 'Central Agricultural Valley, California, USA',
  });

  const [txMode, setTxMode] = useState('metamask'); // 'metamask' | 'server'
  const [loading, setLoading] = useState(false);
  const [txStage, setTxStage] = useState(''); // 'awaiting_signature' | 'submitted' | 'confirming' | 'syncing'
  const [txHash, setTxHash] = useState('');
  const [error, setError] = useState('');
  const [registeredResult, setRegisteredResult] = useState(null);

  // Check if wallet is authorized on-chain for minting
  const isAuthorizedOnChain = isAdmin || onChainRole.roleInt === 2; // Manufacturer is role 2

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setRegisteredResult(null);
    setTxHash('');

    // If MetaMask mode is selected:
    if (txMode === 'metamask') {
      if (!isConnected) {
        setError('Please connect your MetaMask wallet before registering a product on the blockchain.');
        return;
      }

      if (!isCorrectNetwork) {
        setError('Wrong network: Please switch MetaMask to Hardhat Local (Chain ID: 31337).');
        return;
      }

      if (!isAuthorizedOnChain) {
        setError(
          `Unauthorized Wallet: Your connected account (${account.slice(0, 6)}...${account.slice(
            -4
          )}) has on-chain role "${onChainRole.roleName}". Only an authorized Manufacturer (or Admin) can mint products. In MetaMask, switch to Maria Manufacturer (0x7099...79C8).`
        );
        return;
      }
    }

    setLoading(true);

    try {
      // 1. Generate client product ID
      const cleanBatch = formData.batch_number.replace(/\s+/g, '').toUpperCase();
      const randomSuffix = Math.random().toString(36).substring(2, 8).toUpperCase();
      const productId = `PRD-${cleanBatch}-${randomSuffix}`;

      // 2. Compute Canonical SHA-256 Metadata Hash client-side
      const canonicalPayload = {
        product_id: productId,
        product_name: formData.product_name,
        category: formData.category,
        batch_number: formData.batch_number,
        manufacturing_date: formData.manufacturing_date,
        expiry_date: formData.expiry_date,
        manufacturer_id: user?.user_id || 'USR-MFG-01',
      };
      const metadataHash = computeCanonicalMetadataHash(canonicalPayload);

      let blockchainTxData = null;

      if (txMode === 'metamask') {
        // --- STEP A: Prompt MetaMask Signature ---
        setTxStage('awaiting_signature');
        const signer = await getSigner();

        const tx = await registerProductOnChain(signer, {
          product_id: productId,
          product_name: formData.product_name,
          category: formData.category,
          batch_number: formData.batch_number,
          manufacturing_date: formData.manufacturing_date,
          expiry_date: formData.expiry_date,
          metadata_hash: metadataHash,
          manufacturing_location: formData.manufacturing_location,
        });

        // --- STEP B: Transaction Broadcast & Pending ---
        setTxHash(tx.hash);
        setTxStage('confirming');

        // --- STEP C: Wait for Blockchain Confirmation ---
        const receipt = await tx.wait();

        blockchainTxData = {
          tx_hash: tx.hash,
          block_number: receipt.blockNumber,
        };
      }

      // --- STEP D: Record in Database & Generate QR Label ---
      setTxStage('syncing');
      const apiPayload = {
        ...formData,
        product_id: productId,
        ...(blockchainTxData || {}),
        metadata_hash: metadataHash,
      };

      const res = await productApi.createProduct(apiPayload);
      setRegisteredResult(res.data);
    } catch (err) {
      console.error('Registration failed:', err);
      const friendlyMsg = parseEthersError(err);
      setError(err.response?.data?.detail || friendlyMsg || 'Failed to register product.');
    } finally {
      setLoading(false);
      setTxStage('');
    }
  };

  const handleDownloadQR = () => {
    if (!registeredResult?.product?.qr_data_uri) return;
    const link = document.createElement('a');
    link.href = registeredResult.product.qr_data_uri;
    link.download = `${registeredResult.product.product_id}-QR.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Register Product on Blockchain</h1>
        <p className="text-xs text-slate-500 mt-1">
          Mint a cryptographic origin record on the Ethereum smart contract with canonical SHA-256 metadata verification.
        </p>
      </div>

      {/* Wallet Status Banner */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-2xs flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-lg">
            🦊
          </div>
          <div>
            <div className="font-bold text-slate-800">
              {isConnected ? (
                <span className="flex items-center gap-2">
                  <span>Connected:</span>
                  <span className="font-mono text-blue-600">{account.slice(0, 6)}...{account.slice(-4)}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    isAuthorizedOnChain ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                  }`}>
                    {onChainRole.roleName}
                  </span>
                </span>
              ) : (
                <span className="text-slate-600">MetaMask Wallet Disconnected</span>
              )}
            </div>
            <div className="text-[11px] text-slate-400">
              {isConnected
                ? isCorrectNetwork
                  ? 'Ready to sign transactions on Hardhat Local (31337)'
                  : 'Connected to wrong network. Please switch to Hardhat Local.'
                : 'Connect MetaMask to sign transactions directly from your browser'}
            </div>
          </div>
        </div>

        <div>
          {!isConnected ? (
            <button
              onClick={connectWallet}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs shadow-xs transition-colors"
            >
              <span>Connect Wallet</span>
            </button>
          ) : !isCorrectNetwork ? (
            <button
              onClick={switchToHardhatNetwork}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Switch to Hardhat</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 text-emerald-600 font-bold text-[11px]">
              <CheckCircle2 className="w-4 h-4" />
              <span>Wallet Ready</span>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Transaction Progress Overlay / Banner */}
      {loading && (
        <div className="p-5 rounded-2xl bg-blue-50/80 border border-blue-200 text-blue-900 shadow-sm space-y-3 animate-pulse">
          <div className="flex items-center gap-3">
            <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            <div className="font-bold text-xs">
              {txStage === 'awaiting_signature' && 'Step 1 of 3: Waiting for your signature in MetaMask...'}
              {txStage === 'confirming' && 'Step 2 of 3: Transaction broadcast to Hardhat node. Waiting for block confirmation...'}
              {txStage === 'syncing' && 'Step 3 of 3: Block confirmed! Generating cryptographic QR label...'}
            </div>
          </div>
          {txHash && (
            <div className="text-[11px] font-mono text-blue-800 break-all pl-8">
              Broadcast Tx Hash: <span className="font-bold">{txHash}</span>
            </div>
          )}
        </div>
      )}

      {registeredResult ? (
        /* Confirmation Card with QR & Blockchain Tx */
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden p-8 animate-fade-in">
          <div className="flex items-center gap-3 text-emerald-600 mb-6">
            <div className="p-2.5 rounded-2xl bg-emerald-50 border border-emerald-100">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Product Successfully Registered on Blockchain</h2>
              <p className="text-xs text-slate-500">Immutable ledger entry confirmed and verified on-chain</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center bg-slate-50 p-6 rounded-2xl border border-slate-200/80">
            {/* Left: QR Display */}
            <div className="flex flex-col items-center text-center p-4 bg-white rounded-xl shadow-xs border border-slate-100">
              <img
                src={registeredResult.product.qr_data_uri}
                alt="Product Verification QR Code"
                className="w-48 h-48 rounded-lg shadow-sm border border-slate-100"
              />
              <div className="mt-3 font-mono text-xs font-bold text-slate-800">
                {registeredResult.product.product_id}
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">Customer Verification Endpoint</p>

              <button
                onClick={handleDownloadQR}
                className="mt-4 flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white font-bold text-xs hover:bg-blue-700 shadow-md shadow-blue-600/20 transition-all"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download High-Res QR Label</span>
              </button>
            </div>

            {/* Right: Blockchain Proof Details */}
            <div className="space-y-3 text-xs">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Product Name</span>
                <div className="text-sm font-bold text-slate-900">{registeredResult.product.product_name}</div>
              </div>

              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Batch Number</span>
                <div className="font-mono text-slate-800">{registeredResult.product.batch_number}</div>
              </div>

              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Blockchain Transaction Hash</span>
                <div className="font-mono text-blue-600 break-all bg-white p-2 rounded-lg border border-slate-200">
                  {registeredResult.blockchain_tx?.tx_hash || registeredResult.product.blockchain_tx}
                </div>
              </div>

              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Confirmed Block Number</span>
                <div className="font-mono text-slate-800 bg-white p-1.5 rounded-lg border border-slate-200 inline-block font-bold">
                  Block #{registeredResult.blockchain_tx?.block_number || registeredResult.product.block_number || 'Latest'}
                </div>
              </div>

              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">SHA-256 Metadata Proof</span>
                <div className="font-mono text-slate-600 break-all bg-white p-2 rounded-lg border border-slate-200 text-[11px]">
                  {registeredResult.product.metadata_hash}
                </div>
              </div>

              <div className="pt-2 flex gap-3">
                <Link
                  to={`/verify?product_id=${registeredResult.product.product_id}`}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white font-semibold text-xs hover:bg-slate-800"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>Test Authentication</span>
                </Link>
                <button
                  onClick={() => setRegisteredResult(null)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 font-semibold text-xs hover:bg-white"
                >
                  Register Another Product
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Registration Form */
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-8">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Signing Mode Selector */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-slate-800">Signing Authorization Mode</div>
                <div className="text-[11px] text-slate-500">Choose how this blockchain transaction is authorized</div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTxMode('metamask')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                    txMode === 'metamask'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span>🦊 MetaMask Wallet (Recommended)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTxMode('server')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    txMode === 'server'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span>⚡ Server Auto-Sign (Demo)</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.product_name}
                  onChange={(e) => setFormData({ ...formData, product_name: e.target.value })}
                  placeholder="e.g. Organic Extra Virgin Olive Oil"
                  className="w-full text-xs px-3.5 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Category *
                </label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full text-xs px-3.5 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="Organic Food">Organic Food</option>
                  <option value="Beverages">Beverages</option>
                  <option value="Grains & Cereals">Grains & Cereals</option>
                  <option value="Nuts & Snacks">Nuts & Snacks</option>
                  <option value="Dairy & Alternatives">Dairy & Alternatives</option>
                  <option value="Cosmetics & Personal Care">Cosmetics & Personal Care</option>
                  <option value="Pharmaceuticals">Pharmaceuticals</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Batch Number *
                </label>
                <input
                  type="text"
                  required
                  value={formData.batch_number}
                  onChange={(e) => setFormData({ ...formData, batch_number: e.target.value })}
                  placeholder="e.g. BATCH-2026-X01"
                  className="w-full text-xs px-3.5 py-2.5 border border-slate-300 rounded-xl font-mono focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Batch Quantity (Units) *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  value={formData.quantity}
                  onChange={(e) => setFormData({ ...formData, quantity: parseInt(e.target.value) || 1 })}
                  className="w-full text-xs px-3.5 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Manufacturing Date *
                </label>
                <input
                  type="date"
                  required
                  value={formData.manufacturing_date}
                  onChange={(e) => setFormData({ ...formData, manufacturing_date: e.target.value })}
                  className="w-full text-xs px-3.5 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Expiry Date *
                </label>
                <input
                  type="date"
                  required
                  value={formData.expiry_date}
                  onChange={(e) => setFormData({ ...formData, expiry_date: e.target.value })}
                  className="w-full text-xs px-3.5 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Manufacturing Location *
              </label>
              <input
                type="text"
                required
                value={formData.manufacturing_location}
                onChange={(e) => setFormData({ ...formData, manufacturing_location: e.target.value })}
                placeholder="e.g. Certified Organic Farm, Jaén, Spain"
                className="w-full text-xs px-3.5 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Product Description & Certifications
              </label>
              <textarea
                rows="3"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Provide details on harvesting methods, organic certifications, single-origin specifications, etc."
                className="w-full text-xs px-3.5 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500"
              ></textarea>
            </div>

            {/* Smart Contract Interaction Note */}
            <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200/80 flex items-start gap-3">
              <Shield className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
              <div className="text-xs text-blue-900 leading-relaxed">
                <span className="font-bold">Cryptographic Registration Workflow:</span> Submitting this form will calculate
                a SHA-256 canonical hash of the product metadata, sign a transaction from your authorized Ethereum wallet,
                and invoke <code className="bg-blue-100 text-blue-800 px-1 py-0.5 rounded font-mono text-[11px]">registerProduct()</code> on the SupplyChain smart contract.
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/products')}
                className="px-5 py-2.5 text-xs font-semibold rounded-xl text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-600/30 transition-all disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>{txStage === 'awaiting_signature' ? 'Sign in MetaMask...' : 'Confirming on Chain...'}</span>
                  </>
                ) : (
                  <>
                    <PlusCircle className="w-4 h-4" />
                    <span>{txMode === 'metamask' ? 'Sign & Mint via MetaMask' : 'Mint Product on Blockchain'}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
