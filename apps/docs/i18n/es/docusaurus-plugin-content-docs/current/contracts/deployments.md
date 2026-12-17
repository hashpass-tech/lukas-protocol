---
sidebar_position: 3
---

# Despliegues de contratos

Esta página resume los registros de despliegue del workspace. Una etiqueta del registro no confirma el bytecode actual, la propiedad ni la configuración activa, a menos que incluya un enlace a una comprobación onchain reciente.

## Sepolia (ID de cadena 11155111)

### Pools de prueba de referencia de pesos

La canasta de prueba en [`0x1dafD4acd3955c9919a6Ef37a9bc64B6d93dAad0`](https://sepolia.etherscan.io/address/0x1dafD4acd3955c9919a6Ef37a9bc64B6d93dAad0) tiene cinco feeds AMM del proyecto, financiados con tokens públicos del faucet de Sera. Los pools son fixtures de prueba controlados; sus proporciones de reservas no representan precios de divisas independientes. Una simulación en un fork pasó las comprobaciones de finalización, pero la canasta sigue sin finalizar hasta que se confirme una transacción de finalización onchain.

| Par de referencia | Token base | AMM | Precio inicial |
| --- | --- | --- | ---: |
| ARST / Sera USDC | `0x8e461d96b83e54fe02cf76b792664e3b799e36da` | [`0xDbb16b66eeFAEB06e061232fb0F47A125ccbCa07`](https://sepolia.etherscan.io/address/0xDbb16b66eeFAEB06e061232fb0F47A125ccbCa07) | $0.001 |
| BRZ / Sera USDC | `0x3ce0ff0c1d7f38de7b7a2a63a1e0d750ff42478b` | [`0x27226824A9C315E0e35080D939033ABF952B595A`](https://sepolia.etherscan.io/address/0x27226824A9C315E0e35080D939033ABF952B595A) | $0.20 |
| COPM / Sera USDC | `0x8711ca3e7dbb1e67445cb7e7c4ddc474476a8be0` | [`0xD42dF04Dd62cF25f2f08b927720557175fBC8Aec`](https://sepolia.etherscan.io/address/0xD42dF04Dd62cF25f2f08b927720557175fBC8Aec) | $0.00025 |
| CHLT / Sera USDC | `0xb7f36ae290dd1e24add6ee916115179818a5c062` | [`0xFFD5fE37d36b9D01425aE4E29b04623ed75b7cb`](https://sepolia.etherscan.io/address/0xFFD5fE37d36b9D01425aE4E29b04623ed75b7cb) | $0.0011 |
| MXNB / Sera USDC | `0x19ef1b6a3b58d162f8fa1f13bf7cf6ac68208335` | [`0x0440520bbC4C5cAf3B98505E7a3393b0EaC333CE`](https://sepolia.etherscan.io/address/0x0440520bbC4C5cAf3B98505E7a3393b0EaC333CE) | $0.058 |

El activo de cotización es Sera USDC de prueba, en [`0x965d4b4546716e416e950bc30467d128455d2d0e`](https://sepolia.etherscan.io/address/0x965d4b4546716e416e950bc30467d128455d2d0e), distinto del USDC de Sepolia de Circle. La [guía de los pools](./sepolia-peso-pools) incluye reservas, historial de transacciones, detalles del faucet y la simulación de madurez.

### Registros principales existentes

El registro incluye registros anteriores de LukasToken, LatAmBasketIndex, StabilizerVault, Uniswap PoolManager y un `LukasHook` en [`0xB6EAA80E5446895a6d7136e90c97821550e51805`](https://sepolia.etherscan.io/address/0xB6EAA80E5446895a6d7136e90c97821550e51805). Ese hook está marcado como `1.0.0-simplified`; no es la implementación UUPS actual. Estos registros principales anteriores no se volvieron a verificar en esta actualización.

Se desplegaron cinco contratos `SyntheticPesoAMM` del proyecto y se financiaron con tokens públicos de prueba de Sera. Los depósitos de liquidez registrados dejan 200 tokens base en cada pool. Las direcciones, los recibos y los precios iniciales están en la tabla anterior y en el [registro de los pools](./sepolia-peso-pools). Una simulación en un fork de Sepolia pasó las comprobaciones de vigencia de los feeds tras la ventana TWAP de 30 minutos, pero no transmitió la finalización de la canasta; la canasta sigue sin finalizar.

El código fuente actual de `LukasToken` 2.0.0, la bóveda actualizada, el proxy del hook UUPS, la fábrica CREATE2, el executor limitado, el gestor de liquidez solo para pruebas y el pool LUKAS/USDC con hook existen únicamente como código fuente y artefactos de pruebas locales. Hay scripts de simulación y transmisión de Sepolia para el stack de swaps y un swap de entrada exacta con límites, pero ninguno de esos componentes se ha desplegado ni se ha transmitido ningún swap. El 2026-12-17 pasó la suite local completa de Foundry con 289 pruebas, incluidas suites de Fhenix; las suites enfocadas en LPI/LUKAS pasaron 9 pruebas. Esto no demuestra el estado de la red en vivo ni constituye una auditoría. En esta actualización no se consultó la RPC de Sepolia, por lo que la canasta y los registros anteriores siguen sin verificarse.

## Polygon Amoy y otras redes

El repositorio contiene registros históricos de despliegues en Polygon Amoy y otras redes. No se volvieron a verificar en esta actualización. Revisa `packages/contracts/deployments.json` y verifica la cadena de destino antes de usar cualquier dirección. Una etiqueta de metadatos `stable` no implica preparación para producción ni estado de auditoría.

## Estado de integración local del hook

Las pruebas de Foundry con el PoolManager v4 incluido pasaron para validar permisos del proxy, inicializar el pool, observar la devolución de llamada de swaps, conservar el estado UUPS, madurar el TWAP, ejecutar rebalanceos limitados y controlar la liquidez de prueba desde su propietario. Los scripts de despliegue pueden inicializar un nuevo pool LUKAS/USDC con hook y ejecutar un swap de entrada exacta después de que la canasta y sus dependencias estén activas, verificadas y finalizadas. Estas pruebas son locales y no demuestran que el despliegue en Sepolia esté listo.

Consulta [actualización y reequilibrio del hook](./hook-upgradeability-and-rebalancing) y el [estado del despliegue de contratos](https://github.com/hashpass-tech/lukas-protocol/blob/main/packages/contracts/docs/DEPLOYMENT_STATUS.md) para ver las comprobaciones pendientes.
