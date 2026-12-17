# Conceptos básicos

Comprender estos conceptos básicos te ayudará a usar el SDK de Lukas de manera eficaz.

## Inicialización del SDK

El SDK se inicializa con un objeto de configuración que define la red, el proveedor y las opciones:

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

## Administración de redes

### Redes compatibles

El SDK incluye configuraciones de red predeterminadas para Ethereum, Sepolia, Base, Polygon Amoy, Polygon Mumbai y Arbitrum, y también permite redes personalizadas. Una configuración de red no significa que haya contratos LUKAS desplegados en esa red. Varias configuraciones contienen direcciones de marcador de posición con valor cero. Polygon Amoy y Sepolia tienen direcciones históricas del proyecto en los registros del repositorio, pero se debe comprobar su estado actual en cadena antes de usarlas.

Usa solo direcciones verificadas para la cadena seleccionada. Consulta el [estado del despliegue de contratos](../contracts/deployment) para ver los registros actuales del repositorio y los controles de despliegue.

### Cambio de red

Cambia de red de forma dinámica:

```typescript
// Switch to a different network
await sdk.switchNetwork(1); // Mainnet

// Switch with custom contracts
await sdk.switchNetwork(80002, {
  lukasToken: '0x...',
  stabilizerVault: '0x...',
});
```

### Detección de red

Detecta automáticamente la red del proveedor y cambia a ella:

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

### Supervisión de red

Supervisa los cambios de red en tiempo real:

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

## Administración de proveedores

### Modo de solo lectura

Si no se proporciona un proveedor, el SDK funciona en modo de solo lectura:

```typescript
const sdk = new LukasSDK({
  network: { chainId: 80002, name: 'amoy' },
});

console.log('Read-only:', sdk.isReadOnly()); // true

// Can query data
const contractManager = sdk.getContractManager();
const tokenInfo = await contractManager.getTokenInfo();
```

### Conectar un proveedor

Conecta un proveedor de billetera para realizar operaciones de escritura:

```typescript
import { BrowserProvider } from 'ethers';

// Connect MetaMask
const provider = new BrowserProvider(window.ethereum);
await sdk.connect(provider);

console.log('Read-only:', sdk.isReadOnly()); // false

// Now you can perform transactions
const signer = sdk.getSigner();
```

### Exigir un firmante

Para las operaciones que requieren un firmante, usa `requireSigner()`:

```typescript
try {
  const signer = sdk.requireSigner();
  // Perform write operation
} catch (error) {
  console.error('Signer required for this operation');
}
```

## Administrador de contratos

El administrador de contratos permite acceder a todas las interacciones con contratos inteligentes:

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

### Operaciones con tokens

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

### Operaciones con el oráculo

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

### Operaciones con la bóveda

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

## Manejo de errores

El SDK ofrece un manejo de errores estructurado:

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

### Códigos de error comunes

- `NETWORK_NOT_SUPPORTED`: La red especificada no es compatible
- `NETWORK_CONNECTION_FAILED`: No se pudo conectar a la red
- `PROVIDER_NOT_AVAILABLE`: No hay ningún proveedor disponible
- `CONTRACT_NOT_DEPLOYED`: El contrato no está desplegado en esta red
- `CONTRACT_CALL_FAILED`: Falló la llamada al contrato
- `TRANSACTION_FAILED`: La transacción falló
- `INVALID_ADDRESS`: Dirección de Ethereum no válida
- `INVALID_AMOUNT`: Cantidad no válida
- `INSUFFICIENT_BALANCE`: Saldo de tokens insuficiente
- `INSUFFICIENT_ALLOWANCE`: Asignación de tokens insuficiente
- `UNAUTHORIZED`: Operación no autorizada
- `SIGNER_REQUIRED`: Esta operación requiere un firmante

## Opciones de configuración

### Caché

Activa el almacenamiento en caché para reducir las llamadas RPC:

```typescript
const sdk = new LukasSDK({
  network: { chainId: 80002, name: 'amoy' },
  options: {
    enableCaching: true,
    cacheTimeout: 30000, // 30 seconds
  },
});
```

### Lógica de reintentos

Configura reintentos automáticos para las solicitudes fallidas:

```typescript
const sdk = new LukasSDK({
  network: { chainId: 80002, name: 'amoy' },
  options: {
    retryAttempts: 3,
    retryDelay: 1000, // 1 second
  },
});
```

### Registro

Controla el nivel de detalle de los registros:

```typescript
const sdk = new LukasSDK({
  network: { chainId: 80002, name: 'amoy' },
  options: {
    logLevel: 'debug', // 'debug' | 'info' | 'warn' | 'error'
  },
});
```

## Redes personalizadas

Agrega redes personalizadas con tus propias direcciones de contratos:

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

## Prácticas recomendadas {#best-practices}

### 1. Maneja siempre los errores

```typescript
try {
  const balance = await contractManager.getBalance(address);
} catch (error) {
  console.error('Failed to get balance:', error);
}
```

### 2. Comprueba la red antes de las transacciones

```typescript
const validation = await sdk.validateNetwork();
if (!validation.isValid) {
  console.error('Please switch to the correct network');
  return;
}
```

### 3. Verifica el firmante para las operaciones de escritura

```typescript
if (sdk.isReadOnly()) {
  console.error('Please connect your wallet');
  return;
}
```

### 4. Usa la supervisión de red en las dApps

```typescript
// Start monitoring when app loads
sdk.startNetworkMonitoring();

// Stop when app unmounts
sdk.stopNetworkMonitoring();
```

### 5. Elimina los listeners de eventos

```typescript
const unsubscribe = sdk.onNetworkChange(handler);

// Clean up when done
unsubscribe();
```

## Próximos pasos

- Consulta la [Referencia de la API](./api-reference.md) para ver la documentación detallada de los métodos
- Revisa los [Ejemplos](./examples.md) para conocer casos de uso prácticos
