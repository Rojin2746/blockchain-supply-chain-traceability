import contractAbiJson from './SupplyChainABI.json';

export const HARDHAT_NETWORK_CONFIG = {
  chainId: 31337,
  chainIdHex: '0x7a69',
  chainName: 'Hardhat Local',
  rpcUrls: ['http://127.0.0.1:8545'],
  nativeCurrency: {
    name: 'ETH',
    symbol: 'ETH',
    decimals: 18,
  },
};

export const CONTRACT_ADDRESS =
  import.meta.env.VITE_CONTRACT_ADDRESS || '0x5FbDB2315678afecb367f032d93F642f64180aa3';

export const CONTRACT_ABI = contractAbiJson;

export const ROLE_ENUM = {
  NONE: 0,
  ADMIN: 1,
  MANUFACTURER: 2,
  SUPPLIER: 3,
  DISTRIBUTOR: 4,
  RETAILER: 5,
  CUSTOMER: 6,
};

export const ROLE_NAMES = [
  'None',
  'Admin',
  'Manufacturer',
  'Supplier',
  'Distributor',
  'Retailer',
  'Customer',
];

export const PRODUCT_STATUS_ENUM = {
  REGISTERED: 0,
  IN_TRANSIT: 1,
  RECEIVED: 2,
  AVAILABLE_FOR_SALE: 3,
  SOLD: 4,
};

export const PRODUCT_STATUS_NAMES = [
  'Registered',
  'InTransit',
  'Received',
  'AvailableForSale',
  'Sold',
];

// Reference public addresses for the standard Hardhat test accounts (NO private keys)
export const DEMO_ROLE_ADDRESSES = {
  ADMIN: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
  MANUFACTURER: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
  SUPPLIER: '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC',
  DISTRIBUTOR: '0x90F79bf6EB2c4f870365E785982E1f101E93b906',
  RETAILER: '0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65',
  CUSTOMER: '0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc',
};
