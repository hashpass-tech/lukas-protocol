# Referencia de la API

Referencia completa de la API del SDK de Lukas.

## LukasSDK

La clase principal del cliente del SDK.

### Constructor

```typescript
constructor(config: LukasSDKConfig)
```

Crea una nueva instancia del SDK de Lukas.

**Parámetros:**
- `config`: Objeto de configuración
  - `network`: Configuración de la red
    - `chainId`: ID de cadena de la red (por ejemplo, 80002 para Polygon Amoy)
    - `name`: Nombre de la red
    - `rpcUrl?`: URL opcional del endpoint RPC
    - `blockExplorer?`: URL opcional del explorador de bloques
  - `provider?`: Provider opcional de ethers para conectar la billetera
  - `contracts?`: Direcciones de contratos personalizadas opcionales
  - `options?`: Opciones opcionales del SDK

**Ejemplo:**
```typescript
const sdk = new LukasSDK({
  network: {
    chainId: 80002,
    name: 'amoy',
  },
});
```

### Métodos de red

#### `getNetworkInfo()`

```typescript
getNetworkInfo(): NetworkInfo
```

Devuelve información sobre la red actual.

**Devuelve:** un objeto `NetworkInfo` que contiene:
- `chainId`: ID de cadena de la red
- `name`: Nombre de la red
- `rpcUrl`: URL del endpoint RPC
- `blockExplorer?`: URL del explorador de bloques
- `contracts`: Direcciones de contratos

#### `switchNetwork()`

```typescript
async switchNetwork(
  networkId: number,
  customContracts?: Partial<ContractAddresses>,
  networkOptions?: { name?: string; rpcUrl?: string; blockExplorer?: string }
): Promise<NetworkInfo>
```

Cambia a otra red.

**Parámetros:**
- `networkId`: ID de cadena de la red de destino
- `customContracts?`: Direcciones de contratos personalizadas opcionales
- `networkOptions?`: Configuración opcional de la red

**Devuelve:** una promesa que se resuelve con la información de la nueva red

**Ejemplo:**
```typescript
await sdk.switchNetwork(80002);
```

#### `autoDetectNetwork()`

```typescript
async autoDetectNetwork(): Promise<NetworkInfo | null>
```

Detecta automáticamente la red del proveedor y cambia a ella.

**Devuelve:** una promesa que se resuelve con la información de la red detectada o con `null`

#### `validateNetwork()`

```typescript
async validateNetwork(): Promise<{
  isValid: boolean;
  expected?: number;
  actual?: number;
}>
```

Valida que la red actual coincida con la red del proveedor.

**Devuelve:** un objeto con el resultado de la validación

#### `addCustomNetwork()`

```typescript
async addCustomNetwork(
  config: NetworkConfig & { contracts: ContractAddresses }
): Promise<NetworkInfo>
```

Agrega una red personalizada y cambia a ella.

**Parámetros:**
- `config`: Configuración de red con las direcciones de los contratos

**Devuelve:** una promesa que se resuelve con la información de la nueva red

#### `onNetworkChange()`

```typescript
onNetworkChange(listener: (networkInfo: NetworkInfo) => void): () => void
```

Se suscribe a los eventos de cambio de red.

**Parámetros:**
- `listener`: Función de callback que se llama cuando cambia la red

**Devuelve:** una función para cancelar la suscripción

**Ejemplo:**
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

Se suscribe a los eventos de discrepancia de red.

**Parámetros:**
- `listener`: Función de callback que se llama cuando se detecta una discrepancia de red

**Devuelve:** una función para cancelar la suscripción

#### `startNetworkMonitoring()`

```typescript
startNetworkMonitoring(intervalMs?: number): void
```

Inicia la supervisión automática de la red.

**Parámetros:**
- `intervalMs?`: Intervalo de supervisión opcional en milisegundos (predeterminado: 5000)

#### `stopNetworkMonitoring()`

```typescript
stopNetworkMonitoring(): void
```

Detiene la supervisión automática de la red.

#### `isNetworkMonitoringActive()`

```typescript
isNetworkMonitoringActive(): boolean
```

Comprueba si la supervisión de la red está activa.

**Devuelve:** un valor booleano que indica el estado de la supervisión

### Métodos del proveedor

#### `getProvider()`

```typescript
getProvider(): Provider | null
```

Obtiene el proveedor actual.

**Devuelve:** un Provider de ethers o `null` si no hay conexión

#### `getSigner()`

```typescript
getSigner(): Signer | null
```

