# Referência da API

O SDK exporta `BigNumber` como alias de `BigNumberish` do ethers. Em tempo de execução, os métodos numéricos de leitura convertem os valores on-chain em strings de inteiros decimais. Compare esses valores usando `BigInt(value)` ou uma biblioteca de aritmética decimal; não chame métodos de BigNumber, como `.lt()`, na string retornada.

Referência completa da API do Lukas SDK.

## LukasSDK

A classe principal do cliente do SDK.

### Construtor

```typescript
constructor(config: LukasSDKConfig)
```

Cria uma nova instância do Lukas SDK.

**Parâmetros:**
- `config`: Objeto de configuração
  - `network`: Configuração da rede
    - `chainId`: ID da rede (por exemplo, 80002 para Polygon Amoy)
    - `name`: Nome da rede
    - `rpcUrl?`: URL opcional do endpoint RPC
    - `blockExplorer?`: URL opcional do explorador de blocos
  - `provider?`: Provider opcional do ethers para conexão com a carteira
  - `contracts?`: Endereços personalizados de contratos, opcionais
  - `options?`: Opções opcionais do SDK

**Exemplo:**
```typescript
const sdk = new LukasSDK({
  network: {
    chainId: 80002,
    name: 'amoy',
  },
});
```

### Métodos de rede

#### `getNetworkInfo()`

```typescript
getNetworkInfo(): NetworkInfo
```

Retorna informações sobre a rede atual.

**Retorna:** objeto `NetworkInfo` contendo:
- `chainId`: ID da rede
- `name`: Nome da rede
- `rpcUrl`: URL do endpoint RPC
- `blockExplorer?`: URL do explorador de blocos
- `contracts`: Endereços dos contratos

#### `switchNetwork()`

```typescript
async switchNetwork(
  networkId: number,
  customContracts?: Partial<ContractAddresses>,
  networkOptions?: { name?: string; rpcUrl?: string; blockExplorer?: string }
): Promise<NetworkInfo>
```

Alterna para outra rede.

**Parâmetros:**
- `networkId`: ID da rede de destino
- `customContracts?`: Endereços personalizados de contratos, opcionais
- `networkOptions?`: Configuração opcional da rede

**Retorna:** Promise resolvida com as informações da nova rede

**Exemplo:**
```typescript
await sdk.switchNetwork(80002);
```

#### `autoDetectNetwork()`

```typescript
async autoDetectNetwork(): Promise<NetworkInfo | null>
```

Detecta e alterna automaticamente para a rede do provedor.

**Retorna:** Promise resolvida com as informações da rede detectada ou `null`

#### `validateNetwork()`

```typescript
async validateNetwork(): Promise<{
  isValid: boolean;
  expected?: number;
  actual?: number;
}>
```

Valida se a rede atual corresponde à rede do provedor.

**Retorna:** objeto com o resultado da validação

#### `addCustomNetwork()`

```typescript
async addCustomNetwork(
  config: NetworkConfig & { contracts: ContractAddresses }
): Promise<NetworkInfo>
```

Adiciona e alterna para uma rede personalizada.

**Parâmetros:**
- `config`: Configuração da rede com endereços dos contratos

**Retorna:** Promise resolvida com as informações da nova rede

#### `onNetworkChange()`

```typescript
onNetworkChange(listener: (networkInfo: NetworkInfo) => void): () => void
```

Inscreve-se em eventos de alteração de rede.

**Parâmetros:**
- `listener`: Função de callback chamada quando a rede muda

**Retorna:** Função para cancelar a inscrição

**Exemplo:**
```typescript
const unsubscribe = sdk.onNetworkChange((networkInfo) => {
  console.log('Network changed:', networkInfo.name);
});

// Later: unsubscribe()
```

#### `onNetworkMismatch()`

```typescript
onNetworkMismatch(listener: (expected: number, actual: number) => void): () => void
```

Inscreve-se em eventos de incompatibilidade de rede.

**Parâmetros:**
- `listener`: Função de callback chamada quando uma incompatibilidade de rede é detectada

**Retorna:** Função para cancelar a inscrição

#### `startNetworkMonitoring()`

```typescript
startNetworkMonitoring(intervalMs?: number): void
```

Inicia o monitoramento automático da rede.

**Parâmetros:**
- `intervalMs?`: Intervalo opcional de monitoramento em milissegundos (padrão: 5000)

#### `stopNetworkMonitoring()`

```typescript
stopNetworkMonitoring(): void
```

Interrompe o monitoramento automático da rede.

#### `isNetworkMonitoringActive()`

```typescript
isNetworkMonitoringActive(): boolean
```

Verifica se o monitoramento da rede está ativo.

**Retorna:** booleano que indica o status do monitoramento

### Métodos do provedor

#### `getProvider()`

```typescript
getProvider(): Provider | null
```

Obtém o provedor atual.

