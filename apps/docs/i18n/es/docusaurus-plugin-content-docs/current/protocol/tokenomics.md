---
sidebar_position: 2
---

import useBaseUrl from '@docusaurus/useBaseUrl';

# Tokenómica

LUKAS es una visión de moneda digital regional con un token actualmente probado en testnets, diseñado para tomar como referencia el LatAm Peso Index (LPI) definido por el proyecto. El documento actual es el <a href={useBaseUrl('/docs/whitepaper-lukas-v0.2.0.pdf')}>borrador público de investigación técnica v0.2.0</a>. Refleja el código fuente y los registros de despliegue al 2026-12-17; esos registros no son una verificación de la cadena en vivo. Los contratos actuales son un prototipo y no garantizan un precio de mercado, canje ni valor de colateral.

## Canasta de prueba en el código fuente

Estos son los pesos predeterminados del contrato y de la configuración de prueba. Los seleccionó el proyecto; el repositorio no establece una metodología oficial del índice regional ni una justificación independiente.

| Moneda | Peso | Puntos básicos |
| --- | ---: | ---: |
| BRL | 40% | 4,000 |
| MXN | 30% | 3,000 |
| COP | 15% | 1,500 |
| CLP | 10% | 1,000 |
| ARS | 5% | 500 |

El índice es la suma ponderada de las cotizaciones configuradas de USD por moneda:

```text
LPI_USD = Σ(currency_USD × currency_weight)
```

Los feeds devuelven precios en USD con precisión de 1e8. `LatAmBasketIndex` convierte el resultado a precisión de 1e18 para compararlo con LUKAS/USDC. La finalización bloquea los pesos, pero `setFeed` sigue bajo control del propietario después de finalizar. Por ello, el propietario puede cambiar las fuentes de datos sin cambiar la dirección de la canasta. Una versión de producción debe definir cómo se gobiernan y divulgan esos cambios.

## Flujo de suministro y reequilibrio

El token comienza con un suministro inicial de 1,000,000 LUKAS y tiene 18 decimales. El código fuente actual implementa una respuesta del suministro activada por un operador mediante `LukasRebalanceExecutor` y `StabilizerVault`:

1. El hook registra los ticks del pool, informa la desviación spot y emite una señal de reequilibrio. No opera ni cambia el suministro dentro de una devolución de llamada de swap.
2. El executor keeper compara un TWAP maduro del pool con el valor de la canasta y comprueba la vigencia de los feeds, la desviación, los límites de cantidad, el periodo de espera y la salida mínima.
3. Por encima de la referencia, la bóveda acuña una cantidad limitada de LUKAS para el executor. Este la vende en el pool y devuelve los ingresos en USDC a la bóveda.
4. Por debajo de la referencia, la bóveda libera una cantidad limitada de USDC. El executor compra LUKAS, transfiere los tokens a la bóveda y esta los quema.

Cada reequilibrio es una sola transacción atómica. El keeper debe llamar al executor; el hook no lo activa automáticamente. Los límites de acuñación y quema son controles del protocolo, no una garantía matemática de que el precio converja.

El token LUKAS no es actualizable. La versión fuente 2.0.0 restringe al emisor configurado para que solo pueda quemar su propio saldo. Un token que ya se haya desplegado con código anterior no puede recibir ese cambio in situ; usar el nuevo código fuente requiere un despliegue de token independiente y un plan de migración.

## Referencias de precios de los pesos

La configuración actual de Sepolia registra cinco AMM del proyecto que usan tokens de prueba de Sera (ARST, BRZ, COPM, CHLT y MXNB) con Sera USDC como cotización. Estos AMM ofrecen precios de prueba controlados, no tasas de cambio independientes ni un mecanismo de canje respaldado por pesos. La canasta todavía espera una transacción de finalización onchain, y el nuevo pool hook LUKAS/USDC no se ha desplegado.

## Actualizaciones de la canasta

Una composición propuesta se puede desplegar como una nueva versión de la canasta, configurarse antes de finalizarla y luego revisarse para su uso. Actualizar el hook y la bóveda para que apunten a ese índice es una opción de integración de mercado; la publicación del LPI no requiere un hook de Uniswap v4.

## Decisión de arquitectura de mercado

El hook actual de v4 observa swaps y emite señales; un keeper autorizado e independiente llama al executor. El hook no rebalancea automáticamente el pool. La recomendación provisional es tratarlo como opcional y compararlo con una ruta de mercado/oráculo/keeper sin hook antes de elegir una arquitectura de producción. Consulta la [revisión de arquitectura del manuscrito](https://github.com/hashpass-tech/lukas-protocol/blob/main/packages/manuscript/docs/ARCHITECTURE_REVIEW.md).

## Límites actuales

- El whitepaper describe una arquitectura de investigación, no una garantía monetaria auditada o desplegada.
- Las proporciones de los AMM de pesos de Sepolia son datos sintéticos de prueba. Los cambios en sus reservas afectan el índice de prueba según los pesos fijos.
- El executor está pausado de forma predeterminada y necesita un operador autorizado y límites revisados.
- El nuevo hook, el executor y la ruta completa de venta tras acuñación y compra antes de quema solo tienen pruebas locales de Foundry. Aún faltan las pruebas en un fork de Sepolia y el despliegue.
- Actualmente, los titulares del token no tienen derechos de gobernanza onchain y no existe un flujo de usuario para depositar y canjear la canasta.

Consulta [descripción general de los contratos](../contracts/overview), [diseño del hook y el reequilibrio](../contracts/hook-upgradeability-and-rebalancing) y [estado del despliegue de contratos](../contracts/deployments).
