# Lukas SDK Overview

import SDKVersion from '@site/src/components/SDKVersion';

**Current Version:** <SDKVersion /> | [npm](https://www.npmjs.com/package/@lukas-protocol/sdk) | [GitHub](https://github.com/hashpass-tech/lukas-protocol/tree/main/packages/lukas-sdk)

The Lukas SDK is a comprehensive TypeScript library that provides developers with a clean, type-safe interface for interacting with the Lukas Protocol smart contracts.

## What is the Lukas SDK?

The Lukas SDK abstracts the complexity of direct blockchain interactions while maintaining full functionality and flexibility. It's designed to work seamlessly with modern web3 applications, supporting multiple wallet providers, networks, and both read-only and transactional operations.

## Supported Networks

| Network | Chain ID | Status |
|---------|----------|--------|
| Polygon Amoy Testnet | 80002 | Configured; deployment records are historical and need live verification |
| Sepolia Testnet | 11155111 | Configured with legacy addresses; live state needs verification |
| Polygon Mainnet | 137 | Network config only; LUKAS contract addresses are placeholders |

The SDK also contains templates for other chains, but those use placeholder contract addresses. A network entry does not mean LUKAS contracts are deployed or verified there.

## Key Features

### 🔒 Type Safety
Full TypeScript support with comprehensive type definitions ensures you catch errors at compile time and get excellent IDE autocomplete support.

### 🌐 Multi-Network Support
Easily switch between mainnet, testnets, and custom networks. The SDK handles contract address resolution automatically.

### 🔄 Network Management
Automatic network detection, switching, and monitoring. Get notified when users change networks in their wallet.

### 💰 Token Operations
Complete interface for LUKAS token operations including transfers, approvals, balance queries, and allowance management.

### 📊 Oracle Integration
Read the LPI reference value, the source timestamp, and the project-defined basket weights. Some contract APIs retain legacy “peg” names; those names report price deviation and do not imply a guaranteed market price.

### 🏦 Vault Operations
Interact with the Stabilizer Vault for authorized stabilization operations and collateral management.

### ⚛️ React Integration
Built-in React hooks and context providers for seamless integration with React applications.

### 🔄 Automatic Retries
Built-in retry logic with exponential backoff for handling network issues gracefully.

### ✅ Thoroughly Tested
Comprehensive test suite including property-based tests to ensure correctness across all input ranges.

## Architecture

The SDK follows a layered architecture:

```
┌─────────────────────────────────────────┐
│        Application Layer                │
│   (React Hooks, Utilities, Examples)   │
├─────────────────────────────────────────┤
│         Service Layer                   │
│  (Token, Vault, Oracle Services)        │
├─────────────────────────────────────────┤
│          Core Layer                     │
│   (SDK Client, Contract Manager)        │
├─────────────────────────────────────────┤
│      Infrastructure Layer               │
│  (Provider, Network, Error Handling)    │
└─────────────────────────────────────────┘
```

## Core Components

### LukasSDK
The main SDK client that orchestrates all operations and provides access to individual services.

### ContractManager
Manages contract instances, handles network switching, and provides access to smart contract methods.

### NetworkManager
Handles network configuration, switching, detection, and monitoring.

### ProviderManager
Manages wallet provider abstraction and signer detection.

## Getting Started

Ready to start building? Check out the [Installation Guide](./installation.md) to get started with the Lukas SDK.

## Changes in v0.2.22

- **Fixed:** ReactCurrentDispatcher error in Next.js and SSR environments
- **Fixed:** Hydration mismatch issues with React context
- **Improved:** Lazy context initialization for better SSR compatibility
- **Improved:** External JSX runtime to prevent React bundling conflicts

## Need Help?

- **API Reference**: See the [API Documentation](./api-reference.md)
- **Examples**: Check out the [Examples](./examples.md)
- **Troubleshooting**: Visit the [Troubleshooting Guide](./troubleshooting.md)
- **GitHub**: [Report issues or contribute](https://github.com/hashpass-tech/lukas-protocol)
