---
sidebar_position: 4
---

# Roteiro

Cronograma e marcos de desenvolvimento do protocolo LUKAS.

## Fases de desenvolvimento

```
╔═══════════════════════════════════════════════════════════════════════════════╗
║                        LUKAS PROTOCOL ROADMAP                                 ║
╠═══════════════════════════════════════════════════════════════════════════════╣
║                                                                               ║
║  2025 Q4          2026 Q1          2026 Q2          2026 Q3          2026 Q4 ║
║  ────────         ────────         ────────         ────────         ──────── ║
║                                                                               ║
║  PHASE 1 ✅       PHASE 2 ✅       PHASE 3 🔄       PHASE 4 🚀                ║
║  ══════════       ══════════       ══════════       ══════════                ║
║  ▓▓▓▓▓▓▓▓▓▓       ▓▓▓▓▓▓▓▓▓▓       ▓▓▓▓░░░░░░       ░░░░░░░░░░                ║
║                                                                               ║
║  • Core          • V4 Hooks       • Fhenix FHE     • Mainnet                  ║
║    Contracts     • Pool           • EigenLayer     • Governance               ║
║  • Testnet         Creation         AVS           • Cross-chain               ║
║  • SDK           • Sepolia        • Mainnet                                   ║
║  • Web App       • Multi-net        Prep                                      ║
║                                                                               ║
╚═══════════════════════════════════════════════════════════════════════════════╝
```

## Fase 1: Fundação ✅

**Status: Concluída (Dec 2025)**

### Conquistas
- ✅ Contrato ERC-20 LukasToken implantado
- ✅ Oráculo LatAmBasketIndex integrado à Chainlink
- ✅ Código do StabilizerVault para testar respostas a desvios da referência
- ✅ Implantação na testnet Polygon Amoy
- ✅ Lançamento do Lukas SDK v0.2.35
- ✅ Integração com React e suporte a SSR
- ✅ Aplicação web com widget de troca

### Entregáveis
| Item | Status | Data |
|------|--------|------|
| Contrato do token | ✅ Implantado | 17 dez. 2025 |
| Contrato do oráculo | ✅ Implantado | 18 dez. 2025 |
| Contrato do vault | ✅ Implantado | 17 dez. 2025 |
| Pacote npm do SDK | ✅ Publicado | Dec 2025 |

## Fase 2: Integração com DEX ✅

**Status: Concluída (Dec 2025)**

### Conquistas
- ✅ Protótipo LukasHook (Simplified) para observar desvios da referência LPI
- 🟡 Configuração-base de testes da Sepolia (cesta e cinco AMMs de referência; finalização pendente)
- ✅ Pool de liquidez LUKAS/USDC na Polygon Amoy
- ✅ Suporte a várias redes (Amoy + Sepolia)
- ✅ Interface adaptada à rede com codificação por cores
- ✅ Widget de troca com detecção de contratos ativos

### Progresso atual

```
╔═══════════════════════════════════════════════════════╗
║              PHASE 2 PROGRESS                         ║
╠═══════════════════════════════════════════════════════╣
║                                                       ║
║  Completed    ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓  100%  ║
║                                                       ║
╚═══════════════════════════════════════════════════════╝
```

| Item | Status | Data |
|------|--------|--------|
| LukasHook (Simplified, legado) | ✅ Implantação histórica registrada | 18 dez. 2025 |
| Implantação na Sepolia | 🟡 Pools de referência registrados; o estado ativo e a finalização da cesta precisam ser verificados | 17 dez. 2026 |
| Pool LUKAS/USDC | ✅ Registro histórico na Polygon Amoy; novo pool com hook na Sepolia pendente | 18 dez. 2025 |
| Widget de troca | ✅ Concluído | 19 dez. 2025 |
| Interface multirrede | ✅ Concluída | 19 dez. 2025 |

### Status atual da Sepolia (17 de dezembro de 2026)