Obtiene el firmante actual.

**Devuelve:** un Signer de ethers o `null` si no está disponible

#### `requireSigner()`

```typescript
requireSigner(): Signer
```

Requiere un firmante y genera un error si no está disponible.

**Devuelve:** un Signer de ethers

**Lanza:** `LukasSDKError` con el código `SIGNER_REQUIRED` si no hay ningún firmante disponible

#### `isReadOnly()`

```typescript
isReadOnly(): boolean
```

Comprueba si el SDK está en modo de solo lectura.

**Devuelve:** un valor booleano que indica si está en modo de solo lectura

#### `connect()`

```typescript
async connect(provider?: Provider): Promise<void>
```

Se conecta a un proveedor de billetera.

**Parámetros:**
- `provider?`: Provider opcional de ethers (si no se proporciona, usa el existente)

**Ejemplo:**
```typescript
import { BrowserProvider } from 'ethers';

const provider = new BrowserProvider(window.ethereum);
await sdk.connect(provider);
```

#### `disconnect()`

```typescript
disconnect(): void
```

Se desconecta del proveedor actual.

### Métodos del administrador de contratos

#### `getContractManager()`

```typescript
getContractManager(): ContractManager
```

Obtiene la instancia del administrador de contratos.

**Devuelve:** una instancia de `ContractManager`

**Lanza:** `LukasSDKError` si el administrador de contratos no está inicializado

### Métodos de utilidad

#### `getOptions()`

```typescript
getOptions(): SDKOptions
```

Obtiene las opciones de configuración actuales del SDK.

**Devuelve:** un objeto con las opciones del SDK

#### `isInitialized()`

```typescript
isInitialized(): boolean
```

Comprueba si el SDK está inicializado.

**Devuelve:** un valor booleano que indica el estado de inicialización

#### `getCurrentNetworkType()`

```typescript
getCurrentNetworkType(): 'mainnet' | 'testnet' | 'custom' | 'unknown'
```

Obtiene el tipo de red actual.

**Devuelve:** una cadena con el tipo de red

#### `isTestnet()`

```typescript
isTestnet(): boolean
```

Comprueba si la red actual es una red de prueba.

**Devuelve:** un valor booleano que indica si es una red de prueba

## ContractManager

Administra las interacciones con los contratos inteligentes.

### Métodos de tokens

#### `getTokenInfo()`

```typescript
async getTokenInfo(): Promise<TokenInfo>
```

Obtiene información del token LUKAS.

**Devuelve:** una promesa que se resuelve con la información del token:
- `name`: Nombre del token
- `symbol`: Símbolo del token
- `decimals`: Decimales del token
- `totalSupply`: Suministro total
- `address`: Dirección del contrato

#### `getBalance()`

```typescript
async getBalance(address: string): Promise<BigNumber>
```

Obtiene el saldo de tokens de una dirección.

**Parámetros:**
- `address`: Dirección de Ethereum

**Devuelve:** una promesa que se resuelve con el saldo como una cadena que representa un entero. El tipo `BigNumber` del SDK es un alias de `BigNumberish` de ethers; compara los valores con `BigInt(balance)` o con una biblioteca de aritmética decimal en lugar de llamar métodos de BigNumber sobre la cadena devuelta.

#### `getAllowance()`

```typescript
async getAllowance(owner: string, spender: string): Promise<BigNumber>
```

Obtiene la asignación de tokens.

**Parámetros:**
- `owner`: Dirección del propietario
- `spender`: Dirección autorizada para gastar

**Devuelve:** una promesa que se resuelve con la asignación como `BigNumber`

#### `transfer()`

```typescript
async transfer(to: string, amount: BigNumber): Promise<TransactionResponse>
```

Transfiere tokens (requiere un firmante).

**Parámetros:**
- `to`: Dirección del destinatario
- `amount`: Cantidad que se transferirá

**Devuelve:** una promesa que se resuelve con la respuesta de la transacción

#### `approve()`

```typescript
async approve(spender: string, amount: BigNumber): Promise<TransactionResponse>
```

Aprueba el gasto de tokens (requiere un firmante).

**Parámetros:**
- `spender`: Dirección autorizada para gastar
- `amount`: Cantidad que se aprobará

**Devuelve:** una promesa que se resuelve con la respuesta de la transacción

### Métodos del oráculo

#### `getFairPrice()`

```typescript
async getFairPrice(): Promise<BigNumber>
```

Obtiene el precio justo del oráculo LatAm Basket Index.

