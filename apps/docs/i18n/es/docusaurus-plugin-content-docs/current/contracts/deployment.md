---
sidebar_position: 2
---

# Despliegue de contratos

Instrucciones de despliegue para el protocolo Lukas, incluidos los pools de referencia de pesos controlados en Sepolia.

## Pools de referencia de pesos en Sepolia

Los scripts de Sepolia usan una cuenta de Foundry cifrada con nombre. Configura `DEPLOYER_KEYSTORE` y la dirección pública `DEPLOYER_ADDRESS` en el `.env` ignorado de la raíz; la dirección debe aparecer en `DEPLOYER_ADDRS`. Los scripts nunca leen `DEPLOYER_PRIVATE`. Si esa variable heredada sigue en tu `.env` local, importa la clave con el comando interactivo de Foundry, verifica la dirección pública y luego elimina la línea sin cifrar. Consulta la [configuración segura de despliegue](https://github.com/hashpass-tech/lukas-protocol/blob/main/packages/contracts/docs/DEPLOYMENT_SECURITY.md).

Los comandos de transmisión piden la contraseña de la cuenta en la terminal. Recupérala mediante la bóveda local cifrada y pégala en el aviso oculto de Foundry. No guardes la contraseña de la cuenta ni la clave privada en `.env`, el historial del shell, los argumentos de comandos ni el chat. Los scripts comprueban el emisor y la red, compilan y simulan antes de transmitir, y restringen los permisos de los artefactos de Foundry.

Ejecuta los comandos desde `packages/contracts`. La comprobación del faucet es de solo lectura y usa la dirección pública `DEPLOYER_ADDRESS`; los comandos que transmiten desbloquean la cuenta cifrada solo cuando van a enviar una transacción. Si la cuenta aún no reclamó durante la época actual del faucet de Sera, el comando explícito envía el lote configurado.

```bash
npm run faucet:sepolia:sera:check
npm run faucet:sepolia:sera:claim  # only when claimAvailable is true
npm run deploy:sepolia:public-peso-pools
npm run deploy:sepolia:public-peso-pools:broadcast
```

El manifiesto de despliegue guarda las direcciones de los pools y todos los hashes de transacción. Si se vuelve a ejecutar el comando de transmisión, no se vuelve a desplegar una implementación completada.

### Añadir liquidez

De forma predeterminada, el ejecutor de liquidez añade 100 tokens base por pool y calcula la cantidad de cotización según las reservas actuales de cada pool. Simula las aprobaciones y, una vez confirmadas, simula cada depósito antes de enviarlo. Repetir un lote completado no duplica los depósitos. Usa `new-batch` para realizar otra adición intencional.

```bash
npm run liquidity:sepolia:public-peso-pools
npm run liquidity:sepolia:public-peso-pools:broadcast
npm run liquidity:sepolia:public-peso-pools:new-batch  # deliberate later top-up
```

### Finalizar la canasta

La canasta de prueba permanece sin finalizar hasta que se confirma una transacción de finalización. Una simulación en un fork de Sepolia del 17 de diciembre de 2026 pasó las comprobaciones de vigencia; vuelve a ejecutar la simulación para comprobar el estado actual y luego transmite explícitamente cuando esté lista:

```bash
npm run finalize:sepolia:public-peso-pools
npm run finalize:sepolia:public-peso-pools:broadcast
```

Consulta [direcciones actuales de los pools y tokens en Sepolia](./sepolia-peso-pools) y [estado de los despliegues](./deployments).

## Token, bóveda y hook LUKAS actualizados

El código actual de `LukasToken` es la versión 2.0.0 y no es actualizable; el script despliega un token nuevo con un suministro de prueba de 1.000.000 LUKAS. El script de la bóveda la conecta con la canasta y el token USDC seleccionados y configura la bóveda como emisor. El hook UUPS, el executor limitado y el gestor de liquidez exclusivo para pruebas pasan las pruebas locales. Los scripts de despliegue y swap compilan y están listos para simularse. Ninguno de estos componentes nuevos se ha desplegado en Sepolia. No confundas el registro simplificado heredado con esta implementación. Revisa [el diseño de actualización y reequilibrio](./hook-upgradeability-and-rebalancing) y completa las verificaciones en vivo y en fork antes de transmitir.

El script de despliegue del hook espera las variables de configuración públicas `LUKAS_POOL_MANAGER`, `LUKAS_BASKET_INDEX`, `LUKAS_STABILIZER_VAULT`, `LUKAS_TOKEN`, `LUKAS_USDC` y `LUKAS_HOOK_OWNER`. Una vez configurada la cuenta cifrada de Foundry, primero ejecuta la simulación y agrega `:broadcast` solo después de revisarla:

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
```

Primero simula cada paso. Actualiza `LUKAS_TOKEN`, `LUKAS_STABILIZER_VAULT`, `LUKAS_HOOK_PROXY` y las demás direcciones públicas en `.env` con los recibos confirmados antes de simular el siguiente paso. Finaliza y verifica la canasta antes de usarla. `deploy:sepolia:swap-stack` inicializa el nuevo pool con hook al precio de referencia de la canasta, añade una posición de prueba (1.000 LUKAS de forma predeterminada), despliega `LukasTestLiquidityManager` y un executor pausado, y autoriza el executor en la bóveda. La cuenta de despliegue necesita suficientes saldos de LUKAS y USDC. El executor permanece pausado y sin operadores habilitados; espera al menos los 30 minutos del TWAP mínimo del hook antes de probar un rebalanceo.

El script de prueba realiza un swap de entrada exacta mediante el helper oficial `PoolSwapTest` de Uniswap en Sepolia. De forma predeterminada vende LUKAS; configura `LUKAS_SWAP_SELL_LUKAS=false` y `LUKAS_SWAP_AMOUNT` para probar una entrada en USDC. El script calcula un límite mínimo de salida del 95% a partir del precio actualizado de la canasta, salvo que se configure explícitamente `LUKAS_SWAP_MIN_OUT`. Las direcciones del PoolManager y del helper son referencias de la [lista oficial de despliegues de Uniswap v4](https://developers.uniswap.org/docs/protocols/v4/deployments); comprueba que tengan bytecode y verifica en Sepolia el token, la bóveda, la canasta y el hook antes de transmitir.

La última comprobación del workspace no pudo resolver el host RPC configurado y no hay una cuenta de despliegue cifrada instalada; no se transmitió ninguna transacción. Consulta el [estado de despliegues](./deployments) para conocer los límites de verificación en vivo.

## Otros despliegues de contratos

Para otros contratos y redes, instala [Foundry](https://book.getfoundry.sh/) y usa el script de despliegue correspondiente del proyecto. Para despliegues de larga duración, usa una cuenta cifrada de Foundry o un firmante externo; no incluyas una clave de producción sin cifrar en `.env`.
