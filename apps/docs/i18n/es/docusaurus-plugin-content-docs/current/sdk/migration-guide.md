# Guía de migración

Esta guía te ayudará a migrar de las llamadas directas a contratos inteligentes al uso del SDK de Lukas.

## ¿Por qué migrar al SDK?

El SDK de Lukas ofrece varias ventajas frente a las llamadas directas a contratos:

- **Seguridad de tipos**: Compatibilidad completa con TypeScript y definiciones de tipos exhaustivas
- **Manejo de errores**: Manejo estructurado de errores con códigos significativos
- **Administración de redes**: Detección y cambio automáticos de red
- **Lógica de reintentos**: Mecanismo integrado para reintentar solicitudes fallidas
- **Caché**: Almacenamiento en caché inteligente para reducir las llamadas RPC
- **API simplificada**: Métodos claros e intuitivos en lugar de llamadas directas a contratos
- **Mantenimiento**: Actualizaciones automáticas cuando cambian los contratos

## Comparación antes y después

### Inicialización del SDK

**Antes (llamadas directas a contratos):**
```typescript
import { ethers } from 'ethers';
import LukasTokenABI from './abis/LukasToken.json';
import StabilizerVaultABI from './abis/StabilizerVault.json';
import LatAmBasketIndexABI from './abis/LatAmBasketIndex.json';

const provider = new ethers.BrowserProvider(window.ethereum);
const signer = await provider.getSigner();

const LUKAS_TOKEN_ADDRESS = '0x...';
const VAULT_ADDRESS = '0x...';
const ORACLE_ADDRESS = '0x...';

const lukasToken = new ethers.Contract(
  LUKAS_TOKEN_ADDRESS,
  LukasTokenABI,
  signer
);

const vault = new ethers.Contract(
  VAULT_ADDRESS,
  StabilizerVaultABI,
  signer
);

const oracle = new ethers.Contract(
  ORACLE_ADDRESS,
  LatAmBasketIndexABI,
  provider
);
```

**Después (con el SDK):**
```typescript
import { LukasSDK } from '@lukas-protocol/sdk';
import { BrowserProvider } from 'ethers';

const provider = new BrowserProvider(window.ethereum);

const sdk = new LukasSDK({
  network: {
    chainId: 80002,
    name: 'amoy',
  },
  provider,
});

const contractManager = sdk.getContractManager();
// All contracts are now accessible through contractManager
```

**Ventajas:**
- Ya no es necesario administrar los ABI manualmente
- Resolución automática de las direcciones de contratos según la red
- Un único punto de inicialización
- Validación de red integrada

### Consultar el saldo de tokens

**Antes:**
```typescript
const balance = await lukasToken.balanceOf(userAddress);
console.log('Balance:', ethers.formatUnits(balance, 18));
```

**Después:**
```typescript
const balance = await contractManager.getBalance(userAddress);
console.log('Balance:', balance.toString());
```

**Ventajas:**
- Nombres de métodos más claros
- Manejo de errores coherente
- Almacenamiento en caché automático (si está activado)

### Transferir tokens

**Antes:**
```typescript
try {
  const amount = ethers.parseUnits('100', 18);
  const tx = await lukasToken.transfer(recipientAddress, amount);
  console.log('Transaction hash:', tx.hash);

  const receipt = await tx.wait();
  console.log('Confirmed in block:', receipt.blockNumber);
} catch (error) {
  console.error('Transfer failed:', error.message);
}
```

**Después:**
```typescript
import { parseUnits } from 'ethers';

try {
  const amount = parseUnits('100', 18);
  const tx = await contractManager.transfer(recipientAddress, amount);
  console.log('Transaction hash:', tx.hash);

  const receipt = await tx.wait();
  console.log('Confirmed in block:', receipt.blockNumber);
} catch (error) {
  if (error instanceof LukasSDKError) {
    console.error('SDK Error:', error.code, error.message);
  } else {
    console.error('Transfer failed:', error.message);
  }
}
```

**Ventajas:**
- Manejo estructurado de errores con códigos de error
- Reintentos automáticos cuando falla la red
- Validación de entradas

### Aprobar tokens

**Antes:**
```typescript
const amount = ethers.parseUnits('1000', 18);
const tx = await lukasToken.approve(spenderAddress, amount);
await tx.wait();

// Check allowance
const allowance = await lukasToken.allowance(ownerAddress, spenderAddress);
console.log('Allowance:', ethers.formatUnits(allowance, 18));
```