O repositório registra uma cesta de teste e cinco AMMs do projeto para referência dos pesos. As proporções das reservas de tokens de teste da Sera definem preços controlados para testes. Os registros de endereços e a simulação em fork não comprovam o estado ativo atual: consulte novamente os contratos antes de confiar nesses dados. Não há registro de transação de finalização da cesta, e o novo pool LUKAS/USDC com hook e o fluxo de rebalanceamento ainda não foram implantados na Sepolia. Consulte [Pools de referência dos pesos na Sepolia](../contracts/sepolia-peso-pools) para ver os endereços registrados dos tokens e pools, as reservas, os detalhes do faucet e os links das transações.

O workspace atual agora contém um hook com proxy UUPS, uma fábrica de endereços com permissões, um buffer circular de observações de ticks para TWAP e um executor limitado que inicia pausado. Cinco suítes direcionadas do Foundry passaram localmente: hook/proxy (4 testes), ciclo completo (3), token (15), vault (12) e índice da cesta (9). A suíte do ciclo completo cobre trocas de usuários, variação do preço dos pesos e uma versão da cesta finalizada separadamente. Esses testes locais não verificam o estado da Sepolia. Ainda faltam os testes em fork, a finalização da cesta, a verificação de endereços e configurações e uma implantação governada. Acompanhe a implementação em [Atualização do hook e rebalanceamento](../contracts/hook-upgradeability-and-rebalancing).

## Fase 3: Recursos avançados 🔄

**Status: Em andamento; as etapas de validação e implantação na Sepolia continuam pendentes.**

### Progresso atual

- O hook UUPS, o executor limitado, a integração com o vault e os cenários do ciclo completo foram implementados e testados localmente.
- Cinco suítes direcionadas do Foundry passaram localmente: hook/proxy (4), ciclo completo (3), token (15), vault (12) e índice da cesta (9).
- Os registros da cesta, dos feeds, do token e dos AMMs na Sepolia ainda precisam de verificação direta na rede. A finalização da cesta e o novo hook/executor/pool ainda não foram confirmados on-chain.
- A propriedade por multisig, a política de timelock, os testes em fork e uma análise de segurança para produção continuam pendentes.

| Item | Status | Meta |
|------|--------|--------|
| Integração completa do hook V4 | 🟡 Configuração-base local concluída; validação e implantação na Sepolia pendentes | Após as etapas da testnet |
| Infraestrutura FHE da Fhenix | 🟡 Há registros históricos da Fase 1; verificar o estado ativo antes de confiar neles | Revalidação necessária |
| Criptografia de parâmetros da Fhenix | 🧪 Protótipo; separado da configuração-base atual de rebalanceamento | Sem cronograma |
| Design da AVS do EigenLayer | 📋 Nenhuma implementação atual registrada | Sem cronograma |
| Preparação para mainnet | ⏳ Depende da validação da testnet, da análise de segurança e dos controles de governança | Após as etapas da testnet |

### Integração FHE da Fhenix

Criptografia totalmente homomórfica para estabilização com preservação de privacidade:

**Status: 🟢 INFRAESTRUTURA CONCLUÍDA (Jan 2026)**

#### Componentes concluídos
- ✅ FhenixEncryptionManager (gerenciamento e rotação de chaves)
- ✅ EncryptedMintCeiling (limites de oferta criptografados)
- ✅ EncryptedPegDeviation (parâmetros de sensibilidade criptografados)
- ✅ EncryptedCurveParameters (curvas de estabilização criptografadas)
- ✅ FhenixComputationEngine (operações homomórficas)
- ✅ FhenixDecryptionHandler (descriptografia com multisig)
- ✅ EncryptionOrchestrator (roteamento de operações)
- ✅ EncryptedParameterProxy (atualizações modulares)
- ✅ 106 testes unitários abrangentes (100% aprovados)

#### Em andamento
- 🔄 Testes baseados em propriedades para verificar propriedades de correção
- 🔄 Integração da biblioteca FHENIX (substituir os placeholders)
- 🔄 Integração com StabilizerVault

#### Planejado
- 📋 Otimização de gas para operações homomórficas
- 📋 Auditoria de segurança por terceiros
- 📋 Implantação e validação em testnet

**Visão geral da arquitetura**

