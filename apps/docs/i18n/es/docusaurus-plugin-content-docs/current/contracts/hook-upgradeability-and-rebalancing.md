---
sidebar_position: 5
---

# Actualizaciones del hook LUKAS y reequilibrio

**Estado de la implementación:** El proxy del hook actualizable, las observaciones TWAP, la fábrica de permisos CREATE2, el cambio de versión de la canasta y el executor de reequilibrio integrado con la bóveda están implementados y pasan las pruebas locales de extremo a extremo con Uniswap v4. No se ha desplegado en Sepolia ningún hook nuevo, executor ni pool LUKAS/USDC.

## Arquitectura

El mercado de LUKAS usa un único pool LUKAS/USDC. Los pools de referencia de pesos son entradas independientes de `LatAmBasketIndex`; no son mercados separados de LUKAS.

```mermaid
flowchart LR
  P[Uniswap v4 LUKAS/USDC pool] --> H[UUPS hook proxy]
  H --> O[Tick observations and deviation events]
  O --> K[Authorized keeper]
  K --> E[Bounded rebalance executor]
  E --> P
  B[LatAmBasketIndex] --> H
  B --> E
  E --> V[StabilizerVault]
  V --> E
```

El hook comprueba el par LUKAS/USDC y los decimales de los tokens (LUKAS 18, USDC 6). En los swaps, registra el tick actual, informa la desviación spot respecto del precio justo de la canasta y emite una señal de reequilibrio cuando se supera el umbral configurado. Si falla una lectura del oráculo, el hook permite que el swap del usuario se complete y emite `OracleObservationUnavailable`; por separado, el executor rechaza los datos obsoletos de la canasta.

El hook almacena un historial de ticks con marca de tiempo de 2.048 entradas por pool y registra como máximo una observación por segundo. Esto conserva la ventana mínima requerida de 30 minutos incluso con una marca de tiempo nueva por segundo, y la búsqueda binaria mantiene los accesos al historial en tiempo logarítmico. La API acepta ventanas de hasta 7 días, pero las ventanas más largas requieren que su observación inicial siga en el anillo; si falta, la llamada revierte. Los proxies existentes conservan en su lugar original los campos del anillo anterior de 64 entradas para mantener la compatibilidad de almacenamiento. Después de actualizar uno, el propietario debe llamar una vez a `migrateObservationHistory(key)` por cada pool activo antes de reanudar el trading normal; el primer swap también realiza la migración de forma diferida si hace falta.

Un keeper autorizado llama al executor independiente. Este está vinculado a un solo `PoolKey`, comienza pausado, rechaza feeds de la canasta obsoletos, elige la dirección según el TWAP del hook y ejecuta un único swap de entrada exacta en PoolManager. Los límites de entrada configurados por el propietario, un umbral de desviación, un periodo de espera y un límite máximo de deslizamiento del 5% acotan cada operación.

- **Por encima de la referencia:** el executor llama a la bóveda para acuñar una cantidad limitada de LUKAS para sí mismo, lo vende en el pool y luego envía el resultado en USDC a la bóveda como colateral.
- **Por debajo de la referencia:** la bóveda libera una cantidad limitada de USDC al executor, que compra LUKAS, devuelve los tokens adquiridos a la bóveda y llama a la bóveda para quemarlos.

Ambas rutas son una sola transacción atómica. Un fallo del swap, de la comprobación de salida mínima, de la transferencia de tokens, del límite de la bóveda o de la quema revierte toda la operación. El executor no se ejecuta automáticamente desde el hook; un keeper debe llamarlo.

## Composición y actualizaciones de la canasta

Los valores predeterminados actuales del código fuente son BRL 40%, MXN 30%, COP 15%, CLP 10% y ARS 5%; el manuscrito los trata como pesos de prototipo elegidos por el proyecto, no como una metodología regional validada. Se puede configurar una composición distinta para una canasta nueva antes de finalizarla; la finalización requiere que los cinco pesos sumen 10,000 puntos básicos y luego los bloquea. La canasta de prueba actual de Sepolia sigue sin finalizar. El propietario todavía puede cambiar los feeds después de finalizar.

