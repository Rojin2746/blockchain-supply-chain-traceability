import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { productApi, adminApi } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';
import { useWallet } from '../context/WalletContext';
import { transferProductOnChain, parseEthersError } from '../contracts/contractService';
import { Layers, Store, Truck, Package, CheckCircle2 } from 'lucide-react';

export const DistributorDashboardPage = () => {
  const { account, isConnected, isCorrectNetwork, isAdmin, getSigner } = useWallet();
  const [products, setProducts] = useState([]);
  const [retailers, setRetailers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [dispatchModal, setDispatchModal] = useState(false);
  const [dispatchData, setDispatchData] = useState({
    receiver_id: '',
    location: 'GreenMart Supermarkets Regional Store, Manhattan NYC',
    notes: 'Dispatched to retail outlet via temperature-controlled urban fleet',
  });
  const [dispatchMode, setDispatchMode] = useState('metamask');
  const [dispatching, setDispatching] = useState(false);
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
      const retUsers = (userRes.data.users || []).filter(u => u.role === 'RETAILER');
      setRetailers(retUsers);
      if (retUsers.length > 0) {
        setDispatchData(prev => ({ ...prev, receiver_id: retUsers[0].user_id }));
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

  const handleDispatch = async (e) => {
    e.preventDefault();
    if (!selectedProduct) return;
    setDispatching(true);
    setErrorMsg('');
    setSuccessMsg('');

    const targetRetailer = retailers.find(r => r.user_id === dispatchData.receiver_id);
    if (!targetRetailer) {
      setErrorMsg('Please select a valid receiving retailer.');
      setDispatching(false);
      return;
    }

    try {
      let chainTxData = null;

      if (dispatchMode === 'metamask' && isConnected) {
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
          targetRetailer.wallet_address,
          targetRetailer.role,
          dispatchData.location,
          dispatchData.notes
        );

        const receipt = await tx.wait();
        chainTxData = {
          tx_hash: tx.hash,
          block_number: receipt.blockNumber,
        };
      }

      const res = await productApi.transferProduct(selectedProduct.product_id, {
        ...dispatchData,
        receiver_wallet: targetRetailer.wallet_address,
        ...(chainTxData || {}),
      });

      setSuccessMsg(`Dispatched ${selectedProduct.product_name} to retailer! Tx: ${(chainTxData?.tx_hash || res.data.tx_hash).slice(0, 16)}...`);
      setDispatchModal(false);
      loadData();
    } catch (err) {
      console.error(err);
      const friendly = parseEthersError(err);
      setErrorMsg(err.response?.data?.detail || friendly || 'Dispatch failed.');
    } finally {
      setDispatching(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-indigo-900 to-purple-900 rounded-3xl p-8 text-white relative shadow-xl shadow-indigo-900/10">
        <span className="px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-indigo-500/30 text-indigo-200 border border-indigo-400/30">
          Distributor Transit Console
        </span>
        <h1 className="text-3xl font-black mt-3 tracking-tight">Regional Warehousing & Retailer Dispatch</h1>
        <p className="mt-2 text-sm text-indigo-200/90 leading-relaxed max-w-2xl">
          Track received logistics batches, maintain verifiable cold-chain audit trails,
          and dispatch products to verified retail storefronts.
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
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Warehouse Inventory</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{products.length}</div>
          <div className="text-[11px] text-slate-500 mt-1">Units logged in distribution facility</div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Connected Retailers</div>
          <div className="text-2xl font-black text-purple-600 mt-1">{retailers.length}</div>
          <div className="text-[11px] text-slate-500 mt-1">Verified partner storefronts</div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Smart Contract Status</div>
          <div className="text-2xl font-black text-emerald-600 mt-1">Synchronized</div>
          <div className="text-[11px] text-slate-500 mt-1">Zero unauthorized deviations</div>
        </div>
      </div>

      {/* Inventory Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Products in Distribution Hub</h3>
            <p className="text-[11px] text-slate-400">Dispatch batches to verified retail partners</p>
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-400">Loading inventory...</div>
        ) : products.length === 0 ? (
          <div className="p-8 text-center">
            <Package className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700">No warehouse stock currently assigned</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  <th className="px-5 py-3">Product Name</th>
                  <th className="px-5 py-3">Product ID / Batch</th>
                  <th className="px-5 py-3">Current Location</th>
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
                    <td className="px-5 py-3.5 text-slate-600">{p.current_location}</td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-2">
                      <Link
                        to={`/tracking?product_id=${p.product_id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold text-[11px]"
                      >
                        <span>Journey</span>
                      </Link>
                      <button
                        onClick={() => {
                          setSelectedProduct(p);
                          setDispatchModal(true);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-[11px] shadow-xs"
                      >
                        <Store className="w-3.5 h-3.5" />
                        <span>Dispatch to Retailer</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Dispatch Modal */}
      {dispatchModal && selectedProduct && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
            <h3 className="font-bold text-slate-900 text-base">Dispatch to Retailer</h3>
            <p className="text-xs text-slate-500 mt-1">
              Submits blockchain ownership transfer for <span className="font-semibold text-slate-800">{selectedProduct.product_name}</span>
            </p>

            <form onSubmit={handleDispatch} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Target Retailer
                </label>
                <select
                  value={dispatchData.receiver_id}
                  onChange={(e) => setDispatchData({ ...dispatchData, receiver_id: e.target.value })}
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-xl bg-white"
                  required
                >
                  {retailers.map(r => (
                    <option key={r.user_id} value={r.user_id}>
                      {r.name} ({r.wallet_address.slice(0, 8)}...)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Retail Store Destination
                </label>
                <input
                  type="text"
                  required
                  value={dispatchData.location}
                  onChange={(e) => setDispatchData({ ...dispatchData, location: e.target.value })}
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Transit Notes
                </label>
                <textarea
                  rows="2"
                  value={dispatchData.notes}
                  onChange={(e) => setDispatchData({ ...dispatchData, notes: e.target.value })}
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-xl"
                ></textarea>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDispatchModal(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={dispatching}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 shadow-xs"
                >
                  {dispatching ? 'Submitting Blockchain Tx...' : 'Confirm Retailer Dispatch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
