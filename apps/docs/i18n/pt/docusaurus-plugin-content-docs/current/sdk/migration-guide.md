# Guia de migração

Este guia ajudará você a migrar de chamadas diretas a contratos inteligentes para o uso do Lukas SDK.

## Por que migrar para o SDK?

O Lukas SDK oferece várias vantagens em relação a chamadas diretas a contratos:

- **Segurança de tipos**: Suporte completo a TypeScript com definições abrangentes de tipos
- **Tratamento de erros**: Tratamento estruturado de erros com códigos significativos
- **Gerenciamento de redes**: Detecção e alternância automáticas de redes
- **Lógica de novas tentativas**: Mecanismo integrado de novas tentativas para solicitações com falha
- **Cache**: Cache inteligente para reduzir chamadas RPC
- **API simplificada**: Métodos claros e intuitivos em vez de chamadas diretas aos contratos
- **Manutenção**: Atualizações automáticas quando os contratos mudam

## Comparação antes e depois

### Inicialização do SDK

**Antes (chamadas diretas a contratos):**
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

**Depois (usando o SDK):**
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

**Benefícios:**
- Não é necessário gerenciar ABIs manualmente
- Resolução automática dos endereços dos contratos por rede
- Um único ponto de inicialização
- Validação de rede integrada

### Consultar saldo do token

**Antes:**
```typescript
const balance = await lukasToken.balanceOf(userAddress);
console.log('Balance:', ethers.formatUnits(balance, 18));
```

**Depois:**
```typescript
const balance = await contractManager.getBalance(userAddress);
console.log('Balance:', balance.toString());
```

**Benefícios:**
- Nomes de métodos mais claros
- Tratamento de erros consistente
- Cache automático (se ativado)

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

**Depois:**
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

**Benefícios:**
- Tratamento estruturado de erros com códigos
- Nova tentativa automática em caso de falha de rede
- Validação de entrada

### Aprovar tokens

**Antes:**
```typescript
const amount = ethers.parseUnits('1000', 18);
const tx = await lukasToken.approve(spenderAddress, amount);
await tx.wait();

// Check allowance
const allowance = await lukasToken.allowance(ownerAddress, spenderAddress);
console.log('Allowance:', ethers.formatUnits(allowance, 18));
```

**Depois:**
```typescript
import { parseUnits } from 'ethers';

const amount = parseUnits('1000', 18);
const tx = await contractManager.approve(spenderAddress, amount);
await tx.wait();

// Check allowance
const allowance = await contractManager.getAllowance(ownerAddress, spenderAddress);
console.log('Allowance:', allowance.toString());
```

**Benefícios:**
- API consistente em todas as operações com tokens
- Mensagens de erro mais claras

### Obter preço do oráculo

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

**Depois:**
```typescript
const fairPrice = await contractManager.getFairPrice();
console.log('Fair Price:', fairPrice.toString());

// Get basket composition (single call)
const basket = await contractManager.getBasketComposition();
console.log('Currencies:', basket.currencies);
console.log('Weights:', basket.weights);
console.log('Prices:', basket.prices);
```

**Benefícios:**
- Menos chamadas RPC
- Formato de dados estruturado
- Cache automático

### Verificar status do vault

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

**Depois:**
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

**Benefícios:**
- Uma chamada em vez de várias
- Resposta estruturada
- Melhor desempenho

### Alternância de redes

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

**Depois:**
```typescript
// Automatic network detection
const networkInfo = await sdk.autoDetectNetwork();
console.log('Switched to:', networkInfo?.name);

// Or manual switching
await sdk.switchNetwork(80002);

// Contracts are automatically updated
const balance = await contractManager.getBalance(address);
```

**Benefícios:**
- Resolução automática dos endereços dos contratos
- Validação de rede
- Gerenciamento simplificado de redes

## Migração passo a passo

### Etapa 1: Instalar o SDK

```bash
npm install @lukas-protocol/sdk
```

### Etapa 2: Substituir a inicialização dos contratos

**Remova:**
```typescript
import LukasTokenABI from './abis/LukasToken.json';
import StabilizerVaultABI from './abis/StabilizerVault.json';
import LatAmBasketIndexABI from './abis/LatAmBasketIndex.json';

const lukasToken = new ethers.Contract(address, LukasTokenABI, signer);
const vault = new ethers.Contract(address, StabilizerVaultABI, signer);
const oracle = new ethers.Contract(address, LatAmBasketIndexABI, provider);
```