**Devuelve:** una promesa que se resuelve con el precio justo como `BigNumber`

#### `getBasketComposition()`

```typescript
async getBasketComposition(): Promise<BasketComposition>
```

Obtiene la composición de la cesta.

**Devuelve:** una promesa que se resuelve con la composición de la cesta:
- `currencies`: Arreglo de códigos de moneda
- `weights`: Arreglo de ponderaciones (en puntos básicos)
- `prices`: Arreglo de precios
- `lastUpdated`: Arreglo de marcas de tiempo de la última actualización

#### `hasStaleFeeds()`

```typescript
async hasStaleFeeds(): Promise<boolean>
```

Comprueba si algún feed de precios está desactualizado.

**Devuelve:** una promesa que se resuelve con un valor booleano que indica si hay feeds desactualizados

### Métodos de la bóveda

#### `getVaultInfo()`

```typescript
async getVaultInfo(): Promise<VaultInfo>
```

Obtiene información de la bóveda.

**Devuelve:** una promesa que se resuelve con la información de la bóveda:
- `maxMintPerAction`: Cantidad máxima que se puede acuñar por acción
- `maxBuybackPerAction`: Cantidad máxima de recompra por acción
- `deviationThreshold`: Umbral de desviación
- `cooldownPeriod`: Período de espera
- `lastStabilization`: Marca de tiempo de la última estabilización
- `totalMinted`: Cantidad total acuñada
- `totalBoughtBack`: Cantidad total recomprada

#### `isAuthorized()`

```typescript
async isAuthorized(address: string): Promise<boolean>
```

Comprueba si una dirección está autorizada para operar en la bóveda.

**Parámetros:**
- `address`: Dirección que se comprobará

**Devuelve:** una promesa que se resuelve con el estado de autorización

#### `stabilizeMint()`

```typescript
async stabilizeMint(amount: BigNumber, recipient: string): Promise<TransactionResponse>
```

Realiza una acuñación de estabilización (requiere firmante y autorización).

**Parámetros:**
- `amount`: Cantidad que se acuñará
- `recipient`: Dirección del destinatario

**Devuelve:** una promesa que se resuelve con la respuesta de la transacción

#### `stabilizeBuyback()`

```typescript
async stabilizeBuyback(amount: BigNumber): Promise<TransactionResponse>
```

Realiza una recompra de estabilización (requiere firmante y autorización).

**Parámetros:**
- `amount`: Cantidad que se recomprará

**Devuelve:** una promesa que se resuelve con la respuesta de la transacción

### Métodos de instancias de contratos

#### `getLukasToken()`

```typescript
getLukasToken(): Contract
```

Obtiene la instancia del contrato del token LUKAS.

**Devuelve:** una instancia de `Contract` de ethers

#### `getStabilizerVault()`

```typescript
getStabilizerVault(): Contract
```

Obtiene la instancia del contrato Stabilizer Vault.

**Devuelve:** una instancia de `Contract` de ethers

#### `getLatAmBasketIndex()`

```typescript
getLatAmBasketIndex(): Contract
```

Obtiene la instancia del contrato LatAm Basket Index.

**Devuelve:** una instancia de `Contract` de ethers

#### `getAddresses()`

```typescript
getAddresses(): ContractAddresses
```

Obtiene todas las direcciones de contratos.

**Devuelve:** un objeto que contiene todas las direcciones de contratos

## Tipos de errores

### LukasSDKError

Clase de error personalizada para los errores del SDK.

```typescript
class LukasSDKError extends Error {
  code: LukasSDKErrorCode;
  details?: any;
}
```

### LukasSDKErrorCode

Enumeración de códigos de error:

- `NETWORK_NOT_SUPPORTED`: Red no compatible
- `NETWORK_CONNECTION_FAILED`: Falló la conexión a la red
- `PROVIDER_NOT_AVAILABLE`: Proveedor no disponible
- `CONTRACT_NOT_DEPLOYED`: Contrato no desplegado
- `CONTRACT_CALL_FAILED`: Falló la llamada al contrato
- `TRANSACTION_FAILED`: La transacción falló
- `INVALID_ADDRESS`: Dirección no válida
- `INVALID_AMOUNT`: Cantidad no válida
- `INSUFFICIENT_BALANCE`: Saldo insuficiente
- `INSUFFICIENT_ALLOWANCE`: Asignación insuficiente
- `UNAUTHORIZED`: Operación no autorizada
- `SIGNER_REQUIRED`: Se requiere un firmante

## Definiciones de tipos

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
