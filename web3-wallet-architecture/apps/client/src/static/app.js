const API_BASE_URL = window.__API_BASE_URL__ ?? "http://127.0.0.1:3001";
const MAX_DEPLOYMENT_RETRY_COUNT = 20;
const DEPLOYMENT_RETRY_INTERVAL_MS = 1500;
let deploymentRetryCount = 0;

const elements = {
  networkOutput: document.querySelector("#networkOutput"),
  contractsOutput: document.querySelector("#contractsOutput"),
  balanceOutput: document.querySelector("#balanceOutput"),
  kycOutput: document.querySelector("#kycOutput"),
  issueOutput: document.querySelector("#issueOutput"),
  addressInput: document.querySelector("#addressInput"),
  kycAddressInput: document.querySelector("#kycAddressInput"),
  issueAddressInput: document.querySelector("#issueAddressInput"),
  issueAmountInput: document.querySelector("#issueAmountInput"),
  refreshButton: document.querySelector("#refreshButton"),
  balanceButton: document.querySelector("#balanceButton"),
  kycButton: document.querySelector("#kycButton"),
  issueButton: document.querySelector("#issueButton"),
};

function render(target, value) {
  target.textContent =
    typeof value === "string" ? value : JSON.stringify(value, null, 2);
}

function formatErrorMessage(error) {
  console.log(error);
  if (isDeploymentMissingError(error)) {
    return "로컬 컨트랙트 배포 정보를 기다리는 중입니다. `bun run dev:all` 실행 중이면 잠시 후 자동 갱신됩니다. 개별 실행 중이면 `bun run deploy:local`을 실행하세요.";
  }

  return error.message;
}

function isDeploymentMissingError(error) {
  return error.message?.startsWith("deployment file not found:");
}

async function request(path, options) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: { "content-type": "application/json" },
    ...options,
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error ?? "요청에 실패했습니다.");
  }

  return data;
}

async function refresh() {
  const networkResult = request("/network")
    .then((data) => ({ ok: true, data }))
    .catch((error) => ({ ok: false, error }));
  const contractsResult = request("/contracts")
    .then((data) => ({ ok: true, data }))
    .catch((error) => ({ ok: false, error }));

  const [network, contracts] = await Promise.all([
    networkResult,
    contractsResult,
  ]);

  if (network.ok) {
    render(elements.networkOutput, network.data);
  } else {
    render(elements.networkOutput, formatErrorMessage(network.error));
  }

  if (contracts.ok) {
    deploymentRetryCount = 0;
    render(elements.contractsOutput, contracts.data);

    if (!elements.addressInput.value && contracts.data.deployer) {
      elements.addressInput.value = contracts.data.deployer;
      elements.kycAddressInput.value = contracts.data.sampleInvestor;
      elements.issueAddressInput.value = contracts.data.sampleInvestor;
      elements.issueAmountInput.value = "100";
    }
  } else {
    render(elements.contractsOutput, formatErrorMessage(contracts.error));

    if (
      isDeploymentMissingError(contracts.error) &&
      deploymentRetryCount < MAX_DEPLOYMENT_RETRY_COUNT
    ) {
      deploymentRetryCount += 1;
      setTimeout(refresh, DEPLOYMENT_RETRY_INTERVAL_MS);
    }
  }
}

async function loadBalance() {
  try {
    const address = elements.addressInput.value.trim();
    render(
      elements.balanceOutput,
      await request(`/balances?address=${encodeURIComponent(address)}`),
    );
  } catch (error) {
    render(elements.balanceOutput, formatErrorMessage(error));
  }
}

async function approveKyc() {
  try {
    const address = elements.kycAddressInput.value.trim();
    const result = await request("/security-token/kyc", {
      method: "POST",
      body: JSON.stringify({ address, approved: true }),
    });
    render(elements.kycOutput, result);
  } catch (error) {
    render(elements.kycOutput, formatErrorMessage(error));
  }
}

async function issueSecurityToken() {
  try {
    const to = elements.issueAddressInput.value.trim();
    const amount = elements.issueAmountInput.value.trim();
    const result = await request("/security-token/issue", {
      method: "POST",
      body: JSON.stringify({ to, amount }),
    });
    render(elements.issueOutput, result);
  } catch (error) {
    render(elements.issueOutput, formatErrorMessage(error));
  }
}

elements.refreshButton.addEventListener("click", refresh);
elements.balanceButton.addEventListener("click", loadBalance);
elements.kycButton.addEventListener("click", approveKyc);
elements.issueButton.addEventListener("click", issueSecurityToken);

refresh();
