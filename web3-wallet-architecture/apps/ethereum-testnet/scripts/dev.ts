const RPC_URL = process.env.RPC_URL ?? "http://127.0.0.1:8545";
const RPC_WAIT_TIMEOUT_MS = 30_000;
const RPC_POLL_INTERVAL_MS = 500;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function stopProcess(child: Bun.Subprocess<"inherit", "inherit", "inherit">) {
  if (child.exitCode === null) {
    child.kill();
  }
}

async function waitForRpc() {
  const startedAt = Date.now();

  while (Date.now() - startedAt < RPC_WAIT_TIMEOUT_MS) {
    try {
      const response = await fetch(RPC_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "eth_chainId",
          params: [],
        }),
      });

      if (response.ok) {
        return;
      }
    } catch {
      // Keep polling until Hardhat finishes booting.
    }

    await sleep(RPC_POLL_INTERVAL_MS);
  }

  throw new Error(`Hardhat RPC did not become ready within ${RPC_WAIT_TIMEOUT_MS}ms: ${RPC_URL}`);
}

async function runDeploy() {
  const deploy = Bun.spawn(["bun", "run", "deploy:local"], {
    stdout: "inherit",
    stderr: "inherit",
  });

  const exitCode = await deploy.exited;

  if (exitCode !== 0) {
    throw new Error(`deploy:local failed with exit code ${exitCode}`);
  }
}

const node = Bun.spawn(["bun", "run", "node"], {
  stdout: "inherit",
  stderr: "inherit",
});

const shutdown = () => {
  stopProcess(node);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

try {
  await waitForRpc();
  await runDeploy();
  await node.exited;
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  shutdown();
  process.exitCode = 1;
}
