# Instalación

import SDKVersion from '@site/src/components/SDKVersion';

Esta guía te ayudará a instalar y configurar el SDK de Lukas en tu proyecto.

**Versión actual:** <SDKVersion />

## Requisitos previos

- Node.js 16.x o posterior
- Administrador de paquetes npm, yarn o pnpm
- Conocimientos básicos de TypeScript/JavaScript
- Familiaridad con los conceptos de Ethereum y web3

## Instalación

Instala el SDK de Lukas con el administrador de paquetes que prefieras:

```bash
# Using npm
npm install @lukas-protocol/sdk

# Using yarn
yarn add @lukas-protocol/sdk

# Using pnpm
pnpm add @lukas-protocol/sdk
```

## Dependencias peer

El SDK requiere `ethers` v6.x como dependencia peer. Si no lo tienes instalado:

```bash
npm install ethers@^6.0.0
```

## Configuración de TypeScript

El SDK está escrito en TypeScript e incluye definiciones de tipos. Asegúrate de que tu archivo `tsconfig.json` incluya:

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "lib": ["ES2020", "DOM"],
    "moduleResolution": "node",
    "esModuleInterop": true,
    "skipLibCheck": true,
    "strict": true
  }
}
```

## Configuración básica

### Modo de solo lectura

Para operaciones de solo lectura (consultar datos sin realizar transacciones):

```typescript
import { LukasSDK } from '@lukas-protocol/sdk';

const sdk = new LukasSDK({
  network: {
    chainId: 80002, // Polygon Amoy testnet
    name: 'amoy',
  },
});

// You can now query data
const networkInfo = sdk.getNetworkInfo();
console.log('Connected to:', networkInfo.name);
```

### Con un proveedor de billetera

Para operaciones de escritura (transacciones), conecta un proveedor de billetera:

```typescript
import { LukasSDK } from '@lukas-protocol/sdk';
import { BrowserProvider } from 'ethers';

// Connect to MetaMask or other injected wallet
const provider = new BrowserProvider(window.ethereum);

const sdk = new LukasSDK({
  network: {
    chainId: 80002,
    name: 'amoy',
  },
  provider,
});

// Check if signer is available
if (!sdk.isReadOnly()) {
  console.log('Wallet connected!');
  const signer = sdk.getSigner();
}
```

### Con un RPC personalizado

Especifica un endpoint RPC personalizado:

```typescript
const sdk = new LukasSDK({
  network: {
    chainId: 80002,
    name: 'amoy',
    rpcUrl: 'https://rpc-amoy.polygon.technology',
    blockExplorer: 'https://amoy.polygonscan.com',
  },
});
```

## Opciones de configuración

El SDK acepta varias opciones de configuración:

```typescript
const sdk = new LukasSDK({
  network: {
    chainId: 80002,
    name: 'amoy',
    rpcUrl: 'https://rpc-amoy.polygon.technology', // Optional
    blockExplorer: 'https://amoy.polygonscan.com', // Optional
  },
  provider: yourProvider, // Optional - for write operations
  contracts: {
    // Optional - override default contract addresses
    lukasToken: '0x...',
    stabilizerVault: '0x...',
    latAmBasketIndex: '0x...',
    lukasHook: '0x...',
    usdc: '0x...',
  },
  options: {
    enableCaching: true, // Enable response caching
    cacheTimeout: 30000, // Cache timeout in ms (30 seconds)
    retryAttempts: 3, // Number of retry attempts
    retryDelay: 1000, // Delay between retries in ms
    enableEvents: true, // Enable event subscriptions
    logLevel: 'info', // Log level: 'debug' | 'info' | 'warn' | 'error'
  },
});
```

## Verificar la instalación

Crea un archivo de prueba sencillo para verificar la instalación:

```typescript
// test-sdk.ts
import { LukasSDK } from '@lukas-protocol/sdk';

async function testSDK() {
  const sdk = new LukasSDK({
    network: {
      chainId: 80002,
      name: 'amoy',
    },
  });

  console.log('✅ SDK initialized successfully!');
  console.log('Network:', sdk.getNetworkInfo());
  console.log('Read-only mode:', sdk.isReadOnly());
}

testSDK().catch(console.error);
```

Ejecuta la prueba:

```bash
npx tsx test-sdk.ts
# or
ts-node test-sdk.ts
```

## Próximos pasos

Ahora que instalaste el SDK, puedes:

- Aprende sobre los [Conceptos básicos](./core-concepts.md)
- Consulta la [Referencia de la API](./api-reference.md)
- Revisa los [Ejemplos](./examples.md)

## Solución de problemas

Si encuentras problemas durante la instalación:

1. **Errores de módulo no encontrado**: Asegúrate de haber instalado todas las dependencias peer
2. **Errores de TypeScript**: Revisa la configuración de tu archivo `tsconfig.json`
3. **Errores de red**: Verifica que se pueda acceder a tu endpoint RPC
4. **Conflictos de versiones**: Asegúrate de usar versiones compatibles de ethers y otras dependencias

Para obtener más ayuda, consulta la [Guía de solución de problemas](./troubleshooting.md).
