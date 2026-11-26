import React, { useState, useEffect } from 'react';
import { adminApi } from '../services/api';
import { StatusBadge, RoleBadge } from '../components/StatusBadge';
import {
  Package,
  Users,
  History,
  ShieldCheck,
  AlertTriangle,
  Cpu,
  Building2,
  TrendingUp,
  ArrowUpRight,
  ExternalLink,
  Layers,
  Store,
  Truck
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'];

export const AdminDashboardPage = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchStats = async () => {
    try {
      setLoading(true);
      const res = await adminApi.getStatistics();
      setData(res.data);
    } catch (err) {
      setError('Failed to fetch admin statistics from backend.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs font-semibold text-slate-500">Loading live blockchain analytics...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-sm">
        {error || 'No data returned'}
      </div>
    );
  }

  const { metrics, charts, recent_products, recent_transactions, recent_auth_logs } = data;

  const statCards = [
    { label: 'Registered Products', value: metrics.total_products, icon: Package, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Total Transactions', value: metrics.total_transactions, icon: History, color: 'text-indigo-600', bg: 'bg-indigo-50' },
    { label: 'Verified Products', value: metrics.verified_products_scans, icon: ShieldCheck, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    { label: 'Invalid / Alerts', value: metrics.invalid_verification_attempts, icon: AlertTriangle, color: 'text-rose-600', bg: 'bg-rose-50' },
    { label: 'Manufacturers', value: metrics.total_manufacturers, icon: Building2, color: 'text-amber-600', bg: 'bg-amber-50' },
    { label: 'Suppliers', value: metrics.total_suppliers, icon: Truck, color: 'text-cyan-600', bg: 'bg-cyan-50' },
    { label: 'Distributors', value: metrics.total_distributors, icon: Layers, color: 'text-purple-600', bg: 'bg-purple-50' },
    { label: 'Retailers', value: metrics.total_retailers, icon: Store, color: 'text-teal-600', bg: 'bg-teal-50' },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Enterprise Supply Chain Intelligence</h1>
          <p className="text-xs text-slate-500 mt-1">
            Real-time Ethereum blockchain ledger verification, participant monitoring, and anti-counterfeiting logs.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchStats}
            className="px-3.5 py-2 text-xs font-bold rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
          >
            Refresh Ledger Data
          </button>
        </div>
      </div>

      {/* 8 Metric Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {statCards.map((card, i) => {
          const Icon = card.icon;
          return (
            <div key={i} className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
              <div>
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{card.label}</div>
                <div className="text-2xl font-black text-slate-900 mt-1">{card.value}</div>
              </div>
              <div className={`p-3 rounded-xl ${card.bg} ${card.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Product Category Distribution */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Product Categories On-Chain</h3>
              <p className="text-[11px] text-slate-400">Cryptographically registered item breakdown</p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.category_distribution}
                  dataKey="count"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  {charts.category_distribution.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Product Lifecycle Stages */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Supply Chain Stage Pipeline</h3>
              <p className="text-[11px] text-slate-400">Current custody state across supply chain hops</p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.stage_distribution}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="stage" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#3b82f6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Blockchain Transactions */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Recent Blockchain Transactions</h3>
            <p className="text-[11px] text-slate-400">Confirmed state transitions on local Ethereum node</p>
          </div>
          <a href="/transactions" className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1">
            <span>View All</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/75 border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <th className="px-5 py-3">Tx Hash</th>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">Product</th>
                <th className="px-5 py-3">Sender</th>
                <th className="px-5 py-3">Receiver</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {recent_transactions.slice(0, 5).map((tx, idx) => (
                <tr key={idx} className="hover:bg-slate-50/50">
                  <td className="px-5 py-3.5 font-mono text-blue-600 font-medium">
                    {tx.tx_hash ? `${tx.tx_hash.slice(0, 10)}...${tx.tx_hash.slice(-6)}` : '0x...'}
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-slate-800">{tx.action}</td>
                  <td className="px-5 py-3.5 text-slate-600 font-medium">{tx.product_name || tx.product_id}</td>
                  <td className="px-5 py-3.5 font-mono text-slate-500">
                    {tx.sender ? `${tx.sender.slice(0, 6)}...${tx.sender.slice(-4)}` : '-'}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-slate-500">
                    {tx.receiver ? `${tx.receiver.slice(0, 6)}...${tx.receiver.slice(-4)}` : '-'}
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                      {tx.status || 'CONFIRMED'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Verification Scans & Threat Monitoring */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <h3 className="font-bold text-slate-900 text-sm">Consumer Verification & Anomaly Logs</h3>
          <p className="text-[11px] text-slate-400">Scans processed by customer authentication engine</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/75 border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <th className="px-5 py-3">Scan Time</th>
                <th className="px-5 py-3">Product ID</th>
                <th className="px-5 py-3">Verification Result</th>
                <th className="px-5 py-3">Security Audit Detail</th>
                <th className="px-5 py-3">Client IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {recent_auth_logs.map((log, idx) => (
                <tr key={idx} className="hover:bg-slate-50/50">
                  <td className="px-5 py-3.5 text-slate-500 font-mono text-[11px]">
                    {log.scan_time ? log.scan_time.slice(0, 19).replace('T', ' ') : '-'}
                  </td>
                  <td className="px-5 py-3.5 font-bold text-slate-900">{log.product_id}</td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={log.result} />
                  </td>
                  <td className="px-5 py-3.5 text-slate-600 max-w-md truncate" title={log.reason}>
                    {log.reason}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-slate-400 text-[11px]">{log.ip_address}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
