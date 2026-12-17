---
sidebar_position: 2
---

# Tokenomics

LUKAS é um token experimental projetado para usar como referência o LatAm Peso Index (LPI). O whitepaper incluído é um rascunho público de pesquisa v0.1.0. Os contratos atuais são um protótipo em testnet; eles não garantem paridade de mercado, resgate ou valor de colateral.

## Cesta do whitepaper

| Moeda | Peso | Pontos-base |
| --- | ---: | ---: |
| BRL | 40% | 4,000 |
| MXN | 30% | 3,000 |
| COP | 15% | 1,500 |
| CLP | 10% | 1,000 |
| ARS | 5% | 500 |

O índice é a soma ponderada das cotações configuradas de USD por moeda:

```text
LPI_USD = Σ(currency_USD × currency_weight)
```

Os feeds retornam preços em USD com precisão de 1e8. `LatAmBasketIndex` converte o resultado para precisão de 1e18 para a comparação LUKAS/USDC. No contrato-fonte, os pesos só podem ser definidos durante a preparação de um novo índice e devem totalizar 10.000 pontos-base na finalização. Os pesos finalizados não podem ser alterados. Os valores padrão acima correspondem ao whitepaper.

## Fluxo de oferta e rebalanceamento

O token começa com uma oferta inicial de 1,000,000 LUKAS e tem 18 casas decimais. O código atual implementa uma resposta de oferta acionada por um operador por meio de `LukasRebalanceExecutor` e `StabilizerVault`:

1. O hook registra os ticks do pool, informa o desvio do preço à vista e emite um sinal de rebalanceamento. Ele não negocia nem altera a oferta dentro de um callback de troca.
2. O executor do keeper compara um TWAP maduro do pool com o valor da cesta e verifica a atualidade dos feeds, o desvio, os limites de quantidade, o intervalo de espera e a saída mínima.
3. Acima da referência, o vault emite uma quantidade limitada de LUKAS para o executor. O executor vende os tokens no pool e devolve ao vault o valor recebido em USDC.
4. Abaixo da referência, o vault libera uma quantidade limitada de USDC. O executor compra LUKAS, transfere os tokens de volta ao vault e o vault os queima.

Cada rebalanceamento é uma única transação atômica. O keeper precisa chamar o executor; o hook não o aciona automaticamente. Os limites de emissão e queima são controles do protocolo, não uma garantia matemática de convergência do preço.

O token LUKAS não é atualizável. A versão 2.0.0 do código-fonte restringe o emissor configurado a queimar apenas o próprio saldo. Um token já implantado com código anterior não pode receber essa alteração no local; usar o novo código-fonte exige uma implantação separada do token e um plano de migração.

## Referências de preço dos pesos

A configuração atual da Sepolia registra cinco AMMs do projeto que usam tokens de teste da Sera (ARST, BRZ, COPM, CHLT e MXNB), com Sera USDC como moeda de cotação. Esses AMMs fornecem preços de teste controlados, não taxas de câmbio independentes nem resgate lastreado em pesos. A cesta ainda aguarda uma transação de finalização on-chain, e o novo pool LUKAS/USDC com hook ainda não foi implantado.

## Atualizações da cesta

A cesta canônica finalizada não pode ter seus pesos alterados. Uma composição proposta pode ser implantada como uma nova versão da cesta, definida antes da finalização e depois avaliada para uso. O proprietário de governança deve atualizar o hook e o vault para apontarem para esse novo índice. Isso altera o valor de referência mantendo o endereço do hook e o pool; não altera a composição 40/30/15/10/5 publicada no whitepaper.

## Limites atuais

- O whitepaper descreve uma arquitetura de pesquisa, não uma garantia monetária auditada ou implantada.
- As proporções dos AMMs de pesos na Sepolia são dados de teste sintéticos. Alterações nas reservas afetam o índice de teste conforme os pesos fixos.
- O executor fica pausado por padrão e precisa de um operador autorizado e de limites revisados.
- O novo hook, o executor e os fluxos completos de emissão/venda e compra/queima têm apenas testes locais com Foundry. Os testes em fork da Sepolia e a implantação continuam pendentes.
- Atualmente, os detentores de tokens não têm direitos de governança on-chain e não há um fluxo de depósito e resgate da cesta voltado aos usuários.

Consulte a [visão geral dos contratos](../contracts/overview), o [design do hook e do rebalanceamento](../contracts/hook-upgradeability-and-rebalancing) e o [status da implantação dos contratos](../contracts/deployments).