```
┌─────────────────────────────────────────────────────────────────┐
│                    FHENIX ARCHITECTURE                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │              Protocol Interface Layer                    │  │
│  │         (Existing LUKAS Protocol Entry Points)           │  │
│  └────────────────────┬─────────────────────────────────────┘  │
│                       │                                         │
│  ┌────────────────────▼─────────────────────────────────────┐  │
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
│  │      FHENIX Computation Engine Layer                  │    │
│  │ (Homomorphic operations, encrypted arithmetic)        │    │
│  └───────────────────┬───────────────────────────────────┘    │
│                      │                                         │
│  ┌───────────────────▼───────────────────────────────────┐    │
│  │    FHENIX Encryption/Decryption Layer                 │    │
│  │ (Key management, encryption, decryption operations)   │    │
│  └───────────────────────────────────────────────────────┘    │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Cobertura de testes**

| Componente | Testes | Status |
|-----------|-------|--------|
| FhenixEncryptionManager | 12 | ✅ PASS |
| EncryptedMintCeiling | 11 | ✅ PASS |
| EncryptedPegDeviation | 11 | ✅ PASS |
| EncryptedCurveParameters | 13 | ✅ PASS |
| FhenixComputationEngine | 11 | ✅ PASS |
| FhenixDecryptionHandler | 16 | ✅ PASS |
| EncryptionOrchestrator | 19 | ✅ PASS |
| EncryptedParameterProxy | 15 | ✅ PASS |
| **TOTAL** | **106** | **✅ ALL PASS** |

**Principais recursos**
- 🔐 Suporte à descriptografia com multisig
- 🔄 Mecanismo de rotação de chaves
- 📊 Registro de auditoria de todas as operações
- 🛡️ Verificações de autorização em operações sensíveis
- 🔌 Arquitetura modular e atualizável
- ⚡ Alternativa para fluxos sem criptografia por segurança

```
┌─────────────────────────────────────────────────────────────────┐
│                    CURRENT vs FHE                               │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  CURRENT (Public)                 WITH FHENIX FHE               │
│  ────────────────                 ───────────────               │
│                                                                 │
│  Public         Public            Encrypted       Private       │
│  Balances ────▶ Stabilization     Balances ────▶ Computation    │
│                                                       │         │
│  ⚠️ Visible to all                                    ▼         │
│  ⚠️ MEV vulnerable                             Encrypted        │
│  ⚠️ Front-runnable                             Result           │
│                                                       │         │
│                                                       ▼         │
│                                                Selective        │
│                                                Disclosure       │
│                                                                 │
│                                   ✅ Private reserves           │
│                                   ✅ MEV protected              │
│                                   ✅ Front-run proof            │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Integração com AVS do EigenLayer

Serviços validados ativamente para reforçar a segurança:

```
┌─────────────────────────────────────────────────────────────────┐
│                    EIGENLAYER AVS                               │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    EIGENLAYER                            │   │
│  │  ┌───────────┐         ┌─────────────┐                  │   │
│  │  │ Operators │────────▶│  LUKAS AVS  │                  │   │
│  │  │ (Stakers) │         └──────┬──────┘                  │   │
│  │  └───────────┘                │                         │   │
│  │       │                       │ validate                │   │
│  │       │ stake ETH             ├──────────────┐          │   │
│  │       ▼                       ▼              ▼          │   │
│  │  ┌───────────┐         ┌──────────┐   ┌───────────┐    │   │
│  │  │   ETH     │         │  Oracle  │   │Stabilize  │    │   │
│  │  │ Restaking │         │  Updates │   │   Ops     │    │   │
│  │  └─────┬─────┘         └────┬─────┘   └─────┬─────┘    │   │
│  │        │                    │               │          │   │
│  └────────┼────────────────────┼───────────────┼──────────┘   │
│           │                    │               │               │
│           │                    ▼               ▼               │
│           │             ┌─────────────────────────────┐       │
│           │             │      LUKAS PROTOCOL         │       │
│           │             │  ┌─────────┐ ┌───────────┐  │       │
│           │             │  │LatAm    │ │Stabilizer │  │       │
│           │             │  │Basket   │ │Vault      │  │       │
│           │             │  │Index    │ │           │  │       │
│           │             │  └─────────┘ └───────────┘  │       │
│           │             └─────────────────────────────┘       │
│           │                                                   │
│           │ misbehavior                                       │
│           ▼                                                   │
│    ┌─────────────┐                                            │
│    │  SLASHING   │                                            │
│    │  PENALTY    │                                            │
│    └─────────────┘                                            │
│                                                               │
└───────────────────────────────────────────────────────────────┘
```

