import React, { useState } from 'react';
import { BrowserProvider } from 'ethers';
import { useWallet } from '../context/WalletContext';
import { useAuth } from '../context/AuthContext';
import {
  X,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  AlertCircle,
  RefreshCw,
  LogOut,
  Sliders,
  CheckCircle2,
  HelpCircle
} from 'lucide-react';
import { HARDHAT_NETWORK_CONFIG } from '../contracts/contractConfig';
import api from '../services/api';

export const WalletDetailsModal = ({ isOpen, onClose, onOpenGuide }) => {
  const {
    account,
    chainId,
    isCorrectNetwork,
    networkName,
    balance,
    onChainRole,
    isAdmin,
    disconnectWallet,
    switchToHardhatNetwork,
    refreshWalletState
  } = useWallet();

  const { user, updateUser } = useAuth();
  const [copied, setCopied] = useState(false);
  const [linking, setLinking] = useState(false);
  const [linkMsg, setLinkMsg] = useState('');

  if (!isOpen || !account) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(account);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isProfileWalletMatched =
    user?.wallet_address &&
    user.wallet_address.toLowerCase() === account.toLowerCase();

  const handleLinkWallet = async () => {
  setLinking(true);
  setLinkMsg('');

  try {
    if (!window.ethereum) {
      throw new Error('MetaMask is not available.');
    }

    // Connect to the currently selected MetaMask account.
    const provider = new BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const signerAddress = await signer.getAddress();

    // Ensure the signer matches the wallet shown in this modal.
    if (signerAddress.toLowerCase() !== account.toLowerCase()) {
      throw new Error(
        'MetaMask account changed. Please reconnect the correct account.'
      );
    }

    // Request a temporary verification challenge.
    const challengeRes = await api.post('/auth/wallet/challenge', {
      wallet_address: account
    });

    const message = challengeRes.data.message;

    // Ask MetaMask to sign the verification message.
    const signature = await signer.signMessage(message);

    // Backend verifies the signature before linking the wallet.
    const response = await api.post('/auth/wallet', {
      wallet_address: account,
      message,
      signature
    });

    // Update React state and local storage.
    updateUser(response.data);

    setLinkMsg(
      'Wallet successfully verified and linked to your TraceChain profile!'
    );

    await refreshWalletState();

  } catch (err) {
    if (err.code === 4001) {
      setLinkMsg('Wallet verification was rejected in MetaMask.');
    } else {
      setLinkMsg(
        err.response?.data?.detail ||
        err.message ||
        'Failed to verify and link wallet.'
      );
    }
  } finally {
    setLinking(false);
  }
};
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden">
        {/* Modal Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600 font-bold">
              🦊
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">MetaMask Wallet Details</h2>
              <p className="text-xs text-slate-500">Connected Ethereum Provider & Contract Role</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 space-y-5 text-xs">
          {/* Address Box */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Connected Address</span>
              <button
                onClick={handleCopy}
                className="flex items-center gap-1 text-blue-600 hover:text-blue-700 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <div className="font-mono text-slate-800 break-all text-xs font-semibold select-all">
              {account}
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">ETH Balance</div>
              <div className="text-lg font-black text-slate-900 mt-0.5">{balance} ETH</div>
              <div className="text-[10px] text-slate-400">Local Gas / Native Token</div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Network / Chain</div>
              <div className="flex items-center gap-1.5 mt-1">
                <span className={`w-2 h-2 rounded-full ${isCorrectNetwork ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                <span className="font-bold text-slate-900">{networkName}</span>
              </div>
              <div className="text-[10px] text-slate-400">Chain ID: {chainId}</div>
            </div>
          </div>

          {/* On-Chain Smart Contract Role */}
          <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200/70 space-y-1.5">
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-bold text-blue-800 uppercase tracking-wider flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-blue-600" />
                <span>On-Chain Contract Authorization</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-600 text-white">
                {onChainRole.roleName}
              </span>
            </div>
            <p className="text-[11px] text-blue-700 leading-relaxed">
              {isAdmin
                ? '⭐ This wallet is the Deployer / Admin of the SupplyChain smart contract with global administrative override.'
                : onChainRole.roleInt === 2
                ? '✅ Authorized Manufacturer: This wallet can mint new products directly to the Ethereum blockchain.'
                : onChainRole.roleInt > 2
                ? `Authorized Participant (${onChainRole.roleName}): Can receive and transfer products assigned to this wallet.`
                : '⚠️ No registered role on smart contract. Transactions requiring authorization will revert on-chain.'}
            </p>
          </div>

          {/* User Profile Wallet Match Check */}
          {user && (
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-slate-600">Logged-in Profile Account:</span>
                <span className="font-mono text-slate-500">{user.email} ({user.role})</span>
              </div>
              {isProfileWalletMatched ? (
                <div className="flex items-center gap-1.5 text-emerald-600 font-semibold text-[11px]">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Wallet matches your logged-in user profile address.</span>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-amber-700 font-semibold text-[11px]">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>
                      Profile wallet ({user.wallet_address ? `${user.wallet_address.slice(0, 6)}...` : 'None'}) differs from MetaMask.
                    </span>
                  </div>
                  <button
                    onClick={handleLinkWallet}
                    disabled={linking}
                    className="w-full py-1.5 px-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 hover:bg-blue-100 font-bold transition-colors text-[11px]"
                  >
                    {linking ? 'Linking...' : 'Link This MetaMask Address to Profile'}
                  </button>
                  {linkMsg && <div className="text-[11px] text-emerald-600">{linkMsg}</div>}
                </div>
              )}
            </div>
          )}

          {/* Switch Network Warning if not on Hardhat Local */}
          {!isCorrectNetwork && (
            <button
              onClick={switchToHardhatNetwork}
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold transition-colors flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Switch Network to Hardhat Local (31337)</span>
            </button>
          )}

          {/* Action Row */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            {onOpenGuide && (
              <button
                onClick={onOpenGuide}
                className="text-blue-600 hover:text-blue-700 font-semibold text-xs flex items-center gap-1"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Hardhat Network & Import Guide</span>
              </button>
            )}
            <button
              onClick={() => {
                disconnectWallet();
                onClose();
              }}
              className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-rose-600 hover:bg-rose-50 font-bold transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Disconnect Wallet</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
