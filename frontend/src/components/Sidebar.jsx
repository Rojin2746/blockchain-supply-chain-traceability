import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  PlusCircle,
  Package,
  QrCode,
  ScanLine,
  History,
  Users,
  BarChart3,
  Search,
  Truck,
  Store,
  Layers,
  ShieldCheck,
  Building2,
  Box
} from 'lucide-react';

export const Sidebar = () => {
  const { role, isAuthenticated } = useAuth();
  const currentRole = role ? role.toUpperCase() : 'GUEST';

  const navItemsByRole = {
    ADMIN: [
      { to: '/admin', label: 'Admin Dashboard', icon: LayoutDashboard },
      { to: '/products', label: 'Product Inventory', icon: Package },
      { to: '/users', label: 'User Management', icon: Users },
      { to: '/transactions', label: 'Blockchain Ledger', icon: History },
      { to: '/analytics', label: 'Analytics & Reports', icon: BarChart3 },
      { to: '/tracking', label: 'Product Tracking', icon: Truck },
      { to: '/verify', label: 'Product Authentication', icon: ShieldCheck },
    ],
    MANUFACTURER: [
      { to: '/manufacturer', label: 'Manufacturer Dashboard', icon: LayoutDashboard },
      { to: '/products/new', label: 'Register Product', icon: PlusCircle },
      { to: '/products', label: 'My Registered Batches', icon: Package },
      { to: '/qr/generate', label: 'QR Code Studio', icon: QrCode },
      { to: '/tracking', label: 'Supply Chain Tracking', icon: Truck },
      { to: '/verify', label: 'Verify Authenticity', icon: ShieldCheck },
    ],
    SUPPLIER: [
      { to: '/supplier', label: 'Supplier Dashboard', icon: LayoutDashboard },
      { to: '/products', label: 'Received Batches', icon: Package },
      { to: '/tracking', label: 'Shipment Tracking', icon: Truck },
      { to: '/verify', label: 'Verify Product', icon: ShieldCheck },
    ],
    DISTRIBUTOR: [
      { to: '/distributor', label: 'Distributor Dashboard', icon: LayoutDashboard },
      { to: '/products', label: 'Warehouse Stock', icon: Package },
      { to: '/tracking', label: 'Distribution Transit', icon: Truck },
      { to: '/verify', label: 'Verify Authenticity', icon: ShieldCheck },
    ],
    RETAILER: [
      { to: '/retailer', label: 'Retailer Dashboard', icon: LayoutDashboard },
      { to: '/products', label: 'Store Shelf Stock', icon: Store },
      { to: '/tracking', label: 'Journey Timeline', icon: Truck },
      { to: '/verify', label: 'Authenticate Item', icon: ShieldCheck },
    ],
    CUSTOMER: [
      { to: '/verify', label: 'Scan & Authenticate', icon: ScanLine },
      { to: '/products', label: 'Verified Products', icon: Package },
      { to: '/tracking', label: 'Product Journey', icon: Truck },
    ],
    GUEST: [
      { to: '/verify', label: 'Verify Product QR', icon: ScanLine },
      { to: '/products', label: 'Product Catalog', icon: Package },
      { to: '/tracking', label: 'Track Shipment', icon: Truck },
    ]
  };

  const navItems = navItemsByRole[currentRole] || navItemsByRole.GUEST;

  return (
    <aside className="w-64 min-h-screen bg-slate-900 text-slate-300 flex flex-col justify-between shrink-0 border-r border-slate-800">
      <div>
        {/* Logo and Brand */}
        <div className="h-16 px-6 flex items-center gap-3 border-b border-slate-800/80">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold text-white tracking-tight text-base leading-none">TraceChain</div>
            <div className="text-[10px] text-blue-400 font-medium tracking-wider uppercase mt-1">Blockchain Traceability</div>
          </div>
        </div>

        {/* Role Overview */}
        <div className="px-6 py-4 border-b border-slate-800/60 bg-slate-900/60">
          <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Active Workspace</div>
          <div className="text-sm font-bold text-white mt-0.5 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-blue-500"></span>
            <span>{currentRole} WORKSPACE</span>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/products' || item.to === '/admin' || item.to === '/manufacturer' || item.to === '/supplier' || item.to === '/distributor' || item.to === '/retailer'}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all duration-150 ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Footer Info */}
      <div className="p-4 border-t border-slate-800 text-[11px] text-slate-500">
        <div className="flex items-center justify-between font-mono">
          <span>Solidity 0.8.20</span>
          <span>FastAPI</span>
        </div>
        <div className="mt-1 text-slate-400 text-[10px] leading-tight">
          SHA-256 Metadata Proof & Hardhat Ethereum Ledger
        </div>
      </div>
    </aside>
  );
};
