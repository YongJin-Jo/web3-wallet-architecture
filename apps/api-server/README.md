# API Server

클라이언트와 Ethereum 테스트 노드 사이에 있는 간단한 API 서버입니다.

```text
Client -> API Server -> viem -> Hardhat RPC Node -> Smart Contract
```

## 실행

먼저 `apps/ethereum-testnet`에서 Hardhat 노드와 배포 스크립트를 실행해 `deployments/localhost.json`을 만들어야 합니다.

```bash
cd apps/api-server
bun run dev
```

기본값:

```text
PORT=3001
RPC_URL=http://127.0.0.1:8545
DEPLOYMENT_FILE=../ethereum-testnet/deployments/localhost.json
```

`ISSUER_PRIVATE_KEY`는 필수 환경변수입니다. 로컬 테스트 값은 루트 `.env`에만 두고, 운영에서는 KMS/HSM 또는 안전한 secret 관리로 교체해야 합니다.
