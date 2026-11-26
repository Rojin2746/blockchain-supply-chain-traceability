import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { productApi, adminApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useWallet } from '../context/WalletContext';
import { StatusBadge } from '../components/StatusBadge';
import {
  transferProductOnChain,
  updateProductStatusOnChain,
  parseEthersError,
} from '../contracts/contractService';
import {
  PRODUCT_STATUS_ENUM,
  PRODUCT_STATUS_NAMES,
} from '../contracts/contractConfig';
import {
  Package,
  Search,
  PlusCircle,
  QrCode,
  Truck,
  ShieldCheck,
  ExternalLink,
  Filter,
  CheckCircle2,
  Calendar,
  AlertCircle,
  Tag,
  RefreshCw,
  Sliders
} from 'lucide-react';

export const ProductManagementPage = () => {
  const { user, role } = useAuth();
  const {
    account,
    isConnected,
    isCorrectNetwork,
    isAdmin,
    getSigner,
    connectWallet,
    switchToHardhatNetwork,
  } = useWallet();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  // Transfer modal state
  const [transferModal, setTransferModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [allUsers, setAllUsers] = useState([]);
  const [transferData, setTransferData] = useState({
    receiver_id: '',
    location: '',
    notes: ''
  });
  const [transferMode, setTransferMode] = useState('metamask'); // 'metamask' | 'server'
  const [transferring, setTransferring] = useState(false);
  const [txStage, setTxStage] = useState('');

  // Status update modal state
  const [statusModal, setStatusModal] = useState(false);
  const [selectedProductForStatus, setSelectedProductForStatus] = useState(null);
  const [newStatusValue, setNewStatusValue] = useState('AvailableForSale');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [successToast, setSuccessToast] = useState('');
  const [errorToast, setErrorToast] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      const [prodRes, userRes] = await Promise.all([
        productApi.getProducts(),
        adminApi.getUsers(),
      ]);
    console.log("PRODUCT API RESPONSE:", prodRes.data);
    console.log("PRODUCT API RESPONSE JSON:", JSON.stringify(prodRes.data, null, 2));

    const turmeric = (prodRes.data.products || []).find(
      p => p.product_id === "PRD-BATCH-TEST-2026-001-EWIO4B"
    );

    console.log("TURMERIC API STATUS:", turmeric?.status);
    console.log("TURMERIC FULL RECORD:", turmeric);

      setProducts(prodRes.data.products || []);
      console.table(
        (prodRes.data.products || [])
          .filter(p =>
            ["PRD-BATCH-TEST-2026-001-EWIO4B", "PRD-COF-1001", "PRD-HON-2002"].includes(p.product_id)
          )
          .map(p => ({
            product_id: p.product_id,
            status: p.status,
            owner: p.current_owner_name
          }))
      );
      setAllUsers(userRes.data.users || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openTransferModal = (product) => {
    setSelectedProduct(product);
    setErrorToast('');
    setSuccessToast('');
    // Find next role participants
    const roleHierarchy = {
      MANUFACTURER: 'SUPPLIER',
      SUPPLIER: 'DISTRIBUTOR',
      DISTRIBUTOR: 'RETAILER',
    };
    const targetRole = roleHierarchy[user?.role] || 'SUPPLIER';
    const potentialReceivers = allUsers.filter(u => u.role === targetRole);
    setTransferData({
      receiver_id: potentialReceivers.length > 0 ? potentialReceivers[0].user_id : '',
      location: `Transit to ${targetRole} Facility`,
      notes: `Batch transfer from ${user?.name || 'Sender'}`,
    });
    setTransferModal(true);
  };

  const handleTransferSubmit = async (e) => {
    e.preventDefault();
    if (!selectedProduct) return;
    setTransferring(true);
    setErrorToast('');
    setSuccessToast('');

    const targetUser = allUsers.find(u => u.user_id === transferData.receiver_id);
    if (!targetUser) {
      setErrorToast('Please select a valid recipient participant.');
      setTransferring(false);
      return;
    }

    try {
      let chainTxData = null;

      if (transferMode === 'metamask') {
        if (!isConnected) {
          throw new Error('Please connect your MetaMask wallet first.');
        }
        if (!isCorrectNetwork) {
          throw new Error('Please switch MetaMask to Hardhat Local (31337).');
        }

        // Check ownership against smart contract rule
        const currentOwnerWallet = selectedProduct.current_owner_wallet;
        const matchesOwner = account && currentOwnerWallet && account.toLowerCase() === currentOwnerWallet.toLowerCase();

        if (!matchesOwner && !isAdmin) {
          throw new Error(
            `Ownership Authorization Check: Connected MetaMask account (${account.slice(0, 6)}...${account.slice(
              -4
            )}) does not match the product's on-chain owner (${currentOwnerWallet.slice(0, 6)}...${currentOwnerWallet.slice(
              -4
            )}). Only the current owner or admin can transfer custody.`
          );
        }

        setTxStage('Awaiting signature in MetaMask...');
        const signer = await getSigner();

        const tx = await transferProductOnChain(
          signer,
          selectedProduct.product_id,
          targetUser.wallet_address,
          targetUser.role,
          transferData.location,
          transferData.notes
        );

        setTxStage(`Broadcast! Waiting for confirmation (Tx: ${tx.hash.slice(0, 10)}...)...`);
        const receipt = await tx.wait();

        chainTxData = {
          tx_hash: tx.hash,
          block_number: receipt.blockNumber,
        };
      }

      setTxStage('Updating supply chain record...');
      const payload = {
        ...transferData,
        receiver_wallet: targetUser.wallet_address,
        ...(chainTxData || {}),
      };

      const res = await productApi.transferProduct(selectedProduct.product_id, payload);
      setSuccessToast(`Ownership transfer confirmed! Tx: ${(chainTxData?.tx_hash || res.data.tx_hash).slice(0, 16)}...`);
      setTransferModal(false);
      loadData();
    } catch (err) {
      console.error(err);
      const friendly = parseEthersError(err);
      setErrorToast(err.response?.data?.detail || friendly || 'Transfer failed.');
    } finally {
      setTransferring(false);
      setTxStage('');
    }
  };

  const openStatusModal = (product) => {
    setSelectedProductForStatus(product);
    setNewStatusValue('AvailableForSale');
    setErrorToast('');
    setSuccessToast('');
    setStatusModal(true);
  };

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    if (!selectedProductForStatus) return;
    setUpdatingStatus(true);
    setErrorToast('');
    setSuccessToast('');

    try {
      let chainTxData = null;

      if (transferMode === 'metamask') {
        if (!isConnected) throw new Error('Please connect your MetaMask wallet.');
        if (!isCorrectNetwork) throw new Error('Please switch to Hardhat Local (31337).');

        const currentOwnerWallet = selectedProductForStatus.current_owner_wallet;
        const matchesOwner = account && currentOwnerWallet && account.toLowerCase() === currentOwnerWallet.toLowerCase();
        if (!matchesOwner && !isAdmin) {
          throw new Error('Only the current registered owner or admin can update status.');
        }

        const statusEnumIndex = PRODUCT_STATUS_ENUM[
          newStatusValue.replace(/([A-Z])/g, '_$1').trim().toUpperCase()
        ] ?? 1;

        const signer = await getSigner();
        const tx = await updateProductStatusOnChain(
          signer,
          selectedProductForStatus.product_id,
          statusEnumIndex
        );

        const receipt = await tx.wait();
        chainTxData = {
          tx_hash: tx.hash,
          block_number: receipt.blockNumber,
        };
      }

      const res = await productApi.updateProductStatus(selectedProductForStatus.product_id, {
        new_status: newStatusValue,
        location: selectedProductForStatus.current_location,
        ...(chainTxData || {}),
      });

      setSuccessToast(`Product status updated to ${newStatusValue}!`);
      setStatusModal(false);
      loadData();
    } catch (err) {
      console.error(err);
      const friendly = parseEthersError(err);
      setErrorToast(err.response?.data?.detail || friendly || 'Status update failed.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const filteredProducts = products.filter(p => {
    const matchesSearch =
      p.product_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.product_id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.batch_number?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCat = categoryFilter === 'ALL' || p.category === categoryFilter;
    return matchesSearch && matchesCat;
  });

  const categories = ['ALL', ...new Set(products.map(p => p.category).filter(Boolean))];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Product Inventory & Lifecycle</h1>
          <p className="text-xs text-slate-500 mt-1">
            Real-time supply chain records with cryptographic SHA-256 integrity hashes on Ethereum.
          </p>
        </div>
        {(role === 'MANUFACTURER' || role === 'ADMIN') && (
          <Link
            to="/products/new"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-600/20"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Register New Batch</span>
          </Link>
        )}
      </div>

      {successToast && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {errorToast && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2 animate-fade-in">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorToast}</span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by product name, product ID, or batch number..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-xs border border-slate-200 rounded-xl bg-white shadow-2xs focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-xs py-2 px-3 border border-slate-200 rounded-xl bg-white shadow-2xs focus:ring-2 focus:ring-blue-500 font-medium"
          >
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Grid of Product Cards */}
      {loading ? (
        <div className="p-12 text-center text-xs text-slate-400">Loading supply chain records...</div>
      ) : filteredProducts.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200">
          <Package className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-bold text-slate-700">No products matching your search</p>
          <p className="text-xs text-slate-400 mt-1">Try resetting filters or registering a new product batch.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map((p) => {
            const isOwner = user?.user_id === p.current_owner_id;
            const canTransfer = (isOwner || role === 'ADMIN') && role !== 'CUSTOMER';
            const canUpdateStatus = (isOwner || role === 'ADMIN') && role !== 'CUSTOMER';

            return (
              <div
                key={p.product_id}
                className="bg-white rounded-2xl border border-slate-200 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden"
              >
                <div className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                        {p.category}
                      </span>
                      <h3 className="font-bold text-slate-900 text-sm mt-1">{p.product_name}</h3>
                    </div>
                    <StatusBadge status={p.status} />
                  </div>

                  <div className="mt-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-400 text-[11px]">Product ID:</span>
                      <span className="font-mono font-bold text-slate-800">{p.product_id}</span>
                    </div>

                    <div className="flex items-center justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-400 text-[11px]">Batch:</span>
                      <span className="font-mono text-slate-700">{p.batch_number}</span>
                    </div>

                    <div className="flex items-center justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-400 text-[11px]">Current Custody:</span>
                      <span className="font-semibold text-slate-800">{p.current_owner_name || p.manufacturer_name}</span>
                    </div>

                    <div className="flex items-center justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-400 text-[11px]">Owner Wallet:</span>
                      <span className="font-mono text-[11px] text-slate-600">
                        {p.current_owner_wallet ? `${p.current_owner_wallet.slice(0, 6)}...${p.current_owner_wallet.slice(-4)}` : 'None'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-400 text-[11px]">Location:</span>
                      <span className="text-slate-600 truncate max-w-[170px] text-right">{p.current_location}</span>
                    </div>

                    <div className="pt-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">SHA-256 Proof:</span>
                      <div className="font-mono text-[10px] text-slate-500 truncate bg-slate-50 p-1.5 rounded-md border border-slate-100 mt-0.5">
                        {p.metadata_hash}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div className="bg-slate-50/75 p-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Link
                      to={`/tracking?product_id=${p.product_id}`}
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-200/70"
                      title="View Supply Chain Journey"
                    >
                      <Truck className="w-4 h-4" />
                    </Link>
                    <Link
                      to={`/qr/generate?product_id=${p.product_id}`}
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-200/70"
                      title="View QR Code"
                    >
                      <QrCode className="w-4 h-4" />
                    </Link>
                    <Link
                      to={`/verify?product_id=${p.product_id}`}
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-200/70"
                      title="Authenticate Authenticity"
                    >
                      <ShieldCheck className="w-4 h-4" />
                    </Link>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {canUpdateStatus && (
                      <button
                        onClick={() => openStatusModal(p)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-white text-slate-700 font-bold text-[11px]"
                        title="Update Status on Blockchain"
                      >
                        Status
                      </button>
                    )}

                    {canTransfer && (
                      <button
                        onClick={() => openTransferModal(p)}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs"
                      >
                        Transfer
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Transfer Modal */}
      {transferModal && selectedProduct && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
            <h3 className="font-bold text-slate-900 text-base">Transfer Product Ownership</h3>
            <p className="text-xs text-slate-500 mt-1">
              Signs a blockchain ownership transfer for <span className="font-semibold text-slate-800">{selectedProduct.product_name}</span>
            </p>

            {/* Mode selection */}
            <div className="mt-4 p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700">Signing Mode:</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setTransferMode('metamask')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                    transferMode === 'metamask' ? 'bg-blue-600 text-white' : 'bg-white border text-slate-600'
                  }`}
                >
                  🦊 MetaMask
                </button>
                <button
                  type="button"
                  onClick={() => setTransferMode('server')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                    transferMode === 'server' ? 'bg-blue-600 text-white' : 'bg-white border text-slate-600'
                  }`}
                >
                  ⚡ Server
                </button>
              </div>
            </div>

            {transferMode === 'metamask' && isConnected && (
              <div className="mt-2 p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-[11px] text-blue-800">
                Connected: <span className="font-mono font-bold">{account.slice(0, 6)}...{account.slice(-4)}</span>
                {selectedProduct.current_owner_wallet && account.toLowerCase() !== selectedProduct.current_owner_wallet.toLowerCase() && !isAdmin && (
                  <div className="text-rose-600 font-semibold mt-1">
                    ⚠️ Mismatch: Owner is {selectedProduct.current_owner_wallet.slice(0, 6)}... Switch account in MetaMask!
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleTransferSubmit} className="mt-3 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Receiving Participant *
                </label>
                <select
                  value={transferData.receiver_id}
                  onChange={(e) => setTransferData({ ...transferData, receiver_id: e.target.value })}
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-xl bg-white"
                  required
                >
                  <option value="">Select recipient...</option>
                  {allUsers
                    .filter(u => u.user_id !== user?.user_id)
                    .map(u => (
                      <option key={u.user_id} value={u.user_id}>
                        {u.name} ({u.role}) - {u.wallet_address.slice(0, 8)}...
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Destination / Transfer Location *
                </label>
                <input
                  type="text"
                  required
                  value={transferData.location}
                  onChange={(e) => setTransferData({ ...transferData, location: e.target.value })}
                  placeholder="e.g. Central Warehouse, Port Facility, or Store"
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Logistics Notes
                </label>
                <textarea
                  rows="2"
                  value={transferData.notes}
                  onChange={(e) => setTransferData({ ...transferData, notes: e.target.value })}
                  placeholder="Carrier info, tracking details, temperature conditions..."
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-xl"
                ></textarea>
              </div>

              {txStage && (
                <div className="p-2 text-xs font-mono text-blue-700 bg-blue-50 rounded-lg">
                  {txStage}
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTransferModal(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={transferring}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-blue-600 text-white hover:bg-blue-700 shadow-xs disabled:opacity-50"
                >
                  {transferring ? 'Submitting Blockchain Tx...' : transferMode === 'metamask' ? 'Sign & Transfer with MetaMask' : 'Submit Blockchain Transfer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Status Update Modal */}
      {statusModal && selectedProductForStatus && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
            <h3 className="font-bold text-slate-900 text-base">Update Product Status</h3>
            <p className="text-xs text-slate-500 mt-1">
              Commit status change on Ethereum smart contract for <span className="font-semibold text-slate-800">{selectedProductForStatus.product_name}</span>
            </p>

            <form onSubmit={handleStatusSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Target Status *
                </label>
                <select
                  value={newStatusValue}
                  onChange={(e) => setNewStatusValue(e.target.value)}
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-xl bg-white font-semibold"
                >
                  <option value="Received">Received (Acknowledged in inventory)</option>
                  <option value="AvailableForSale">AvailableForSale (Ready on retail shelves)</option>
                  <option value="Sold">Sold (Purchased by customer)</option>
                  <option value="InTransit">InTransit (Under freight dispatch)</option>
                </select>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <span className="font-semibold text-slate-700">Signing Mode:</span>{' '}
                <span className="text-blue-600 font-bold">{transferMode === 'metamask' ? '🦊 MetaMask Signer' : '⚡ Server Auto-Signer'}</span>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setStatusModal(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingStatus}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-blue-600 text-white hover:bg-blue-700 shadow-xs disabled:opacity-50"
                >
                  {updatingStatus ? 'Broadcasting on Chain...' : 'Commit Status Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