**Después:**
```typescript
import { parseUnits } from 'ethers';

const amount = parseUnits('1000', 18);
const tx = await contractManager.approve(spenderAddress, amount);
await tx.wait();

// Check allowance
const allowance = await contractManager.getAllowance(ownerAddress, spenderAddress);
console.log('Allowance:', allowance.toString());
```

**Ventajas:**
- API coherente para todas las operaciones con tokens
- Mensajes de error más claros

### Obtener el precio del oráculo

**Antes:**
```typescript
const fairPrice = await oracle.getFairPrice();
console.log('Fair Price:', ethers.formatUnits(fairPrice, 18));

// Get basket composition
const currencies = await oracle.getCurrencies();
const weights = await oracle.getWeights();
const prices = [];
for (const currency of currencies) {
  const price = await oracle.getCurrencyPrice(currency);
  prices.push(price);
}
```

**Después:**
```typescript
const fairPrice = await contractManager.getFairPrice();
console.log('Fair Price:', fairPrice.toString());

// Get basket composition (single call)
const basket = await contractManager.getBasketComposition();
console.log('Currencies:', basket.currencies);
console.log('Weights:', basket.weights);
console.log('Prices:', basket.prices);
```

**Ventajas:**
- Menor cantidad de llamadas RPC
- Formato de datos estructurado
- Almacenamiento en caché automático

### Consultar el estado de la bóveda

**Antes:**
```typescript
const maxMint = await vault.maxMintPerAction();
const maxBuyback = await vault.maxBuybackPerAction();
const threshold = await vault.deviationThreshold();
const cooldown = await vault.cooldownPeriod();
const lastStab = await vault.lastStabilization();

console.log('Vault Info:', {
  maxMint: ethers.formatUnits(maxMint, 18),
  maxBuyback: ethers.formatUnits(maxBuyback, 18),
  threshold: threshold.toString(),
  cooldown: cooldown.toString(),
  lastStab: new Date(lastStab.toNumber() * 1000),
});
```

**Después:**
```typescript
const vaultInfo = await contractManager.getVaultInfo();
console.log('Vault Info:', {
  maxMint: vaultInfo.maxMintPerAction.toString(),
  maxBuyback: vaultInfo.maxBuybackPerAction.toString(),
  threshold: vaultInfo.deviationThreshold,
  cooldown: vaultInfo.cooldownPeriod,
  lastStab: new Date(vaultInfo.lastStabilization * 1000),
});
```

**Ventajas:**
- Una sola llamada en lugar de varias
- Respuesta estructurada
- Mejor rendimiento

### Cambio de red

**Antes:**
```typescript
// Manual network switching
const chainId = await provider.getNetwork().then(n => n.chainId);

if (chainId !== 80002) {
  try {
    await window.ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: '0x13882' }], // 80002 in hex
    });
  } catch (error) {
    console.error('Failed to switch network:', error);
  }
}

// Update contract instances manually
const lukasToken = new ethers.Contract(
  LUKAS_TOKEN_ADDRESS,
  LukasTokenABI,
  signer
);
```

**Después:**
```typescript
// Automatic network detection
const networkInfo = await sdk.autoDetectNetwork();
console.log('Switched to:', networkInfo?.name);

// Or manual switching
await sdk.switchNetwork(80002);

// Contracts are automatically updated
const balance = await contractManager.getBalance(address);
```

**Ventajas:**
- Resolución automática de las direcciones de contratos
- Validación de red
- Administración de redes simplificada

## Migración paso a paso

### Paso 1: Instala el SDK

```bash
npm install @lukas-protocol/sdk
```

### Paso 2: Reemplaza la inicialización de contratos

**Quita:**
```typescript
import LukasTokenABI from './abis/LukasToken.json';
import StabilizerVaultABI from './abis/StabilizerVault.json';
import LatAmBasketIndexABI from './abis/LatAmBasketIndex.json';

const lukasToken = new ethers.Contract(address, LukasTokenABI, signer);
const vault = new ethers.Contract(address, StabilizerVaultABI, signer);
const oracle = new ethers.Contract(address, LatAmBasketIndexABI, provider);
```

**Agrega:**
```typescript
import { LukasSDK } from '@lukas-protocol/sdk';

const sdk = new LukasSDK({
  network: { chainId: 80002, name: 'amoy' },
  provider,
});

const contractManager = sdk.getContractManager();
```

### Paso 3: Actualiza las llamadas a contratos

Reemplaza las llamadas directas a métodos de contratos por métodos del SDK:

