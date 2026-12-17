---
sidebar_position: 1
---

# Descripción general de los contratos inteligentes

El sistema de contratos inteligentes de $LUKAS está escrito en Solidity y se despliega en cadenas compatibles con Ethereum.

## Contratos principales

### LukasToken.sol
El contrato principal del token ERC-20 que implementa el token $LUKAS.

**Funciones principales:**
- `transfer()`: transfiere tokens entre direcciones
- `approve()`: aprueba una asignación para gastar tokens
- `transferFrom()`: transfiere tokens en nombre de otra dirección

### SyntheticPesoAMM.sol
Un AMM de producto constante reutilizable, usado solo para referencias de precios de testnet controladas. Acepta tokens públicos de prueba como activos base, mantiene participaciones LP y reservas, y expone un feed TWAP de 30 minutos. No proporciona tasas de cambio independientes: la proporción de reservas inicial define el precio de prueba.

La configuración actual de Sepolia usa tokens de prueba de Sera (ARST, BRZ, COPM, CHLT, MXNB y Sera USDC) en pools del proyecto. Sera proporciona los tokens del faucet y su propio exchange de libro de órdenes; no proporciona estos AMM ni sus precios de prueba. Consulta [Pools de referencia de pesos en Sepolia](./sepolia-peso-pools) para ver los contratos y las direcciones.

### LukasHook.sol y LukasRebalanceExecutor.sol

El repositorio incluye un hook candidato para un pool LUKAS/USDC de Uniswap v4. Valida el par, sigue los ticks del pool para calcular un precio ponderado en el tiempo, compara el precio spot con la referencia de la canasta LatAm y emite señales de desviación y reequilibrio. No opera, acuña ni quema dentro de la devolución de llamada del swap. Si el oráculo de la canasta no está disponible, los swaps continúan y el hook emite un evento de indisponibilidad; el executor sigue rechazando datos obsoletos. Calcular y publicar el LPI no requiere un hook v4; la arquitectura de mercado de producción sigue en revisión.

Un keeper autorizado puede usar el executor independiente cuando el hook dispone de suficiente historial TWAP. Por encima de la referencia de la canasta, el executor solicita a la bóveda que acuñe una cantidad limitada de LUKAS, la vende en el pool y devuelve los ingresos en USDC a la bóveda. Por debajo de la referencia, la bóveda libera una cantidad limitada de USDC; el executor compra LUKAS, lo transfiere de vuelta y la bóveda quema esos tokens. Estos pasos son atómicos y aplican comprobaciones de feeds obsoletos, TWAP, desviación, cantidad, periodo de espera y salida mínima.

El hook UUPS puede apuntar a un nuevo despliegue de canasta sin cambiar la dirección del hook del pool. La composición se puede establecer mientras se prepara un índice nuevo y los pesos se bloquean al finalizar, pero el propietario aún puede cambiar los feeds después. Los valores predeterminados del código fuente son BRL 40%, MXN 30%, COP 15%, CLP 10% y ARS 5%; son parámetros del proyecto, no un método de índice validado de forma independiente. El token LUKAS no es un proxy; su código fuente `2.0.0` refuerza las restricciones de quema del emisor, mientras que cualquier token ya desplegado requiere una migración independiente.

El ciclo completo pasa las pruebas locales de PoolManager con AMM sintéticos de pesos. Ni el nuevo hook y executor ni el ciclo completo se han desplegado en Sepolia.

Consulta [Actualización y reequilibrio del hook](./hook-upgradeability-and-rebalancing) para conocer el diseño del proxy, las reglas de actualización, el estado de las pruebas y las condiciones de despliegue.

### Controles de seguridad actuales

- La implementación UUPS bloquea su propio inicializador y restringe las actualizaciones al propietario configurado.
- El despliegue del proxy del hook comprueba el mapa de bits exacto de permisos de Uniswap v4 (`0x2040`).
- La ejecución del reequilibrio requiere un operador configurado, feeds de la canasta vigentes, un TWAP maduro, límites de entrada por token, un periodo de espera, una salida mínima y límites de colateral y suministro de la bóveda.
- Se recomienda usar una multisig y un timelock para la propiedad de las actualizaciones; los contratos actuales no implementan un timelock. No se afirma que estos contratos hayan sido auditados.

## Desarrollo

Los contratos se desarrollan con [Foundry](https://book.getfoundry.sh/), un conjunto de herramientas de desarrollo de Ethereum de alta velocidad.

```bash
# Build contracts
forge build

# Run tests
forge test

# Deploy
cd packages/contracts
forge script script/DeploySepoliaAll.s.sol:DeploySepoliaAll \
  --rpc-url sepolia --account "$DEPLOYER_KEYSTORE" \
  --sender "$DEPLOYER_ADDRESS" --broadcast
```
