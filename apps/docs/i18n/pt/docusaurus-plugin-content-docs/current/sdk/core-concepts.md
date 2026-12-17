# Conceitos fundamentais

Entender estes conceitos fundamentais ajudará você a usar o Lukas SDK com eficiência.

## Inicialização do SDK

O SDK é inicializado com um objeto de configuração que define a rede, o provedor e as opções:

```typescript
import { LukasSDK } from '@lukas-protocol/sdk';

const sdk = new LukasSDK({
  network: {
    chainId: 80002,
    name: 'amoy',
  },
  provider: yourProvider, // Optional
  options: {
    enableCaching: true,
    logLevel: 'info',
  },
});
```

## Gerenciamento de redes

### Redes compatíveis

O SDK inclui configurações de rede padrão para Ethereum, Sepolia, Base, Polygon Amoy, Polygon Mumbai e Arbitrum, além de permitir redes personalizadas. A configuração de uma rede não significa que contratos LUKAS estejam implantados nela. Várias configurações contêm endereços provisórios iguais a zero. Polygon Amoy e Sepolia têm endereços legados do projeto nos registros do repositório, mas o estado on-chain atual precisa ser verificado antes do uso.

Use apenas endereços verificados para a rede selecionada. Consulte o [status de implantação dos contratos](../contracts/deployment) para ver os registros atuais do repositório e as etapas pendentes de implantação.

### Alternância de redes

Alterne de rede dinamicamente:

```typescript
// Switch to a different network
await sdk.switchNetwork(1); // Mainnet

// Switch with custom contracts
await sdk.switchNetwork(80002, {
  lukasToken: '0x...',
  stabilizerVault: '0x...',
});
```

### Detecção de rede

Detecte e alterne automaticamente para a rede do provedor:

```typescript
// Auto-detect provider network
const networkInfo = await sdk.autoDetectNetwork();
console.log('Detected network:', networkInfo);

// Validate current network
const validation = await sdk.validateNetwork();
if (!validation.isValid) {
  console.log(`Network mismatch: expected ${validation.expected}, got ${validation.actual}`);
}
```

### Monitoramento de rede

Monitore mudanças de rede em tempo real:

```typescript
// Listen for network changes
const unsubscribe = sdk.onNetworkChange((networkInfo) => {
  console.log('Network changed to:', networkInfo.name);
});

// Listen for network mismatches
sdk.onNetworkMismatch((expected, actual) => {
  console.warn(`Network mismatch: expected ${expected}, got ${actual}`);
});

// Start automatic monitoring (checks every 5 seconds by default)
sdk.startNetworkMonitoring();

// Stop monitoring when done
sdk.stopNetworkMonitoring();

// Clean up listener
unsubscribe();
```

## Gerenciamento de provedores

### Modo somente leitura

Quando nenhum provedor é informado, o SDK opera em modo somente leitura:

```typescript
const sdk = new LukasSDK({
  network: { chainId: 80002, name: 'amoy' },
});

console.log('Read-only:', sdk.isReadOnly()); // true

// Can query data
const contractManager = sdk.getContractManager();
const tokenInfo = await contractManager.getTokenInfo();
```

### Conectar um provedor

Conecte um provedor de carteira para operações de escrita:

```typescript
import { BrowserProvider } from 'ethers';

// Connect MetaMask
const provider = new BrowserProvider(window.ethereum);
await sdk.connect(provider);

console.log('Read-only:', sdk.isReadOnly()); // false

// Now you can perform transactions
const signer = sdk.getSigner();
```

### Exigir um signatário

Para operações que exigem um signatário, use `requireSigner()`:

```typescript
try {
  const signer = sdk.requireSigner();
  // Perform write operation
} catch (error) {
  console.error('Signer required for this operation');
}
```

## Gerenciador de contratos

O Contract Manager dá acesso a todas as interações com contratos inteligentes:

```typescript
const contractManager = sdk.getContractManager();

// Get contract instances
const lukasToken = contractManager.getLukasToken();
const vault = contractManager.getStabilizerVault();
const oracle = contractManager.getLatAmBasketIndex();

// Get contract addresses
const addresses = contractManager.getAddresses();
console.log('LUKAS Token:', addresses.lukasToken);
```

### Operações com tokens

```typescript
const contractManager = sdk.getContractManager();

// Get token information
const tokenInfo = await contractManager.getTokenInfo();
console.log('Token:', tokenInfo.name, tokenInfo.symbol);

// Get balance
const balance = await contractManager.getBalance(userAddress);
console.log('Balance:', balance.toString());

// Get allowance
const allowance = await contractManager.getAllowance(owner, spender);
console.log('Allowance:', allowance.toString());

// Transfer tokens (requires signer)
const tx = await contractManager.transfer(recipient, amount);
await tx.wait();

// Approve tokens (requires signer)
const approveTx = await contractManager.approve(spender, amount);
await approveTx.wait();
```

### Operações com oráculos

