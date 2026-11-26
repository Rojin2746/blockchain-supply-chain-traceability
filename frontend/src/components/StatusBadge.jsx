import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Clock, Truck, Store, ShieldCheck, Box } from 'lucide-react';

export const StatusBadge = ({ status, size = 'md' }) => {
  if (!status) return null;

  const s = String(status).toUpperCase();

  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5 gap-1',
    md: 'text-xs px-2.5 py-1 gap-1.5 font-medium',
    lg: 'text-sm px-3.5 py-1.5 gap-2 font-semibold',
  }[size] || 'text-xs px-2.5 py-1 gap-1.5 font-medium';

  // Verification results
  if (s.includes('GREEN') || s === 'VERIFIED' || s === 'AUTHENTIC') {
    return (
      <span className={`inline-flex items-center rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 shadow-xs ${sizeClasses}`}>
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
        <span>VERIFIED AUTHENTIC</span>
      </span>
    );
  }

  if (s.includes('RED') || s === 'INVALID' || s === 'COUNTERFEIT') {
    return (
      <span className={`inline-flex items-center rounded-full bg-rose-50 text-rose-700 border border-rose-200/80 shadow-xs ${sizeClasses}`}>
        <XCircle className="w-3.5 h-3.5 text-rose-600" />
        <span>INVALID / UNREGISTERED</span>
      </span>
    );
  }

  if (s.includes('YELLOW') || s === 'WARNING' || s === 'TAMPERED') {
    return (
      <span className={`inline-flex items-center rounded-full bg-amber-50 text-amber-700 border border-amber-200/80 shadow-xs ${sizeClasses}`}>
        <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
        <span>TAMPER / ANOMALY WARNING</span>
      </span>
    );
  }

  // Supply Chain States
  if (s === 'REGISTERED') {
    return (
      <span className={`inline-flex items-center rounded-full bg-blue-50 text-blue-700 border border-blue-200 ${sizeClasses}`}>
        <Box className="w-3.5 h-3.5 text-blue-600" />
        <span>Registered</span>
      </span>
    );
  }

  if (s === 'INTRANSIT' || s === 'IN TRANSIT') {
    return (
      <span className={`inline-flex items-center rounded-full bg-amber-50 text-amber-700 border border-amber-200 ${sizeClasses}`}>
        <Truck className="w-3.5 h-3.5 text-amber-600" />
        <span>In Transit</span>
      </span>
    );
  }

  if (s === 'RECEIVED') {
    return (
      <span className={`inline-flex items-center rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 ${sizeClasses}`}>
        <Clock className="w-3.5 h-3.5 text-indigo-600" />
        <span>Received</span>
      </span>
    );
  }

  if (s === 'AVAILABLEFORSALE' || s === 'AVAILABLE FOR SALE') {
    return (
      <span className={`inline-flex items-center rounded-full bg-teal-50 text-teal-700 border border-teal-200 ${sizeClasses}`}>
        <Store className="w-3.5 h-3.5 text-teal-600" />
        <span>Available for Sale</span>
      </span>
    );
  }

  if (s === 'SOLD') {
    return (
      <span className={`inline-flex items-center rounded-full bg-slate-100 text-slate-700 border border-slate-200 ${sizeClasses}`}>
        <CheckCircle2 className="w-3.5 h-3.5 text-slate-500" />
        <span>Sold to Customer</span>
      </span>
    );
  }

  // Default fallback
  return (
    <span className={`inline-flex items-center rounded-full bg-slate-100 text-slate-700 border border-slate-200 ${sizeClasses}`}>
      <span>{status}</span>
    </span>
  );
};

export const RoleBadge = ({ role }) => {
  if (!role) return null;
  const r = String(role).toUpperCase();
  const styles = {
    ADMIN: 'bg-purple-50 text-purple-700 border-purple-200',
    MANUFACTURER: 'bg-blue-50 text-blue-700 border-blue-200',
    SUPPLIER: 'bg-amber-50 text-amber-700 border-amber-200',
    DISTRIBUTOR: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    RETAILER: 'bg-teal-50 text-teal-700 border-teal-200',
    CUSTOMER: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  }[r] || 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold uppercase tracking-wider border ${styles}`}>
      {role}
    </span>
  );
};
