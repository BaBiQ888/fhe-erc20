// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

/**
 * @title TFHEErrors
 * @notice Custom error definitions for TFHE operations
 */
abstract contract TFHEErrors {
    /**
     * @notice Error thrown when sender is not allowed to access an encrypted value
     */
    error TFHESenderNotAllowed();
}
