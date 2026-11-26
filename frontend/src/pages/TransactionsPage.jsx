import React, { useState, useEffect } from 'react';
import { adminApi } from '../services/api';
import { History, Search, Cpu, CheckCircle2, ArrowRight } from 'lucide-react';

export const TransactionsPage = () => {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const fetchTransactions = async () => {
    try {
      setLoading(true);
      const res = await adminApi.getTransactions();
      setTransactions(res.data.transactions || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, []);

  const filtered = transactions.filter(t =>
    t.tx_hash?.toLowerCase().includes(search.toLowerCase()) ||
    t.product_id?.toLowerCase().includes(search.toLowerCase()) ||
    t.action?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Ethereum Blockchain Ledger</h1>
          <p className="text-xs text-slate-500 mt-1">
            Auditable on-chain transaction history for product minting and custody handoffs.
          </p>
        </div>
        <button
          onClick={fetchTransactions}
          className="px-3.5 py-2 text-xs font-bold rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 shadow-xs"
        >
          Refresh Ledger
        </button>
      </div>

      {/* Search */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by Tx Hash, Product ID, or Action..."
            className="w-full text-xs pl-9 pr-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">Loading blockchain transactions...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">No transactions recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  <th className="px-5 py-3">Tx Hash</th>
                  <th className="px-5 py-3">Block #</th>
                  <th className="px-5 py-3">Action</th>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">From</th>
                  <th className="px-5 py-3">To</th>
                  <th className="px-5 py-3">Timestamp</th>
                  <th className="px-5 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((tx, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/50">
                    <td className="px-5 py-3.5 font-mono text-blue-600 font-bold">
                      {tx.tx_hash ? `${tx.tx_hash.slice(0, 10)}...${tx.tx_hash.slice(-6)}` : '0x...'}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-slate-700">
                      #{tx.block_number ?? '1'}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-800">
                      {tx.action}
                    </td>
                    <td className="px-5 py-3.5 font-medium text-slate-700">
                      {tx.product_name || tx.product_id}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-slate-500">
                      {tx.sender ? `${tx.sender.slice(0, 6)}...${tx.sender.slice(-4)}` : '-'}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-slate-500">
                      {tx.receiver ? `${tx.receiver.slice(0, 6)}...${tx.receiver.slice(-4)}` : '-'}
                    </td>
                    <td className="px-5 py-3.5 text-slate-500 text-[11px] font-mono">
                      {tx.timestamp ? tx.timestamp.slice(0, 19).replace('T', ' ') : '-'}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        <span>{tx.status || 'CONFIRMED'}</span>
                      </span>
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
