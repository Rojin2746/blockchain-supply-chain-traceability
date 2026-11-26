import React from 'react';
import { X, ExternalLink, HelpCircle, Layers, AlertCircle } from 'lucide-react';
import { HARDHAT_NETWORK_CONFIG } from '../contracts/contractConfig';

export const MetaMaskSetupGuideModal = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/80 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Rabby &amp; Hardhat Setup Guide</h2>
              <p className="text-xs text-slate-500">
                Configure the Hardhat Local network and connect an authorized Rabby account
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-6 text-xs text-slate-600">
          {/* Step 1: Network parameters */}
          <section className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[11px]">
                1
              </span>
              <span>Connect Rabby to Hardhat Local</span>
            </h3>
            <p>
              TraceChain runs against your local Hardhat node on port 8545. You can switch to it
              automatically by clicking <strong>"Switch to Hardhat Local"</strong> in TraceChain, or add it
              manually in Rabby settings:
            </p>

            <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-2 font-mono text-xs">
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-400">Network Name:</span>
                <span className="font-bold text-slate-800">Hardhat Local</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-400">RPC URL:</span>
                <span className="font-bold text-slate-800">http://127.0.0.1:8545</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-400">Chain ID:</span>
                <span className="font-bold text-slate-800">31337</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-400">Currency Symbol:</span>
                <span className="font-bold text-slate-800">ETH</span>
              </div>
            </div>
          </section>

          {/* Step 2: View demo accounts */}
          <section className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[11px]">
                2
              </span>
              <span>View Role‑Authorized Demo Accounts</span>
            </h3>
            <p>
              The smart contract authorizes specific roles on‑chain. In Rabby, select an already‑configured
              account that holds the desired role. The demo accounts are listed below for reference –
              you do not need to import private keys.
            </p>

            <div className="space-y-3">
              {/* Demo role addresses (no private‑key handling) */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between font-bold text-slate-800">
                  Maria Manufacturer (MANUFACTURER)
                </div>
                <div className="font-mono text-[11px] text-slate-500 break-all">
                  Address: 0x70997970C51812dc3A010C7d01b50e0d17dc79C8
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between font-bold text-slate-800">
                  Sam Supplier (SUPPLIER)
                </div>
                <div className="font-mono text-[11px] text-slate-500 break-all">
                  Address: 0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between font-bold text-slate-800">
                  David Distributor (DISTRIBUTOR)
                </div>
                <div className="font-mono text-[11px] text-slate-500 break-all">
                  Address: 0x90F79bf6EB2c4f870365E785982E1f101E93b906
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between font-bold text-slate-800">
                  Rachel Retailer (RETAILER)
                </div>
                <div className="font-mono text-[11px] text-slate-500 break-all">
                  Address: 0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between font-bold text-slate-800">
                  Alex Admin (ADMIN)
                </div>
                <div className="font-mono text-[11px] text-slate-500 break-all">
                  Address: 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
                </div>
              </div>
            </div>
          </section>

          {/* Step 3: Troubleshooting Nonce / Node Restarts */}
          <section className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold text-xs">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Pro Tip: If you restart the Hardhat node</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              When a local blockchain is restarted, its block height and transaction nonces reset to 0.
              If Rabby shows an error like <em>"Nonce too high"</em>, open Rabby Settings → <strong>Advanced</strong> → click <strong>"Clear activity and nonce data"</strong> to
              resync.
            </p>
          </section>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 flex justify-end bg-slate-50/50 shrink-0">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition-colors"
          >
            Got it, close guide
          </button>
        </div>
      </div>
    </div>
  );
};
