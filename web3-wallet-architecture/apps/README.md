# Apps

로컬 Ethereum 증권 토큰 흐름을 세 앱으로 나눠 구성합니다.

```text
client -> api-server -> ethereum-testnet -> smart contracts
```

## 실행 순서

루트 `.env`에 로컬 실행 값이 필요합니다. 공유용 키 목록은 `.env.example`을 참고합니다.

전체 개발 서버를 한 번에 켜려면 루트에서 실행합니다.

```bash
bun run dev:all
```

`dev:all`은 Ethereum 테스트 노드, API 서버, 클라이언트를 함께 실행합니다.

Ethereum 테스트 노드가 준비되면 로컬 컨트랙트도 자동으로 배포합니다.

개별로 실행하고 싶다면 아래 순서로 실행합니다.

1. Ethereum 테스트 노드 실행

```bash
bun run dev:chain
```

2. 컨트랙트 배포

```bash
bun run deploy:local
```

3. API 서버와 클라이언트 실행

```bash
bun run dev
```

기본 포트:

```text
client: http://127.0.0.1:3000
api-server: http://127.0.0.1:3001
ethereum-testnet RPC: http://127.0.0.1:8545
```

## 역할

- `client`: API 서버를 호출하는 간단한 브라우저 화면
- `api-server`: viem으로 로컬 Ethereum RPC 노드와 컨트랙트를 호출
- `ethereum-testnet`: Hardhat 로컬 노드, ERC-20 샘플, ERC-1400 스타일 증권 토큰 샘플