## Fase 4: Lançamento em produção 🚀

**Status: Sem cronograma. Nenhuma data de lançamento na mainnet foi definida.**

### Implantação na mainnet

| Rede | Meta | Prioridade |
|---------|--------|----------|
| Polygon | Sem cronograma | Candidata principal |
| Ethereum | Sem cronograma | Em avaliação |
| Arbitrum | Sem cronograma | Em avaliação |

### Lançamento da governança

O diagrama abaixo descreve um fluxo de governança proposto. Não há confirmação de que contratos de governança, propriedade por multisig e timelock tenham sido implantados; esses controles continuam sendo requisitos para o lançamento.

```
┌─────────────────────────────────────────────────────────────────┐
│                    GOVERNANCE FLOW                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Token Holders ──▶ Proposals ──▶ Voting ──▶ Quorum Met?        │
│                                                │                │
│                                    ┌───────────┴───────────┐   │
│                                    ▼                       ▼   │
│                                  [YES]                   [NO]  │
│                                    │                       │   │
│                                    ▼                       ▼   │
│                               Execute              Rejected    │
│                                    │                           │
│                                    ▼                           │
│                            Protocol Update                     │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## Implantações atuais

Os endereços abaixo são registros históricos do repositório, não uma verificação na rede ativa. O registro de implantação da Amoy informa que `StabilizerVault` não foi implantado; o endereço repetido que constava anteriormente para ele não era um registro válido de implantação. Verifique todos os endereços on-chain antes de confiar neles.

### Polygon Amoy (testnet principal)
| Contrato | Endereço registrado | Versão | Status do registro |
|----------|--------------------|---------|-------------------|
| LukasToken | `0x63524b53983960231b7b86CDEdDf050Ceb9263Cb` | 1.0.0 | Registro histórico; estado ativo não verificado |
| LatAmBasketIndex | `0x1Dccf1fB82946a293E03036e85edc2139cba1541` | 1.1.0 | Registro histórico; estado ativo não verificado |
| StabilizerVault | Não registrado | — | O registro de implantação informa que não foi implantado |
| LukasHook | `0x5b73C5498c1E3b4dbA84de0F1833c4a029d90519` | 1.0.0-simplified | Registro histórico do hook simplificado; estado ativo não verificado |
| LUKAS/USDC Pool | `0x48411eFDE2D053B2Fa9456d91dad8a9BE7a1574E` | 1.0.0 | Registro histórico do pool; estado ativo não verificado |

### Sepolia (testnet do Ethereum)
| Contrato | Endereço registrado | Versão | Status do registro |
|----------|--------------------|---------|-------------------|
| LukasToken | `0x63524b53983960231b7b86CDEdDf050Ceb9263Cb` | 1.0.0 | Registro histórico; estado ativo não verificado |
| LatAmBasketIndex (feeds mock legados) | `0x46D240633d70AB16654e0053D05B24Dfb3284A71` | legacy | Registro histórico; estado ativo não verificado |
| StabilizerVault | `0x64540D50CD37BC94C2ED77766Cc86C4D6C3ec9cE` | 1.0.0 | Registro histórico; estado ativo não verificado |
| LukasHook | `0xB6EAA80E5446895a6d7136e90c97821550e51805` | 1.0.0-simplified | Registro histórico do hook simplificado; estado ativo não verificado |

## Como contribuir

### Desenvolvimento
- GitHub: [hashpass-tech/lukas-protocol](https://github.com/hashpass-tech/lukas-protocol)
- Issues: Relatos de bugs e solicitações de recursos
- PRs: Contribuições de código são bem-vindas

### Comunidade
- Twitter: [@Lukas_lat](https://x.com/Lukas_lat)
- Discord: Em breve
- Governança: Sem cronograma; a propriedade por multisig e uma política de timelock continuam sendo pré-requisitos.
