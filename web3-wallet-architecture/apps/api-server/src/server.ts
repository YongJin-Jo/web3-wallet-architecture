import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import {
  createPublicClient,
  createWalletClient,
  defineChain,
  formatEther,
  formatUnits,
  http,
  parseUnits,
  type Address,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";

const DEFAULT_API_PORT = 3001;
const DEFAULT_RPC_URL = "http://127.0.0.1:8545";

function getRequiredEnv(name: string) {
  const value = Bun.env[name];

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

const PORT = Number(Bun.env.PORT ?? DEFAULT_API_PORT);
const RPC_URL = Bun.env.RPC_URL ?? DEFAULT_RPC_URL;
const DEPLOYMENT_FILE =
  Bun.env.DEPLOYMENT_FILE ??
  new URL("../../ethereum-testnet/deployments/localhost.json", import.meta.url).pathname;
const ISSUER_PRIVATE_KEY = getRequiredEnv("ISSUER_PRIVATE_KEY") as Hex;

const hardhatLocal = defineChain({
  id: 31337,
  name: "Hardhat Local",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: {
    default: { http: [RPC_URL] },
  },
});

const publicClient = createPublicClient({
  chain: hardhatLocal,
  transport: http(RPC_URL),
});

const issuerAccount = privateKeyToAccount(ISSUER_PRIVATE_KEY);

const walletClient = createWalletClient({
  account: issuerAccount,
  chain: hardhatLocal,
  transport: http(RPC_URL),
});

const erc20Abi = [
  {
    type: "function",
    name: "name",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "string" }],
  },
  {
    type: "function",
    name: "symbol",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "string" }],
  },
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "transfer",
    stateMutability: "nonpayable",
    inputs: [
      { name: "to", type: "address" },
      { name: "value", type: "uint256" },
    ],
    outputs: [{ type: "bool" }],
  },
] as const;

const securityTokenAbi = [
  ...erc20Abi,
  {
    type: "function",
    name: "isKycApproved",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "bool" }],
  },
  {
    type: "function",
    name: "canTransfer",
    stateMutability: "view",
    inputs: [
      { name: "to", type: "address" },
      { name: "value", type: "uint256" },
      { name: "data", type: "bytes" },
    ],
    outputs: [{ type: "bytes1" }, { type: "bytes32" }],
  },
  {
    type: "function",
    name: "setKycApproved",
    stateMutability: "nonpayable",
    inputs: [
      { name: "account", type: "address" },
      { name: "approved", type: "bool" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "issue",
    stateMutability: "nonpayable",
    inputs: [
      { name: "to", type: "address" },
      { name: "value", type: "uint256" },
      { name: "data", type: "bytes" },
    ],
    outputs: [],
  },
] as const;

type Deployment = {
  network: {
    name: string;
    chainId: number;
    rpcUrl: string;
  };
  deployer: Address;
  sampleInvestor: Address;
  contracts: {
    erc20: {
      name: string;
      symbol: string;
      address: Address;
      initialSupply: string;
    };
    securityToken: {
      name: string;
      symbol: string;
      address: Address;
      initialSupply: string;
    };
  };
  updatedAt: string;
};

type JsonBody = Record<string, unknown>;

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET,POST,OPTIONS",
      "access-control-allow-headers": "content-type",
    },
  });
}

function empty(status = 204) {
  return new Response(null, {
    status,
    headers: {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET,POST,OPTIONS",
      "access-control-allow-headers": "content-type",
    },
  });
}

function assertAddress(value: unknown, fieldName: string): Address {
  if (typeof value !== "string" || !/^0x[a-fA-F0-9]{40}$/.test(value)) {
    throw new Error(`${fieldName} must be an EVM address`);
  }

  return value as Address;
}

function assertAmount(value: unknown): bigint {
  if (typeof value !== "string" || !/^\d+(\.\d+)?$/.test(value)) {
    throw new Error("amount must be a decimal string");
  }

  return parseUnits(value, 18);
}

async function readDeployment(): Promise<Deployment> {
  if (!existsSync(DEPLOYMENT_FILE)) {
    throw new Error(`deployment file not found: ${DEPLOYMENT_FILE}`);
  }

  return JSON.parse(await readFile(DEPLOYMENT_FILE, "utf8")) as Deployment;
}

