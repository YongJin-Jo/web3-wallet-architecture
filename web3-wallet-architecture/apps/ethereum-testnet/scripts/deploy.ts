import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { ethers } from "hardhat";

const LOCAL_RPC_URL = process.env.RPC_URL ?? "http://127.0.0.1:8545";

async function main() {
  const [deployer] = await ethers.getSigners();
  const [, investor] = await ethers.getSigners();
  const erc20InitialSupply = ethers.parseUnits("1000000", 18);
  const securityTokenInitialSupply = ethers.parseUnits("1000000", 18);

  // 지갑 연동에서 가장 흔한 토큰 흐름을 확인할 수 있도록 ERC-20 샘플을 먼저 배포합니다.
  const ERC20 = await ethers.getContractFactory("TestERC20");
  const erc20 = await ERC20.deploy("Web3 Wallet Test Token", "WWTT", erc20InitialSupply);
  await erc20.waitForDeployment();

  // 증권 토큰 전송과 컴플라이언스 흐름을 확인하기 위해 ERC-1400 스타일 토큰을 배포합니다.
  const SecurityToken = await ethers.getContractFactory("TestERC1400SecurityToken");
  const securityToken = await SecurityToken.deploy("Web3 Wallet Security Token", "WWST");
  await securityToken.waitForDeployment();

  const erc20Address = await erc20.getAddress();
  const securityTokenAddress = await securityToken.getAddress();
  const network = await ethers.provider.getNetwork();

  // 배포 직후 전송 테스트를 할 수 있도록 샘플 투자자를 KYC 승인 처리합니다.
  await securityToken.setKycApproved(investor.address, true);
  await securityToken.issue(deployer.address, securityTokenInitialSupply, "0x");

  const deployment = {
    network: {
      name: network.name,
      chainId: Number(network.chainId),
      rpcUrl: LOCAL_RPC_URL,
    },
    deployer: deployer.address,
    sampleInvestor: investor.address,
    contracts: {
      erc20: {
        name: "Web3 Wallet Test Token",
        symbol: "WWTT",
        address: erc20Address,
        initialSupply: ethers.formatUnits(erc20InitialSupply, 18),
      },
      securityToken: {
        name: "Web3 Wallet Security Token",
        symbol: "WWST",
        address: securityTokenAddress,
        initialSupply: ethers.formatUnits(securityTokenInitialSupply, 18),
      },
    },
    updatedAt: new Date().toISOString(),
  };

  await mkdir(resolve("deployments"), { recursive: true });
  await writeFile(resolve("deployments", "localhost.json"), `${JSON.stringify(deployment, null, 2)}\n`);

  console.log("Network:", network.name);
  console.log("Chain ID:", network.chainId.toString());
  console.log("Deployer:", deployer.address);
  console.log("Sample investor:", investor.address);
  console.log("TestERC20:", erc20Address);
  console.log("ERC20 initial supply:", ethers.formatUnits(erc20InitialSupply, 18), "WWTT");
  console.log("TestERC1400SecurityToken:", securityTokenAddress);
  console.log("ERC1400 initial supply:", ethers.formatUnits(securityTokenInitialSupply, 18), "WWST");
  console.log("Deployment file:", resolve("deployments", "localhost.json"));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
