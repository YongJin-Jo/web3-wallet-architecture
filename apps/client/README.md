# Client

API 서버를 호출해 로컬 Ethereum 테스트 노드 상태와 샘플 토큰을 확인하는 간단한 클라이언트입니다.

```text
Client -> API Server -> Ethereum Test Node
```

## 실행

```bash
cd apps/client
bun run dev
```

기본값:

```text
CLIENT_PORT=3000
API_BASE_URL=http://127.0.0.1:3001
```
