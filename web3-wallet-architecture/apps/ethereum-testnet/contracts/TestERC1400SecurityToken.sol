// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract TestERC1400SecurityToken {
    // 로컬 테스트용 ERC-1400 스타일 샘플입니다. 전체 표준 구현이 아니라 증권 토큰 핵심 개념을 모델링합니다.
    bytes32 public constant DEFAULT_PARTITION = keccak256("DEFAULT");
    bytes32 public constant LOCKED_PARTITION = keccak256("LOCKED");

    // ERC-1400 스타일 전송 상태 코드입니다. 0x51은 허용, 0x50은 차단을 의미합니다.
    bytes1 private constant TRANSFER_SUCCESS = 0x51;
    bytes1 private constant TRANSFER_FAILURE = 0x50;

    // 증권 토큰은 투자설명서나 약관 같은 문서의 URI/hash 참조를 보관하는 경우가 많습니다.
    struct Document {
        string uri;
        bytes32 documentHash;
        uint256 lastModified;
    }

    string public name;
    string public symbol;
    uint8 public constant decimals = 18;
    uint256 public totalSupply;
    address public owner;
    address public controller;

    // 지갑 호환성을 위한 ERC-20 방식의 잔고와 allowance입니다.
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    // 로컬 테스트용으로 단순화한 KYC/blocklist 상태입니다.
    mapping(address => bool) public isKycApproved;
    mapping(address => bool) public isBlocked;

    // partition 잔고는 같은 토큰 안에서 권리나 제한 조건이 다른 물량을 구분합니다.
    mapping(bytes32 => uint256) public totalSupplyByPartition;
    mapping(address => mapping(bytes32 => uint256)) public balanceOfByPartition;
    mapping(bytes32 => Document) private documents;

    // 표준 ERC-20 이벤트와 ERC-1400 스타일 발행, 상환, partition, controller 이벤트입니다.
    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    event Issued(address indexed operator, address indexed to, uint256 value, bytes data);
    event Redeemed(address indexed operator, address indexed from, uint256 value, bytes data);
    event TransferByPartition(
        bytes32 indexed partition,
        address indexed operator,
        address indexed from,
        address to,
        uint256 value,
        bytes data
    );
    event DocumentUpdated(bytes32 indexed name, string uri, bytes32 documentHash);
    event ControllerTransfer(
        address indexed controller,
        address indexed from,
        address indexed to,
        uint256 value,
        bytes data,
        bytes operatorData
    );
    event KycStatusUpdated(address indexed account, bool approved);
    event BlockStatusUpdated(address indexed account, bool blocked);

    modifier onlyOwner() {
        require(msg.sender == owner, "not owner");
        _;
    }

    modifier onlyController() {
        require(msg.sender == controller, "not controller");
        _;
    }

    constructor(string memory name_, string memory symbol_) {
        name = name_;
        symbol = symbol_;
        owner = msg.sender;
        controller = msg.sender;
        // 발행자는 초기 발행과 전송을 할 수 있도록 KYC 승인 상태로 시작합니다.
        isKycApproved[msg.sender] = true;
    }

    function approve(address spender, uint256 value) external returns (bool) {
        allowance[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value);
        return true;
    }

    function transfer(address to, uint256 value) external returns (bool) {
        _transferByPartition(DEFAULT_PARTITION, msg.sender, msg.sender, to, value, "");
        return true;
    }

    function transferFrom(address from, address to, uint256 value) external returns (bool) {
        uint256 currentAllowance = allowance[from][msg.sender];
        require(currentAllowance >= value, "insufficient allowance");

        unchecked {
            allowance[from][msg.sender] = currentAllowance - value;
        }

        _transferByPartition(DEFAULT_PARTITION, msg.sender, from, to, value, "");
        return true;
    }

    function canTransfer(address to, uint256 value, bytes calldata data) external view returns (bytes1, bytes32) {
        // data는 ERC-1400 스타일 인터페이스 요소입니다. 이 샘플은 정책을 컨트랙트 상태로만 판단합니다.
        data;
        return _canTransferByPartition(DEFAULT_PARTITION, msg.sender, to, value);
    }

    function canTransferByPartition(
        bytes32 partition,
        address from,
        address to,
        uint256 value,
        bytes calldata data
    ) external view returns (bytes1, bytes32) {
        // 앱은 트랜잭션 전송 전에 이 함수를 호출해 실패 사유를 미리 보여줄 수 있습니다.
        data;
        return _canTransferByPartition(partition, from, to, value);
    }

    function transferWithData(address to, uint256 value, bytes calldata data) external returns (bool) {
        _transferByPartition(DEFAULT_PARTITION, msg.sender, msg.sender, to, value, data);
        return true;
    }

    function transferByPartition(
        bytes32 partition,
        address to,
        uint256 value,
        bytes calldata data
    ) external returns (bytes32) {
        _transferByPartition(partition, msg.sender, msg.sender, to, value, data);
        return partition;
    }

    function issue(address to, uint256 value, bytes calldata data) external onlyOwner {
        _issueByPartition(DEFAULT_PARTITION, to, value, data);
    }

    function issueByPartition(bytes32 partition, address to, uint256 value, bytes calldata data) external onlyOwner {
        _issueByPartition(partition, to, value, data);
    }

    function redeem(uint256 value, bytes calldata data) external {
        _redeemByPartition(DEFAULT_PARTITION, msg.sender, value, data);
    }

    function redeemByPartition(bytes32 partition, uint256 value, bytes calldata data) external {
        _redeemByPartition(partition, msg.sender, value, data);
    }

    function controllerTransfer(
        address from,
        address to,
        uint256 value,
        bytes calldata data,
        bytes calldata operatorData
    ) external onlyController returns (bool) {
        // controller 전송은 발행사/규제기관의 복구 또는 법적 강제 이전 시나리오를 모델링합니다.
        _transferByPartition(DEFAULT_PARTITION, msg.sender, from, to, value, data);
        emit ControllerTransfer(msg.sender, from, to, value, data, operatorData);
        return true;
    }

    function controllerTransferByPartition(
        bytes32 partition,
        address from,
        address to,
        uint256 value,
        bytes calldata data,
        bytes calldata operatorData
    ) external onlyController returns (bytes32) {
        _transferByPartition(partition, msg.sender, from, to, value, data);
        emit ControllerTransfer(msg.sender, from, to, value, data, operatorData);
        return partition;
    }

    function setKycApproved(address account, bool approved) external onlyOwner {
        // 로컬 allowlist 제어입니다. 운영 환경에서는 보통 별도 registry 컨트랙트로 분리합니다.
        isKycApproved[account] = approved;
        emit KycStatusUpdated(account, approved);
    }

    function setBlocked(address account, bool blocked) external onlyOwner {
        // 제재 주소, 분실 지갑, 운영 테스트를 위한 로컬 blocklist 제어입니다.
        isBlocked[account] = blocked;
        emit BlockStatusUpdated(account, blocked);
    }

    function setController(address controller_) external onlyOwner {
        require(controller_ != address(0), "controller is zero");
        controller = controller_;
    }

    function setDocument(bytes32 documentName, string calldata uri, bytes32 documentHash) external onlyOwner {
        // 문서 원문이 아니라 참조만 저장합니다. hash는 오프체인 파일 검증에 사용됩니다.
        documents[documentName] = Document({
            uri: uri,
            documentHash: documentHash,
            lastModified: block.timestamp
        });
        emit DocumentUpdated(documentName, uri, documentHash);
    }

    function getDocument(bytes32 documentName)
        external
        view
        returns (string memory uri, bytes32 documentHash, uint256 lastModified)
    {
        Document memory document = documents[documentName];
        return (document.uri, document.documentHash, document.lastModified);
    }

    function _issueByPartition(bytes32 partition, address to, uint256 value, bytes calldata data) internal {
        // 발행 물량이 미확인 주소에 배정되지 않도록 적격 보유자에게만 발행합니다.
        require(to != address(0), "issue to zero address");
        require(isKycApproved[to], "recipient KYC required");
        require(!isBlocked[to], "recipient blocked");

        totalSupply += value;
        totalSupplyByPartition[partition] += value;
        balanceOf[to] += value;
        balanceOfByPartition[to][partition] += value;

        emit Issued(msg.sender, to, value, data);
        emit Transfer(address(0), to, value);
        emit TransferByPartition(partition, msg.sender, address(0), to, value, data);
    }

    function _redeemByPartition(bytes32 partition, address from, uint256 value, bytes calldata data) internal {
        // 상환은 특정 partition의 물량을 소각해 partition별 총량을 함께 맞춥니다.
        uint256 partitionBalance = balanceOfByPartition[from][partition];
        require(partitionBalance >= value, "insufficient partition balance");

        unchecked {
            balanceOfByPartition[from][partition] = partitionBalance - value;
            balanceOf[from] -= value;
            totalSupplyByPartition[partition] -= value;
            totalSupply -= value;
        }

        emit Redeemed(msg.sender, from, value, data);
        emit Transfer(from, address(0), value);
        emit TransferByPartition(partition, msg.sender, from, address(0), value, data);
    }

    function _transferByPartition(
        bytes32 partition,
        address operator,
        address from,
        address to,
        uint256 value,
        bytes memory data
    ) internal {
        // 사용자 전송과 controller 전송 모두 같은 컴플라이언스 검사를 통과해야 합니다.
        (bytes1 status, bytes32 reason) = _canTransferByPartition(partition, from, to, value);
        require(status == TRANSFER_SUCCESS, _reasonToMessage(reason));

        unchecked {
            balanceOfByPartition[from][partition] -= value;
            balanceOf[from] -= value;
        }

        balanceOfByPartition[to][partition] += value;
        balanceOf[to] += value;

        emit Transfer(from, to, value);
        emit TransferByPartition(partition, operator, from, to, value, data);
    }

    function _canTransferByPartition(bytes32 partition, address from, address to, uint256 value)
        internal
        view
        returns (bytes1, bytes32)
    {
        // 로컬 컴플라이언스 정책입니다. 주소, KYC, blocklist, partition 잔고를 검사합니다.
        if (from == address(0) || to == address(0)) {
            return (TRANSFER_FAILURE, "ZERO_ADDRESS");
        }
        if (!isKycApproved[from]) {
            return (TRANSFER_FAILURE, "SENDER_KYC_REQUIRED");
        }
        if (!isKycApproved[to]) {
            return (TRANSFER_FAILURE, "RECIPIENT_KYC_REQUIRED");
        }
        if (isBlocked[from]) {
            return (TRANSFER_FAILURE, "SENDER_BLOCKED");
        }
        if (isBlocked[to]) {
            return (TRANSFER_FAILURE, "RECIPIENT_BLOCKED");
        }
        if (balanceOfByPartition[from][partition] < value) {
            return (TRANSFER_FAILURE, "INSUFFICIENT_PARTITION_BALANCE");
        }

        return (TRANSFER_SUCCESS, "OK");
    }

    function _reasonToMessage(bytes32 reason) internal pure returns (string memory) {
        if (reason == "ZERO_ADDRESS") return "zero address";
        if (reason == "SENDER_KYC_REQUIRED") return "sender KYC required";
        if (reason == "RECIPIENT_KYC_REQUIRED") return "recipient KYC required";
        if (reason == "SENDER_BLOCKED") return "sender blocked";
        if (reason == "RECIPIENT_BLOCKED") return "recipient blocked";
        if (reason == "INSUFFICIENT_PARTITION_BALANCE") return "insufficient partition balance";
        return "transfer restricted";
    }
}
