---
sidebar_position: 3
---

# Implantações dos contratos

Esta página resume os registros de implantação do workspace. Um rótulo no registro não confirma o bytecode atual, a propriedade ou a configuração ativa sem um link para uma verificação on-chain recente.

## Sepolia (ID da rede 11155111)

### Pools de teste de referência dos pesos

A cesta de teste em [`0x1dafD4acd3955c9919a6Ef37a9bc64B6d93dAad0`](https://sepolia.etherscan.io/address/0x1dafD4acd3955c9919a6Ef37a9bc64B6d93dAad0) tem cinco feeds AMM do projeto abastecidos com tokens públicos do faucet da Sera. Os pools são ambientes controlados de teste; as proporções das reservas não representam preços cambiais independentes. Uma simulação em fork passou nas verificações de finalização, mas a cesta continua não finalizada até que uma transação de finalização on-chain seja concluída.

| Par de referência | Token-base | AMM | Preço inicial |
| --- | --- | --- | ---: |
| ARST / Sera USDC | `0x8e461d96b83e54fe02cf76b792664e3b799e36da` | [`0xDbb16b66eeFAEB06e061232fb0F47A125ccbCa07`](https://sepolia.etherscan.io/address/0xDbb16b66eeFAEB06e061232fb0F47A125ccbCa07) | $0.001 |
| BRZ / Sera USDC | `0x3ce0ff0c1d7f38de7b7a2a63a1e0d750ff42478b` | [`0x27226824A9C315E0e35080D939033ABF952B595A`](https://sepolia.etherscan.io/address/0x27226824A9C315E0e35080D939033ABF952B595A) | $0.20 |
| COPM / Sera USDC | `0x8711ca3e7dbb1e67445cb7e7c4ddc474476a8be0` | [`0xD42dF04Dd62cF25f2f08b927720557175fBC8Aec`](https://sepolia.etherscan.io/address/0xD42dF04Dd62cF25f2f08b927720557175fBC8Aec) | $0.00025 |
| CHLT / Sera USDC | `0xb7f36ae290dd1e24add6ee916115179818a5c062` | [`0xFFD5fE37d36b9D01425aE4E29b04623ed75b7cb`](https://sepolia.etherscan.io/address/0xFFD5fE37d36b9D01425aE4E29b04623ed75b7cb) | $0.0011 |
| MXNB / Sera USDC | `0x19ef1b6a3b58d162f8fa1f13bf7cf6ac68208335` | [`0x0440520bbC4C5cAf3B98505E7a3393b0EaC333CE`](https://sepolia.etherscan.io/address/0x0440520bbC4C5cAf3B98505E7a3393b0EaC333CE) | $0.058 |

O ativo de cotação é o USDC de teste da Sera em [`0x965d4b4546716e416e950bc30467d128455d2d0e`](https://sepolia.etherscan.io/address/0x965d4b4546716e416e950bc30467d128455d2d0e), diferente do USDC da Circle na Sepolia. O [guia dos pools](./sepolia-peso-pools) contém as reservas, o histórico de transações, detalhes do faucet e a simulação de maturidade.

### Entradas centrais existentes

O registro contém entradas antigas de LukasToken, LatAmBasketIndex, StabilizerVault, Uniswap PoolManager e um `LukasHook` em [`0xB6EAA80E5446895a6d7136e90c97821550e51805`](https://sepolia.etherscan.io/address/0xB6EAA80E5446895a6d7136e90c97821550e51805). Esse hook está marcado como `1.0.0-simplified`; não é a implementação UUPS atual. Esses registros centrais antigos não foram verificados novamente nesta atualização.

Cinco contratos `SyntheticPesoAMM` do projeto foram implantados e abastecidos com tokens públicos de teste da Sera. Os depósitos de liquidez registrados deixam 200 tokens-base em cada pool. Os endereços, recibos e preços iniciais estão na tabela acima e no [registro dos pools](./sepolia-peso-pools). Uma simulação em fork da Sepolia passou nas verificações de atualidade dos feeds após a janela TWAP de 30 minutos, mas não transmitiu a finalização da cesta; a cesta continua não finalizada.

O código-fonte atual do `LukasToken` 2.0.0, o vault atualizado, o proxy UUPS do hook, a fábrica CREATE2, o executor limitado, o gerenciador de liquidez exclusivo para testes e o pool LUKAS/USDC com hook existem apenas como código-fonte e artefatos de testes locais. Há scripts de simulação e transmissão na Sepolia para o stack de swaps e um swap de entrada exata limitado, mas nenhum desses componentes foi implantado e nenhum swap foi transmitido. Em 2026-12-17, a suíte local completa do Foundry passou em 289 testes, incluindo suítes Fhenix; as suítes focadas em LPI/LUKAS passaram em 9 testes. Isso não comprova o estado da rede ao vivo nem constitui uma auditoria. Esta atualização não consultou a RPC da Sepolia, portanto a cesta e os registros antigos continuam sem verificação.

## Polygon Amoy e outras redes

O repositório contém registros históricos de implantação para Polygon Amoy e outras redes. Essas entradas não foram verificadas novamente nesta atualização. Consulte `packages/contracts/deployments.json` e verifique a rede de destino antes de usar qualquer endereço. Um rótulo de metadados `stable` não implica prontidão para produção nem status de auditoria.

## Status da integração local do hook

Os testes do Foundry com o PoolManager v4 incluído no repositório passaram na validação das permissões do proxy, inicialização do pool, observação do callback de swap, preservação de estado UUPS, maturidade do TWAP, execuções de rebalanceamento limitado e controle da liquidez de teste pelo proprietário. Os scripts podem inicializar um novo pool LUKAS/USDC com hook e executar um swap de entrada exata depois que a cesta e as dependências estiverem ativas, verificadas e finalizadas. Esses testes são locais e não comprovam que a implantação na Sepolia esteja pronta.

Consulte [Atualização do hook e rebalanceamento](./hook-upgradeability-and-rebalancing) e o [status de implantação dos contratos](https://github.com/hashpass-tech/lukas-protocol/blob/main/packages/contracts/docs/DEPLOYMENT_STATUS.md) para ver as etapas ainda pendentes.
