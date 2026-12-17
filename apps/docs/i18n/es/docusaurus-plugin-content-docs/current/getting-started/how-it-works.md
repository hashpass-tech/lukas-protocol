---
sidebar_position: 2
---

import useBaseUrl from '@docusaurus/useBaseUrl';

# Cómo funciona

LUKAS es un prototipo de testnet de un token cuyo valor de referencia se calcula a partir de una canasta ponderada de feeds de precios de monedas latinoamericanas. El documento actual es el <a href={useBaseUrl('/docs/whitepaper-lukas-v0.2.0.pdf')}>borrador público de investigación v0.2.0</a>; los contratos no garantizan un precio de mercado estable ni el canje por las monedas subyacentes.

## Referencia de precios

`LatAmBasketIndex` calcula una suma ponderada con los valores predeterminados publicados: BRL 40%, MXN 30%, COP 15%, CLP 10% y ARS 5%. Cada feed informa un precio en USD. Los mercados de referencia actuales en Sepolia son AMM sintéticos del proyecto, financiados con tokens de prueba de Sera; no son mercados de divisas independientes.

## Mercado y reequilibrio

El repositorio incluye un posible mercado LUKAS/USDC de Uniswap v4. Su hook registra observaciones del pool y emite una señal cuando el precio spot difiere de la referencia de la canasta. No interviene durante el swap de un usuario. El cálculo y la publicación del LPI no requieren un hook v4; la arquitectura de mercado de producción sigue en revisión.

Un keeper autorizado puede llamar al executor independiente cuando este dispone de suficiente historial TWAP:

- Por encima de la referencia de la canasta, la bóveda acuña una cantidad limitada de LUKAS, el executor la vende en el pool y luego devuelve los ingresos en USDC a la bóveda.
- Por debajo de la referencia, la bóveda libera una cantidad limitada de USDC, el executor compra LUKAS y la bóveda quema los tokens comprados.

El executor comprueba la vigencia de los feeds, la desviación del TWAP, los límites de operación, el periodo de espera y la salida mínima. El pool, el hook, el executor y el ciclo completo de suministro tienen cobertura local de Foundry; el nuevo hook y el executor no se han desplegado en Sepolia.

## Versiones de la canasta

Los pesos de una canasta finalizada no se pueden cambiar. Una composición propuesta debe crearse y finalizarse en un despliegue de índice independiente. El propietario autorizado puede apuntar el hook y la bóveda a ese nuevo índice; el executor lee el índice activo a través del hook.

La implementación actual no tiene un flujo para que los usuarios depositen y canjeen la canasta ni gobernanza onchain de los titulares. Consulta [tokenómica](../protocol/tokenomics) y [descripción general de los contratos](../contracts/overview) para conocer los límites y el estado actual de los despliegues.
