---
sidebar_position: 4
---

# Pools de referência dos pesos na Sepolia

**Status:** Cinco AMMs controlados de teste foram implantados, abastecidos e conectados à cesta de teste. O período de maturação TWAP mais recente de 30 minutos foi concluído, e uma simulação em fork da Sepolia passou nas verificações de atualidade da cesta. A simulação não transmitiu uma transação; a cesta ativa permanece não finalizada.

## O que esses pools representam

Os ativos-base são tokens públicos de teste da Sepolia, provenientes do [registro de tokens](https://docs.testnet.sera.cx/currency-pairs/) da Sera e do endpoint atual `GET /tokens`. O projeto é proprietário dos contratos `SyntheticPesoAMM` e define as proporções iniciais das reservas para criar preços de teste controlados.

A Sera fornece os tokens de teste e opera sua própria exchange baseada em livro de ofertas e cotações. Os valores abaixo vêm das proporções das reservas dos nossos AMMs; **não** são preços da Sera, preços cambiais em tempo real nem dados de oráculo de produção. Cada pool pressupõe que o USDC de teste da Sera vale $1. Consulte o [guia de início rápido](https://docs.testnet.sera.cx/quickstart/) e o [guia de troca](https://docs.testnet.sera.cx/swaps/) da Sera para ver o faucet de tokens e o fluxo da exchange.

## Cesta e pools

A cesta de teste atual é [`LatAmBasketIndex`](https://sepolia.etherscan.io/address/0x1dafD4acd3955c9919a6Ef37a9bc64B6d93dAad0), implantada na transação [`0x1a880e5e…09bdd20`](https://sepolia.etherscan.io/tx/0x1a880e5eeda7edb1e0acc68f94c4957f08cbe203af84eba0d5ddb453d09bdd20). Ela tem feeds configurados para ARS, BRL, COP, CLP e MXN. As verificações de atualidade passaram na simulação, mas a cesta ativa continua **não finalizada** até que uma transação de finalização seja concluída.

A verificação on-chain mais recente encontrou 200 unidades de cada token-base em seu pool. Cada depósito adicional correspondeu à proporção atual das reservas do pool, preservando o preço à vista configurado.

| Moeda | Token de teste da Sera | Contrato do token | Nosso AMM | Reservas atuais (base / Sera USDC) | Preço de teste |
| --- | --- | --- | --- | ---: | ---: |
| ARS | ARST | [`0x8e461d96b83e54fe02cf76b792664e3b799e36da`](https://sepolia.etherscan.io/address/0x8e461d96b83e54fe02cf76b792664e3b799e36da) | [`0xDbb16b66eeFAEB06e061232fb0F47A125ccbCa07`](https://sepolia.etherscan.io/address/0xDbb16b66eeFAEB06e061232fb0F47A125ccbCa07) | 200 / 0.2 | $0.001 |
| BRL | BRZ | [`0x3ce0ff0c1d7f38de7b7a2a63a1e0d750ff42478b`](https://sepolia.etherscan.io/address/0x3ce0ff0c1d7f38de7b7a2a63a1e0d750ff42478b) | [`0x27226824A9C315E0e35080D939033ABF952B595A`](https://sepolia.etherscan.io/address/0x27226824A9C315E0e35080D939033ABF952B595A) | 200 / 40 | $0.20 |
| COP | COPM | [`0x8711ca3e7dbb1e67445cb7e7c4ddc474476a8be0`](https://sepolia.etherscan.io/address/0x8711ca3e7dbb1e67445cb7e7c4ddc474476a8be0) | [`0xD42dF04Dd62cF25f2f08b927720557175fBC8Aec`](https://sepolia.etherscan.io/address/0xD42dF04Dd62cF25f2f08b927720557175fBC8Aec) | 200 / 0.05 | $0.00025 |
| CLP | CHLT | [`0xb7f36ae290dd1e24add6ee916115179818a5c062`](https://sepolia.etherscan.io/address/0xb7f36ae290dd1e24add6ee916115179818a5c062) | [`0xFFD5fE37d36b9D01425aE4E29b04623ed75b7cb`](https://sepolia.etherscan.io/address/0xFFD5fE37d36b9D01425aE4E29b04623ed75b7cb) | 200 / 0.22 | $0.0011 |
| MXN | MXNB | [`0x19ef1b6a3b58d162f8fa1f13bf7cf6ac68208335`](https://sepolia.etherscan.io/address/0x19ef1b6a3b58d162f8fa1f13bf7cf6ac68208335) | [`0x0440520bbC4C5cAf3B98505E7a3393b0EaC333CE`](https://sepolia.etherscan.io/address/0x0440520bbC4C5cAf3B98505E7a3393b0EaC333CE) | 200 / 11.6 | $0.058 |

Todos os seis tokens de teste da Sera listados aqui usam seis casas decimais. Os contratos dos pools usam um TWAP acumulado de 30 minutos e uma taxa de troca de 30 pontos-base. As trocas podem alterar a proporção à vista; só use a cesta depois que cada feed indicar dados atualizados e a cesta tiver sido finalizada.

## Faucet da Sera e seleção de tokens

O contrato do faucet é [`0x4FAc3BB8B77547E2Da7ed903baDBeD2f46cBe65a`](https://sepolia.etherscan.io/address/0x4FAc3BB8B77547E2Da7ed903baDBeD2f46cBe65a). O [guia de início rápido da Sera descreve o resgate de um token selecionado](https://docs.testnet.sera.cx/quickstart/), mas a ABI verificada do faucet da Sepolia expõe atualmente `claim()` e `claimTo(address recipient)`, sem a função `claim(address token)`. `claim()` envia ao chamador o lote configurado de tokens do faucet; `claimTo` escolhe um destinatário para esse lote. O workspace verifica a ABI implantada e o período antes de qualquer resgate.

O implantador já havia resgatado tokens no período atual do faucet. A verificação mais recente informa que o período 2 já foi resgatado, portanto esta execução não enviou outra transação ao faucet. A carteira já tinha saldo suficiente para a liquidez adicionada. O comando de verificação é somente leitura; o comando de resgate se recusa a transmitir se o signatário já tiver resgatado ou tiver um resgate pendente.

```bash
cd packages/contracts
npm run faucet:sepolia:sera:check
npm run faucet:sepolia:sera:claim
```

A lista de tokens da Sera pode mudar; verifique os símbolos e endereços selecionados no registro ativo antes de usar um novo token. Não trate um saldo do faucet ou um ticker como fonte de preços.

## Depósitos de liquidez

O primeiro depósito colocou 100 tokens-base em cada pool. Um segundo lote adicionou mais 100 tokens-base por pool e correspondeu à proporção atual das reservas de cada um, usando 26.035 Sera USDC no total. As cinco adições foram concluídas; agora os pools têm o dobro das reservas iniciais. Cada transação de reforço está registrada no [manifesto de implantação](https://github.com/hashpass-tech/lukas-protocol/blob/main/packages/contracts/deployments/sepolia-peso-pools.json) e vinculada abaixo:

| Pool | Transação de reforço | Liquidez adicionada |
| --- | --- | ---: |
| ARS | [`0x27434050…0b1ea3d`](https://sepolia.etherscan.io/tx/0x27434050138388552d72eb56990a0e5da88d5725cc83f275bb1446e660b1ea3d) | 100 ARST + 0.1 USDC |
| BRL | [`0x678934e6…7d6e67a1`](https://sepolia.etherscan.io/tx/0x678934e6af75dcc902447d0e2884d193369b4ca9c07507b1ce63a7bb7d6e67a1) | 100 BRZ + 20 USDC |
| COP | [`0xc99f97e1…d138a553`](https://sepolia.etherscan.io/tx/0xc99f97e1dca4ce3ecb207229025c9b723696d652b422c618cd92ed9bd138a553) | 100 COPM + 0.025 USDC |
| CLP | [`0x84c05e7d…621d4d0a`](https://sepolia.etherscan.io/tx/0x84c05e7d5d935ed46e870eaa645cc8f2199f884e2f36a71e9da3c77f621d4d0a) | 100 CHLT + 0.11 USDC |
| MXN | [`0x4b4112b5…7fbe100`](https://sepolia.etherscan.io/tx/0x4b4112b517494912d55832b6e11f3de5916c5a18bde3cab5a475095ce7fbe100) | 100 MXNB + 5.8 USDC |

Para adicionar liquidez posteriormente, o executor calcula a quantidade de cotação com base nas reservas atuais de cada pool, verifica saldos e proprietário, simula aprovações e simula cada chamada de adição de liquidez depois das aprovações. A simulação é o padrão; a transmissão é explícita. Uma transmissão repetida não repete um lote concluído; use o comando `new-batch` para fazer outro depósito intencional.

```bash
npm run liquidity:sepolia:public-peso-pools
npm run liquidity:sepolia:public-peso-pools:broadcast
# An intentional later top-up:
npm run liquidity:sepolia:public-peso-pools:new-batch
```

O executor lê o endereço público do remetente no `.env` raiz ignorado pelo Git e exige permissões `0600`. Para transmitir, usa a conta criptografada do Foundry, desbloqueada por um prompt oculto no terminal. As permissões protegem a configuração local e o keystore criptografa o material de assinatura em repouso.

## Próxima etapa

O período de maturação mais recente já passou. A simulação em 17 de dezembro de 2026 às 03:31:24 UTC passou pela chamada de finalização e retornou o preço de teste LPI esperado (`9,759,750`, escalado por `1e8`). A cesta ativa permanece não finalizada até que uma transmissão separada seja confirmada na Sepolia. Verifique novamente a atualidade e, em seguida, transmita explicitamente a finalização:

```bash
npm run finalize:sepolia:public-peso-pools
npm run finalize:sepolia:public-peso-pools:broadcast
```

Esta implantação de referência de preços não inclui o pool separado LUKAS/USDC do Uniswap v4. Um hook UUPS local e um executor limitado passaram em um teste de integração com o PoolManager, incluindo uma troca protegida por TWAP que altera as reservas. Eles não foram implantados na Sepolia. O hook informa sinais; um keeper autorizado precisa chamar o executor. Consulte [Atualização do hook e rebalanceamento](./hook-upgradeability-and-rebalancing) para ver o código-fonte atual e as etapas de implantação.
