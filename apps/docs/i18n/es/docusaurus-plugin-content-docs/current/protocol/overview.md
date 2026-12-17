---
sidebar_position: 1
---

# Descripción general del protocolo

LUKAS es un proyecto comunitario de token meme cuyo valor de referencia previsto es el LatAm Peso Index (LPI), definido por el proyecto. Este repositorio contiene un prototipo orientado a testnet. No garantiza un precio de mercado estable, valor de colateral ni el canje por las monedas subyacentes.

## La referencia de la canasta

El LPI calcula una suma ponderada de los precios en USD configurados para cinco monedas:

| Moneda | Peso |
| --- | ---: |
| BRL | 40% |
| MXN | 30% |
| COP | 15% |
| CLP | 10% |
| ARS | 5% |

Estos pesos son parámetros seleccionados por el proyecto. El LPI no es un índice cambiario oficial ni administrado de forma independiente. Los AMM de referencia de Sepolia usan pools del proyecto con tokens de prueba de Sera; sus proporciones de reservas son precios de prueba sintéticos, no cotizaciones cambiarias independientes.

## Flujo de reequilibrio previsto

1. Los feeds de precios configurados proporcionan precios en USD para las monedas de la canasta.
2. `LatAmBasketIndex` calcula el valor de referencia ponderado.
3. Si se selecciona un mercado, los usuarios pueden intercambiar LUKAS por USDC en un pool; el precio puede alejarse de la referencia.
4. El `LukasHook` candidato del repositorio observa un pool v4 y emite una señal de desviación. No opera ni cambia el suministro durante el swap. Publicar el LPI no requiere este hook y la arquitectura de mercado de producción sigue siendo provisional.
5. Un keeper autorizado por separado puede llamar a `LukasRebalanceExecutor`, pausado de forma predeterminada. Por encima de la referencia, solicita a la bóveda que acuñe una cantidad limitada de LUKAS y los vende en el pool. Por debajo de la referencia, solicita una cantidad limitada de USDC, compra LUKAS y devuelve los tokens a la bóveda para que los queme.

El executor comprueba la vigencia de los feeds, el historial TWAP, los límites de desviación, los topes de las operaciones, el periodo de espera y la salida mínima. Cada ruta de reequilibrio es atómica. Esta es una configuración base del código fuente local; el nuevo hook, el executor y el pool LUKAS/USDC no se han desplegado en Sepolia.

## Componentes de este repositorio

| Componente | Función y límite actual |
| --- | --- |
| `LukasToken` | Token ERC-20. La versión fuente 2.0.0 no es un proxy; adoptarla requiere un despliegue y una migración independientes. |
| `LatAmBasketIndex` | Calcula la referencia ponderada en USD y bloquea los pesos al finalizar. Una composición nueva requiere una versión de índice independiente. |
| `SyntheticPesoAMM` | Mercado de prueba controlado para escenarios de precios de pesos; no está respaldado por divisas. |
| `LukasHook` | Hook UUPS y observador de desviaciones; la versión nueva solo existe localmente. |
| `LukasRebalanceExecutor` | Ruta independiente para keeper, pausada de forma predeterminada, que permite acciones limitadas de acuñación y venta, y de compra y quema. |
| `StabilizerVault` | Mantiene el colateral y gestiona acciones limitadas de acuñación y quema. Sus métodos heredados de gestión de liquidez siguen incompletos. |

La implementación actual no ofrece a los usuarios un flujo para depositar y canjear la canasta ni gobernanza onchain de los titulares. La propiedad mediante multisig, la política de timelock, las pruebas en un fork de Sepolia y las comprobaciones de direcciones en la cadena activa siguen siendo condiciones de despliegue.

## Estado del despliegue

El repositorio registra un hook simplificado heredado y direcciones de contratos anteriores en Amoy y Sepolia. No todas se han vuelto a consultar en las cadenas activas. Sepolia también tiene pools de referencia registrados con tokens sintéticos de pesos, mientras que la canasta nueva aún espera su finalización y el hook, el executor y el pool nuevos no se han desplegado. Consulta [estado del despliegue de contratos](../contracts/deployment), [pools de pesos de Sepolia](../contracts/sepolia-peso-pools) y [diseño del hook y el reequilibrio](../contracts/hook-upgradeability-and-rebalancing).
