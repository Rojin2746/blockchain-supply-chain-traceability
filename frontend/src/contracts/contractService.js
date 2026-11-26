import { ethers } from 'ethers';
import {
  CONTRACT_ADDRESS,
  CONTRACT_ABI,
  ROLE_NAMES,
  PRODUCT_STATUS_NAMES,
} from './contractConfig';

/**
 * Computes deterministic canonical SHA-256 hash matching backend's canonical format.
 */
export function computeCanonicalMetadataHash(payload) {
  const canonicalDict = {
    batch_number: String(payload.batch_number || '').trim(),
    category: String(payload.category || '').trim(),
    expiry_date: String(payload.expiry_date || '').trim(),
    manufacturer_id: String(payload.manufacturer_id || '').trim(),
    manufacturing_date: String(payload.manufacturing_date || '').trim(),
    product_id: String(payload.product_id || '').trim(),
    product_name: String(payload.product_name || '').trim(),
  };

  // Sort keys alphabetically and format without whitespace around delimiters
  const sortedKeys = Object.keys(canonicalDict).sort();
  const pairs = sortedKeys.map((k) => `"${k}":${JSON.stringify(canonicalDict[k])}`);
  const canonicalJson = `{${pairs.join(',')}}`;

  const bytes = ethers.toUtf8Bytes(canonicalJson);
  const hashHex = ethers.sha256(bytes);
  // Remove '0x' prefix to match standard hex digest
  return hashHex.startsWith('0x') ? hashHex.slice(2) : hashHex;
}

/**
 * Extracts friendly error message from ethers / MetaMask error object
 */
export function parseEthersError(err) {
  if (!err) return 'Unknown error occurred.';

  // Check for MetaMask user rejection (EIP-1193 code 4001 or 'ACTION_REJECTED')
  if (err.code === 4001 || err.code === 'ACTION_REJECTED' || (err.message && err.message.includes('user rejected action'))) {
    return 'Transaction rejected by user in MetaMask.';
  }

  // Check for smart contract revert reason
  if (err.reason) {
    return err.reason;
  }

  // Look for nested error data revert reason
  if (err.data && typeof err.data === 'string' && err.data.includes('SupplyChain:')) {
    const match = err.data.match(/SupplyChain:[^"]+/);
    if (match) return match[0];
  }

  if (err.shortMessage) {
    return err.shortMessage;
  }

  if (err.info?.error?.message) {
    return err.info.error.message;
  }

  if (err.message) {
    if (err.message.includes('revert')) {
      const match = err.message.match(/reverted with reason string '([^']+)'/);
      if (match) return match[1];
      const match2 = err.message.match(/revert ([^"]+)/);
      if (match2) return match2[1];
    }
    return err.message;
  }

  return 'Smart contract transaction failed.';
}

/**
 * Creates contract instance
 */
export function getSupplyChainContract(signerOrProvider) {
  if (!signerOrProvider) {
    throw new Error('Signer or provider required to instantiate SupplyChain contract');
  }
  return new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signerOrProvider);
}

/**
 * Fetch role assigned to an address on the smart contract
 */
export async function getOnChainRole(providerOrSigner, address) {
  try {
    const contract = getSupplyChainContract(providerOrSigner);
    const roleNum = await contract.userRoles(address);
    const roleInt = Number(roleNum);
    return {
      roleInt,
      roleName: ROLE_NAMES[roleInt] || 'Unknown',
    };
  } catch (err) {
    console.error('Error fetching on-chain role:', err);
    return { roleInt: 0, roleName: 'None' };
  }
}

/**
 * Check if address is the contract admin
 */
export async function isContractAdmin(providerOrSigner, address) {
  try {
    const contract = getSupplyChainContract(providerOrSigner);
    const adminAddress = await contract.admin();
    return adminAddress.toLowerCase() === address.toLowerCase();
  } catch (err) {
    console.error('Error checking contract admin:', err);
    return false;
  }
}

/**
 * Register product directly via MetaMask signer
 */
export async function registerProductOnChain(signer, productData) {
  const contract = getSupplyChainContract(signer);

  // Parse unix timestamps in seconds
  const mfgTs = Math.floor(new Date(productData.manufacturing_date).getTime() / 1000);
  const expTs = Math.floor(new Date(productData.expiry_date).getTime() / 1000);

  // Call smart contract method; ethers will handle nonce automatically.
  const tx = await contract.registerProduct(
    productData.product_id,
    productData.product_name,
    productData.category,
    productData.batch_number,
    mfgTs,
    expTs,
    productData.metadata_hash,
    productData.manufacturing_location
  );

  return tx;
}

/**
 * Transfer product ownership directly via MetaMask signer
 */
export async function transferProductOnChain(signer, productId, newOwnerAddress, newOwnerRole, location, notes) {
  const contract = getSupplyChainContract(signer);

  const tx = await contract.transferProduct(
    productId,
    newOwnerAddress,
    newOwnerRole,
    location,
    notes || ''
  );

  return tx;
}

/**
 * Update product status directly via MetaMask signer
 */
export async function updateProductStatusOnChain(signer, productId, newStatusEnumIndex) {
  const contract = getSupplyChainContract(signer);

  const tx = await contract.updateProductStatus(
    productId,
    newStatusEnumIndex
  );

  return tx;
}

/**
 * Fetch live on-chain product record
 */
export async function getOnChainProduct(providerOrSigner, productId) {
  const contract = getSupplyChainContract(providerOrSigner);
  const res = await contract.getProduct(productId);

  return {
    productId: res[0],
    productName: res[1],
    category: res[2],
    batchNumber: res[3],
    manufacturer: res[4],
    currentOwner: res[5],
    manufacturingDate: Number(res[6]),
    expiryDate: Number(res[7]),
    metadataHash: res[8],
    status: PRODUCT_STATUS_NAMES[Number(res[9])] || 'Unknown',
    statusInt: Number(res[9]),
    registrationTime: Number(res[10]),
  };
}

/**
 * Fetch on-chain ownership history
 */
export async function getOnChainProductHistory(providerOrSigner, productId) {
  const contract = getSupplyChainContract(providerOrSigner);
  const records = await contract.getProductHistory(productId);

  return records.map((r) => ({
    owner: r.owner,
    role: r.role,
    timestamp: Number(r.timestamp),
    location: r.location,
    notes: r.notes,
  }));
}
