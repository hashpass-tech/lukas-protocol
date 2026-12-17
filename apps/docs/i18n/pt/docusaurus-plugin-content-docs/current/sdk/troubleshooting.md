# Solução de problemas

Problemas comuns e soluções ao trabalhar com o Lukas SDK.

## Problemas de instalação

### Módulo não encontrado

**Problema:** `Cannot find module '@lukas-protocol/sdk'`

**Solução:**
1. Verifique se o pacote está instalado:
   ```bash
   npm list @lukas-protocol/sdk
   ```
2. Reinstale, se necessário:
   ```bash
   npm install @lukas-protocol/sdk
   ```
3. Limpe node_modules e reinstale:
   ```bash
   rm -rf node_modules package-lock.json
   npm install
   ```

### Erros de TypeScript

**Problema:** TypeScript compilation errors with SDK types

**Solução:**
1. Verifique se está usando TypeScript 4.5 ou superior
2. Verifique se o `tsconfig.json` inclui as configurações corretas:
   ```json
   {
     "compilerOptions": {
       "target": "ES2020",
       "module": "ESNext",
       "moduleResolution": "node",
       "esModuleInterop": true,
       "skipLibCheck": true
     }
   }
   ```
3. Instale as definições de tipos do ethers:
   ```bash
   npm install --save-dev @types/node
   ```

### Avisos de dependência peer

**Problema:** Peer dependency warnings for `ethers`

**Solução:**
Instale a versão correta do ethers:
```bash
npm install ethers@^6.0.0
```

## Problemas de rede

### Rede não compatível

**Problema:** `LukasSDKError: NETWORK_NOT_SUPPORTED`

**Solução:**
1. Verifique se está usando uma rede compatível (chainId: 80002 para Polygon Amoy)
2. Para redes personalizadas, informe os endereços dos contratos:
   ```typescript
   const sdk = new LukasSDK({
     network: {
       chainId: 31337,
       name: 'localhost',
     },
     contracts: {
       lukasToken: '0x...',
       stabilizerVault: '0x...',
       latAmBasketIndex: '0x...',
       lukasHook: '0x...',
       usdc: '0x...',
     },
   });
   ```

### Falha na conexão com a rede

**Problema:** `LukasSDKError: NETWORK_CONNECTION_FAILED`

**Solução:**
1. Verifique sua conexão com a internet
2. Verifique se o endpoint RPC está acessível:
   ```typescript
   const sdk = new LukasSDK({
     network: {
       chainId: 80002,
       name: 'amoy',
       rpcUrl: 'https://rpc-amoy.polygon.technology',
     },
   });
   ```
3. Tente outro endpoint RPC
4. Verifique se o endpoint RPC tem limites de taxa

### Rede incompatível

**Problema:** Provider network doesn't match configured network

**Solução:**
1. Use a detecção automática:
   ```typescript
   await sdk.autoDetectNetwork();
   ```
2. Ou solicite ao usuário que troque de rede na carteira
3. Monitore as mudanças de rede:
   ```typescript
   sdk.onNetworkMismatch((expected, actual) => {
     alert(`Please switch to network ${expected}`);
   });
   ```

## Problemas com o provedor

### Provedor indisponível

**Problema:** `LukasSDKError: PROVIDER_NOT_AVAILABLE`

**Solução:**
1. Verifique se o MetaMask ou outra carteira está instalada
2. Verifique se o provedor foi inicializado corretamente:
   ```typescript
   if (typeof window.ethereum !== 'undefined') {
     const provider = new BrowserProvider(window.ethereum);
     await sdk.connect(provider);
   } else {
     console.error('Please install MetaMask');
   }
   ```

### Signatário necessário

**Problema:** `LukasSDKError: SIGNER_REQUIRED`

**Solução:**
1. Conecte um provedor de carteira:
   ```typescript
   const provider = new BrowserProvider(window.ethereum);
   await sdk.connect(provider);
   ```
2. Verifique se está no modo somente leitura:
   ```typescript
   if (sdk.isReadOnly()) {
     console.log('Please connect your wallet');
   }
   ```

### Solicitação rejeitada pelo usuário

**Problema:** User rejected the connection request in their wallet

**Solução:**
1. Trate a rejeição de forma adequada:
   ```typescript
   try {
     await sdk.connect(provider);
   } catch (error) {
     if (error.code === 4001) {
       console.log('User rejected the request');
     }
   }
   ```
2. Forneça instruções claras ao usuário
3. Adicione um mecanismo de novas tentativas

## Problemas com contratos

### Contrato não implantado

**Problema:** `LukasSDKError: CONTRACT_NOT_DEPLOYED`

