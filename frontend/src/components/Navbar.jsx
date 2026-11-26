import React, { useState, useEffect } from 'react';
import { useAuth, DEMO_CREDENTIALS } from '../context/AuthContext';
import { RoleBadge } from './StatusBadge';
import { adminApi } from '../services/api';
import { WalletConnectButton } from './WalletConnectButton';
import {
  Database,
  Cpu,
  ChevronDown,
  LogOut,
  UserCheck,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  RefreshCw
} from 'lucide-react';

export const Navbar = () => {
  const { user, role, switchDemoUser, logout, isAuthenticated } = useAuth();
  const [systemStatus, setSystemStatus] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [statusModalOpen, setStatusModalOpen] = useState(false);

  const fetchStatus = () => {
    adminApi.getStatus()
      .then((res) => setSystemStatus(res.data))
      .catch((err) => console.warn('Could not load status:', err));
  };

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 15000);
    return () => clearInterval(interval);
  }, []);

  const dbEngine = systemStatus?.database?.engine || 'detecting...';
  const isMongo = dbEngine === 'mongodb';
  const blockNumber = systemStatus?.blockchain?.latest_block;
  const isChainConnected = systemStatus?.blockchain?.connected;

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between h-16 px-6 bg-white border-b border-slate-200/80 shadow-xs">
      {/* Left: Search / Diagnostic Badges */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setStatusModalOpen(true)}
          className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors"
          title="Click to view full blockchain and database diagnostics"
        >
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <Database className="w-3.5 h-3.5 text-slate-500" />
          <span className="font-semibold text-slate-700 uppercase">{isMongo ? 'MongoDB' : 'SQLite'}</span>
          <span className="text-slate-300">|</span>
          <Cpu className="w-3.5 h-3.5 text-blue-500" />
          <span className="text-slate-600">Block #{blockNumber ?? '0'}</span>
        </button>
      </div>

      {/* Right: Demo Switcher & User Profile */}
      <div className="flex items-center gap-3">
        {/* MetaMask Wallet Connect Button */}
        <WalletConnectButton />

        {/* Quick Demo Switcher */}
        <div className="relative">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 transition-colors"
          >
            <UserCheck className="w-4 h-4 text-blue-600" />
            <span>Switch Demo Role</span>
            <ChevronDown className="w-3.5 h-3.5 text-blue-500" />
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-xl shadow-xl py-2 z-50">
              <div className="px-3 py-1.5 text-xs font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                1-Click Role Switcher
              </div>
              {DEMO_CREDENTIALS.map((demo) => (
                <button
                  key={demo.role}
                  onClick={() => {
                    switchDemoUser(demo.role);
                    setDropdownOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 text-xs hover:bg-slate-50 flex items-center justify-between ${
                    role === demo.role ? 'bg-blue-50/50 font-semibold' : ''
                  }`}
                >
                  <div>
                    <div className="font-medium text-slate-800">{demo.name}</div>
                    <div className="text-slate-400 text-[11px]">{demo.desc}</div>
                  </div>
                  <RoleBadge role={demo.role} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* User Card */}
        {isAuthenticated && user ? (
          <div className="flex items-center gap-3 pl-3 border-l border-slate-200">
            <div className="text-right">
              <div className="text-xs font-bold text-slate-800">{user.name}</div>
              <div className="text-[11px] font-mono text-slate-400">
                {user.wallet_address ? `${user.wallet_address.slice(0, 6)}...${user.wallet_address.slice(-4)}` : user.email}
              </div>
            </div>
            <RoleBadge role={user.role} />
            <button
              onClick={logout}
              title="Sign Out"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <a
            href="/login"
            className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700"
          >
            Sign In
          </a>
        )}
      </div>

      {/* Diagnostics Modal */}
      {statusModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-slate-800">System Diagnostics & Infrastructure</h3>
              </div>
              <button
                onClick={() => setStatusModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-semibold p-1"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {/* Database */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Database className="w-4 h-4 text-emerald-600" />
                    <span className="text-xs font-bold text-slate-800 uppercase">Database Layer</span>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${isMongo ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                    {isMongo ? 'MongoDB Active' : 'SQLite Fallback Active'}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                  {systemStatus?.database?.message}
                </p>
                {systemStatus?.database?.counts && (
                  <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-slate-200 text-center">
                    <div>
                      <div className="text-xs font-bold text-slate-800">{systemStatus.database.counts.products}</div>
                      <div className="text-[10px] text-slate-400 uppercase">Products</div>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-800">{systemStatus.database.counts.transactions}</div>
                      <div className="text-[10px] text-slate-400 uppercase">Transactions</div>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-800">{systemStatus.database.counts.auth_logs}</div>
                      <div className="text-[10px] text-slate-400 uppercase">Scan Logs</div>
                    </div>
                  </div>
                )}
              </div>

              {/* Blockchain */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-blue-600" />
                    <span className="text-xs font-bold text-slate-800 uppercase">Ethereum Smart Contract</span>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${isChainConnected ? 'bg-blue-100 text-blue-700' : 'bg-rose-100 text-rose-700'}`}>
                    {isChainConnected ? 'Hardhat Node Live' : 'Disconnected'}
                  </span>
                </div>
                <div className="mt-2 space-y-1.5 text-xs text-slate-600 font-mono">
                  <div>RPC Endpoint: <span className="text-slate-800 font-semibold">{systemStatus?.blockchain?.rpc_url}</span></div>
                  <div>Contract Address: <span className="text-blue-600 font-semibold break-all">{systemStatus?.blockchain?.contract_address}</span></div>
                  <div>Chain ID: <span className="text-slate-800">{systemStatus?.blockchain?.chain_id}</span> | Block: <span className="text-slate-800">{systemStatus?.blockchain?.latest_block}</span></div>
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                onClick={() => setStatusModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800"
              >
                Close Diagnostics
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
