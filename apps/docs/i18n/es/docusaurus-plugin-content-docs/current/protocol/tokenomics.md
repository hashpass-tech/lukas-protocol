---
sidebar_position: 2
---

# Tokenómica

LUKAS es un token experimental diseñado para tomar como referencia el LatAm Peso Index (LPI). El whitepaper incluido es un borrador de investigación público v0.1.0. Los contratos actuales son un prototipo de testnet; no garantizan una paridad de mercado, el canje ni un valor de colateral.

## Canasta del whitepaper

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

Los feeds devuelven precios en USD con precisión de 1e8. `LatAmBasketIndex` convierte el resultado a precisión de 1e18 para compararlo con LUKAS/USDC. En el contrato fuente, los pesos solo se pueden establecer mientras se prepara un índice nuevo y deben sumar 10,000 puntos básicos al finalizarlo. Los pesos finalizados no se pueden cambiar. Los valores predeterminados anteriores coinciden con el whitepaper.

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

No se pueden cambiar los pesos de la canasta canónica finalizada. Una composición propuesta se puede desplegar como una nueva versión de la canasta, configurarse antes de finalizarla y luego revisarse para su uso. El propietario de gobernanza debe actualizar el hook y la bóveda para que apunten a ese nuevo índice. Esto cambia el valor de referencia sin cambiar la dirección del hook ni el pool; no modifica la composición publicada en el whitepaper de 40/30/15/10/5.

## Límites actuales

- El whitepaper describe una arquitectura de investigación, no una garantía monetaria auditada o desplegada.
- Las proporciones de los AMM de pesos de Sepolia son datos sintéticos de prueba. Los cambios en sus reservas afectan el índice de prueba según los pesos fijos.
- El executor está pausado de forma predeterminada y necesita un operador autorizado y límites revisados.
- El nuevo hook, el executor y la ruta completa de venta tras acuñación y compra antes de quema solo tienen pruebas locales de Foundry. Aún faltan las pruebas en un fork de Sepolia y el despliegue.
- Actualmente, los titulares del token no tienen derechos de gobernanza onchain y no existe un flujo de usuario para depositar y canjear la canasta.

Consulta [descripción general de los contratos](../contracts/overview), [diseño del hook y el reequilibrio](../contracts/hook-upgradeability-and-rebalancing) y [estado del despliegue de contratos](../contracts/deployments).
