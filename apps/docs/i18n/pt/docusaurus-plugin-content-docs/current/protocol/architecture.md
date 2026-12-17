---
sidebar_position: 3
---

# Arquitetura técnica

Análise detalhada da implementação técnica do protocolo LUKAS. O diagrama de fontes de dados abaixo descreve a arquitetura prevista com feeds externos; a configuração-base atual da Sepolia usa, em vez disso, feeds AMM sintéticos do projeto.

> **Status da arquitetura:** O hook do Uniswap v4 mostrado aqui é um protótipo do repositório, não um componente obrigatório do LPI nem uma arquitetura de produção selecionada. O cálculo do LPI pode ser publicado separadamente. Consulte a [revisão de arquitetura versionada](https://github.com/hashpass-tech/lukas-protocol/blob/main/packages/manuscript/docs/ARCHITECTURE_REVIEW.md).

## Implementação atual do hook e do rebalanceamento

O fluxo implementado no código atual tem limites diferentes dos diagramas antigos de emissão/queima apresentados adiante nesta página:

```mermaid
flowchart LR
  P[Uniswap v4 LUKAS/USDC pool] --> H[UUPS hook proxy]
  H --> S[Tick TWAP and deviation signal]
  S --> K[Authorized keeper]
  K --> E[Paused-by-default bounded executor]
  E --> P
  B[LatAmBasketIndex] --> H
  B --> E
```

O hook valida o par LUKAS/USDC, registra observações de ticks e emite sinais de desvio e rebalanceamento. O executor verifica se os feeds da cesta estão atualizados, se o TWAP amadureceu, o desvio, os limites de entrada de tokens, o intervalo de espera e a saída mínima; em seguida, faz uma troca de entrada exata pelo PoolManager. Acima da referência, chama `StabilizerVault` para emitir uma quantidade limitada de LUKAS e devolve o valor recebido em USDC; abaixo da referência, retira uma quantidade limitada de USDC, compra LUKAS e chama o vault para queimá-los. O executor inicia pausado e exige configuração pelo proprietário antes do uso.

Em 2026-12-17, passaram localmente 6 testes de hook/atualização e 3 do ciclo completo, com feeds sintéticos e o PoolManager incluído no repositório. Eles não são testes da Sepolia. O hook UUPS, o executor e o pool LUKAS/USDC ainda não foram implantados na Sepolia. Os diagramas abaixo que mostram ações automáticas do vault descrevem um design conceitual anterior, não a implementação atual. Consulte [atualização do hook e rebalanceamento](../contracts/hook-upgradeability-and-rebalancing).

## Visão geral do sistema

```
┌─────────────────────────────────────────────────────────────────────┐
│                    EXTERNAL DATA SOURCES                            │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐       │
│  │Chainlink│ │Chainlink│ │Chainlink│ │Chainlink│ │Chainlink│       │
│  │BRL/USD  │ │MXN/USD  │ │COP/USD  │ │CLP/USD  │ │ARS/USD  │       │
│  └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘       │
└───────┼──────────┼──────────┼──────────┼──────────┼────────────────┘
        │          │          │          │          │
        └──────────┴──────────┼──────────┴──────────┘
                              ▼
┌─────────────────────────────────────────────────────────────────────┐
│                       ORACLE LAYER                                  │
│                 ┌─────────────────────┐                             │
│                 │  LatAmBasketIndex   │                             │
│                 │  (Price Aggregator) │                             │
│                 └──────────┬──────────┘                             │
│                            │ Fair Price                             │
└────────────────────────────┼────────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      CORE PROTOCOL                                  │
│  ┌─────────────────┐              ┌─────────────────┐               │
│  │   LukasToken    │◀────────────▶│ StabilizerVault │               │
│  │    (ERC-20)     │  mint/burn   │  (Reference Vault)  │               │
│  └─────────────────┘              └────────┬────────┘               │
│                                            │                        │
│                                   ┌────────▼────────┐               │
│                                   │   LukasHook     │               │
│                                   │   (V4 Hook)     │               │
│                                   └────────┬────────┘               │
└────────────────────────────────────────────┼────────────────────────┘
                                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      DEX INTEGRATION                                │
│  ┌─────────────────┐              ┌─────────────────┐               │
│  │   PoolManager   │◀────────────▶│  LUKAS/USDC     │               │
│  │  (Uniswap V4)   │              │     Pool        │               │
│  └─────────────────┘              └─────────────────┘               │
└─────────────────────────────────────────────────────────────────────┘
                                             │
┌────────────────────────────────────────────▼────────────────────────┐
│                      CLIENT LAYER                                   │
│  ┌─────────────────┐              ┌─────────────────┐               │
│  │    Lukas SDK    │◀─────────────│    Web App      │               │
│  │   (TypeScript)  │              │   (Next.js)     │               │
│  └─────────────────┘              └─────────────────┘               │
└─────────────────────────────────────────────────────────────────────┘
```

## Arquitetura dos contratos inteligentes

### LukasToken (ERC-20)

O contrato central do token, com recursos adicionais:

```solidity
interface ILukasToken {
    // Standard ERC-20
    function transfer(address to, uint256 amount) external returns (bool);
    function approve(address spender, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);

    // Extended functionality
    function mint(address to, uint256 amount) external; // Only StabilizerVault
    function burn(uint256 amount) external;
    function burnFrom(address from, uint256 amount) external;
}
```

**Principais recursos:**
- Compatibilidade padrão com ERC-20
- Emissão controlada (apenas por contratos autorizados)
- Recurso de queima pública
- Precisão de 18 casas decimais

### LatAmBasketIndex (oráculo)

Agrega os feeds de moedas configurados e calcula o valor justo. Na Sepolia, a cesta de teste atual lê feeds de `SyntheticPesoAMM` do projeto, abastecidos com tokens de teste públicos da Sera; as proporções das reservas dos pools fornecem preços controlados para testes, não valores cambiais independentes:

```
┌──────────────────────────────────────────────────────────────────┐
│                    PRICE QUERY FLOW                              │
├──────────────────────────────────────────────────────────────────┤
│                                                                  │
│  User                  LatAmBasketIndex         Chainlink        │
│   │                          │                      │            │
│   │ getLukasFairPriceInUSDC()│                      │            │
│   │─────────────────────────▶│                      │            │
│   │                          │  getLatestPrice(BRL) │            │
│   │                          │─────────────────────▶│            │
│   │                          │  getLatestPrice(MXN) │            │
│   │                          │─────────────────────▶│            │
│   │                          │  getLatestPrice(COP) │            │
│   │                          │─────────────────────▶│            │
│   │                          │  getLatestPrice(CLP) │            │
│   │                          │─────────────────────▶│            │
│   │                          │  getLatestPrice(ARS) │            │
│   │                          │─────────────────────▶│            │
│   │                          │◀─────────────────────│            │
│   │                          │  prices[]            │            │
│   │                          │                      │            │
│   │                          │ calculateWeighted()  │            │
│   │                          │──────────┐           │            │
│   │                          │          │           │            │
│   │                          │◀─────────┘           │            │
│   │◀─────────────────────────│                      │            │
│   │  fairPriceUSDC (1e18)    │                      │            │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
```

**Principais funções:**
```solidity
interface ILatAmBasketIndex {
    function getIndexUSD() external view returns (uint256);           // 1e8 format
    function getLukasFairPriceInUSDC() external view returns (uint256); // 1e18 format
    function getCurrencyPrice(string memory symbol) external view returns (uint256);
    function getBasketComposition() external view returns (BasketData memory);
    function hasStaleFeeds() external view returns (bool);
}
```

### StabilizerVault

Protótipo de resposta da oferta em relação à referência do LPI (sem garantia de preço):

> Este diagrama é conceitual. O código atual usa um executor controlado por operador e chamado separadamente; o hook, o executor e o pool LUKAS/USDC atuais não constam como implantados na Sepolia. Uma operação bem-sucedida não provaria convergência para a referência.

```
┌─────────────────────────────────────────────────────────────────┐
│                 REFERENCE RESPONSE (CONCEPTUAL)                     │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│    ┌──────────────┐                                             │
│    │  MONITORING  │◀───────────────────────────────────┐        │
│    └──────┬───────┘                                    │        │
│           │ Price Update                               │        │
│           ▼                                            │        │
│    ┌──────────────┐     Within Threshold    ┌─────────┴──────┐ │
│    │   CHECK      │────────────────────────▶│  NO ACTION     │ │
│    │  DEVIATION   │                         └────────────────┘ │
│    └──────┬───────┘                                             │
│           │ Exceeds Threshold                                   │
│           ▼                                                     │
│    ┌──────────────┐     In Cooldown         ┌────────────────┐ │
│    │   CHECK      │────────────────────────▶│  WAIT          │ │
│    │  COOLDOWN    │                         └────────────────┘ │
│    └──────┬───────┘                                             │
│           │ Cooldown Passed                                     │
│           ▼                                                     │
│    ┌──────────────┐                                             │
│    │  STABILIZE   │                                             │
│    └──────┬───────┘                                             │
│           │                                                     │
│     ┌─────┴─────┐                                               │
│     ▼           ▼                                               │
│  Price > LPI  Price < LPI                                     │
│     │           │                                               │
│     ▼           ▼                                               │
│  MINT &      BUY &                                              │
│  SELL        BURN                                               │
│     │           │                                               │
│     └─────┬─────┘                                               │
│           │                                                     │
│           ▼                                                     │
│    ┌──────────────┐                                             │
│    │   UPDATE     │─────────────────────────────────────────────┘
│    │  COOLDOWN    │                                             │
│    └──────────────┘                                             │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Principais parâmetros:**

Estes valores pertencem a um modelo conceitual anterior; não comprovam que sejam parâmetros de produção implantados.
| Parâmetro | Valor | Descrição |
|-----------|-------|-------------|
| `deviationThreshold` | 200 (2%) | Desvio mínimo para acionar |
| `cooldownPeriod` | 3600 (1 hora) | Intervalo entre operações |
| `maxStabilizationAmount` | 10,000 LUKAS | Máximo por operação |

### LukasHook (Uniswap V4)

Registra observações de trocas e emite sinais de desvio. Um keeper autorizado precisa chamar o executor separadamente; o hook não inicia nem executa o rebalanceamento.

```
┌─────────────────────────────────────────────────────────────────┐
│                    HOOK SWAP FLOW                               │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  User      Pool       LukasHook    Oracle      Vault            │
│   │         │            │           │           │              │
│   │ swap()  │            │           │           │              │
│   │────────▶│            │           │           │              │
│   │         │ afterSwap()│           │           │              │
│   │         │───────────▶│           │           │              │
│   │         │            │ getFairPrice()        │              │
│   │         │            │──────────▶│           │              │
│   │         │            │◀──────────│           │              │
│   │         │            │           │           │              │
│   │         │            │ getMarketPrice()      │              │
│   │         │            │◀──────────│           │              │
│   │         │            │           │           │              │
│   │         │            │ calculateDeviation()  │              │
│   │         │            │──────┐    │           │              │
│   │         │            │◀─────┘    │           │              │
│   │         │            │           │           │              │
│   │         │            │ [if deviation > 2%]   │              │
│   │         │            │ triggerStabilization()│              │
│   │         │            │───────────────────────▶              │
│   │         │            │           │           │              │
│   │         │◀───────────│           │           │              │
│   │◀────────│            │           │           │              │
│   │ complete│            │           │           │              │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## Fluxo de dados

### Fluxo de atualização de preços

```
Chainlink Updates ──▶ LatAmBasketIndex ──▶ Price Changed?
                                               │
                              ┌────────────────┴────────────────┐
                              ▼                                 ▼
                           [YES]                              [NO]
                              │                                 │
                              ▼                                 ▼
                     Emit PriceUpdated                     No Action
                              │
                              ▼
                     LukasHook Monitors
                              │
                              ▼
                     Deviation > 2%?
                              │
              ┌───────────────┴───────────────┐
              ▼                               ▼
           [YES]                            [NO]
              │                               │
              ▼                               ▼
    Emit Deviation Signal            Continue Monitoring
```

### Resposta conceitual ao desvio da referência

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                 │
│                    Deviation Detected                           │
│                           │                                     │
│                           ▼                                     │
│                   ┌───────────────┐                             │
│                   │ Price vs LPI │                             │
│                   └───────┬───────┘                             │
│                           │                                     │
│           ┌───────────────┴───────────────┐                     │
│           ▼                               ▼                     │
│     Price ABOVE                     Price BELOW                 │
│           │                               │                     │
│           ▼                               ▼                     │
│     Mint LUKAS                    Use configured USDC              │
│           │                               │                     │
│           ▼                               ▼                     │
│     Sell to Pool                   Buy from Pool                │
│           │                               │                     │
│           ▼                               ▼                     │
│    Price may decrease                  Burn LUKAS                  │
│           │                               │                     │
│           │                               ▼                     │
│           │                        May increase              │
│           │                               │                     │
│           └───────────────┬───────────────┘                     │
│                           ▼                                     │
│                    ┌─────────────┐                              │
│                    │ SEM GARANTIA │                              │
│                    └─────────────┘                              │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## Modelo de segurança

### Estabilização criptografada com FHENIX (fases 2.1 a 2.4)

O protocolo agora inclui criptografia FHENIX opcional para parâmetros críticos:

```
┌─────────────────────────────────────────────────────────────────┐
│              FHENIX ENCRYPTION ARCHITECTURE                     │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │         Encryption Orchestration Layer                   │  │
│  │  (Routes operations to encrypted or unencrypted paths)   │  │
│  └────────────────────┬─────────────────────────────────────┘  │
│                       │                                         │
│        ┌──────────────┼──────────────┐                          │
│        │              │              │                          │
│  ┌─────▼──────┐ ┌────▼────────┐ ┌──▼──────────────┐            │
│  │ Encrypted  │ │ Encrypted   │ │ Encrypted      │            │
│  │ Mint       │ │ Peg Dev     │ │ Curve Params   │            │
│  │ Ceiling    │ │ Sensitivity │ │                │            │
│  └─────┬──────┘ └────┬────────┘ └──┬──────────────┘            │
│        │             │             │                           │
│        └─────────────┼─────────────┘                           │
│                      │                                         │
│  ┌───────────────────▼───────────────────────────────────┐    │
│  │      FHENIX Computation Engine                        │    │
│  │  • Homomorphic Addition                               │    │
│  │  • Homomorphic Scalar Multiplication                  │    │
│  │  • Homomorphic Comparison                             │    │
│  │  • Homomorphic Polynomial Evaluation                  │    │
│  └───────────────────┬───────────────────────────────────┘    │
│                      │                                         │
│  ┌───────────────────▼───────────────────────────────────┐    │
│  │    FHENIX Encryption/Decryption Layer                 │    │
│  │  • Key Management & Rotation                          │    │
│  │  • Multi-sig Decryption                               │    │
│  │  • Authorization & Audit Logging                      │    │
│  └───────────────────────────────────────────────────────┘    │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Principais recursos:**
- 🔐 Suporte à descriptografia com multisig
- 🔄 Mecanismo de rotação de chaves com controle de intervalos
- 📊 Registro de auditoria de todas as tentativas de descriptografia
- 🛡️ Verificações de autorização em todas as operações sensíveis
- 🔌 Módulos modulares e atualizáveis de forma independente
- ⚡ Alternativa para fluxos sem criptografia por segurança

**Cobertura de testes:**
- 106 testes unitários abrangentes (100% aprovados)
- Testes de autorização e segurança
- Validação de casos extremos e tratamento de erros
- Testes de integração da orquestração

### Controle de acesso

```
┌─────────────────────────────────────────────────────────────────┐
│                      ACCESS CONTROL                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ROLES                          CONTRACTS                       │
│  ─────                          ─────────                       │
│                                                                 │
│  ┌─────────┐                    ┌─────────────┐                 │
│  │  OWNER  │───── manages ─────▶│ LukasToken  │                 │
│  └─────────┘                    └─────────────┘                 │
│       │                                                         │
│       └──────── manages ───────▶┌─────────────────┐             │
│                                 │ StabilizerVault │             │
│                                 └─────────────────┘             │
│                                                                 │
│  ┌─────────┐                    ┌─────────────┐                 │
│  │ MINTER  │────── mint ───────▶│ LukasToken  │                 │
│  └─────────┘                    └─────────────┘                 │
│       ▲                                                         │
│       │                                                         │
│       └─────── has role ────────┌─────────────────┐             │
│                                 │ StabilizerVault │             │
│                                 └─────────────────┘             │
│                                                                 │
│  ┌────────────┐                 ┌─────────────────┐             │
│  │ STABILIZER │── stabilize ───▶│ StabilizerVault │             │
│  └────────────┘                 └─────────────────┘             │
│       ▲                                                         │
│       │                                                         │
│       └─────── has role ────────┌─────────────┐                 │
│                                 │  LukasHook  │                 │
│                                 └─────────────┘                 │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Recursos de segurança

1. **Proteção contra reentrância**: Todas as funções que alteram estado usam proteções contra reentrância
2. **Controle de acesso**: Permissões baseadas em funções para operações sensíveis
3. **Intervalos de espera**: Impedem operações sucessivas em rápida sequência
4. **Validação do oráculo**: Verificações de atualidade dos feeds de preços
5. **Limites de quantidade**: Quantidades máximas de estabilização por operação

## Otimização de gas

| Operação | Gas estimado | Observações |
|-----------|---------------|-------|
| Transferência | ~65,000 | ERC-20 padrão |
| Aprovação | ~46,000 | ERC-20 padrão |
| Emissão | ~75,000 | Acesso restrito |
| Queima | ~55,000 | Público |
| Obter preço justo | ~45,000 | 5 leituras do oráculo |
| Estabilização | ~250,000 | Ciclo completo |

## Caminho de atualização

O protocolo foi projetado para permitir atualizações futuras:

1. **Padrão de proxy**: Os contratos centrais podem ser atualizados por meio de proxy
2. **Atualizações de parâmetros**: A governança pode ajustar os limites
3. **Migração de oráculo**: Novos feeds de preços podem ser adicionados
4. **Atualizações de hook**: Hooks do V4 podem ser substituídos

## Implantações atuais

As tabelas abaixo são registros históricos de implantação do repositório, não uma verificação da rede em tempo real. Algumas entradas descrevem os contratos simplificados mais antigos, e a linha do vault da Amoy anteriormente mostrada como implantada não consta no registro de implantação. A nova cesta da Sepolia, o proxy do hook, o executor e o pool LUKAS/USDC têm etapas próprias de implantação; verifique cada endereço na rede ativa antes de usá-lo. Consulte o [status da implantação dos contratos](../contracts/deployment).

### Testnet Polygon Amoy (ID da rede: 80002)

| Contrato | Endereço registrado | Versão | Status do registro |
|----------|--------------------|---------|-------------------|
| LukasToken | `0x63524b53983960231b7b86CDEdDf050Ceb9263Cb` | 1.0.0 | Registro histórico; estado ativo não verificado |
| LatAmBasketIndex | `0x1Dccf1fB82946a293E03036e85edc2139cba1541` | 1.1.0 | Registro histórico; estado ativo não verificado |
| StabilizerVault | Não registrado | — | O registro de implantação informa que não foi implantado |
| LukasHook | `0x5b73C5498c1E3b4dbA84de0F1833c4a029d90519` | 1.0.0-simplified | Registro histórico do hook simplificado; estado ativo não verificado |
| USDC | `0x41e94eb019c0762f9bfcf9fb1e58725bfb0e7582` | external | Registro de endereço de token externo; não revalidado |
| LUKAS/USDC Pool | `0x48411eFDE2D053B2Fa9456d91dad8a9BE7a1574E` | 1.0.0 | Registro histórico do pool; estado ativo não verificado |

### Testnet Sepolia (ID da rede: 11155111)

| Contrato | Endereço registrado | Versão | Status do registro |
|----------|--------------------|---------|-------------------|
| LukasToken | `0x63524b53983960231b7b86CDEdDf050Ceb9263Cb` | 1.0.0 | Registro histórico; estado ativo não verificado |
| LatAmBasketIndex (feeds mock legados) | `0x46D240633d70AB16654e0053D05B24Dfb3284A71` | legacy | Registro histórico; estado ativo não verificado |
| StabilizerVault | `0x64540D50CD37BC94C2ED77766Cc86C4D6C3ec9cE` | 1.0.0 | Registro histórico; estado ativo não verificado |
| LukasHook | `0xB6EAA80E5446895a6d7136e90c97821550e51805` | 1.0.0-simplified | Registro histórico do hook simplificado; estado ativo não verificado |
| USDC | `0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238` | external | Registro de endereço de token externo; não revalidado |
| UniswapV4 PoolManager | `0x8C4BcBE6b9eF47855f97E675296FA3F6fafa5F1A` | external | Registro de endereço externo; não revalidado |

### Configuração-base atual de referência de preços com tokens públicos na Sepolia

| Contrato | Endereço | Registro no repositório |
|----------|---------|------------------------|
| LatAmBasketIndex | `0x1dafD4acd3955c9919a6Ef37a9bc64B6d93dAad0` | Cesta registrada; finalização pendente e estado ativo não verificado |
| SyntheticPesoAMM_ARS (ARST) | `0xDbb16b66eeFAEB06e061232fb0F47A125ccbCa07` | Registro do pool: 200 ARST / 0.2 Sera USDC; estado ativo não verificado |
| SyntheticPesoAMM_BRL (BRZ) | `0x27226824A9C315E0e35080D939033ABF952B595A` | Registro do pool: 200 BRZ / 40 Sera USDC; estado ativo não verificado |
| SyntheticPesoAMM_COP (COPM) | `0xD42dF04Dd62cF25f2f08b927720557175fBC8Aec` | Registro do pool: 200 COPM / 0.05 Sera USDC; estado ativo não verificado |
| SyntheticPesoAMM_CLP (CHLT) | `0xFFD5fE37d36b9D01425aE4E29b04623ed75b7cb` | Registro do pool: 200 CHLT / 0.22 Sera USDC; estado ativo não verificado |
| SyntheticPesoAMM_MXN (MXNB) | `0x0440520bbC4C5cAf3B98505E7a3393b0EaC333CE` | Registro do pool: 200 MXNB / 11.6 Sera USDC; estado ativo não verificado |

Os endereços dos tokens-base e o registro completo de transações estão em [Pools de referência dos pesos na Sepolia](../contracts/sepolia-peso-pools).

## Exploradores de blocos

- **Polygon Amoy**: [amoy.polygonscan.com](https://amoy.polygonscan.com)
- **Sepolia**: [sepolia.etherscan.io](https://sepolia.etherscan.io)
