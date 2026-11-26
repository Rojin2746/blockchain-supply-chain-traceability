// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title SupplyChain
 * @dev Decentralized Supply Chain Traceability and Product Authentication Contract
 */
contract SupplyChain {
    enum Role { None, Admin, Manufacturer, Supplier, Distributor, Retailer, Customer }
    enum ProductStatus { Registered, InTransit, Received, AvailableForSale, Sold }

    struct OwnershipRecord {
        address owner;
        string role;
        uint256 timestamp;
        string location;
        string notes;
    }

    struct Product {
        string productId;
        string productName;
        string category;
        string batchNumber;
        address manufacturer;
        address currentOwner;
        uint256 manufacturingDate;
        uint256 expiryDate;
        string metadataHash; // SHA-256 hash of canonical product metadata
        ProductStatus status;
        bool exists;
        uint256 registrationTime;
    }

    address public admin;

    // Mapping from productId to Product details
    mapping(string => Product) private products;

    // Mapping from productId to chronological ownership records
    mapping(string => OwnershipRecord[]) private productHistory;

    // Role assignments
    mapping(address => Role) public userRoles;

    // All registered product IDs
    string[] private allProductIds;

    // Events
    event ProductRegistered(
        string indexed productId,
        string productName,
        address indexed manufacturer,
        string metadataHash,
        uint256 timestamp
    );

    event OwnershipTransferred(
        string indexed productId,
        address indexed previousOwner,
        address indexed newOwner,
        string newOwnerRole,
        string location,
        uint256 timestamp
    );

    event ProductStatusUpdated(
        string indexed productId,
        ProductStatus status,
        address indexed updatedBy,
        uint256 timestamp
    );

    event RoleAssigned(
        address indexed user,
        Role role
    );

    modifier onlyAdmin() {
        require(msg.sender == admin, "SupplyChain: Only admin can perform this action");
        _;
    }

    modifier onlyAuthorizedManufacturer() {
        require(
            msg.sender == admin || userRoles[msg.sender] == Role.Manufacturer,
            "SupplyChain: Only authorized manufacturer or admin can register products"
        );
        _;
    }

    modifier productMustExist(string calldata productId) {
        require(products[productId].exists, "SupplyChain: Product does not exist");
        _;
    }

    constructor() {
        admin = msg.sender;
        userRoles[msg.sender] = Role.Admin;
        emit RoleAssigned(msg.sender, Role.Admin);
    }

    /**
     * @dev Assign role to a participant address
     */
    function assignRole(address user, Role role) external onlyAdmin {
        require(user != address(0), "SupplyChain: Zero address not allowed");
        userRoles[user] = role;
        emit RoleAssigned(user, role);
    }

    /**
     * @dev Batch assign roles
     */
    function batchAssignRoles(address[] calldata users, Role[] calldata roles) external onlyAdmin {
        require(users.length == roles.length, "SupplyChain: Array length mismatch");
        for (uint256 i = 0; i < users.length; i++) {
            require(users[i] != address(0), "SupplyChain: Zero address not allowed");
            userRoles[users[i]] = roles[i];
            emit RoleAssigned(users[i], roles[i]);
        }
    }

    /**
     * @dev Register a new product on the blockchain
     */
    function registerProduct(
        string calldata productId,
        string calldata productName,
        string calldata category,
        string calldata batchNumber,
        uint256 manufacturingDate,
        uint256 expiryDate,
        string calldata metadataHash,
        string calldata location
    ) external onlyAuthorizedManufacturer {
        require(bytes(productId).length > 0, "SupplyChain: Product ID cannot be empty");
        require(!products[productId].exists, "SupplyChain: Product ID already registered");
        require(bytes(metadataHash).length > 0, "SupplyChain: Metadata hash cannot be empty");

        Product storage p = products[productId];
        p.productId = productId;
        p.productName = productName;
        p.category = category;
        p.batchNumber = batchNumber;
        p.manufacturer = msg.sender;
        p.currentOwner = msg.sender;
        p.manufacturingDate = manufacturingDate;
        p.expiryDate = expiryDate;
        p.metadataHash = metadataHash;
        p.status = ProductStatus.Registered;
        p.exists = true;
        p.registrationTime = block.timestamp;

        allProductIds.push(productId);

        // Record initial ownership in immutable history
        productHistory[productId].push(OwnershipRecord({
            owner: msg.sender,
            role: "Manufacturer",
            timestamp: block.timestamp,
            location: location,
            notes: "Initial product registration by manufacturer"
        }));

        emit ProductRegistered(
            productId,
            productName,
            msg.sender,
            metadataHash,
            block.timestamp
        );

        emit OwnershipTransferred(
            productId,
            address(0),
            msg.sender,
            "Manufacturer",
            location,
            block.timestamp
        );
    }

    /**
     * @dev Transfer product ownership to another participant
     */
    function transferProduct(
        string calldata productId,
        address newOwner,
        string calldata newOwnerRole,
        string calldata location,
        string calldata notes
    ) external productMustExist(productId) {
        Product storage p = products[productId];
        require(
            msg.sender == p.currentOwner || msg.sender == admin,
            "SupplyChain: Only current owner or admin can transfer product"
        );
        require(newOwner != address(0), "SupplyChain: Transfer to zero address rejected");
        require(newOwner != p.currentOwner, "SupplyChain: Cannot transfer to current owner");

        address previousOwner = p.currentOwner;
        p.currentOwner = newOwner;
        p.status = ProductStatus.InTransit;

        // Append to immutable history
        productHistory[productId].push(OwnershipRecord({
            owner: newOwner,
            role: newOwnerRole,
            timestamp: block.timestamp,
            location: location,
            notes: notes
        }));

        emit OwnershipTransferred(
            productId,
            previousOwner,
            newOwner,
            newOwnerRole,
            location,
            block.timestamp
        );

        emit ProductStatusUpdated(productId, ProductStatus.InTransit, msg.sender, block.timestamp);
    }

    /**
     * @dev Update product status (e.g., InTransit, Received, AvailableForSale, Sold)
     */
    function updateProductStatus(
        string calldata productId,
        ProductStatus newStatus
    ) external productMustExist(productId) {
        Product storage p = products[productId];
        require(
            msg.sender == p.currentOwner || msg.sender == admin,
            "SupplyChain: Only current owner or admin can update status"
        );

        p.status = newStatus;
        emit ProductStatusUpdated(productId, newStatus, msg.sender, block.timestamp);
    }

    /**
     * @dev Retrieve complete product details
     */
    function getProduct(string calldata productId)
        external
        view
        productMustExist(productId)
        returns (
            string memory id,
            string memory name,
            string memory category,
            string memory batchNumber,
            address manufacturer,
            address currentOwner,
            uint256 manufacturingDate,
            uint256 expiryDate,
            string memory metadataHash,
            ProductStatus status,
            uint256 registrationTime
        )
    {
        Product storage p = products[productId];
        return (
            p.productId,
            p.productName,
            p.category,
            p.batchNumber,
            p.manufacturer,
            p.currentOwner,
            p.manufacturingDate,
            p.expiryDate,
            p.metadataHash,
            p.status,
            p.registrationTime
        );
    }

    /**
     * @dev Verify product existence and metadata integrity
     */
    function verifyProduct(string calldata productId, string calldata clientMetadataHash)
        external
        view
        returns (
            bool exists,
            bool isValid,
            address manufacturer,
            address currentOwner,
            ProductStatus status,
            uint256 historyCount
        )
    {
        Product storage p = products[productId];
        if (!p.exists) {
            return (false, false, address(0), address(0), ProductStatus.Registered, 0);
        }

        bool matchHash = (keccak256(bytes(p.metadataHash)) == keccak256(bytes(clientMetadataHash)));
        return (
            true,
            matchHash,
            p.manufacturer,
            p.currentOwner,
            p.status,
            productHistory[productId].length
        );
    }

    /**
     * @dev Retrieve complete ownership history of a product
     */
    function getProductHistory(string calldata productId)
        external
        view
        productMustExist(productId)
        returns (OwnershipRecord[] memory)
    {
        return productHistory[productId];
    }

    /**
     * @dev Retrieve all registered product IDs
     */
    function getAllProductIds() external view returns (string[] memory) {
        return allProductIds;
    }

    /**
     * @dev Retrieve total number of registered products
     */
    function getProductCount() external view returns (uint256) {
        return allProductIds.length;
    }
}
