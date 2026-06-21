import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-ethers";

const LOCAL_RPC_URL = process.env.RPC_URL ?? "http://127.0.0.1:8545";
const HARDHAT_MNEMONIC = process.env.HARDHAT_MNEMONIC;

if (!HARDHAT_MNEMONIC) {
  throw new Error("Missing required environment variable: HARDHAT_MNEMONIC");
}

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  defaultNetwork: "hardhat",
  networks: {
    hardhat: {
      chainId: 31337,
      accounts: {
        mnemonic: HARDHAT_MNEMONIC,
        count: 20,
        accountsBalance: "10000000000000000000000",
      },
    },
    localhost: {
      url: LOCAL_RPC_URL,
      chainId: 31337,
    },
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },
};

export default config;
