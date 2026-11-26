import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { productApi, adminApi } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';
import { useWallet } from '../context/WalletContext';
import { transferProductOnChain, parseEthersError } from '../contracts/contractService';
import { Truck, Package, ArrowRight, CheckCircle2, ShieldCheck, MapPin } from 'lucide-react';

export const SupplierDashboardPage = () => {
  const { account, isConnected, isCorrectNetwork, isAdmin, getSigner } = useWallet();
  const [products, setProducts] = useState([]);
  const [distributors, setDistributors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [transferModal, setTransferModal] = useState(false);
  const [transferData, setTransferData] = useState({
    receiver_id: '',
    location: 'Regional Distribution Center, East Coast',
    notes: 'Forwarding batch from logistics hub to regional distributor',
  });
  const [transferMode, setTransferMode] = useState('metamask');
  const [transferring, setTransferring] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      const [prodRes, userRes] = await Promise.all([
        productApi.getProducts(),
        adminApi.getUsers(),
      ]);
      setProducts(prodRes.data.products || []);
      const distUsers = (userRes.data.users || []).filter(u => u.role === 'DISTRIBUTOR');
      setDistributors(distUsers);
      if (distUsers.length > 0) {
        setTransferData(prev => ({ ...prev, receiver_id: distUsers[0].user_id }));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleTransfer = async (e) => {
    e.preventDefault();
    if (!selectedProduct) return;
    setTransferring(true);
    setErrorMsg('');
    setSuccessMsg('');

    const targetDistributor = distributors.find(d => d.user_id === transferData.receiver_id);
    if (!targetDistributor) {
      setErrorMsg('Please select a valid receiving distributor.');
      setTransferring(false);
      return;
    }

    try {
      let chainTxData = null;

      if (transferMode === 'metamask' && isConnected) {
        if (!isCorrectNetwork) throw new Error('Please switch MetaMask to Hardhat Local (31337).');

        const currentOwner = selectedProduct.current_owner_wallet;
        if (currentOwner && account && account.toLowerCase() !== currentOwner.toLowerCase() && !isAdmin) {
          throw new Error(
            `Ownership Authorization Check: Connected MetaMask account (${account.slice(0, 6)}...${account.slice(
              -4
            )}) does not match product owner (${currentOwner.slice(0, 6)}...${currentOwner.slice(
              -4
            )}). Please switch accounts in MetaMask.`
          );
        }

        const signer = await getSigner();
        const tx = await transferProductOnChain(
          signer,
          selectedProduct.product_id,
          targetDistributor.wallet_address,
          targetDistributor.role,
          transferData.location,
          transferData.notes
        );

        const receipt = await tx.wait();
        chainTxData = {
          tx_hash: tx.hash,
          block_number: receipt.blockNumber,
        };
      }

      const res = await productApi.transferProduct(selectedProduct.product_id, {
        ...transferData,
        receiver_wallet: targetDistributor.wallet_address,
        ...(chainTxData || {}),
      });

      setSuccessMsg(`Ownership of ${selectedProduct.product_name} transferred to distributor! Tx: ${(chainTxData?.tx_hash || res.data.tx_hash).slice(0, 16)}...`);
      setTransferModal(false);
      loadData();
    } catch (err) {
      console.error(err);
      const friendly = parseEthersError(err);
      setErrorMsg(err.response?.data?.detail || friendly || 'Failed to submit blockchain transfer.');
    } finally {
      setTransferring(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-amber-700 to-orange-800 rounded-3xl p-8 text-white relative shadow-xl shadow-amber-900/10">
        <span className="px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-amber-500/30 text-amber-100 border border-amber-300/30">
          Supplier Logistics Console
        </span>
        <h1 className="text-3xl font-black mt-3 tracking-tight">Freight Forwarding & Custody Transfer</h1>
        <p className="mt-2 text-sm text-amber-100/90 leading-relaxed max-w-2xl">
          Receive authentic product batches from manufacturers, verify metadata integrity on the blockchain,
          and transfer custody to certified regional distributors.
        </p>
      </div>

      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      {/* Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Batches In Custody</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{products.length}</div>
          <div className="text-[11px] text-slate-500 mt-1">Available for distributor forwarding</div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Certified Distributors</div>
          <div className="text-2xl font-black text-blue-600 mt-1">{distributors.length}</div>
          <div className="text-[11px] text-slate-500 mt-1">Verified supply chain endpoints</div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Blockchain Traceability</div>
          <div className="text-2xl font-black text-emerald-600 mt-1">100%</div>
          <div className="text-[11px] text-slate-500 mt-1">Hardhat smart contract validated</div>
        </div>
      </div>

      {/* Product List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Products Handled by Supplier</h3>
            <p className="text-[11px] text-slate-400">Review status and transfer to distributors</p>
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-400">Loading supplier inventory...</div>
        ) : products.length === 0 ? (
          <div className="p-8 text-center">
            <Package className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700">No shipments found in supplier custody</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  <th className="px-5 py-3">Product Name</th>
                  <th className="px-5 py-3">Batch / ID</th>
                  <th className="px-5 py-3">Manufacturer</th>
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
                    <td className="px-5 py-3.5 font-mono text-blue-600">{p.product_id}</td>
                    <td className="px-5 py-3.5 text-slate-600">{p.manufacturer_name}</td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-2">
                      <Link
                        to={`/tracking?product_id=${p.product_id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold text-[11px]"
                      >
                        <span>History</span>
                      </Link>
                      <button
                        onClick={() => {
                          setSelectedProduct(p);
                          setTransferModal(true);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold text-[11px] shadow-xs"
                      >
                        <Truck className="w-3.5 h-3.5" />
                        <span>Transfer to Distributor</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Transfer Modal */}
      {transferModal && selectedProduct && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
            <h3 className="font-bold text-slate-900 text-base">Transfer Product to Distributor</h3>
            <p className="text-xs text-slate-500 mt-1">
              Submits on-chain transfer tx for <span className="font-semibold text-slate-800">{selectedProduct.product_name}</span> ({selectedProduct.product_id})
            </p>

            <form onSubmit={handleTransfer} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Receiving Distributor
                </label>
                <select
                  value={transferData.receiver_id}
                  onChange={(e) => setTransferData({ ...transferData, receiver_id: e.target.value })}
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-xl bg-white"
                  required
                >
                  {distributors.map(d => (
                    <option key={d.user_id} value={d.user_id}>
                      {d.name} ({d.wallet_address.slice(0, 8)}...)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Destination / Transit Location
                </label>
                <input
                  type="text"
                  required
                  value={transferData.location}
                  onChange={(e) => setTransferData({ ...transferData, location: e.target.value })}
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Shipment Notes
                </label>
                <textarea
                  rows="2"
                  value={transferData.notes}
                  onChange={(e) => setTransferData({ ...transferData, notes: e.target.value })}
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-xl"
                ></textarea>
              </div>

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
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-amber-600 text-white hover:bg-amber-700 shadow-xs"
                >
                  {transferring ? 'Submitting Blockchain Tx...' : 'Confirm Blockchain Transfer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
