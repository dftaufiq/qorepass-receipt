// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title QDayAttestation
/// @notice Stores a small "I built before Q-Day" attestation on the QoreChain
///         testnet. The point of the exercise is not the storage — it is that
///         the transaction which writes it is authorised through QoreChain's
///         hybrid flow: the account's ML-DSA-87 key is registered on chain and
///         the EVM window that admits this transaction was opened with a
///         hybrid (secp256k1 + ML-DSA-87) signed message.
contract QDayAttestation {
    struct Attestation {
        address author;
        string message;
        uint256 timestamp;
    }

    Attestation[] public attestations;

    event Attested(address indexed author, uint256 indexed index, string message);

    function attest(string calldata message) external returns (uint256 index) {
        index = attestations.length;
        attestations.push(Attestation({author: msg.sender, message: message, timestamp: block.timestamp}));
        emit Attested(msg.sender, index, message);
    }

    function count() external view returns (uint256) {
        return attestations.length;
    }
}
