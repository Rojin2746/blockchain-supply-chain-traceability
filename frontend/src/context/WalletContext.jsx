
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from 'react';
import { ethers } from 'ethers';

import {
  HARDHAT_NETWORK_CONFIG,
} from '../contracts/contractConfig';

import {
  getOnChainRole,
  isContractAdmin,
  parseEthersError,
} from '../contracts/contractService';

const WalletContext = createContext(null);

export const WalletProvider = ({ children }) => {
  const [account, setAccount] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [balance, setBalance] = useState('0.0');
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState(null);
  const [onChainRole, setOnChainRole] = useState({
    roleInt: 0,
    roleName: 'None',
  });
  const [isAdmin, setIsAdmin] = useState(false);

  // Detect and prefer Rabby when multiple wallet extensions exist.
  const getEthereumProvider = useCallback(() => {
    if (typeof window === 'undefined' || !window.ethereum) {
      return null;
    }

    const providers = window.ethereum.providers || [];

    // Prefer Rabby explicitly.
    const rabbyProvider = providers.find(
      (provider) => provider.isRabby
    );

    if (rabbyProvider) return rabbyProvider;

    // Single injected provider: check whether it identifies as Rabby.
    if (window.ethereum.isRabby) {
      return window.ethereum;
    }

    // Do not silently connect to a different wallet.
    return null;
  }, []);

  const providerAvailable = Boolean(getEthereumProvider());

  const isCorrectNetwork =
    Number(chainId) === HARDHAT_NETWORK_CONFIG.chainId;

  const getNetworkName = (id) => {
    if (!id) return 'Not Connected';

    switch (Number(id)) {
      case 31337:
        return 'Hardhat Local';
      case 1:
        return 'Ethereum Mainnet';
      case 11155111:
        return 'Sepolia Testnet';
      case 5:
        return 'Goerli Testnet';
      case 1337:
        return 'Local Ganache';
      default:
        return `Chain ID: ${Number(id)}`;
    }
  };

  const updateAccountState = useCallback(
    async (currentAccount, currentChainId) => {
      if (!currentAccount) {
        setBalance('0.0');
        setOnChainRole({ roleInt: 0, roleName: 'None' });
        setIsAdmin(false);
        return;
      }

      try {
        const ethereum = getEthereumProvider();
        if (!ethereum) return;

        const provider = new ethers.BrowserProvider(ethereum);

        const rawBalance = await provider.getBalance(currentAccount);
        setBalance(
          parseFloat(ethers.formatEther(rawBalance)).toFixed(4)
        );

        if (
          Number(currentChainId) === HARDHAT_NETWORK_CONFIG.chainId
        ) {
          const [roleInfo, adminStatus] = await Promise.all([
            getOnChainRole(provider, currentAccount),
            isContractAdmin(provider, currentAccount),
          ]);

          setOnChainRole(roleInfo);
          setIsAdmin(adminStatus);
        } else {
          setOnChainRole({
            roleInt: 0,
            roleName: 'Wrong Network',
          });
          setIsAdmin(false);
        }
      } catch (err) {
        console.warn('Error updating wallet state:', err);
      }
    },
    [getEthereumProvider]
  );

  const connectWallet = async () => {
    const provider = getEthereumProvider();

    if (!provider) {
      const message =
        'Rabby Wallet was not detected. Enable the Rabby extension and refresh this page.';
      setError(message);
      return { success: false, error: message };
    }

    setIsConnecting(true);
    setError(null);

    try {
      const accounts = await provider.request({
        method: 'eth_requestAccounts',
      });

      if (!accounts || accounts.length === 0) {
        throw new Error('No Rabby account selected.');
      }

      const activeAccount = ethers.getAddress(accounts[0]);

      const hexChainId = await provider.request({
        method: 'eth_chainId',
      });

      const currentChainId = parseInt(hexChainId, 16);

      setAccount(activeAccount);
      setChainId(currentChainId);

      localStorage.setItem('tracechain_wallet_connected', 'true');

      await updateAccountState(activeAccount, currentChainId);

      if (currentChainId !== HARDHAT_NETWORK_CONFIG.chainId) {
        await switchToHardhatNetwork();
      }

      return {
        success: true,
        account: activeAccount,
        chainId: currentChainId,
      };
    } catch (err) {
      console.error('Rabby connection failed:', err);

      const friendlyError = parseEthersError(err);
      setError(friendlyError);

      return { success: false, error: friendlyError };
    } finally {
      setIsConnecting(false);
    }
  };

  const disconnectWallet = () => {
    setAccount(null);
    setChainId(null);
    setBalance('0.0');
    setOnChainRole({ roleInt: 0, roleName: 'None' });
    setIsAdmin(false);
    setError(null);

    localStorage.removeItem('tracechain_wallet_connected');
  };

  const switchToHardhatNetwork = async () => {
    const provider = getEthereumProvider();

    if (!provider) {
      return { success: false, error: 'Rabby provider not found.' };
    }

    setError(null);

    try {
      await provider.request({
        method: 'wallet_switchEthereumChain',
        params: [
          { chainId: HARDHAT_NETWORK_CONFIG.chainIdHex },
        ],
      });

      return { success: true };
    } catch (switchError) {
      if (
        switchError.code === 4902 ||
        switchError.message?.includes('Unrecognized chain ID')
      ) {
        try {
          await provider.request({
            method: 'wallet_addEthereumChain',
            params: [
              {
                chainId: HARDHAT_NETWORK_CONFIG.chainIdHex,
                chainName: HARDHAT_NETWORK_CONFIG.chainName,
                rpcUrls: HARDHAT_NETWORK_CONFIG.rpcUrls,
                nativeCurrency: HARDHAT_NETWORK_CONFIG.nativeCurrency,
              },
            ],
          });

          return { success: true };
        } catch (addError) {
          const errMsg = parseEthersError(addError);
          setError(errMsg);
          return { success: false, error: errMsg };
        }
      }

      const errMsg = parseEthersError(switchError);
      setError(errMsg);

      return { success: false, error: errMsg };
    }
  };

  const getSigner = async () => {
    const provider = getEthereumProvider();

    if (!provider) {
      throw new Error('Rabby Wallet is not available.');
    }

    const browserProvider = new ethers.BrowserProvider(provider);
    return await browserProvider.getSigner();
  };

  const getProvider = () => {
    const provider = getEthereumProvider();

    if (!provider) {
      throw new Error('Rabby Wallet is not available.');
    }

    return new ethers.BrowserProvider(provider);
  };

  useEffect(() => {
    const provider = getEthereumProvider();

    if (!provider) return;

    let mounted = true;

    const checkExistingConnection = async () => {
      try {
        const hexChainId = await provider.request({
          method: 'eth_chainId',
        });

        const currentChainId = parseInt(hexChainId, 16);

        if (!mounted) return;

        setChainId(currentChainId);

        const previouslyConnected =
          localStorage.getItem('tracechain_wallet_connected') === 'true';

        if (previouslyConnected) {
          const accounts = await provider.request({
            method: 'eth_accounts',
          });

          if (mounted && accounts.length > 0) {
            const activeAccount = ethers.getAddress(accounts[0]);

            setAccount(activeAccount);
            await updateAccountState(activeAccount, currentChainId);
          }
        }
      } catch (err) {
        console.warn('Rabby connection check failed:', err);
      }
    };

    checkExistingConnection();

    const handleAccountsChanged = (accounts) => {
      if (!accounts || accounts.length === 0) {
        disconnectWallet();
        return;
      }

      const newAccount = ethers.getAddress(accounts[0]);

      setAccount(newAccount);

      provider.request({ method: 'eth_chainId' }).then((hex) => {
        const id = parseInt(hex, 16);
        setChainId(id);
        updateAccountState(newAccount, id);
      }).catch(console.error);
    };

    const handleChainChanged = (newChainHex) => {
      const newChainId = parseInt(newChainHex, 16);

      setChainId(newChainId);

      if (account) {
        updateAccountState(account, newChainId);
      }
    };

    provider.on('accountsChanged', handleAccountsChanged);
    provider.on('chainChanged', handleChainChanged);

    return () => {
      mounted = false;

      if (provider.removeListener) {
        provider.removeListener('accountsChanged', handleAccountsChanged);
        provider.removeListener('chainChanged', handleChainChanged);
      }
    };
  }, [getEthereumProvider, updateAccountState]);

  return (
    <WalletContext.Provider
      value={{
        account,
        chainId,
        isMetaMaskInstalled: providerAvailable,
        isRabbyInstalled: providerAvailable,
        walletName: 'Rabby',
        isConnected: Boolean(account),
        isCorrectNetwork,
        networkName: getNetworkName(chainId),
        balance,
        isConnecting,
        error,
        onChainRole,
        isAdmin,
        connectWallet,
        disconnectWallet,
        switchToHardhatNetwork,
        getSigner,
        getProvider,
        refreshWalletState: () =>
          updateAccountState(account, chainId),
      }}
    >
      {children}
    </WalletContext.Provider>
  );
};

export const useWallet = () => {
  const context = useContext(WalletContext);

  if (!context) {
    throw new Error('useWallet must be used within a WalletProvider');
  }

  return context;
};
