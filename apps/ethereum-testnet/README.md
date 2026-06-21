# Ethereum Testnet App

Hardhat 기반 로컬 Ethereum 테스트 네트워크입니다.

이 앱에는 두 가지 샘플 컨트랙트가 있습니다.

- `TestERC20`: 일반 ERC-20 토큰 흐름 확인용
- `TestERC1400SecurityToken`: ERC-1400 스타일 증권 토큰 흐름 확인용

## 실행

의존성 설치 후 로컬 테스트 노드를 실행합니다.
루트 `.env`에 `HARDHAT_MNEMONIC`과 `ISSUER_PRIVATE_KEY`가 필요합니다.

```bash
bun install
cd apps/ethereum-testnet
bun run dev
```

`bun run dev`는 Hardhat 노드를 실행한 뒤 RPC가 준비되면 샘플 컨트랙트를 자동으로 배포합니다.

노드만 순수하게 실행하고 싶다면 아래 명령을 사용합니다.

```bash
bun run node
```

기본 RPC 정보:

```text
RPC URL: http://127.0.0.1:8545
Chain ID: 31337
Currency: ETH
```

## 샘플 토큰 수동 배포

노드를 `bun run node`로 따로 실행했거나 컨트랙트를 다시 배포하고 싶을 때 다른 터미널에서 실행합니다.

```bash
cd apps/ethereum-testnet
bun run deploy:local
```

배포 스크립트는 `TestERC20`과 `TestERC1400SecurityToken`을 로컬 네트워크에 함께 배포합니다.

`TestERC20`은 배포자 주소에 초기 물량을 바로 발행합니다.

`TestERC1400SecurityToken`은 배포자와 샘플 투자자 주소를 KYC 승인하고, 배포자 주소에 초기 물량을 발행합니다.

배포가 끝나면 API 서버가 읽을 수 있도록 아래 파일에 컨트랙트 주소를 저장합니다.

```text
apps/ethereum-testnet/deployments/localhost.json
```

ERC-1400 스타일 샘플 컨트랙트에는 로컬 테스트용으로 아래 기능을 넣었습니다.

- ERC-20 호환 `transfer`, `approve`, `transferFrom`
- ERC-1400 스타일 `canTransfer`, `transferWithData`
- `DEFAULT`, `LOCKED` partition 기반 잔고
- KYC 승인 주소만 수신/전송 가능
- blocklist 주소 전송 제한
- 문서 URI/hash 등록
- controller 강제 이전

## 왜 Solidity 파일인가?

Ethereum 스마트컨트랙트는 실제 네트워크에 배포되어 EVM에서 실행되는 코드라 Solidity로 작성합니다.

TypeScript는 스마트컨트랙트를 직접 대체하는 언어가 아니라, Hardhat에서 아래 역할로 사용합니다.

- 컨트랙트 컴파일/배포 스크립트
- 로컬 노드 실행 설정
- 테스트 코드
- 프론트엔드/백엔드에서 컨트랙트 호출

## 지갑 연결

MetaMask 같은 지갑에 아래 네트워크를 추가하면 로컬 노드와 연결할 수 있습니다.

```text
Network name: Hardhat Local
RPC URL: http://127.0.0.1:8545
Chain ID: 31337
Currency symbol: ETH
```
