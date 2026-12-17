---
sidebar_position: 5
---

# Integrações

Esta página diferencia o código presente no repositório das integrações verificadas em uma rede. A existência de um contrato ou adaptador no código-fonte não significa que a integração esteja configurada, implantada ou ativa no momento.

## Status atual

| Integração | Status no repositório | Status na rede |
| --- | --- | --- |
| AMMs sintéticos de referência dos pesos | Há registros de cinco AMMs do projeto e tokens de teste na Sepolia. As proporções das reservas são preços de teste controlados, não cotações cambiais. | Os endereços e recibos estão registrados, mas o estado atual na rede ainda precisa de verificação direta. |
| Uniswap v4 | O repositório contém um hook, uma fábrica de proxies, um executor e testes locais do ciclo completo. | O novo hook/executor e o pool LUKAS/USDC não foram implantados na Sepolia. As entradas antigas da Amoy/Sepolia se referem a um hook simplificado ou a registros legados. |
| Chainlink / Pyth | `CLPOracle` contém modos opcionais Chainlink/Pyth/manual. | A cesta sintética atual da Sepolia não usa esses provedores. Não há alegação de configuração ativa de feeds. |
| Fhenix | O repositório contém contratos experimentais de criptografia e testes locais. | Este protótipo é separado do fluxo de rebalanceamento do LPI; os registros históricos de implantação precisam de verificação independente. Atualmente, ele não oferece garantias de privacidade para negociações ou saldos de LUKAS. |
| AVS do EigenLayer | É descrita em materiais de planejamento antigos como uma possível direção de pesquisa. | Não há registro de implementação de AVS do LUKAS, conjunto de operadores ou implantação. |

Consulte o [status de implantação dos contratos](../contracts/deployment), os [pools de referência dos pesos na Sepolia](../contracts/sepolia-peso-pools) e o [design do hook e do rebalanceamento](../contracts/hook-upgradeability-and-rebalancing) para ver o estado detalhado dos contratos.

## Como a configuração-base atual se integra

Os AMMs de pesos da Sepolia fornecem entradas sintéticas controladas para o índice da cesta. Um possível pool LUKAS/USDC do v4 forneceria o preço de mercado observado pelo hook. O hook apenas registra observações e informa desvios; ele não aciona negociações durante uma troca de usuário. Um keeper separado chamaria o executor, que verifica a atualidade dos feeds, o TWAP, os limites de negociação, o intervalo de espera e a saída mínima antes de usar o vault e o PoolManager.

O cálculo e a publicação do LPI não exigem Uniswap v4 nem um hook. A integração v4 é um adaptador de mercado opcional em análise, não um requisito de produção selecionado. O código atual bloqueia os pesos na finalização, mas ainda permite que o proprietário altere os feeds depois. Consulte a [revisão de arquitetura](https://github.com/hashpass-tech/lukas-protocol/blob/main/packages/manuscript/docs/ARCHITECTURE_REVIEW.md).

Atualmente, o novo hook e o executor têm apenas cobertura de testes local com Foundry. Testes locais não comprovam o comportamento de uma implantação nem preços cambiais independentes. A cesta permanece não finalizada, e o novo pool, o hook e o executor continuam sendo etapas pendentes de implantação.

## Trabalho futuro de integração

- Verificar diretamente na Sepolia os estados registrados de tokens, AMMs, feeds, PoolManager, vault e proprietário.
- Concluir os testes em fork e implantar o hook/executor somente após revisar a migração do token e a configuração do pool.
- Avaliar feeds de preços externos apenas quando houver um par adequado e documentado; a cesta sintética atual continua sendo a configuração-base controlada de teste.
- Manter o trabalho de Fhenix e EigenLayer separado do fluxo público de rebalanceamento até que haja um design implementado, análise de segurança e evidências de implantação.
- Não tratar o antigo cronograma de integração Q1–Q3 2025 como um compromisso atual. Não há integração de produção nem data de lançamento na mainnet programadas.

## Referências externas

- [Documentação do Uniswap v4](https://docs.uniswap.org/contracts/v4/overview)
- [Documentação da Chainlink](https://docs.chain.link/)
- [Documentação da Fhenix](https://docs.fhenix.zone/)
- [Documentação do EigenLayer](https://docs.eigenlayer.xyz/)
