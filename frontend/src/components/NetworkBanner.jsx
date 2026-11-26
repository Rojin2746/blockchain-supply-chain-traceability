import React from 'react';
import { useWallet } from '../context/WalletContext';
import { AlertTriangle, ArrowRight, CheckCircle2 } from 'lucide-react';

export const NetworkBanner = () => {
  const { isConnected, isCorrectNetwork, networkName, chainId, switchToHardhatNetwork } = useWallet();

  if (!isConnected || isCorrectNetwork) {
    return null;
  }

  return (
    <div className="bg-amber-500 text-slate-950 px-4 py-2.5 shadow-md flex items-center justify-between text-xs font-semibold">
      <div className="flex items-center gap-2 max-w-4xl">
        <AlertTriangle className="w-4 h-4 shrink-0 text-slate-950" />
        <span>
          <strong>Wrong Network Detected:</strong> You are currently connected to{' '}
          <span className="font-mono underline">{networkName}</span> (Chain ID: {chainId}). TraceChain requires{' '}
          <strong>Hardhat Local</strong> (Chain ID: 31337).
        </span>
      </div>
      <button
        onClick={switchToHardhatNetwork}
        className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-950 text-white hover:bg-slate-800 transition-colors shrink-0 text-xs font-bold"
      >
        <span>Switch to Hardhat Local</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
