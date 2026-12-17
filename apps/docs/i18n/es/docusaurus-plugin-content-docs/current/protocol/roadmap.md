---
sidebar_position: 4
---

# Hoja de ruta

Cronograma y hitos de desarrollo del protocolo LUKAS.

## Fases de desarrollo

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

## Fase 1: Fundamentos ✅

**Estado: Completa (Dec 2025)**

### Logros
- ✅ Contrato ERC-20 LukasToken desplegado
- ✅ Oráculo LatAmBasketIndex con integración de Chainlink
- ✅ Código de StabilizerVault para probar respuestas a desviaciones de la referencia
- ✅ Despliegue en la testnet Polygon Amoy
- ✅ Lanzamiento de Lukas SDK v0.2.35
- ✅ Integración con React y compatibilidad con SSR
- ✅ Aplicación web con widget de swap

### Entregables
| Elemento | Estado | Fecha |
|------|--------|------|
| Contrato del token | ✅ Desplegado | 17 dic 2025 |
| Contrato del oráculo | ✅ Desplegado | 18 dic 2025 |
| Contrato de la bóveda | ✅ Desplegado | 17 dic 2025 |
| Paquete npm del SDK | ✅ Publicado | Dec 2025 |

## Fase 2: Integración con DEX ✅

**Estado: Completa (Dec 2025)**

### Logros
- ✅ Prototipo LukasHook (simplificado) para observar desviaciones de la referencia LPI
- 🟡 Configuración base de prueba en Sepolia (canasta y cinco AMM de referencia; falta finalizar)
- ✅ Pool de liquidez LUKAS/USDC en Polygon Amoy
- ✅ Compatibilidad con varias redes (Amoy + Sepolia)
- ✅ Interfaz adaptada a la red con códigos de color
- ✅ Widget de swap con detección de contratos activos

### Avance actual

```
╔═══════════════════════════════════════════════════════╗
║              PHASE 2 PROGRESS                         ║
╠═══════════════════════════════════════════════════════╣
║                                                       ║
║  Completed    ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓  100%  ║
║                                                       ║
╚═══════════════════════════════════════════════════════╝
```

| Elemento | Estado | Fecha |
|------|--------|--------|
| LukasHook (simplificado, heredado) | ✅ Despliegue histórico registrado | 18 dic 2025 |
| Despliegue en Sepolia | 🟡 Pools de referencia registrados; se debe verificar el estado activo y la finalización de la canasta | 17 dic 2026 |
| Pool LUKAS/USDC | ✅ Registro histórico en Polygon Amoy; falta crear el nuevo pool hook en Sepolia | 18 dic 2025 |
| Widget de swap | ✅ Completo | 19 dic 2025 |
| Interfaz para varias redes | ✅ Completa | 19 dic 2025 |

### Estado actual de Sepolia (17 de diciembre de 2026)

El repositorio registra una canasta de prueba y cinco AMM de referencia de pesos propiedad del proyecto. Las proporciones de reservas de sus tokens de prueba de Sera definen precios de fixture controlados. Los registros de direcciones y una simulación en un fork no demuestran el estado activo actual: vuelve a consultar los contratos antes de basarte en ellos. No se ha registrado ninguna transacción para finalizar la canasta, y el nuevo pool hook LUKAS/USDC y el flujo de reequilibrio no se han desplegado en Sepolia. Consulta [Pools de referencia de pesos en Sepolia](../contracts/sepolia-peso-pools) para ver las direcciones registradas de tokens y pools, las reservas, los detalles del faucet y los enlaces a transacciones.

El workspace actual ya incluye un hook proxy UUPS, una fábrica de direcciones con permisos, un anillo de observaciones TWAP de ticks y un executor con límites que está pausado de forma predeterminada. Cinco suites específicas de Foundry pasaron localmente: hook/proxy (4 pruebas), ciclo completo (3), token (15), bóveda (12) e índice de canasta (9). La suite del ciclo completo cubre operaciones de usuarios, variación de precios de pesos y una versión de canasta finalizada por separado. Estas pruebas locales no verifican el estado de Sepolia. Siguen pendientes las pruebas en un fork, la finalización de la canasta, las comprobaciones verificadas de direcciones y configuración, y un despliegue gobernado. Sigue la implementación en [Actualización y reequilibrio del hook](../contracts/hook-upgradeability-and-rebalancing).

## Fase 3: Funciones avanzadas 🔄

**Estado: En curso; la validación de Sepolia y las condiciones de despliegue siguen pendientes.**

### Avance actual

- El hook UUPS, el executor con límites, la integración con la bóveda y los escenarios de ciclo completo están implementados y probados localmente.
- Cinco suites específicas de Foundry pasan localmente: hook/proxy (4), ciclo completo (3), token (15), bóveda (12) e índice de canasta (9).
- La canasta, los feeds, el token y los registros de AMM de Sepolia aún requieren verificación directa en la cadena activa. No se ha confirmado onchain la finalización de la canasta ni el nuevo hook, executor y pool.
- La propiedad mediante multisig, la política de timelock, las pruebas en un fork y una revisión de seguridad para producción siguen siendo condiciones pendientes.

| Elemento | Estado | Objetivo |
|------|--------|--------|
| Integración completa del hook V4 | 🟡 Línea base local completa; validación y despliegue en Sepolia pendientes | Después de cumplir las condiciones de testnet |
| Infraestructura FHE de Fhenix | 🟡 Hay registros históricos de la Fase 1; verifica el estado activo antes de basarte en ellos | Hace falta revalidarla |
| Cifrado de parámetros de Fhenix | 🧪 Prototipo; separado de la base actual de reequilibrio | Sin fecha programada |
| Diseño del AVS de EigenLayer | 📋 No hay una implementación actual registrada | Sin fecha programada |
| Preparación para mainnet | ⏳ Bloqueada por la validación de testnet, la revisión de seguridad y los controles de gobernanza | Después de cumplir las condiciones de testnet |