**Retorna:** Provider do ethers ou `null` se não estiver conectado

#### `getSigner()`

```typescript
getSigner(): Signer | null
```

Obtém o signatário atual.

**Retorna:** Signer do ethers ou `null` se não estiver disponível

#### `requireSigner()`

```typescript
requireSigner(): Signer
```

Exige um signatário e lança um erro se ele não estiver disponível.

**Retorna:** Signer do ethers

**Lança:** `LukasSDKError` com código `SIGNER_REQUIRED` se não houver um signatário disponível

#### `isReadOnly()`

```typescript
isReadOnly(): boolean
```

Verifica se o SDK está em modo somente leitura.

**Retorna:** booleano que indica o status somente leitura

#### `connect()`

```typescript
async connect(provider?: Provider): Promise<void>
```

Conecta a um provedor de carteira.

**Parâmetros:**
- `provider?`: Provider opcional do ethers (usa o existente se não for informado)

**Exemplo:**
```typescript
import { BrowserProvider } from 'ethers';

const provider = new BrowserProvider(window.ethereum);
await sdk.connect(provider);
```

#### `disconnect()`

```typescript
disconnect(): void
```

Desconecta do provedor atual.

### Métodos do Contract Manager

#### `getContractManager()`

```typescript
getContractManager(): ContractManager
```

Obtém a instância do gerenciador de contratos.

**Retorna:** instância de ContractManager

**Lança:** `LukasSDKError` se o gerenciador de contratos não tiver sido inicializado

### Métodos utilitários

#### `getOptions()`

```typescript
getOptions(): SDKOptions
```

Obtém as opções de configuração atuais do SDK.

**Retorna:** objeto com as opções do SDK

#### `isInitialized()`

```typescript
isInitialized(): boolean
```

Verifica se o SDK foi inicializado.

**Retorna:** booleano que indica o status da inicialização

#### `getCurrentNetworkType()`

```typescript
getCurrentNetworkType(): 'mainnet' | 'testnet' | 'custom' | 'unknown'
```

Obtém o tipo da rede atual.

**Retorna:** string com o tipo da rede

#### `isTestnet()`

```typescript
isTestnet(): boolean
```

Verifica se a rede atual é uma testnet.

**Retorna:** booleano que indica o status de testnet

## ContractManager

Gerencia interações com contratos inteligentes.

### Métodos de token

#### `getTokenInfo()`

```typescript
async getTokenInfo(): Promise<TokenInfo>
```

Obtém informações sobre o token LUKAS.

**Retorna:** Promise resolvida com as informações do token:
- `name`: Nome do token
- `symbol`: Símbolo do token
- `decimals`: Casas decimais do token
- `totalSupply`: Oferta total
- `address`: Endereço do contrato

#### `getBalance()`

```typescript
async getBalance(address: string): Promise<BigNumber>
```

Obtém o saldo de tokens de um endereço.

**Parâmetros:**
- `address`: Endereço Ethereum

**Retorna:** Promise resolvida com o saldo como string de inteiro decimal.

#### `getAllowance()`

```typescript
async getAllowance(owner: string, spender: string): Promise<BigNumber>
```

Obtém o limite de gasto do token.

**Parâmetros:**
- `owner`: Endereço do proprietário
- `spender`: Endereço autorizado a gastar

**Retorna:** Promise resolvida com o limite de gasto como string de inteiro decimal.

#### `transfer()`

```typescript
async transfer(to: string, amount: BigNumber): Promise<TransactionResponse>
```

Transfere tokens (exige um signatário).

**Parâmetros:**
- `to`: Endereço do destinatário
- `amount`: Quantidade a transferir

**Retorna:** Promise resolvida com a resposta da transação

#### `approve()`

```typescript
async approve(spender: string, amount: BigNumber): Promise<TransactionResponse>
```

Aprova o gasto de tokens (exige um signatário).

**Parâmetros:**
- `spender`: Endereço autorizado a gastar
- `amount`: Quantidade a aprovar

**Retorna:** Promise resolvida com a resposta da transação

### Métodos do oráculo

#### `getFairPrice()`

```typescript
async getFairPrice(): Promise<BigNumber>
```

Obtém o preço justo do oráculo LatAm Basket Index.

**Retorna:** Promise resolvida com o preço justo como string de inteiro decimal.

#### `getBasketComposition()`

```typescript
async getBasketComposition(): Promise<BasketComposition>
```

Obtém a composição da cesta.

**Retorna:** Promise resolvida com a composição da cesta:
- `currencies`: Array de códigos de moedas
- `weights`: Array de pesos (em pontos-base)
- `prices`: Array de preços
- `lastUpdated`: Array dos horários da última atualização

#### `hasStaleFeeds()`

```typescript
async hasStaleFeeds(): Promise<boolean>
```

Verifica se algum feed de preços está desatualizado.

**Retorna:** Promise resolvida com um booleano que indica se há feeds desatualizados