**Solução:**
1. Verifique se está na rede correta
2. Verifique se os contratos estão implantados nesta rede
3. Para redes personalizadas, informe manualmente os endereços dos contratos

### Falha na chamada do contrato

**Problema:** `LukasSDKError: CONTRACT_CALL_FAILED`

**Solução:**
1. Verifique se o método existe no contrato
2. Verifique se você tem as permissões corretas
3. Verifique se está passando parâmetros válidos
4. Verifique se o contrato está pausado ou tem restrições

### Falha na transação

**Problema:** Transaction reverts or fails

**Solução:**
1. Consulte a mensagem de erro para identificar o motivo do revert:
   ```typescript
   try {
     const tx = await contractManager.transfer(to, amount);
     await tx.wait();
   } catch (error) {
     console.error('Transaction failed:', error.message);
   }
   ```
2. Causas comuns:
   - Saldo insuficiente
   - Limite de gasto insuficiente
   - Limite de gas muito baixo
   - Derrapagem muito alta
3. Verifique os parâmetros da transação antes de enviá-la

## Problemas de saldo e limite de gasto

### Saldo insuficiente

**Problema:** `LukasSDKError: INSUFFICIENT_BALANCE`

**Solução:**
1. Verifique o saldo antes da transação:
   ```typescript
   const balance = await contractManager.getBalance(address);
   if (BigInt(balance) < BigInt(amount)) {
     console.error('Insufficient balance');
   }
   ```
2. Verifique se está consultando o endereço correto
3. Verifique se a quantidade considera as casas decimais

### Limite de gasto insuficiente

**Problema:** `LukasSDKError: INSUFFICIENT_ALLOWANCE`

**Solução:**
1. Aprove os tokens antes de usar transferFrom:
   ```typescript
   // First approve
   const approveTx = await contractManager.approve(spender, amount);
   await approveTx.wait();

   // Then transfer
   const transferTx = await contractManager.transferFrom(from, to, amount);
   await transferTx.wait();
   ```
2. Verifique o limite de gasto atual:
   ```typescript
   const allowance = await contractManager.getAllowance(owner, spender);
   console.log('Current allowance:', allowance.toString());
   ```

## Problemas de dados

### Endereço inválido

**Problema:** `LukasSDKError: INVALID_ADDRESS`

**Solução:**
1. Verifique o formato do endereço (deve ser um endereço Ethereum válido)
2. Use os utilitários do ethers para validar:
   ```typescript
   import { isAddress } from 'ethers';

   if (!isAddress(address)) {
     console.error('Invalid address');
   }
   ```
3. Verifique se há erros de digitação ou caracteres ausentes

### Quantidade inválida

**Problema:** `LukasSDKError: INVALID_AMOUNT`

**Solução:**
1. Verifique se a quantidade é um BigNumber válido
2. Verifique se há valores negativos
3. Verifique as casas decimais:
   ```typescript
   import { parseUnits } from 'ethers';

   const amount = parseUnits('100', 18); // 100 tokens with 18 decimals
   ```

### Dados desatualizados

**Problema:** Price feeds or data appears outdated

**Solução:**
1. Verifique se há feeds desatualizados:
   ```typescript
   const hasStale = await contractManager.hasStaleFeeds();
   if (hasStale) {
     console.warn('Some price feeds are stale');
   }
   ```
2. Desative o cache para dados em tempo real:
   ```typescript
   const sdk = new LukasSDK({
     network: { chainId: 80002, name: 'amoy' },
     options: {
       enableCaching: false,
     },
   });
   ```
3. Reduza o tempo de expiração do cache:
   ```typescript
   options: {
     cacheTimeout: 5000, // 5 seconds
   }
   ```

## Problemas de desempenho

### Tempos de resposta lentos

**Problema:** SDK methods take too long to respond

**Solução:**
1. Ative o cache:
   ```typescript
   options: {
     enableCaching: true,
     cacheTimeout: 30000,
   }
   ```
2. Use um endpoint RPC mais rápido
3. Agrupe várias chamadas quando possível
4. Verifique a latência da rede

### Custos de gas altos

**Problema:** Transactions have unexpectedly high gas costs

**Solução:**
1. Verifique o preço do gas antes de enviar:
   ```typescript
   const feeData = await provider.getFeeData();
   console.log('Gas price:', feeData.gasPrice);
   ```
2. Aguarde preços de gas mais baixos
3. Use a estimativa de gas:
   ```typescript
   const estimatedGas = await contract.transfer.estimateGas(to, amount);
   ```

## Problemas de integração com React

### Erro ReactCurrentDispatcher (corrigido na v0.2.22)