| Llamada directa a contrato | Método del SDK |
|---------------------|------------|
| `lukasToken.balanceOf(address)` | `contractManager.getBalance(address)` |
| `lukasToken.transfer(to, amount)` | `contractManager.transfer(to, amount)` |
| `lukasToken.approve(spender, amount)` | `contractManager.approve(spender, amount)` |
| `lukasToken.allowance(owner, spender)` | `contractManager.getAllowance(owner, spender)` |
| `lukasToken.name()` | `contractManager.getTokenInfo()` (devuelve toda la información) |
| `oracle.getFairPrice()` | `contractManager.getFairPrice()` |
| `vault.isAuthorized(address)` | `contractManager.isAuthorized(address)` |
| `vault.stabilizeMint(amount, recipient)` | `contractManager.stabilizeMint(amount, recipient)` |

### Paso 4: Actualiza el manejo de errores

**Antes:**
```typescript
try {
  const tx = await lukasToken.transfer(to, amount);
  await tx.wait();
} catch (error) {
  console.error('Error:', error.message);
}
```

**Después:**
```typescript
import { LukasSDKError, LukasSDKErrorCode } from '@lukas-protocol/sdk';

try {
  const tx = await contractManager.transfer(to, amount);
  await tx.wait();
} catch (error) {
  if (error instanceof LukasSDKError) {
    switch (error.code) {
      case LukasSDKErrorCode.INSUFFICIENT_BALANCE:
        console.error('Insufficient balance');
        break;
      case LukasSDKErrorCode.SIGNER_REQUIRED:
        console.error('Please connect wallet');
        break;
      default:
        console.error('SDK Error:', error.message);
    }
  } else {
    console.error('Unexpected error:', error);
  }
}
```

### Paso 5: Agrega supervisión de red (opcional)

```typescript
// Monitor network changes
sdk.onNetworkChange((networkInfo) => {
  console.log('Network changed:', networkInfo.name);
  // Update UI or refetch data
});

// Start monitoring
sdk.startNetworkMonitoring();
```

### Paso 6: Activa el almacenamiento en caché (opcional)

```typescript
const sdk = new LukasSDK({
  network: { chainId: 80002, name: 'amoy' },
  provider,
  options: {
    enableCaching: true,
    cacheTimeout: 30000, // 30 seconds
  },
});
```

## Migración de React

### Antes (llamadas directas a contratos en React)

```typescript
import { ethers } from 'ethers';
import { useEffect, useState } from 'react';
import LukasTokenABI from './abis/LukasToken.json';

function TokenBalance({ address }: { address: string }) {
  const [balance, setBalance] = useState<string>('0');

  useEffect(() => {
    async function fetchBalance() {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const contract = new ethers.Contract(
        LUKAS_TOKEN_ADDRESS,
        LukasTokenABI,
        provider
      );

      const bal = await contract.balanceOf(address);
      setBalance(ethers.formatUnits(bal, 18));
    }

    fetchBalance();
  }, [address]);

  return <div>Balance: {balance}</div>;
}
```

### Después (uso del SDK en React)

```typescript
import { useLukasSDK } from '@lukas-protocol/sdk/react';
import { useEffect, useState } from 'react';

function TokenBalance({ address }: { address: string }) {
  const { sdk } = useLukasSDK();
  const [balance, setBalance] = useState<string>('0');

  useEffect(() => {
    if (!sdk) return;

    async function fetchBalance() {
      const contractManager = sdk.getContractManager();
      const bal = await contractManager.getBalance(address);
      setBalance(bal.toString());
    }

    fetchBalance();
  }, [sdk, address]);

  return <div>Balance: {balance}</div>;
}
```

### Configurar el proveedor de React

```typescript
import { LukasSDKProvider } from '@lukas-protocol/sdk/react';

function App() {
  return (
    <LukasSDKProvider
      defaultNetwork={{
        chainId: 80002,
        name: 'amoy',
      }}
    >
      <YourApp />
    </LukasSDKProvider>
  );
}
```

## Prácticas recomendadas

### 1. Inicializa el SDK una sola vez

Crea una única instancia del SDK y reutilízala en toda la aplicación:

```typescript
// sdk.ts
import { LukasSDK } from '@lukas-protocol/sdk';

export const sdk = new LukasSDK({
  network: { chainId: 80002, name: 'amoy' },
  options: {
    enableCaching: true,
    logLevel: 'info',
  },
});

// Use in other files
import { sdk } from './sdk';
```

### 2. Maneja los errores de forma coherente

Crea un controlador de errores centralizado:

