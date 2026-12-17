---
sidebar_position: 4
---

# Pools de referencia de pesos en Sepolia

**Estado:** Hay cinco AMM de prueba controlados desplegados, financiados y conectados a la canasta de prueba. Ya se cumplió el último periodo de madurez del TWAP de 30 minutos y una simulación en un fork de Sepolia pasó las comprobaciones de vigencia de la canasta. La simulación no transmitió ninguna transacción; la canasta activa sigue sin finalizar.

## Qué representan estos pools

Los activos base son tokens públicos de prueba de Sepolia de [el registro de tokens de Sera](https://docs.testnet.sera.cx/currency-pairs/) y del endpoint `GET /tokens` actual. El proyecto es propietario de los contratos `SyntheticPesoAMM` y establece sus proporciones de reservas para crear precios de prueba controlados.

Sera proporciona los tokens de prueba y opera su propio exchange de libro de órdenes y cotizaciones. Los valores siguientes provienen de las proporciones de reservas de nuestros AMM; **no** son precios de Sera, precios de divisas en vivo ni datos de oráculo de producción. Cada pool asume que Sera USDC de prueba vale $1. Consulta la [guía de inicio rápido](https://docs.testnet.sera.cx/quickstart/) y la [guía de swaps](https://docs.testnet.sera.cx/swaps/) de Sera para conocer su faucet de tokens y el flujo de su exchange.

## Canasta y pools

La canasta de prueba actual es [`LatAmBasketIndex`](https://sepolia.etherscan.io/address/0x1dafD4acd3955c9919a6Ef37a9bc64B6d93dAad0), desplegada en la transacción [`0x1a880e5e…09bdd20`](https://sepolia.etherscan.io/tx/0x1a880e5eeda7edb1e0acc68f94c4957f08cbe203af84eba0d5ddb453d09bdd20). Tiene feeds configurados para ARS, BRL, COP, CLP y MXN. Las comprobaciones de vigencia pasaron en la simulación, pero la canasta activa sigue **sin finalizar** hasta que se confirme una transacción de finalización.

La última comprobación onchain encontró 200 unidades de cada token base en su pool. Cada depósito adicional igualó la proporción de reservas actual del pool, lo que conservó el precio spot configurado.

| Moneda | Token de prueba de Sera | Contrato del token | Nuestro AMM | Reservas actuales (base / Sera USDC) | Precio de prueba |
| --- | --- | --- | ---: | ---: | ---: |
| ARS | ARST | [`0x8e461d96b83e54fe02cf76b792664e3b799e36da`](https://sepolia.etherscan.io/address/0x8e461d96b83e54fe02cf76b792664e3b799e36da) | [`0xDbb16b66eeFAEB06e061232fb0F47A125ccbCa07`](https://sepolia.etherscan.io/address/0xDbb16b66eeFAEB06e061232fb0F47A125ccbCa07) | 200 / 0.2 | $0.001 |
| BRL | BRZ | [`0x3ce0ff0c1d7f38de7b7a2a63a1e0d750ff42478b`](https://sepolia.etherscan.io/address/0x3ce0ff0c1d7f38de7b7a2a63a1e0d750ff42478b) | [`0x27226824A9C315E0e35080D939033ABF952B595A`](https://sepolia.etherscan.io/address/0x27226824A9C315E0e35080D939033ABF952B595A) | 200 / 40 | $0.20 |
| COP | COPM | [`0x8711ca3e7dbb1e67445cb7e7c4ddc474476a8be0`](https://sepolia.etherscan.io/address/0x8711ca3e7dbb1e67445cb7e7c4ddc474476a8be0) | [`0xD42dF04Dd62cF25f2f08b927720557175fBC8Aec`](https://sepolia.etherscan.io/address/0xD42dF04Dd62cF25f2f08b927720557175fBC8Aec) | 200 / 0.05 | $0.00025 |
| CLP | CHLT | [`0xb7f36ae290dd1e24add6ee916115179818a5c062`](https://sepolia.etherscan.io/address/0xb7f36ae290dd1e24add6ee916115179818a5c062) | [`0xFFD5fE37d36b9D01425aE4E29b04623ed75b7cb`](https://sepolia.etherscan.io/address/0xFFD5fE37d36b9D01425aE4E29b04623ed75b7cb) | 200 / 0.22 | $0.0011 |
| MXN | MXNB | [`0x19ef1b6a3b58d162f8fa1f13bf7cf6ac68208335`](https://sepolia.etherscan.io/address/0x19ef1b6a3b58d162f8fa1f13bf7cf6ac68208335) | [`0x0440520bbC4C5cAf3B98505E7a3393b0EaC333CE`](https://sepolia.etherscan.io/address/0x0440520bbC4C5cAf3B98505E7a3393b0EaC333CE) | 200 / 11.6 | $0.058 |

Los seis tokens de prueba de Sera que aparecen aquí usan seis decimales. Los contratos de pool usan un TWAP acumulativo de 30 minutos y una comisión de swap de 30 puntos básicos. Los swaps pueden modificar la proporción spot; usa la canasta solo cuando cada feed informe que está vigente y la canasta se haya finalizado.

## Faucet de Sera y selección de tokens

El contrato del faucet es [`0x4FAc3BB8B77547E2Da7ed903baDBeD2f46cBe65a`](https://sepolia.etherscan.io/address/0x4FAc3BB8B77547E2Da7ed903baDBeD2f46cBe65a). La [guía de inicio rápido de Sera explica cómo reclamar un token seleccionado](https://docs.testnet.sera.cx/quickstart/), pero el ABI verificado actualmente para el faucet de Sepolia expone `claim()` y `claimTo(address recipient)`, sin una función `claim(address token)`. `claim()` envía al usuario el lote de tokens configurado por el faucet; `claimTo` permite elegir quién lo recibe. El workspace comprueba el ABI y la época del contrato desplegado antes de cualquier reclamación.

El deployer ya reclamó durante la época actual del faucet. La última comprobación informa que la época 2 ya se reclamó, por lo que esta ejecución no envió otra transacción al faucet. La billetera ya tenía saldo suficiente para la liquidez añadida. El comando de comprobación es de solo lectura; el comando de reclamación se niega a transmitir si el firmante ya reclamó o tiene una reclamación pendiente.

```bash
cd packages/contracts
npm run faucet:sepolia:sera:check
npm run faucet:sepolia:sera:claim
```

La lista de tokens de Sera puede cambiar; antes de usar un token nuevo, verifica los símbolos y las direcciones seleccionados en su registro activo. No tomes el saldo del faucet ni el ticker como fuente de precios.

## Depósitos de liquidez

El primer depósito colocó 100 tokens base en cada pool. Un segundo lote añadió otros 100 tokens base por pool y mantuvo la proporción de reservas actual de cada uno, con un total de 26.035 Sera USDC. Las cinco adiciones se realizaron correctamente; ahora los pools tienen el doble de sus reservas iniciales. Cada transacción de recarga figura en el [manifiesto de despliegue](https://github.com/hashpass-tech/lukas-protocol/blob/main/packages/contracts/deployments/sepolia-peso-pools.json) y está enlazada abajo:

| Pool | Transacción de recarga | Liquidez añadida |
| --- | --- | ---: |
| ARS | [`0x27434050…0b1ea3d`](https://sepolia.etherscan.io/tx/0x27434050138388552d72eb56990a0e5da88d5725cc83f275bb1446e660b1ea3d) | 100 ARST + 0.1 USDC |
| BRL | [`0x678934e6…7d6e67a1`](https://sepolia.etherscan.io/tx/0x678934e6af75dcc902447d0e2884d193369b4ca9c07507b1ce63a7bb7d6e67a1) | 100 BRZ + 20 USDC |
| COP | [`0xc99f97e1…d138a553`](https://sepolia.etherscan.io/tx/0xc99f97e1dca4ce3ecb207229025c9b723696d652b422c618cd92ed9bd138a553) | 100 COPM + 0.025 USDC |
| CLP | [`0x84c05e7d…621d4d0a`](https://sepolia.etherscan.io/tx/0x84c05e7d5d935ed46e870eaa645cc8f2199f884e2f36a71e9da3c77f621d4d0a) | 100 CHLT + 0.11 USDC |
| MXN | [`0x4b4112b5…7fbe100`](https://sepolia.etherscan.io/tx/0x4b4112b517494912d55832b6e11f3de5916c5a18bde3cab5a475095ce7fbe100) | 100 MXNB + 5.8 USDC |

Para añadir liquidez más adelante, el ejecutor calcula la cantidad de cotización a partir de las reservas actuales de cada pool, comprueba los saldos y el propietario, simula las aprobaciones y simula cada llamada para añadir liquidez después de las aprobaciones. La simulación es el comportamiento predeterminado; la transmisión es explícita. Si se repite una transmisión, no se repite un lote completado; usa el comando `new-batch` para realizar intencionalmente otro depósito.

```bash
npm run liquidity:sepolia:public-peso-pools
npm run liquidity:sepolia:public-peso-pools:broadcast
# An intentional later top-up:
npm run liquidity:sepolia:public-peso-pools:new-batch
```

El ejecutor lee la dirección pública del emisor del `.env` ignorado en la raíz y requiere permisos `0600`. Para transmitir usa la cuenta cifrada de Foundry, desbloqueada con un aviso oculto en la terminal. Los permisos protegen la configuración local y el keystore cifra el material de firma en reposo.

## Siguiente paso

Ya pasó el último tiempo de madurez. La simulación del 17 de diciembre de 2026 a las 03:31:24 UTC pasó la llamada de finalización y devolvió el precio de prueba LPI esperado (`9,759,750`, escalado por `1e8`). La canasta activa sigue sin finalizar hasta que una transmisión independiente se confirme en Sepolia. Vuelve a comprobar la vigencia y luego transmite explícitamente la finalización:

```bash
npm run finalize:sepolia:public-peso-pools
npm run finalize:sepolia:public-peso-pools:broadcast
```

Este despliegue de referencias de precios no incluye el pool independiente LUKAS/USDC de Uniswap v4. Un hook UUPS local y un executor con límites ya pasan una prueba de integración de PoolManager, incluido un swap que cambia las reservas y está protegido por TWAP. No se han desplegado en Sepolia. El hook informa señales; un keeper autorizado debe llamar al executor. Consulta [Actualización y reequilibrio del hook](./hook-upgradeability-and-rebalancing) para conocer el código fuente actual y las condiciones de despliegue.