**Problema:** `TypeError: can't access property "ReactCurrentDispatcher", h is undefined`

**Solução:**
Esse problema foi corrigido no SDK v0.2.22. Atualize para a versão mais recente:
```bash
npm install @lukas-protocol/sdk@^0.2.22
```

A correção envolveu:
1. Externalizar `react/jsx-runtime` na compilação do SDK
2. Usar inicialização tardia do contexto para impedir chamadas de hooks durante o carregamento do módulo

### Erros de incompatibilidade de hidratação

**Problema:** Server/client HTML mismatch with SDK components

**Solução:**
1. Use a diretiva `'use client'` nos componentes que usam o SDK:
   ```typescript
   'use client';

   import { useLukasSDK } from '@lukas-protocol/sdk/react';
   ```
2. Para componentes com cálculos dinâmicos, verifique se estão montados:
   ```typescript
   const [mounted, setMounted] = useState(false);
   useEffect(() => { setMounted(true); }, []);
   if (!mounted) return null;
   ```

### Hooks não funcionam

**Problema:** React hooks not updating or causing errors

**Solução:**
1. Verifique se o SDK foi inicializado corretamente no contexto
2. Verifique se a limpeza está sendo feita corretamente:
   ```typescript
   useEffect(() => {
     const unsubscribe = sdk.onNetworkChange(handler);
     return () => unsubscribe();
   }, []);
   ```
3. Verifique a compatibilidade da versão do React (é necessário React 16.8 ou superior)

### Estado não é atualizado

**Problema:** Component state not updating with SDK data

**Solução:**
1. Use o tratamento assíncrono adequado:
   ```typescript
   useEffect(() => {
     let mounted = true;

     async function fetchData() {
       const data = await sdk.getContractManager().getTokenInfo();
       if (mounted) {
         setTokenInfo(data);
       }
     }

     fetchData();
     return () => { mounted = false; };
   }, []);
   ```
2. Verifique se há condições de corrida
3. Use arrays de dependências adequados

## Dicas de depuração

### Ativar logs de depuração

```typescript
const sdk = new LukasSDK({
  network: { chainId: 80002, name: 'amoy' },
  options: {
    logLevel: 'debug',
  },
});
```

### Verificar o status do SDK

```typescript
console.log('Initialized:', sdk.isInitialized());
console.log('Read-only:', sdk.isReadOnly());
console.log('Network:', sdk.getNetworkInfo());
console.log('Provider:', sdk.getProvider());
console.log('Signer:', sdk.getSigner());
```

### Inspecionar endereços dos contratos

```typescript
const addresses = sdk.getContractManager().getAddresses();
console.log('Contract addresses:', addresses);
```

### Monitorar mudanças de rede

```typescript
sdk.onNetworkChange((networkInfo) => {
  console.log('Network changed:', networkInfo);
});

sdk.onNetworkMismatch((expected, actual) => {
  console.warn('Network mismatch:', { expected, actual });
});

sdk.startNetworkMonitoring();
```

## Como obter ajuda

Se ainda estiver enfrentando problemas:

1. **Consulte a documentação**: veja a [Referência da API](./api-reference.md) e os [Exemplos](./examples.md)
2. **Pesquise problemas existentes**: consulte as [issues do GitHub](https://github.com/hashpass-tech/lukas-protocol/issues)
3. **Abra uma nova issue**: informe:
   - Versão do SDK
   - Rede e ID da rede
   - Trecho de código que reproduza o problema
   - Mensagens de erro e rastreamentos de pilha
   - Versão do navegador/Node.js
4. **Participe da comunidade**: faça perguntas no nosso Discord ou Telegram

## Mensagens de erro comuns

| Mensagem de erro | Causa | Solução |
|--------------|-------|----------|
| "Network not supported" | ID de rede inválido | Use uma rede compatível ou informe contratos personalizados |
| "Signer required" | Nenhuma carteira conectada | Conecte um provedor de carteira |
| "Insufficient balance" | Tokens insuficientes | Verifique o saldo antes da transação |
| "Insufficient allowance" | Tokens aprovados insuficientes | Aprove os tokens primeiro |
| "Transaction failed" | Revert do contrato | Verifique o motivo do revert e os parâmetros |
| "Provider not available" | Nenhuma carteira instalada | Instale MetaMask ou outra carteira |
| "Contract not deployed" | Rede incorreta | Troque para a rede correta |
| "Invalid address" | Endereço malformado | Verifique o formato do endereço |
| "Network connection failed" | Problema de RPC | Verifique o endpoint RPC e a conexão com a internet |
| "Unauthorized" | Permissões ausentes | Verifique o status de autorização |