```typescript
import { LukasSDKError, LukasSDKErrorCode } from '@lukas-protocol/sdk';

export function handleSDKError(error: unknown): string {
  if (error instanceof LukasSDKError) {
    switch (error.code) {
      case LukasSDKErrorCode.NETWORK_NOT_SUPPORTED:
        return 'Please switch to a supported network';
      case LukasSDKErrorCode.SIGNER_REQUIRED:
        return 'Please connect your wallet';
      case LukasSDKErrorCode.INSUFFICIENT_BALANCE:
        return 'Insufficient balance for this transaction';
      default:
        return error.message;
    }
  }
  return 'An unexpected error occurred';
}
```

### 3. Usa la supervisión de red

Supervisa los cambios de red para mantener la interfaz sincronizada:

```typescript
useEffect(() => {
  const unsubscribe = sdk.onNetworkChange((networkInfo) => {
    // Refetch data or update UI
    refetchData();
  });

  sdk.startNetworkMonitoring();

  return () => {
    unsubscribe();
    sdk.stopNetworkMonitoring();
  };
}, []);
```

### 4. Activa el almacenamiento en caché para operaciones de lectura

Reduce las llamadas RPC activando el almacenamiento en caché:

```typescript
const sdk = new LukasSDK({
  network: { chainId: 80002, name: 'amoy' },
  options: {
    enableCaching: true,
    cacheTimeout: 30000,
  },
});
```

### 5. Valida antes de las transacciones

Valida siempre antes de enviar transacciones:

```typescript
// Check balance
const balance = await contractManager.getBalance(userAddress);
if (BigInt(balance) < BigInt(amount)) {
  throw new Error('Insufficient balance');
}

// Check network
const validation = await sdk.validateNetwork();
if (!validation.isValid) {
  throw new Error('Wrong network');
}

// Perform transaction
const tx = await contractManager.transfer(to, amount);
```

## Problemas comunes durante la migración

### Problema: "Contract not deployed"

**Causa:** Red incorrecta o faltan direcciones de contratos

**Solución:**
```typescript
// Verify network
const networkInfo = sdk.getNetworkInfo();
console.log('Current network:', networkInfo);

// Or provide custom addresses
const sdk = new LukasSDK({
  network: { chainId: 80002, name: 'amoy' },
  contracts: {
    lukasToken: '0x...',
    stabilizerVault: '0x...',
    // ... other addresses
  },
});
```

### Problema: "Signer required"

**Causa:** Se intentan realizar operaciones de escritura sin una billetera conectada

**Solución:**
```typescript
// Check if wallet is connected
if (sdk.isReadOnly()) {
  // Connect wallet
  const provider = new BrowserProvider(window.ethereum);
  await sdk.connect(provider);
}

// Or require signer
try {
  const signer = sdk.requireSigner();
  // Perform write operation
} catch (error) {
  console.error('Please connect your wallet');
}
```

### Problema: Errores de tipo con BigNumber

**Causa:** Los tipos BigNumber son distintos entre ethers v5 y v6

**Solución:**
```typescript
// Use ethers v6 utilities
import { parseUnits, formatUnits } from 'ethers';

const amount = parseUnits('100', 18);
const formatted = formatUnits(balance, 18);
```

## Optimización del rendimiento

### Agrupa varias llamadas

En lugar de realizar varias llamadas individuales:

```typescript
// Before
const name = await lukasToken.name();
const symbol = await lukasToken.symbol();
const decimals = await lukasToken.decimals();
const totalSupply = await lukasToken.totalSupply();
```

Usa los métodos combinados del SDK:

```typescript
// After
const tokenInfo = await contractManager.getTokenInfo();
// Returns: { name, symbol, decimals, totalSupply, address }
```

### Activa el almacenamiento en caché

```typescript
const sdk = new LukasSDK({
  network: { chainId: 80002, name: 'amoy' },
  options: {
    enableCaching: true,
    cacheTimeout: 30000,
  },
});
```

### Usa el modo de solo lectura cuando sea posible

```typescript
// For read-only operations, don't connect a signer
const sdk = new LukasSDK({
  network: {
    chainId: 80002,
    name: 'amoy',
    rpcUrl: 'https://rpc-amoy.polygon.technology',
  },
});

// Connect signer only when needed
await sdk.connect(provider);
```

## Próximos pasos

- Consulta la [Referencia de la API](./api-reference.md) para ver la documentación completa de los métodos
- Revisa los [Ejemplos](./examples.md) para conocer casos de uso prácticos
- Lee las [Prácticas recomendadas](./core-concepts.md#best-practices) para usar el SDK de forma óptima
- Consulta la [Guía de solución de problemas](./troubleshooting.md) si encuentras algún problema
