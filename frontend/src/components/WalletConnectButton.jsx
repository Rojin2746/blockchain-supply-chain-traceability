import React, { useState } from 'react';
import { useWallet } from '../context/WalletContext';
import { WalletDetailsModal } from './WalletDetailsModal';
import { MetaMaskSetupGuideModal } from './MetaMaskSetupGuideModal';
import {
  Wallet,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  RefreshCw,
  ExternalLink,
  ShieldAlert
} from 'lucide-react';

export const WalletConnectButton = () => {
  const {
    account,
    chainId,
    isMetaMaskInstalled,
    isConnected,
    isCorrectNetwork,
    networkName,
    balance,
    isConnecting,
    error,
    connectWallet,
    switchToHardhatNetwork
  } = useWallet();

  const [modalOpen, setModalOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  // If MetaMask extension is missing
  if (!isMetaMaskInstalled) {
    return (
      <>
        <button
          onClick={() => setGuideOpen(true)}
          className="flex items-center gap-2 px-3 py-1.5 text-xs font-bold rounded-xl bg-amber-500/10 text-amber-700 border border-amber-300 hover:bg-amber-500/20 transition-all shadow-xs"
          title="MetaMask not detected in browser. Click for setup guide."
        >
          <span className="text-base leading-none">🦊</span>
          <span>Install MetaMask</span>
          <ExternalLink className="w-3 h-3 ml-0.5 opacity-70" />
        </button>

        <MetaMaskSetupGuideModal isOpen={guideOpen} onClose={() => setGuideOpen(false)} />
      </>
    );
  }

  // If not connected
  if (!isConnected) {
    return (
      <>
        <button
          onClick={connectWallet}
          disabled={isConnecting}
          className="flex items-center gap-2 px-3.5 py-1.5 text-xs font-bold rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-md shadow-orange-500/20 transition-all active:scale-95 disabled:opacity-50"
        >
          <span className="text-sm leading-none">🦊</span>
          <span>{isConnecting ? 'Connecting...' : 'Connect MetaMask'}</span>
        </button>

        {error && (
          <div className="absolute right-0 top-12 w-64 bg-rose-50 border border-rose-200 text-rose-800 text-[11px] p-2.5 rounded-xl shadow-lg z-50 animate-fade-in">
            {error}
          </div>
        )}
      </>
    );
  }

  // Truncate address (e.g. 0x7099...79C8)
  const shortAddress = `${account.slice(0, 6)}...${account.slice(-4)}`;

  return (
    <>
      <div className="flex items-center gap-2">
        {/* Network Pill */}
        {!isCorrectNetwork ? (
          <button
            onClick={switchToHardhatNetwork}
            className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold rounded-lg bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-colors animate-pulse"
            title="Click to switch to Hardhat Local (31337)"
          >
            <AlertTriangle className="w-3 h-3 text-rose-600" />
            <span>Wrong Network</span>
          </button>
        ) : (
          <div
            className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200"
            title="Connected to Hardhat Local (31337)"
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span>Hardhat (31337)</span>
          </div>
        )}

        {/* Account Pill */}
        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-800 transition-all shadow-2xs group"
        >
          <span className="text-base leading-none">🦊</span>
          <span className="font-mono font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
            {shortAddress}
          </span>
          <span className="text-[11px] font-medium text-slate-500 bg-white px-1.5 py-0.5 rounded-md border border-slate-200">
            {balance} ETH
          </span>
          <ChevronDown className="w-3 h-3 text-slate-400 group-hover:text-slate-600" />
        </button>
      </div>

      <WalletDetailsModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onOpenGuide={() => {
          setModalOpen(false);
          setGuideOpen(true);
        }}
      />

      <MetaMaskSetupGuideModal
        isOpen={guideOpen}
        onClose={() => setGuideOpen(false)}
      />
    </>
  );
};
