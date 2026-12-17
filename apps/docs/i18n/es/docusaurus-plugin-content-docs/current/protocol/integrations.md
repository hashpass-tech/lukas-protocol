---
sidebar_position: 5
---

# Integraciones

Esta página distingue el código que hay en el repositorio de las integraciones verificadas en una red. Que un contrato o adaptador esté en el código fuente no significa que la integración esté configurada, desplegada o activa actualmente.

## Estado actual

| Integración | Estado en el repositorio | Estado en la red |
| --- | --- | --- |
| AMM sintéticos de referencia de pesos | Hay cinco AMM del proyecto y tokens de prueba registrados para Sepolia. Sus proporciones de reservas son precios de prueba controlados, no cotizaciones cambiarias. | Hay direcciones y recibos registrados, pero el estado activo actual aún requiere verificación directa. |
| Uniswap v4 | El repositorio incluye un hook, una fábrica de proxies, un executor y pruebas locales del ciclo completo. | El nuevo hook, el executor y el pool LUKAS/USDC no se han desplegado en Sepolia. Los registros anteriores de Amoy/Sepolia corresponden a un hook simplificado o a registros heredados. |
| Chainlink / Pyth | `CLPOracle` incluye modos opcionales de Chainlink, Pyth y entrada manual. | La canasta sintética actual de Sepolia no usa esos proveedores. Aquí no se afirma que haya una configuración activa de feeds. |
| Fhenix | El repositorio contiene contratos experimentales de cifrado y pruebas locales. | Este prototipo es independiente de la ruta de reequilibrio del LPI; los registros históricos de despliegue requieren verificación independiente. Actualmente no ofrece garantías de privacidad para las operaciones ni los saldos de LUKAS. |
| AVS de EigenLayer | Se describe como una posible línea de investigación en material de planificación anterior. | No hay registrado ningún AVS de LUKAS, conjunto de operadores ni despliegue. |

Consulta [estado del despliegue de contratos](../contracts/deployment), [pools de referencia de pesos en Sepolia](../contracts/sepolia-peso-pools) y [diseño del hook y el reequilibrio](../contracts/hook-upgradeability-and-rebalancing) para conocer el estado detallado de los contratos.

## Cómo se integra la configuración base actual

Los AMM de pesos de Sepolia proporcionan entradas sintéticas controladas al índice de la canasta. Un posible pool LUKAS/USDC de v4 proporcionaría el precio de mercado que observaría el hook. El hook solo registra observaciones e informa desviaciones; no activa operaciones durante el swap de un usuario. Un keeper independiente llamaría al executor, que comprueba la vigencia de los feeds, el TWAP, los límites de operación, el periodo de espera y la salida mínima antes de usar la bóveda y PoolManager.

El cálculo y la publicación del LPI no requieren Uniswap v4 ni un hook. La integración v4 es un adaptador de mercado opcional bajo revisión, no un requisito de producción seleccionado. El código actual bloquea los pesos al finalizar, pero aún permite que el propietario cambie los feeds después. Consulta la [revisión de arquitectura](https://github.com/hashpass-tech/lukas-protocol/blob/main/packages/manuscript/docs/ARCHITECTURE_REVIEW.md).

El nuevo hook y el executor actualmente solo tienen cobertura de pruebas locales de Foundry. Las pruebas locales no demuestran el comportamiento de los contratos desplegados ni la existencia de precios de monedas independientes. La canasta sigue sin finalizar, y el pool, el hook y el executor nuevos siguen pendientes de despliegue.

## Trabajo futuro de integración

- Verificar directamente en Sepolia el estado registrado de los tokens, AMM, feeds, PoolManager, bóveda y propietario.
- Completar las pruebas en un fork y desplegar el hook y el executor solo después de revisar la migración del token y la configuración del pool.
- Evaluar feeds de precios externos solo cuando exista un par adecuado y documentado; la canasta sintética actual sigue siendo la configuración base de prueba controlada.
- Mantener el trabajo de Fhenix y EigenLayer separado de la ruta de reequilibrio pública hasta que existan un diseño implementado, una revisión de seguridad y evidencia del despliegue.
- No considerar el antiguo cronograma de integración de Q1–Q3 2025 como un compromiso actual. No hay una integración de producción ni una fecha de lanzamiento en mainnet programadas.

## Referencias externas

- [Documentación de Uniswap v4](https://docs.uniswap.org/contracts/v4/overview)
- [Documentación de Chainlink](https://docs.chain.link/)
- [Documentación de Fhenix](https://docs.fhenix.zone/)
- [Documentación de EigenLayer](https://docs.eigenlayer.xyz/)