Para adoptar una composición nueva, despliega y finaliza un índice de canasta independiente y luego pide al propietario autorizado que apunte el hook y la bóveda a ese índice. El executor lee el índice a través del hook, por lo que su referencia cambia con el hook. Se pueden conservar el mismo pool y la misma dirección de permisos. Esto cambia la referencia económica y requiere revisión de gobernanza. Publicar o calcular el LPI no requiere un hook v4; la [revisión actual de arquitectura](https://github.com/hashpass-tech/lukas-protocol/blob/main/packages/manuscript/docs/ARCHITECTURE_REVIEW.md) lo considera opcional.

El token LUKAS no es actualizable. La versión fuente `2.0.0` restringe al emisor para que solo pueda quemar su propio saldo; si el token ya está desplegado con otro código, no puede recibirlo in situ y requiere una migración documentada.

## Por qué el hook usa un proxy

Uniswap v4 almacena la dirección del hook en el `PoolKey` del pool. Los 14 bits inferiores de la dirección codifican los permisos exactos de devolución de llamada y se usa CREATE2 para encontrar una dirección válida. Este hook usa actualmente `beforeInitialize` y `afterSwap`, con el mapa de bits `0x2040`.

El proxy usa la implementación ERC-1967 y UUPS de OpenZeppelin. Su inicializador se ejecuta de forma atómica durante el despliegue, la implementación desactiva sus propios inicializadores, el estado del hook usa un espacio de nombres ERC-7201 y solo el propietario configurado puede autorizar una actualización. Una actualización de la implementación UUPS conserva la dirección del proxy y sus bits de permisos.

Esta combinación de proxy y hook es una inferencia de diseño comprobada a partir de los mecanismos de Uniswap y OpenZeppelin, no un patrón de actualización respaldado por Uniswap. La suite específica cubre proxies con permisos encontrados mediante búsqueda, ambos órdenes de tokens, la conservación del estado UUPS, compras y ventas limitadas, 70 swaps en bloques de 12 segundos y la migración del anillo de observaciones anterior. La suite de extremo a extremo usa la canasta, la bóveda, el token, los AMM sintéticos de pesos y el PoolManager local de Uniswap v4 reales para probar operaciones de usuarios, cambios de índice, venta tras acuñación, compra antes de quema y una propuesta de cambio de versión de pesos. Aún hacen falta una prueba en un fork de Sepolia y la validación automatizada del diseño de almacenamiento.

Si una futura versión del hook cambia los bits de permisos, el pool anterior no podrá adoptarlos. Despliega un nuevo proxy del hook en una dirección con las nuevas banderas, inicializa un `PoolKey` nuevo y planifica explícitamente la migración de liquidez.

## Gobernanza de actualizaciones

El propietario UUPS puede instalar código nuevo. Para el uso en testnet, si es posible, configura una multisig controlada. Antes de producción, protege las actualizaciones con un timelock y usa una multisig como proponente y ejecutora. El hook actual no incorpora un timelock.

Para cada actualización, conserva el almacenamiento existente en el espacio de nombres y añade campos solo al final, incluso dentro del estado de cada pool; incorpora la configuración nueva mediante un reinicializador versionado de un solo uso, bloquea la implementación, ejecuta la validación automatizada de compatibilidad de almacenamiento de OpenZeppelin y prueba la actualización con el proxy y PoolManager reales. `contractVersion()` registra la lógica de la implementación por separado de la versión npm del monorepo.

## Despliegue y pruebas

Desde `packages/contracts`, usa el flujo de cuenta cifrada de Foundry. El token y la bóveda necesitan nuevos despliegues para usar el código actual; el token no es actualizable. Configura las direcciones públicas `LUKAS_POOL_MANAGER`, `LUKAS_BASKET_INDEX`, `LUKAS_STABILIZER_VAULT`, `LUKAS_TOKEN`, `LUKAS_USDC` y `LUKAS_HOOK_OWNER`. La canasta y sus feeds deben verificarse en vivo antes de usarlos.

```bash
npm run deploy:sepolia:token
npm run deploy:sepolia:token:broadcast
npm run deploy:sepolia:vault
npm run deploy:sepolia:vault:broadcast
npm run deploy:sepolia:hook-proxy
npm run deploy:sepolia:hook-proxy:broadcast
npm run deploy:sepolia:swap-stack
npm run deploy:sepolia:swap-stack:broadcast
npm run swap:sepolia:smoke
npm run swap:sepolia:smoke:broadcast
/home/ed/.foundry/bin/forge test --match-path test/LukasHookUpgradeable.t.sol -vvv
/home/ed/.foundry/bin/forge test --match-path test/LukasFullCycleE2E.t.sol -vvv
```

El primer comando de cada despliegue solo simula; su variante `:broadcast` envía transacciones. El script de la bóveda también configura el nuevo token con la bóveda como emisor. Después de desplegar el hook, `deploy:sepolia:swap-stack` inicializa un pool nuevo al precio de referencia de la canasta, añade una posición de liquidez de prueba, despliega el executor pausado y lo autoriza en la bóveda. La posición inicial predeterminada es de 1.000 LUKAS y requiere saldos suficientes de LUKAS y USDC. El executor comienza pausado y sin operadores habilitados. El comando de prueba envía un swap limitado de entrada exacta mediante el helper oficial `PoolSwapTest` de Uniswap en Sepolia; por defecto vende LUKAS y comprueba una salida mínima del 95% respecto del precio actualizado de la canasta. Confirma las direcciones del helper y del PoolManager en la [lista de despliegues de Uniswap](https://developers.uniswap.org/docs/protocols/v4/deployments), y verifica el bytecode y las dependencias en vivo antes de transmitir. Deja que el hook acumule al menos los 30 minutos del TWAP mínimo antes de probar un rebalanceo.

Los wrappers interactivos `packages/contracts/deploy.sh` y `deploy-minimal.sh` se dirigen a Polygon Amoy y ahora pasan direcciones mediante variables de entorno en lugar de modificar archivos Solidity. El script compartido de la bóveda permite Sepolia (`11155111`) y Amoy (`80002`). Define `AMOY_USDC_ADDRESS` para reemplazar la dirección predeterminada de USDC de Amoy.

Este workspace no ha transmitido nuevos despliegues de contratos ni swaps. El host RPC de Sepolia no se pudo resolver y no hay una cuenta de Foundry cifrada instalada; por eso, los scripts no se simularon contra la Sepolia activa en esta versión.

## Condiciones actuales

- Los AMM de tokens de prueba de Sera son fixtures controlados de Sepolia para la canasta de pesos. Sus proporciones iniciales no establecen tasas de cambio de mercado.
- La canasta de prueba activa de Sepolia sigue pendiente de una transacción explícita de finalización.
- El registro heredado `LukasHook = 0xB6EAA80E5446895a6d7136e90c97821550e51805` figura como `1.0.0-simplified`; no es esta implementación UUPS y su bytecode actual no se volvió a verificar en esta actualización.
- El hook UUPS, el executor, el gestor de liquidez de prueba y los scripts de despliegue y swap solo existen como código fuente local. Todavía no hay un `PoolKey` nuevo, reservas del pool ni fondos del executor en testnet.
- El executor se activa mediante un operador, no automáticamente. Su código fuente ahora llama a la bóveda para la venta de LUKAS acuñado con límites y para la compra seguida de quema financiada con colateral. Estas rutas solo tienen pruebas locales.

Consulta [Pools de referencia de pesos en Sepolia](./sepolia-peso-pools), [estado de los despliegues de contratos](./deployments) y la [política de actualización](https://github.com/hashpass-tech/lukas-protocol/blob/main/packages/contracts/docs/CONTRACT_VERSIONING.md) de la implementación.

## Referencias técnicas

- [Hooks de Uniswap v4: permisos, direcciones CREATE2 y comportamiento de PoolKey](https://developers.uniswap.org/docs/protocols/v4/concepts/hooks)
- [Marco de seguridad de Uniswap v4](https://developers.uniswap.org/docs/protocols/v4/security)
- [Documentación de proxy y UUPS de OpenZeppelin](https://docs.openzeppelin.com/contracts/5.x/api/proxy)
- [Guía de OpenZeppelin para contratos actualizables](https://docs.openzeppelin.com/upgrades-plugins/writing-upgradeable)
- [Slots de almacenamiento de proxy EIP-1967](https://eips.ethereum.org/EIPS/eip-1967)
