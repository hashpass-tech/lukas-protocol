# Instalação

import SDKVersion from '@site/src/components/SDKVersion';

Este guia ajudará você a instalar e configurar o Lukas SDK no seu projeto.

**Versão atual:** <SDKVersion />

## Pré-requisitos

- Node.js 16.x ou superior
- Gerenciador de pacotes npm, yarn ou pnpm
- Conhecimentos básicos de TypeScript/JavaScript
- Familiaridade com Ethereum e conceitos de web3

## Instalação

Instale o Lukas SDK usando seu gerenciador de pacotes preferido:

```bash
# Using npm
npm install @lukas-protocol/sdk

# Using yarn
yarn add @lukas-protocol/sdk

# Using pnpm
pnpm add @lukas-protocol/sdk
```

## Dependências peer

O SDK requer `ethers` v6.x como dependência peer. Se ainda não estiver instalado:

```bash
npm install ethers@^6.0.0
```

## Configuração do TypeScript

O SDK foi escrito em TypeScript e inclui definições de tipos. Verifique se o seu `tsconfig.json` inclui:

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

## Configuração básica

### Modo somente leitura

Para operações somente leitura (consultar dados sem enviar transações):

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

### Com provedor de carteira

Para operações de escrita (transações), conecte um provedor de carteira:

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

### Com RPC personalizado

Especifique um endpoint RPC personalizado:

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

## Opções de configuração

O SDK aceita várias opções de configuração:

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

## Verificar a instalação

Crie um arquivo de teste simples para verificar a instalação:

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

Execute o teste:

```bash
npx tsx test-sdk.ts
# or
ts-node test-sdk.ts
```

## Próximas etapas

Agora que o SDK está instalado, você pode:

- Aprender sobre [Conceitos fundamentais](./core-concepts.md)
- Explorar a [Referência da API](./api-reference.md)
- Conferir os [Exemplos](./examples.md)

## Solução de problemas

Se encontrar problemas durante a instalação:

1. **Erros de módulo não encontrado**: Verifique se instalou todas as dependências peer
2. **Erros de TypeScript**: Verifique a configuração do `tsconfig.json`
3. **Erros de rede**: Verifique se o endpoint RPC está acessível
4. **Conflitos de versão**: Verifique se está usando versões compatíveis do ethers e das outras dependências

Para obter mais ajuda, consulte o [Guia de solução de problemas](./troubleshooting.md).
