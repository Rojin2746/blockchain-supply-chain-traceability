const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("Starting deployment of SupplyChain contract...");

  const [deployer, manufacturer, supplier, distributor, retailer, customer] = await hre.ethers.getSigners();
  console.log("Deployer address:", deployer.address);
  console.log("Manufacturer address:", manufacturer.address);
  console.log("Supplier address:", supplier.address);
  console.log("Distributor address:", distributor.address);
  console.log("Retailer address:", retailer.address);
  console.log("Customer address:", customer.address);

  const SupplyChain = await hre.ethers.getContractFactory("SupplyChain");
  const supplyChain = await SupplyChain.deploy();
  await supplyChain.waitForDeployment();

  const contractAddress = await supplyChain.getAddress();
  console.log("SupplyChain contract deployed to:", contractAddress);

  // Assign roles in the contract:
  // Role enum: None(0), Admin(1), Manufacturer(2), Supplier(3), Distributor(4), Retailer(5), Customer(6)
  console.log("Assigning roles to demo addresses...");
  await (await supplyChain.assignRole(manufacturer.address, 2)).wait();
  await (await supplyChain.assignRole(supplier.address, 3)).wait();
  await (await supplyChain.assignRole(distributor.address, 4)).wait();
  await (await supplyChain.assignRole(retailer.address, 5)).wait();
  await (await supplyChain.assignRole(customer.address, 6)).wait();
  console.log("Roles assigned successfully.");

  // Get contract artifact for ABI
  const artifact = await hre.artifacts.readArtifact("SupplyChain");

  const deploymentData = {
    address: contractAddress,
    network: hre.network.name,
    chainId: hre.network.config.chainId || 31337,
    deployedAt: new Date().toISOString(),
    deployer: deployer.address,
    accounts: {
      admin: deployer.address,
      manufacturer: manufacturer.address,
      supplier: supplier.address,
      distributor: distributor.address,
      retailer: retailer.address,
      customer: customer.address,
    },
    abi: artifact.abi,
  };

  // Ensure directories exist
  const deploymentsDir = path.join(__dirname, "..", "deployments");
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir, { recursive: true });
  }
  fs.writeFileSync(
    path.join(deploymentsDir, "localhost.json"),
    JSON.stringify(deploymentData, null, 2)
  );

  // Also write to backend configuration path
  const backendConfigDir = path.join(__dirname, "..", "..", "backend", "blockchain_data");
  if (!fs.existsSync(backendConfigDir)) {
    fs.mkdirSync(backendConfigDir, { recursive: true });
  }
  fs.writeFileSync(
    path.join(backendConfigDir, "contract_data.json"),
    JSON.stringify(deploymentData, null, 2)
  );

  console.log("Deployment info successfully saved to deployments and backend configuration.");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Deployment failed:", error);
    process.exit(1);
  });