### Métodos do vault

#### `getVaultInfo()`

```typescript
async getVaultInfo(): Promise<VaultInfo>
```

Obtém informações do vault.

**Retorna:** Promise resolvida com as informações do vault:
- `maxMintPerAction`: Emissão máxima por ação
- `maxBuybackPerAction`: Recompra máxima por ação
- `deviationThreshold`: Limite de desvio
- `cooldownPeriod`: Intervalo de espera
- `lastStabilization`: Horário da última estabilização
- `totalMinted`: Quantidade total emitida
- `totalBoughtBack`: Quantidade total recomprada

#### `isAuthorized()`

```typescript
async isAuthorized(address: string): Promise<boolean>
```

Verifica se um endereço está autorizado a realizar operações no vault.

**Parâmetros:**
- `address`: Endereço a verificar

**Retorna:** Promise resolvida com o status de autorização

#### `stabilizeMint()`

```typescript
async stabilizeMint(amount: BigNumber, recipient: string): Promise<TransactionResponse>
```

Realiza uma emissão de estabilização (exige signatário e autorização).

**Parâmetros:**
- `amount`: Quantidade a emitir
- `recipient`: Endereço do destinatário

**Retorna:** Promise resolvida com a resposta da transação

#### `stabilizeBuyback()`

```typescript
async stabilizeBuyback(amount: BigNumber): Promise<TransactionResponse>
```

Realiza uma recompra de estabilização (exige signatário e autorização).

**Parâmetros:**
- `amount`: Quantidade a recomprar

**Retorna:** Promise resolvida com a resposta da transação

### Métodos de instância de contrato

#### `getLukasToken()`

```typescript
getLukasToken(): Contract
```

Obtém a instância do contrato do token LUKAS.

**Retorna:** instância de Contract do ethers

#### `getStabilizerVault()`

```typescript
getStabilizerVault(): Contract
```

Obtém a instância do contrato Stabilizer Vault.

**Retorna:** instância de Contract do ethers

#### `getLatAmBasketIndex()`

```typescript
getLatAmBasketIndex(): Contract
```

Obtém a instância do contrato LatAm Basket Index.

**Retorna:** instância de Contract do ethers

#### `getAddresses()`

```typescript
getAddresses(): ContractAddresses
```

Obtém todos os endereços dos contratos.

**Retorna:** objeto com todos os endereços dos contratos

## Tipos de erro

### LukasSDKError

Classe de erro personalizada para erros do SDK.

```typescript
class LukasSDKError extends Error {
  code: LukasSDKErrorCode;
  details?: any;
}
```

### LukasSDKErrorCode

Enumeração dos códigos de erro:

- `NETWORK_NOT_SUPPORTED`: Rede não compatível
- `NETWORK_CONNECTION_FAILED`: Falha na conexão com a rede
- `PROVIDER_NOT_AVAILABLE`: Provedor indisponível
- `CONTRACT_NOT_DEPLOYED`: Contrato não implantado
- `CONTRACT_CALL_FAILED`: Falha na chamada do contrato
- `TRANSACTION_FAILED`: Falha na transação
- `INVALID_ADDRESS`: Endereço inválido
- `INVALID_AMOUNT`: Quantidade inválida
- `INSUFFICIENT_BALANCE`: Saldo insuficiente
- `INSUFFICIENT_ALLOWANCE`: Limite de gasto insuficiente
- `UNAUTHORIZED`: Operação não autorizada
- `SIGNER_REQUIRED`: Signatário obrigatório

## Definições de tipos

### NetworkConfig

```typescript
interface NetworkConfig {
  chainId: number;
  name: string;
  rpcUrl?: string;
  blockExplorer?: string;
}
```

### ContractAddresses

```typescript
interface ContractAddresses {
  lukasToken: string;
  stabilizerVault: string;
  latAmBasketIndex: string;
  lukasHook: string;
  usdc: string;
}
```

### SDKOptions

```typescript
interface SDKOptions {
  enableCaching?: boolean;
  cacheTimeout?: number;
  retryAttempts?: number;
  retryDelay?: number;
  enableEvents?: boolean;
  logLevel?: 'debug' | 'info' | 'warn' | 'error';
}
```

### TokenInfo

```typescript
interface TokenInfo {
  name: string;
  symbol: string;
  decimals: number;
  totalSupply: BigNumber;
  address: string;
}
```

### VaultInfo

```typescript
interface VaultInfo {
  maxMintPerAction: BigNumber;
  maxBuybackPerAction: BigNumber;
  deviationThreshold: number;
  cooldownPeriod: number;
  lastStabilization: number;
  totalMinted: BigNumber;
  totalBoughtBack: BigNumber;
}
```

### BasketComposition

```typescript
interface BasketComposition {
  currencies: string[];
  weights: number[];
  prices: BigNumber[];
  lastUpdated: number[];
}
```