**Adicione:**
```typescript
import { LukasSDK } from '@lukas-protocol/sdk';

const sdk = new LukasSDK({
  network: { chainId: 80002, name: 'amoy' },
  provider,
});

const contractManager = sdk.getContractManager();
```

### Etapa 3: Atualizar as chamadas dos contratos

Substitua as chamadas diretas aos métodos dos contratos por métodos do SDK:

| Chamada direta ao contrato | Método do SDK |
|---------------------|------------|
| `lukasToken.balanceOf(address)` | `contractManager.getBalance(address)` |
| `lukasToken.transfer(to, amount)` | `contractManager.transfer(to, amount)` |
| `lukasToken.approve(spender, amount)` | `contractManager.approve(spender, amount)` |
| `lukasToken.allowance(owner, spender)` | `contractManager.getAllowance(owner, spender)` |
| `lukasToken.name()` | `contractManager.getTokenInfo()` (retorna todas as informações) |
| `oracle.getFairPrice()` | `contractManager.getFairPrice()` |
| `vault.isAuthorized(address)` | `contractManager.isAuthorized(address)` |
| `vault.stabilizeMint(amount, recipient)` | `contractManager.stabilizeMint(amount, recipient)` |

### Etapa 4: Atualizar o tratamento de erros

**Antes:**
```typescript
try {
  const tx = await lukasToken.transfer(to, amount);
  await tx.wait();
} catch (error) {
  console.error('Error:', error.message);
}
```

**Depois:**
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

### Etapa 5: Adicionar monitoramento de rede (opcional)

```typescript
// Monitor network changes
sdk.onNetworkChange((networkInfo) => {
  console.log('Network changed:', networkInfo.name);
  // Update UI or refetch data
});

// Start monitoring
sdk.startNetworkMonitoring();
```

### Etapa 6: Ativar o cache (opcional)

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

## Migração no React

### Antes (chamadas diretas a contratos no React)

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

### Depois (usando o SDK no React)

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

### Configurar o provedor React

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

## Práticas recomendadas

### 1. Inicialize o SDK uma vez

Crie uma única instância do SDK e reutilize-a em toda a aplicação:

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

### 2. Trate erros de forma consistente

Crie um manipulador de erros centralizado:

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

### 3. Use o monitoramento de rede

Monitore mudanças de rede para manter a interface sincronizada:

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

### 4. Ative o cache para operações de leitura

Reduza chamadas RPC ativando o cache:

```typescript
const sdk = new LukasSDK({
  network: { chainId: 80002, name: 'amoy' },
  options: {
    enableCaching: true,
    cacheTimeout: 30000,
  },
});
```

### 5. Valide antes de enviar transações

Sempre faça validações antes de enviar transações:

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

## Problemas comuns durante a migração

### Problema: "Contract not deployed"

**Causa:** Rede incorreta ou endereços de contratos ausentes

**Solução:**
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

**Causa:** Tentativa de realizar operações de escrita sem uma carteira conectada

**Solução:**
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

### Problema: Erros de tipo com BigNumber

**Causa:** Tipos BigNumber diferentes entre ethers v5 e v6

**Solução:**
```typescript
// Use ethers v6 utilities
import { parseUnits, formatUnits } from 'ethers';

const amount = parseUnits('100', 18);
const formatted = formatUnits(balance, 18);
```

## Otimização de desempenho

### Agrupar várias chamadas

Em vez de várias chamadas individuais:

```typescript
// Before
const name = await lukasToken.name();
const symbol = await lukasToken.symbol();
const decimals = await lukasToken.decimals();
const totalSupply = await lukasToken.totalSupply();
```

Use os métodos combinados do SDK:

```typescript
// After
const tokenInfo = await contractManager.getTokenInfo();
// Returns: { name, symbol, decimals, totalSupply, address }
```

### Ativar o cache

```typescript
const sdk = new LukasSDK({
  network: { chainId: 80002, name: 'amoy' },
  options: {
    enableCaching: true,
    cacheTimeout: 30000,
  },
});
```

### Use o modo somente leitura sempre que possível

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

## Próximas etapas

- Consulte a [Referência da API](./api-reference.md) para ver a documentação completa dos métodos
- Confira os [Exemplos](./examples.md) para conhecer casos de uso práticos
- Leia as [Práticas recomendadas](./core-concepts.md#best-practices) para usar o SDK da melhor forma
- Acesse o [Guia de solução de problemas](./troubleshooting.md) se encontrar algum problema
