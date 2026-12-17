---
sidebar_position: 3
---

# Arquitectura técnica

Análisis detallado de la implementación técnica del protocolo LUKAS. El diagrama de fuentes de datos de abajo describe la arquitectura prevista con feeds externos; la configuración base actual de Sepolia usa, en cambio, feeds AMM sintéticos del proyecto.

> **Estado de arquitectura:** El hook de Uniswap v4 mostrado aquí es un prototipo del repositorio, no un componente obligatorio del LPI ni una arquitectura de producción seleccionada. El cálculo del LPI puede publicarse por separado. Consulta la [revisión de arquitectura versionada](https://github.com/hashpass-tech/lukas-protocol/blob/main/packages/manuscript/docs/ARCHITECTURE_REVIEW.md).

## Implementación actual del hook y el reequilibrio

El flujo implementado en el código fuente actual tiene límites distintos de los diagramas anteriores de acuñación y quema que aparecen más adelante en esta página:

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

El hook valida el par LUKAS/USDC, registra observaciones de ticks y emite señales de desviación y reequilibrio. El executor comprueba que los feeds de la canasta estén vigentes, que el TWAP haya madurado, la desviación, los límites de entrada de tokens, el periodo de espera y la salida mínima; luego ejecuta un swap de entrada exacta en PoolManager. Por encima de la referencia, llama a `StabilizerVault` para acuñar una cantidad limitada de LUKAS y devuelve los ingresos en USDC; por debajo de la referencia, toma una cantidad limitada de USDC, compra LUKAS y llama a la bóveda para quemarlo. El executor comienza pausado y requiere que el propietario lo configure antes de usarlo.

El 2026-12-17 pasaron localmente 6 pruebas del hook/actualización y 3 del ciclo completo con feeds sintéticos y el PoolManager incluido en el repositorio. No son pruebas de Sepolia. El hook UUPS, el executor y el pool LUKAS/USDC no se han desplegado en Sepolia. Los diagramas de abajo que muestran acciones automáticas de la bóveda describen un diseño conceptual anterior, no la implementación actual. Consulta [actualización y reequilibrio del hook](../contracts/hook-upgradeability-and-rebalancing).

## Descripción general del sistema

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

## Arquitectura de contratos inteligentes

### LukasToken (ERC-20)

El contrato principal del token, con capacidades ampliadas:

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

**Características principales:**
- Cumplimiento del estándar ERC-20
- Acuñación controlada (solo por contratos autorizados)
- Capacidad de quema pública
- Precisión de 18 decimales

### LatAmBasketIndex (oráculo)

Agrega los feeds de monedas configurados y calcula el valor justo. En Sepolia, la canasta de prueba actual lee feeds `SyntheticPesoAMM` del proyecto, financiados con tokens públicos de prueba de Sera; las proporciones de reservas de los pools proporcionan precios de fixture controlados, no valores de cambio independientes:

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

**Funciones principales:**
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

Prototipo de respuesta del suministro frente a la referencia del LPI (sin garantía de precio):

> Este diagrama es conceptual. El código actual usa un executor controlado por un operador y llamado por separado; el hook, el executor y el pool LUKAS/USDC actuales no figuran como desplegados en Sepolia. Una operación exitosa no demostraría convergencia a la referencia.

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

**Parámetros principales:**

Estos valores pertenecen a un modelo conceptual anterior; no prueban que sean parámetros de producción desplegados.
| Parámetro | Valor | Descripción |
|-----------|-------|-------------|
| `deviationThreshold` | 200 (2%) | Desviación mínima para activar la operación |
| `cooldownPeriod` | 3600 (1 hora) | Tiempo entre operaciones |
| `maxStabilizationAmount` | 10,000 LUKAS | Máximo por operación |

### LukasHook (Uniswap V4)

Registra observaciones de swaps y emite señales de desviación. Un keeper autorizado debe llamar al executor por separado; el hook no inicia ni ejecuta un reequilibrio.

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

## Flujo de datos

### Flujo de actualización de precios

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

### Respuesta conceptual a la desviación de referencia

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
│                    │ SIN GARANTÍA │                              │
│                    └─────────────┘                              │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## Modelo de seguridad

### Estabilización cifrada con FHENIX (fase 2.1-2.4)

El protocolo ahora incluye cifrado FHENIX opcional para parámetros críticos:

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

**Características principales:**
- 🔐 Compatibilidad con descifrado mediante multisig
- 🔄 Mecanismo de rotación de claves con seguimiento de intervalos
- 📊 Registro de auditoría de todos los intentos de descifrado
- 🛡️ Comprobaciones de autorización para todas las operaciones sensibles
- 🔌 Módulos modulares que se pueden actualizar de forma independiente
- ⚡ Alternativa a rutas sin cifrado por seguridad

**Cobertura de pruebas:**
- 106 pruebas unitarias exhaustivas (100% aprobadas)
- Pruebas de autorización y seguridad
- Validación de casos límite y manejo de errores
- Pruebas de integración de la orquestación

### Control de acceso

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

### Características de seguridad

1. **Protección contra reentrada**: todas las funciones que cambian el estado usan guardas contra reentrada
2. **Control de acceso**: permisos basados en roles para operaciones sensibles
3. **Periodos de espera**: evitan operaciones sucesivas demasiado rápidas
4. **Validación del oráculo**: comprobaciones de vigencia de los feeds de precios
5. **Límites de cantidad**: cantidad máxima de estabilización por operación

## Optimización de gas

| Operación | Gas estimado | Notas |
|-----------|---------------|-------|
| Transferencia | ~65,000 | ERC-20 estándar |
| Aprobación | ~46,000 | ERC-20 estándar |
| Acuñación | ~75,000 | Acceso restringido |
| Quema | ~55,000 | Pública |
| Obtener precio justo | ~45,000 | 5 lecturas del oráculo |
| Estabilización | ~250,000 | Ciclo completo |

## Ruta de actualización

El protocolo está diseñado para permitir futuras actualizaciones:

1. **Patrón proxy**: los contratos principales se pueden actualizar mediante un proxy
2. **Actualización de parámetros**: la gobernanza puede ajustar los umbrales
3. **Migración del oráculo**: se pueden añadir feeds de precios nuevos
4. **Actualización del hook**: se pueden reemplazar los hooks v4

## Despliegues actuales

Las tablas de abajo son registros históricos de despliegue del repositorio, no una verificación de la cadena en vivo. Varias entradas describen los contratos simplificados anteriores, y la fila de la bóveda de Amoy que antes aparecía como desplegada no figura en el registro de despliegues. La nueva canasta de Sepolia, el proxy del hook, el executor y el pool LUKAS/USDC tienen condiciones de despliegue independientes; verifica cada dirección en la cadena activa antes de usarla. Consulta [estado del despliegue de contratos](../contracts/deployment).

### Testnet Polygon Amoy (ID de cadena: 80002)

| Contrato | Dirección registrada | Versión | Estado del registro |
|----------|---------------------|---------|---------------------|
| LukasToken | `0x63524b53983960231b7b86CDEdDf050Ceb9263Cb` | 1.0.0 | Entrada histórica del registro; estado activo sin verificar |
| LatAmBasketIndex | `0x1Dccf1fB82946a293E03036e85edc2139cba1541` | 1.1.0 | Entrada histórica del registro; estado activo sin verificar |
| StabilizerVault | No registrado | — | El registro de despliegues indica que no está desplegada |
| LukasHook | `0x5b73C5498c1E3b4dbA84de0F1833c4a029d90519` | 1.0.0-simplified | Entrada histórica del hook simplificado; estado activo sin verificar |
| USDC | `0x41e94eb019c0762f9bfcf9fb1e58725bfb0e7582` | external | Registro externo de dirección del token; no se volvió a validar |
| LUKAS/USDC Pool | `0x48411eFDE2D053B2Fa9456d91dad8a9BE7a1574E` | 1.0.0 | Registro histórico del pool; estado activo sin verificar |

### Testnet Sepolia (ID de cadena: 11155111)

| Contrato | Dirección registrada | Versión | Estado del registro |
|----------|---------------------|---------|---------------------|
| LukasToken | `0x63524b53983960231b7b86CDEdDf050Ceb9263Cb` | 1.0.0 | Entrada histórica del registro; estado activo sin verificar |
| LatAmBasketIndex (legacy mock feeds) | `0x46D240633d70AB16654e0053D05B24Dfb3284A71` | legacy | Entrada histórica del registro; estado activo sin verificar |
| StabilizerVault | `0x64540D50CD37BC94C2ED77766Cc86C4D6C3ec9cE` | 1.0.0 | Entrada histórica del registro; estado activo sin verificar |
| LukasHook | `0xB6EAA80E5446895a6d7136e90c97821550e51805` | 1.0.0-simplified | Entrada histórica del hook simplificado; estado activo sin verificar |
| USDC | `0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238` | external | Registro externo de dirección del token; no se volvió a validar |
| UniswapV4 PoolManager | `0x8C4BcBE6b9eF47855f97E675296FA3F6fafa5F1A` | external | Registro externo de dirección; no se volvió a validar |

### Configuración base actual de referencias de precios con tokens públicos en Sepolia

| Contrato | Dirección | Registro del repositorio |
|----------|---------|--------------------------|
| LatAmBasketIndex | `0x1dafD4acd3955c9919a6Ef37a9bc64B6d93dAad0` | Canasta registrada; finalización pendiente y estado activo sin verificar |
| SyntheticPesoAMM_ARS (ARST) | `0xDbb16b66eeFAEB06e061232fb0F47A125ccbCa07` | Registro del pool: 200 ARST / 0.2 Sera USDC; estado activo sin verificar |
| SyntheticPesoAMM_BRL (BRZ) | `0x27226824A9C315E0e35080D939033ABF952B595A` | Registro del pool: 200 BRZ / 40 Sera USDC; estado activo sin verificar |
| SyntheticPesoAMM_COP (COPM) | `0xD42dF04Dd62cF25f2f08b927720557175fBC8Aec` | Registro del pool: 200 COPM / 0.05 Sera USDC; estado activo sin verificar |
| SyntheticPesoAMM_CLP (CHLT) | `0xFFD5fE37d36b9D01425aE4E29b04623ed75b7cb` | Registro del pool: 200 CHLT / 0.22 Sera USDC; estado activo sin verificar |
| SyntheticPesoAMM_MXN (MXNB) | `0x0440520bbC4C5cAf3B98505E7a3393b0EaC333CE` | Registro del pool: 200 MXNB / 11.6 Sera USDC; estado activo sin verificar |

Las direcciones de los tokens base y el registro completo de transacciones están en [Pools de referencia de pesos en Sepolia](../contracts/sepolia-peso-pools).

## Exploradores de bloques

- **Polygon Amoy**: [amoy.polygonscan.com](https://amoy.polygonscan.com)
- **Sepolia**: [sepolia.etherscan.io](https://sepolia.etherscan.io)
