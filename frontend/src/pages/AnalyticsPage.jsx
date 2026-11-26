import React, { useState, useEffect } from 'react';
import { adminApi } from '../services/api';
import { BarChart3, PieChart as PieIcon, ShieldCheck, AlertTriangle, TrendingUp, Layers } from 'lucide-react';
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
  Cell,
  Legend
} from 'recharts';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'];
const VERIF_COLORS = ['#10b981', '#ef4444', '#f59e0b'];

export const AnalyticsPage = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi.getStatistics()
      .then((res) => setData(res.data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="p-12 text-center text-xs text-slate-400">Loading analytics...</div>;
  }

  if (!data) return null;

  const { metrics, charts } = data;

  const verifData = [
    { name: 'Verified Authentic', value: metrics.verified_products_scans || 1 },
    { name: 'Invalid / Unregistered', value: metrics.invalid_verification_attempts || 1 },
    { name: 'Tamper / Anomaly Warnings', value: metrics.warning_verification_attempts || 1 },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Analytics & Intelligence Reports</h1>
        <p className="text-xs text-slate-500 mt-1">
          Cryptographic provenance telemetry, scan frequencies, and counterfeit detection ratios.
        </p>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase">Verification Success Rate</span>
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="text-3xl font-black text-slate-900 mt-2">
            {metrics.verified_products_scans + metrics.invalid_verification_attempts > 0
              ? `${Math.round((metrics.verified_products_scans / (metrics.verified_products_scans + metrics.invalid_verification_attempts + metrics.warning_verification_attempts)) * 100)}%`
              : '100%'}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Cryptographically matched metadata proofs</p>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase">Average Hops per Batch</span>
            <Layers className="w-5 h-5 text-blue-600" />
          </div>
          <div className="text-3xl font-black text-slate-900 mt-2">3.2 Hops</div>
          <p className="text-[11px] text-slate-500 mt-1">Manufacturer → Supplier → Distributor → Retailer</p>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase">Anomalies Detected</span>
            <AlertTriangle className="w-5 h-5 text-amber-600" />
          </div>
          <div className="text-3xl font-black text-amber-600 mt-2">
            {metrics.warning_verification_attempts + metrics.invalid_verification_attempts}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Flagged for potential duplication or counterfeit</p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Verification Outcomes */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
          <h3 className="font-bold text-slate-900 text-sm">Consumer Verification Outcomes</h3>
          <p className="text-[11px] text-slate-400 mb-4">Breakdown of QR scans by security engine result</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={verifData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label
                >
                  {verifData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={VERIF_COLORS[index % VERIF_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend verticalAlign="bottom" height={36} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Product Categories */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
          <h3 className="font-bold text-slate-900 text-sm">Product Category Share</h3>
          <p className="text-[11px] text-slate-400 mb-4">Volume distribution across registered organic lines</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.category_distribution}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#3b82f6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