```typescript
// Get fair price from oracle
const fairPrice = await contractManager.getFairPrice();
console.log('Fair Price:', fairPrice.toString());

// Get basket composition
const basket = await contractManager.getBasketComposition();
console.log('Currencies:', basket.currencies);
console.log('Weights:', basket.weights);

// Check for stale feeds
const hasStale = await contractManager.hasStaleFeeds();
if (hasStale) {
  console.warn('Some price feeds are stale');
}
```

### Operações com o vault

```typescript
// Get vault information
const vaultInfo = await contractManager.getVaultInfo();
console.log('Max mint per action:', vaultInfo.maxMintPerAction);

// Check authorization
const isAuthorized = await contractManager.isAuthorized(address);

// Authorized operations (requires signer and authorization)
if (isAuthorized) {
  const tx = await contractManager.stabilizeMint(amount, recipient);
  await tx.wait();
}
```

## Tratamento de erros

O SDK oferece tratamento estruturado de erros:

```typescript
import { LukasSDKError, LukasSDKErrorCode } from '@lukas-protocol/sdk';

try {
  await sdk.switchNetwork(999999); // Invalid network
} catch (error) {
  if (error instanceof LukasSDKError) {
    console.error('Error code:', error.code);
    console.error('Message:', error.message);
    console.error('Details:', error.details);

    // Handle specific error types
    switch (error.code) {
      case LukasSDKErrorCode.NETWORK_NOT_SUPPORTED:
        console.log('Network not supported');
        break;
      case LukasSDKErrorCode.SIGNER_REQUIRED:
        console.log('Please connect your wallet');
        break;
      case LukasSDKErrorCode.INSUFFICIENT_BALANCE:
        console.log('Insufficient balance');
        break;
    }
  }
}
```

### Códigos de erro comuns

- `NETWORK_NOT_SUPPORTED`: A rede especificada não é compatível
- `NETWORK_CONNECTION_FAILED`: Não foi possível conectar à rede
- `PROVIDER_NOT_AVAILABLE`: Nenhum provedor disponível
- `CONTRACT_NOT_DEPLOYED`: O contrato não está implantado nesta rede
- `CONTRACT_CALL_FAILED`: A chamada do contrato falhou
- `TRANSACTION_FAILED`: A transação falhou
- `INVALID_ADDRESS`: Endereço Ethereum inválido
- `INVALID_AMOUNT`: Quantidade inválida
- `INSUFFICIENT_BALANCE`: Saldo de tokens insuficiente
- `INSUFFICIENT_ALLOWANCE`: Limite de gasto de tokens insuficiente
- `UNAUTHORIZED`: Operação não autorizada
- `SIGNER_REQUIRED`: Esta operação exige um signatário

## Opções de configuração

### Cache

Ative o cache para reduzir chamadas RPC:

```typescript
const sdk = new LukasSDK({
  network: { chainId: 80002, name: 'amoy' },
  options: {
    enableCaching: true,
    cacheTimeout: 30000, // 30 seconds
  },
});
```

### Lógica de novas tentativas

Configure novas tentativas automáticas para solicitações com falha:

```typescript
const sdk = new LukasSDK({
  network: { chainId: 80002, name: 'amoy' },
  options: {
    retryAttempts: 3,
    retryDelay: 1000, // 1 second
  },
});
```

### Registro de logs

Controle o nível de detalhamento dos logs:

```typescript
const sdk = new LukasSDK({
  network: { chainId: 80002, name: 'amoy' },
  options: {
    logLevel: 'debug', // 'debug' | 'info' | 'warn' | 'error'
  },
});
```

## Redes personalizadas

Adicione redes personalizadas com os endereços dos seus contratos:

```typescript
const networkInfo = await sdk.addCustomNetwork({
  chainId: 31337,
  name: 'localhost',
  rpcUrl: 'http://localhost:8545',
  blockExplorer: undefined,
  contracts: {
    lukasToken: '0x...',
    stabilizerVault: '0x...',
    latAmBasketIndex: '0x...',
    lukasHook: '0x...',
    usdc: '0x...',
  },
});

console.log('Custom network added:', networkInfo);
```

## Práticas recomendadas {#best-practices}

### 1. Sempre trate os erros

```typescript
try {
  const balance = await contractManager.getBalance(address);
} catch (error) {
  console.error('Failed to get balance:', error);
}
```

### 2. Verifique a rede antes de enviar transações

```typescript
const validation = await sdk.validateNetwork();
if (!validation.isValid) {
  console.error('Please switch to the correct network');
  return;
}
```

### 3. Verifique o signatário para operações de escrita

```typescript
if (sdk.isReadOnly()) {
  console.error('Please connect your wallet');
  return;
}
```

### 4. Use monitoramento de rede em dApps

```typescript
// Start monitoring when app loads
sdk.startNetworkMonitoring();

// Stop when app unmounts
sdk.stopNetworkMonitoring();
```

### 5. Remova os listeners de eventos

```typescript
const unsubscribe = sdk.onNetworkChange(handler);

// Clean up when done
unsubscribe();
```

## Próximas etapas

- Consulte a [Referência da API](./api-reference.md) para ver a documentação detalhada dos métodos
- Confira os [Exemplos](./examples.md) para conhecer casos de uso práticos
