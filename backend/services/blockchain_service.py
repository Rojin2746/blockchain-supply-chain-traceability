"""
Blockchain Service using Web3.py
Interacts directly with the local Ethereum / Hardhat node and SupplyChain smart contract.
"""
import os
import json
import logging
from typing import Dict, Any, List, Optional, Tuple
from web3 import Web3
from dotenv import load_dotenv

logger = logging.getLogger("blockchain_service")

load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))

RPC_URL = os.getenv("BLOCKCHAIN_RPC_URL", "http://127.0.0.1:8545")
CONTRACT_DATA_PATH = os.path.join(os.path.dirname(__file__), "..", "blockchain_data", "contract_data.json")

# Standard test accounts for local Hardhat
HARDHAT_ACCOUNTS = {
    "ADMIN": {
        "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "private_key": os.getenv("HARDHAT_ADMIN_PRIVATE_KEY", "")
    },
    "MANUFACTURER": {
        "address": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
        "private_key": os.getenv("HARDHAT_MANUFACTURER_PRIVATE_KEY", "")
    },
    "SUPPLIER": {
        "address": "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
        "private_key": os.getenv("HARDHAT_SUPPLIER_PRIVATE_KEY", "")
    },
    "DISTRIBUTOR": {
        "address": "0x90F79bf6EB2c4f870365E785982E1f101E93b906",
        "private_key": os.getenv("HARDHAT_DISTRIBUTOR_PRIVATE_KEY", "")
    },
    "RETAILER": {
        "address": "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65",
        "private_key": os.getenv("HARDHAT_RETAILER_PRIVATE_KEY", "")
    },
    "CUSTOMER": {
        "address": "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc",
        "private_key": os.getenv("HARDHAT_CUSTOMER_PRIVATE_KEY", "")
    }
}