### Integración FHE de Fhenix

Cifrado totalmente homomórfico para estabilizar y preservar la privacidad:

**Estado: 🟢 INFRAESTRUCTURA COMPLETA (Jan 2026)**

#### Componentes completados
- ✅ FhenixEncryptionManager (gestión y rotación de claves)
- ✅ EncryptedMintCeiling (límites cifrados de suministro)
- ✅ EncryptedPegDeviation (parámetros cifrados de sensibilidad)
- ✅ EncryptedCurveParameters (curvas de estabilización cifradas)
- ✅ FhenixComputationEngine (operaciones homomórficas)
- ✅ FhenixDecryptionHandler (descifrado mediante multisig)
- ✅ EncryptionOrchestrator (enrutamiento de operaciones)
- ✅ EncryptedParameterProxy (actualizaciones modulares)
- ✅ 106 pruebas unitarias exhaustivas (100% passing)

#### En curso
- 🔄 Pruebas basadas en propiedades de corrección
- 🔄 Integración de la biblioteca FHENIX (reemplazo de marcadores provisionales)
- 🔄 Integración con StabilizerVault

#### Previsto
- 📋 Optimización de gas para operaciones homomórficas
- 📋 Auditoría de seguridad por terceros
- 📋 Despliegue y validación en testnet

**Descripción general de la arquitectura**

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

**Cobertura de pruebas**

| Componente | Pruebas | Estado |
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

**Características principales**
- 🔐 Compatibilidad con descifrado mediante multisig
- 🔄 Mecanismo de rotación de claves
- 📊 Registro de auditoría para todas las operaciones
- 🛡️ Comprobaciones de autorización en operaciones sensibles
- 🔌 Arquitectura modular y actualizable
- ⚡ Alternativa a rutas sin cifrado por seguridad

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

### Integración del AVS de EigenLayer

Servicios de validación activa para reforzar la seguridad:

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

## Fase 4: Lanzamiento de producción 🚀

**Estado: Sin fecha programada. No hay una fecha de lanzamiento en mainnet comprometida.**

### Despliegue en mainnet

| Red | Objetivo | Prioridad |
|---------|--------|----------|
| Polygon | Sin fecha programada | Candidato principal |
| Ethereum | Sin fecha programada | En consideración |
| Arbitrum | Sin fecha programada | En consideración |

### Lanzamiento de la gobernanza

El diagrama de abajo describe un flujo de gobernanza propuesto. No se ha confirmado que los contratos de gobernanza, la propiedad mediante multisig ni el timelock estén desplegados; estos controles siguen siendo requisitos para el lanzamiento.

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

## Despliegues actuales

Las direcciones de abajo son registros históricos del repositorio, no una verificación de la cadena en vivo. El registro de despliegues de Amoy indica que `StabilizerVault` no se desplegó; la dirección repetida que antes aparecía para ese contrato no era un registro de despliegue válido. Verifica todas las direcciones onchain antes de basarte en ellas.

### Polygon Amoy (testnet principal)
| Contrato | Dirección registrada | Versión | Estado del registro |
|----------|---------------------|---------|---------------------|
| LukasToken | `0x63524b53983960231b7b86CDEdDf050Ceb9263Cb` | 1.0.0 | Entrada histórica del registro; estado en la cadena sin verificar |
| LatAmBasketIndex | `0x1Dccf1fB82946a293E03036e85edc2139cba1541` | 1.1.0 | Entrada histórica del registro; estado en la cadena sin verificar |
| StabilizerVault | No registrado | — | El registro de despliegues indica que no se desplegó |
| LukasHook | `0x5b73C5498c1E3b4dbA84de0F1833c4a029d90519` | 1.0.0-simplified | Registro histórico del hook simplificado; estado en la cadena sin verificar |
| LUKAS/USDC Pool | `0x48411eFDE2D053B2Fa9456d91dad8a9BE7a1574E` | 1.0.0 | Registro histórico del pool; estado en la cadena sin verificar |

### Sepolia (testnet de Ethereum)
| Contrato | Dirección registrada | Versión | Estado del registro |
|----------|---------------------|---------|---------------------|
| LukasToken | `0x63524b53983960231b7b86CDEdDf050Ceb9263Cb` | 1.0.0 | Entrada histórica del registro; estado en la cadena sin verificar |
| LatAmBasketIndex (legacy mock feeds) | `0x46D240633d70AB16654e0053D05B24Dfb3284A71` | legacy | Entrada histórica del registro; estado en la cadena sin verificar |
| StabilizerVault | `0x64540D50CD37BC94C2ED77766Cc86C4D6C3ec9cE` | 1.0.0 | Entrada histórica del registro; estado en la cadena sin verificar |
| LukasHook | `0xB6EAA80E5446895a6d7136e90c97821550e51805` | 1.0.0-simplified | Registro histórico del hook simplificado; estado en la cadena sin verificar |

## Cómo contribuir

### Desarrollo
- GitHub: [hashpass-tech/lukas-protocol](https://github.com/hashpass-tech/lukas-protocol)
- Issues: informes de errores y solicitudes de funciones
- PRs: se aceptan contribuciones de código

### Comunidad
- Twitter: [@Lukas_lat](https://x.com/Lukas_lat)
- Discord: próximamente
- Gobernanza: sin fecha programada; la propiedad mediante multisig y una política de timelock siguen siendo requisitos previos.