async function readJsonBody(request: Request): Promise<JsonBody> {
  try {
    return (await request.json()) as JsonBody;
  } catch {
    throw new Error("request body must be JSON");
  }
}

async function getBalances(owner: Address) {
  const deployment = await readDeployment();
  const [ethBalance, erc20Balance, securityTokenBalance, kycApproved] = await Promise.all([
    publicClient.getBalance({ address: owner }),
    publicClient.readContract({
      address: deployment.contracts.erc20.address,
      abi: erc20Abi,
      functionName: "balanceOf",
      args: [owner],
    }),
    publicClient.readContract({
      address: deployment.contracts.securityToken.address,
      abi: securityTokenAbi,
      functionName: "balanceOf",
      args: [owner],
    }),
    publicClient.readContract({
      address: deployment.contracts.securityToken.address,
      abi: securityTokenAbi,
      functionName: "isKycApproved",
      args: [owner],
    }),
  ]);

  return {
    owner,
    eth: formatEther(ethBalance),
    erc20: formatUnits(erc20Balance, 18),
    securityToken: formatUnits(securityTokenBalance, 18),
    kycApproved,
  };
}

async function waitForTransaction(hash: Hex) {
  return publicClient.waitForTransactionReceipt({ hash });
}

async function route(request: Request) {
  const url = new URL(request.url);

  if (request.method === "OPTIONS") {
    return empty();
  }

  if (url.pathname === "/health") {
    return json({ ok: true, service: "@web3-wallet/api-server" });
  }

  if (url.pathname === "/network") {
    const [chainId, blockNumber] = await Promise.all([
      publicClient.getChainId(),
      publicClient.getBlockNumber(),
    ]);

    return json({ rpcUrl: RPC_URL, chainId, blockNumber: blockNumber.toString() });
  }

  if (url.pathname === "/contracts") {
    return json(await readDeployment());
  }

  if (url.pathname === "/balances") {
    const address = assertAddress(url.searchParams.get("address"), "address");
    return json(await getBalances(address));
  }

  if (url.pathname === "/security-token/kyc" && request.method === "POST") {
    const body = await readJsonBody(request);
    const address = assertAddress(body.address, "address");
    const approved = typeof body.approved === "boolean" ? body.approved : true;
    const deployment = await readDeployment();

    const hash = await walletClient.writeContract({
      address: deployment.contracts.securityToken.address,
      abi: securityTokenAbi,
      functionName: "setKycApproved",
      args: [address, approved],
    });

    const receipt = await waitForTransaction(hash);
    return json({ hash, status: receipt.status, address, approved });
  }

  if (url.pathname === "/security-token/issue" && request.method === "POST") {
    const body = await readJsonBody(request);
    const to = assertAddress(body.to, "to");
    const amount = assertAmount(body.amount);
    const deployment = await readDeployment();

    const hash = await walletClient.writeContract({
      address: deployment.contracts.securityToken.address,
      abi: securityTokenAbi,
      functionName: "issue",
      args: [to, amount, "0x"],
    });

    const receipt = await waitForTransaction(hash);
    return json({ hash, status: receipt.status, to, amount: formatUnits(amount, 18) });
  }

  if (url.pathname === "/erc20/transfer" && request.method === "POST") {
    const body = await readJsonBody(request);
    const to = assertAddress(body.to, "to");
    const amount = assertAmount(body.amount);
    const deployment = await readDeployment();

    const hash = await walletClient.writeContract({
      address: deployment.contracts.erc20.address,
      abi: erc20Abi,
      functionName: "transfer",
      args: [to, amount],
    });

    const receipt = await waitForTransaction(hash);
    return json({ hash, status: receipt.status, to, amount: formatUnits(amount, 18) });
  }

  return json({ error: "not found" }, 404);
}

Bun.serve({
  port: PORT,
  async fetch(request) {
    try {
      return await route(request);
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : "unknown error" }, 400);
    }
  },
});

console.log(`API server listening on http://127.0.0.1:${PORT}`);
console.log(`RPC node: ${RPC_URL}`);
console.log(`Deployment file: ${DEPLOYMENT_FILE}`);