class BlockchainService:
    def __init__(self):
        self.w3 = Web3(Web3.HTTPProvider(RPC_URL, request_kwargs={'timeout': 2}))
        self.contract = None
        self.contract_address = None
        self.abi = None
        self.deployment_data = {}
        self.load_contract()

    def load_contract(self):
        try:
            if os.path.exists(CONTRACT_DATA_PATH):
                with open(CONTRACT_DATA_PATH, "r") as f:
                    self.deployment_data = json.load(f)
                    self.contract_address = Web3.to_checksum_address(self.deployment_data["address"])
                    self.abi = self.deployment_data["abi"]
                    if self.w3.is_connected():
                        self.contract = self.w3.eth.contract(address=self.contract_address, abi=self.abi)
                        logger.info(f"Loaded SupplyChain contract at {self.contract_address}")
            else:
                logger.warning(f"Contract data file not found at {CONTRACT_DATA_PATH}. Compile and deploy first.")
        except Exception as e:
            logger.error(f"Error loading contract: {e}")

    def is_connected(self) -> bool:
        return self.w3.is_connected()

    def get_status(self) -> Dict[str, Any]:
        connected = self.w3.is_connected()
        status = {
            "connected": connected,
            "rpc_url": RPC_URL,
            "contract_address": self.contract_address,
            "chain_id": None,
            "latest_block": None
        }
        if connected:
            try:
                status["chain_id"] = self.w3.eth.chain_id
                status["latest_block"] = self.w3.eth.block_number
            except Exception as e:
                status["error"] = str(e)
        return status

    def _get_signing_key(self, role: str, custom_key: Optional[str] = None) -> Tuple[str, str]:
        if custom_key:
            acct = self.w3.eth.account.from_key(custom_key)
            return acct.address, custom_key

        role_upper = role.upper()
        if role_upper in HARDHAT_ACCOUNTS:
            return HARDHAT_ACCOUNTS[role_upper]["address"], HARDHAT_ACCOUNTS[role_upper]["private_key"]

        # Default to admin
        return HARDHAT_ACCOUNTS["ADMIN"]["address"], HARDHAT_ACCOUNTS["ADMIN"]["private_key"]

    def fund_account_if_needed(self, target_address: str, amount_eth: float = 1.0):
        try:
            target_addr = Web3.to_checksum_address(target_address)
            balance = self.w3.eth.get_balance(target_addr)
            if balance < Web3.to_wei(0.1, "ether"):
                admin_addr = HARDHAT_ACCOUNTS["ADMIN"]["address"]
                admin_key = HARDHAT_ACCOUNTS["ADMIN"]["private_key"]
                nonce = self.w3.eth.get_transaction_count(admin_addr)
                tx = {
                    'to': target_addr,
                    'value': Web3.to_wei(amount_eth, "ether"),
                    'gas': 21000,
                    'gasPrice': self.w3.eth.gas_price,
                    'nonce': nonce,
                    'chainId': self.w3.eth.chain_id
                }
                signed_tx = self.w3.eth.account.sign_transaction(tx, admin_key)
                tx_hash = self.w3.eth.send_raw_transaction(signed_tx.raw_transaction)
                self.w3.eth.wait_for_transaction_receipt(tx_hash)
                logger.info(f"Funded {target_addr} with {amount_eth} ETH: {tx_hash.hex()}")
        except Exception as e:
            logger.warning(f"Could not fund account {target_address}: {e}")

    def register_product(
        self,
        product_id: str,
        name: str,
        category: str,
        batch_number: str,
        mfg_date_ts: int,
        exp_date_ts: int,
        metadata_hash: str,
        location: str,
        caller_role: str = "MANUFACTURER",
        caller_key: Optional[str] = None
    ) -> Dict[str, Any]:
        if not self.contract:
            self.load_contract()
        if not self.contract:
            raise RuntimeError("Blockchain contract is not loaded or local network is offline.")

        sender_address, private_key = self._get_signing_key(caller_role, caller_key)
        sender_checksum = Web3.to_checksum_address(sender_address)
        onchain_product = self.contract.functions.getProduct(product_id).call()
        onchain_owner = Web3.to_checksum_address(onchain_product[5])

        print(
            f"[TRANSFER DEBUG] "
            f"role={caller_role}, "
            f"sender={sender_checksum}, "
            f"owner={onchain_owner}, "
            f"match={sender_checksum.lower() == onchain_owner.lower()}"
        )

        # Build transaction
        nonce = self.w3.eth.get_transaction_count(sender_checksum, "pending")
        func = self.contract.functions.registerProduct(
            product_id,
            name,
            category,
            batch_number,
            int(mfg_date_ts),
            int(exp_date_ts),
            metadata_hash,
            location
        )

        gas_estimate = func.estimate_gas({'from': sender_checksum})
        tx = func.build_transaction({
            'from': sender_checksum,
            'nonce': nonce,
            'gas': int(gas_estimate * 1.2),
            'gasPrice': self.w3.eth.gas_price,
            'chainId': self.w3.eth.chain_id
        })

        signed_tx = self.w3.eth.account.sign_transaction(tx, private_key)
        tx_hash = self.w3.eth.send_raw_transaction(signed_tx.raw_transaction)
        receipt = self.w3.eth.wait_for_transaction_receipt(tx_hash)

        return {
            "tx_hash": tx_hash.hex(),
            "block_number": receipt.blockNumber,
            "gas_used": receipt.gasUsed,
            "status": receipt.status,
            "sender": sender_address
        }

    def transfer_product(
        self,
        product_id: str,
        new_owner_address: str,
        new_owner_role: str,
        location: str,
        notes: str,
        caller_role: str = "MANUFACTURER",
        caller_key: Optional[str] = None
    ) -> Dict[str, Any]:
        if not self.contract:
            self.load_contract()
        if not self.contract:
            raise RuntimeError("Blockchain contract is not loaded.")

        sender_address, private_key = self._get_signing_key(caller_role, caller_key)
        sender_checksum = Web3.to_checksum_address(sender_address)
        new_owner_checksum = Web3.to_checksum_address(new_owner_address)

        nonce = self.w3.eth.get_transaction_count(sender_checksum, "pending")
        func = self.contract.functions.transferProduct(
            product_id,
            new_owner_checksum,
            new_owner_role,
            location,
            notes
        )

        gas_estimate = func.estimate_gas({'from': sender_checksum})
        tx = func.build_transaction({
            'from': sender_checksum,
            'nonce': nonce,
            'gas': int(gas_estimate * 1.2),
            'gasPrice': self.w3.eth.gas_price,
            'chainId': self.w3.eth.chain_id
        })

        signed_tx = self.w3.eth.account.sign_transaction(tx, private_key)
        tx_hash = self.w3.eth.send_raw_transaction(signed_tx.raw_transaction)
        receipt = self.w3.eth.wait_for_transaction_receipt(tx_hash)

        return {
            "tx_hash": tx_hash.hex(),
            "block_number": receipt.blockNumber,
            "gas_used": receipt.gasUsed,
            "status": receipt.status,
            "sender": sender_address,
            "new_owner": new_owner_address
        }

    def update_product_status(
        self,
        product_id: str,
        new_status: str,
        caller_role: str = "MANUFACTURER",
        caller_key: Optional[str] = None
    ) -> Dict[str, Any]:
        if not self.contract:
            self.load_contract()
        if not self.contract:
            raise RuntimeError("Blockchain contract is not loaded.")

        status_mapping = {
            "Registered": 0,
            "InTransit": 1,
            "Received": 2,
            "AvailableForSale": 3,
            "Sold": 4
        }
        status_enum = status_mapping.get(new_status, 1)

        sender_address, private_key = self._get_signing_key(caller_role, caller_key)
        sender_checksum = Web3.to_checksum_address(sender_address)

        nonce = self.w3.eth.get_transaction_count(sender_checksum, "pending")
        func = self.contract.functions.updateProductStatus(
            product_id,
            status_enum
        )

        gas_estimate = func.estimate_gas({'from': sender_checksum})
        tx = func.build_transaction({
            'from': sender_checksum,
            'nonce': nonce,
            'gas': int(gas_estimate * 1.2),
            'gasPrice': self.w3.eth.gas_price,
            'chainId': self.w3.eth.chain_id
        })

        signed_tx = self.w3.eth.account.sign_transaction(tx, private_key)
        tx_hash = self.w3.eth.send_raw_transaction(signed_tx.raw_transaction)
        receipt = self.w3.eth.wait_for_transaction_receipt(tx_hash)

        return {
            "tx_hash": tx_hash.hex(),
            "block_number": receipt.blockNumber,
            "gas_used": receipt.gasUsed,
            "status": receipt.status,
            "sender": sender_address,
            "new_status": new_status
        }

    def get_product(self, product_id: str) -> Optional[Dict[str, Any]]:
        if not self.contract:
            self.load_contract()
        if not self.contract:
            return None

        try:
            res = self.contract.functions.getProduct(product_id).call()
            # struct fields: id, name, category, batchNumber, manufacturer, currentOwner, mfgDate, expDate, metadataHash, status, regTime
            statuses = ["Registered", "InTransit", "Received", "AvailableForSale", "Sold"]
            return {
                "product_id": res[0],
                "product_name": res[1],
                "category": res[2],
                "batch_number": res[3],
                "manufacturer": res[4],
                "current_owner": res[5],
                "manufacturing_date": res[6],
                "expiry_date": res[7],
                "metadata_hash": res[8],
                "status": statuses[res[9]] if res[9] < len(statuses) else "Unknown",
                "registration_time": res[10]
            }
        except Exception as e:
            logger.warning(f"Error reading product {product_id} from blockchain: {e}")
            return None

    def verify_transfer_transaction(
        self,
        tx_hash: str,
        expected_product_id: str,
        expected_sender: str,
        expected_new_owner: str,
        expected_role: str,
        expected_location: str,
        expected_notes: str,
        expected_previous_owner: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Verify a MetaMask-signed ownership transfer using the
        actual blockchain transaction, receipt, calldata and event.
        """

        if not self.contract:
            self.load_contract()

        if not self.contract:
            raise ValueError("SupplyChain contract is unavailable.")

        try:
            # 1. Retrieve the actual transaction and receipt.
            tx = self.w3.eth.get_transaction(tx_hash)
            receipt = self.w3.eth.get_transaction_receipt(tx_hash)

            # 2. Confirm the transaction succeeded.
            if receipt["status"] != 1:
                raise ValueError("Blockchain transaction failed.")

            # 3. Confirm the transaction targeted our contract.
            if not tx.get("to"):
                raise ValueError("Transaction has no contract destination.")

            actual_contract = Web3.to_checksum_address(tx["to"])
            configured_contract = Web3.to_checksum_address(
                self.contract_address
            )

            if actual_contract != configured_contract:
                raise ValueError("Transaction targets an unexpected contract.")

            # 4. Confirm the authenticated sender.
            actual_sender = Web3.to_checksum_address(tx["from"])
            expected_sender = Web3.to_checksum_address(expected_sender)

            if actual_sender != expected_sender:
                raise ValueError("Transaction sender does not match the authenticated wallet.")

            # 5. Decode the actual contract function and parameters.
            function, params = self.contract.decode_function_input(
                tx["input"]
            )

            if function.fn_name != "transferProduct":
                raise ValueError("Transaction is not a transferProduct call.")

            def get_param(name):
                for key, value in params.items():
                    if key.lower() == name.lower():
                        return value
                raise ValueError(f"Missing transaction parameter: {name}")

            actual_product_id = str(get_param("productId"))
            actual_new_owner = Web3.to_checksum_address(
                get_param("newOwner")
            )
            actual_role = str(get_param("newOwnerRole"))
            actual_location = str(get_param("location"))
            actual_notes = str(get_param("notes"))

            # 6. Compare the actual transaction input with the request.
            if actual_product_id != expected_product_id:
                raise ValueError("Transaction product ID does not match.")

            if actual_new_owner != Web3.to_checksum_address(expected_new_owner):
                raise ValueError("Transaction recipient wallet does not match.")

            if actual_role != expected_role:
                raise ValueError("Transaction recipient role does not match.")

            if actual_location != expected_location:
                raise ValueError("Transaction location does not match.")

            if actual_notes != expected_notes:
                raise ValueError("Transaction notes do not match.")



            # 7. Decode OwnershipTransferred events from the receipt.
            event_signature = (
                "OwnershipTransferred(string,address,address,string,string,uint256)"
            )

            topic0 = Web3.keccak(text=event_signature).hex().lower().removeprefix("0x")
            expected_product_topic = (
                Web3.keccak(text=expected_product_id)
                .hex()
                .lower()
                .removeprefix("0x")
            )

            event = self.contract.events.OwnershipTransferred()
            matching_event = None

            contract_address = Web3.to_checksum_address(
                self.contract.address
            )

            for raw_log in receipt["logs"]:
                if Web3.to_checksum_address(raw_log["address"]) != contract_address:
                    continue

                if not raw_log["topics"] or len(raw_log["topics"]) < 4:
                    continue

                log_topic0 = (
                    raw_log["topics"][0].hex().lower().removeprefix("0x")
                )

                if log_topic0 != topic0:
                    continue

                # The indexed productId is stored as a hash in topic 1.
                actual_product_topic = (
                    raw_log["topics"][1].hex().lower().removeprefix("0x")
                )

                if actual_product_topic != expected_product_topic:
                    continue

                try:
                    decoded = event.process_log(raw_log)
                    matching_event = decoded["args"]
                    break
                except Exception as decode_error:
                    logger.warning(
                        "Could not decode OwnershipTransferred event: %s",
                        decode_error
                    )

            if matching_event is None:
                raise ValueError(
                    "OwnershipTransferred event was not found in the receipt."
                )

                raise ValueError(
                    "OwnershipTransferred event was not found in the receipt."
                )

                expected_previous_owner = Web3.to_checksum_address(
                    expected_previous_owner
                )

                if event_sender != expected_previous_owner:
                    raise ValueError("Previous owner does not match.")
            # 8. Confirm the current on-chain owner.
            chain_product = self.get_product(expected_product_id)

            if not chain_product:
                raise ValueError("Could not retrieve product from blockchain.")

            current_chain_owner = Web3.to_checksum_address(
                chain_product["current_owner"]
            )

            if current_chain_owner != Web3.to_checksum_address(expected_new_owner):
                raise ValueError("On-chain product owner does not match recipient.")

            # 9. Return verified blockchain information.
            return {
                "verified": True,
                "tx_hash": tx_hash,
                "block_number": receipt["blockNumber"],
                "gas_used": receipt["gasUsed"],
                "status": receipt["status"],
                "sender": actual_sender,
                "new_owner": actual_new_owner,
                "product_id": actual_product_id
            }

        except Exception as e:
            logger.warning(
                "Transfer transaction verification failed for %s: %s",
                tx_hash,
                str(e)
            )
            raise

    def verify_product(self, product_id: str, client_metadata_hash: str) -> Dict[str, Any]:
        if not self.contract:
            self.load_contract()
        if not self.contract:
            return {"exists": False, "is_valid": False, "error": "Smart contract unavailable"}

        try:
            res = self.contract.functions.verifyProduct(product_id, client_metadata_hash).call()
            statuses = ["Registered", "InTransit", "Received", "AvailableForSale", "Sold"]
            return {
                "exists": res[0],
                "is_valid": res[1],
                "manufacturer": res[2],
                "current_owner": res[3],
                "status": statuses[res[4]] if res[4] < len(statuses) else "Unknown",
                "history_count": res[5]
            }
        except Exception as e:
            logger.error(f"Error calling verifyProduct on chain: {e}")
            return {"exists": False, "is_valid": False, "error": str(e)}


    def get_product_history(self, product_id: str) -> List[Dict[str, Any]]:
        if not self.contract:
            self.load_contract()
        if not self.contract:
            return []

        try:
            history_records = self.contract.functions.getProductHistory(product_id).call()

            # Retrieve genuine transaction hashes from OwnershipTransferred events.
            event_signature = (
                "OwnershipTransferred(string,address,address,string,string,uint256)"
            )

            topic0 = Web3.keccak(text=event_signature)
            topic1 = Web3.keccak(text=product_id)

            raw_logs = self.w3.eth.get_logs({
                "fromBlock": 0,
                "toBlock": "latest",
                "address": self.contract.address,
                "topics": [topic0, topic1]
            })

            event = self.contract.events.OwnershipTransferred()

            # Match transaction hashes to owner, timestamp and location.
            tx_hash_map = {}

            for raw_log in raw_logs:
                decoded = event.process_log(raw_log)
                args = decoded["args"]

                key = (
                    args["newOwner"].lower(),
                    int(args["timestamp"]),
                    args["location"]
                )

                tx_hash_map[key] = decoded["transactionHash"].hex()

            # Format the on-chain ownership history.
            formatted = []

            for r in history_records:
                key = (
                    r[0].lower(),
                    int(r[2]),
                    r[3]
                )

                formatted.append({
                    "owner": r[0],
                    "role": r[1],
                    "timestamp": r[2],
                    "location": r[3],
                    "notes": r[4],
                    "tx_hash": tx_hash_map.get(key)
                })

            return formatted

        except Exception as e:
            logger.warning(
                f"Could not read product history from chain for {product_id}: {e}"
            )
            return []


blockchain_service = BlockchainService()
