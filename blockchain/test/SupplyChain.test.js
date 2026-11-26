const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("SupplyChain Smart Contract", function () {
  let SupplyChain;
  let supplyChain;
  let admin, manufacturer, supplier, distributor, retailer, customer, unauthorized;

  beforeEach(async function () {
    [admin, manufacturer, supplier, distributor, retailer, customer, unauthorized] = await ethers.getSigners();

    SupplyChain = await ethers.getContractFactory("SupplyChain");
    supplyChain = await SupplyChain.deploy();
    await supplyChain.waitForDeployment();

    // Assign roles
    // 0: None, 1: Admin, 2: Manufacturer, 3: Supplier, 4: Distributor, 5: Retailer, 6: Customer
    await supplyChain.assignRole(manufacturer.address, 2);
    await supplyChain.assignRole(supplier.address, 3);
    await supplyChain.assignRole(distributor.address, 4);
    await supplyChain.assignRole(retailer.address, 5);
    await supplyChain.assignRole(customer.address, 6);
  });

  describe("Role Management", function () {
    it("Should correctly assign Admin role to deployer", async function () {
      expect(await supplyChain.admin()).to.equal(admin.address);
      expect(await supplyChain.userRoles(admin.address)).to.equal(1);
    });

    it("Should correctly assign Manufacturer role", async function () {
      expect(await supplyChain.userRoles(manufacturer.address)).to.equal(2);
    });

    it("Should prevent non-admin from assigning roles", async function () {
      await expect(
        supplyChain.connect(unauthorized).assignRole(unauthorized.address, 2)
      ).to.be.revertedWith("SupplyChain: Only admin can perform this action");
    });
  });

  describe("Product Registration", function () {
    const productId = "PRD-TEST-001";
    const productName = "Organic Coffee";
    const category = "Beverages";
    const batchNumber = "BATCH-2026-X";
    const mfgDate = Math.floor(Date.now() / 1000);
    const expDate = mfgDate + 365 * 24 * 3600;
    const metadataHash = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
    const location = "Valle del Cauca, Colombia";

    it("Should allow authorized manufacturer to register product", async function () {
      const tx = await supplyChain.connect(manufacturer).registerProduct(
        productId,
        productName,
        category,
        batchNumber,
        mfgDate,
        expDate,
        metadataHash,
        location
      );

      await expect(tx)
        .to.emit(supplyChain, "ProductRegistered")
        .withArgs(productId, productName, manufacturer.address, metadataHash, await ethers.provider.getBlock("latest").then(b => b.timestamp));

      const product = await supplyChain.getProduct(productId);
      expect(product.id).to.equal(productId);
      expect(product.name).to.equal(productName);
      expect(product.manufacturer).to.equal(manufacturer.address);
      expect(product.currentOwner).to.equal(manufacturer.address);
      expect(product.metadataHash).to.equal(metadataHash);
      expect(await supplyChain.getProductCount()).to.equal(1);
    });

    it("Should reject duplicate product registration", async function () {
      await supplyChain.connect(manufacturer).registerProduct(
        productId,
        productName,
        category,
        batchNumber,
        mfgDate,
        expDate,
        metadataHash,
        location
      );

      await expect(
        supplyChain.connect(manufacturer).registerProduct(
          productId,
          productName,
          category,
          batchNumber,
          mfgDate,
          expDate,
          metadataHash,
          location
        )
      ).to.be.revertedWith("SupplyChain: Product ID already registered");
    });

    it("Should reject registration by unauthorized account", async function () {
      await expect(
        supplyChain.connect(unauthorized).registerProduct(
          productId,
          productName,
          category,
          batchNumber,
          mfgDate,
          expDate,
          metadataHash,
          location
        )
      ).to.be.revertedWith("SupplyChain: Only authorized manufacturer or admin can register products");
    });
  });

  describe("Ownership Transfer and Tracking", function () {
    const productId = "PRD-TEST-002";
    const mfgDate = Math.floor(Date.now() / 1000);
    const expDate = mfgDate + 365 * 24 * 3600;
    const metadataHash = "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08";

    beforeEach(async function () {
      await supplyChain.connect(manufacturer).registerProduct(
        productId,
        "Premium Honey",
        "Food",
        "HONEY-2026-01",
        mfgDate,
        expDate,
        metadataHash,
        "Bee Farm, New Zealand"
      );
    });

    it("Should transfer ownership from Manufacturer to Supplier", async function () {
      const tx = await supplyChain.connect(manufacturer).transferProduct(
        productId,
        supplier.address,
        "Supplier",
        "Auckland Central Depot",
        "Dispatched batch to central processing"
      );

      await expect(tx)
        .to.emit(supplyChain, "OwnershipTransferred")
        .withArgs(
          productId,
          manufacturer.address,
          supplier.address,
          "Supplier",
          "Auckland Central Depot",
          await ethers.provider.getBlock("latest").then(b => b.timestamp)
        );

      const product = await supplyChain.getProduct(productId);
      expect(product.currentOwner).to.equal(supplier.address);

      const history = await supplyChain.getProductHistory(productId);
      expect(history.length).to.equal(2);
      expect(history[0].owner).to.equal(manufacturer.address);
      expect(history[1].owner).to.equal(supplier.address);
    });

    it("Should prevent unauthorized transfer by non-owner", async function () {
      await expect(
        supplyChain.connect(unauthorized).transferProduct(
          productId,
          supplier.address,
          "Supplier",
          "Warehouse",
          "Unauthorized attempt"
        )
      ).to.be.revertedWith("SupplyChain: Only current owner or admin can transfer product");
    });

    it("Should reject transfer to zero address", async function () {
      await expect(
        supplyChain.connect(manufacturer).transferProduct(
          productId,
          ethers.ZeroAddress,
          "Supplier",
          "Warehouse",
          "Burn attempt"
        )
      ).to.be.revertedWith("SupplyChain: Transfer to zero address rejected");
    });

    it("Should complete multi-hop journey: Manufacturer -> Supplier -> Distributor -> Retailer", async function () {
      // 1. To Supplier
      await supplyChain.connect(manufacturer).transferProduct(
        productId,
        supplier.address,
        "Supplier",
        "Supplier Logistics Hub",
        "Received by supplier"
      );

      // 2. To Distributor
      await supplyChain.connect(supplier).transferProduct(
        productId,
        distributor.address,
        "Distributor",
        "Regional Distribution Center",
        "Dispatched to distributor"
      );

      // 3. To Retailer
      await supplyChain.connect(distributor).transferProduct(
        productId,
        retailer.address,
        "Retailer",
        "Organic Retail Store NYC",
        "Stocked on shelves"
      );

      const product = await supplyChain.getProduct(productId);
      expect(product.currentOwner).to.equal(retailer.address);

      const history = await supplyChain.getProductHistory(productId);
      expect(history.length).to.equal(4);
      expect(history[0].role).to.equal("Manufacturer");
      expect(history[1].role).to.equal("Supplier");
      expect(history[2].role).to.equal("Distributor");
      expect(history[3].role).to.equal("Retailer");
    });
  });

  describe("Product Verification", function () {
    const productId = "PRD-TEST-003";
    const correctHash = "5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8";
    const tamperedHash = "bad0000000000000000000000000000000000000000000000000000000000000";

    beforeEach(async function () {
      await supplyChain.connect(manufacturer).registerProduct(
        productId,
        "Natural Green Tea",
        "Beverages",
        "TEA-BATCH-99",
        Math.floor(Date.now() / 1000),
        Math.floor(Date.now() / 1000) + 180 * 24 * 3600,
        correctHash,
        "Shizuoka, Japan"
      );
    });

    it("Should return isValid=true when metadata hash matches", async function () {
      const res = await supplyChain.verifyProduct(productId, correctHash);
      expect(res.exists).to.be.true;
      expect(res.isValid).to.be.true;
      expect(res.manufacturer).to.equal(manufacturer.address);
    });

    it("Should return isValid=false when metadata hash is tampered", async function () {
      const res = await supplyChain.verifyProduct(productId, tamperedHash);
      expect(res.exists).to.be.true;
      expect(res.isValid).to.be.false;
    });

    it("Should return exists=false for unregistered product", async function () {
      const res = await supplyChain.verifyProduct("NON-EXISTENT", correctHash);
      expect(res.exists).to.be.false;
      expect(res.isValid).to.be.false;
    });
  });
});
