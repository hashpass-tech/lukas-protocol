---
sidebar_position: 2
---

import useBaseUrl from '@docusaurus/useBaseUrl';

# Como funciona

LUKAS é um protótipo em testnet de um token cujo valor de referência é calculado a partir de uma cesta ponderada de feeds de preços de moedas latino-americanas. O documento atual é o <a href={useBaseUrl('/docs/whitepaper-lukas-v0.2.0.pdf')}>rascunho público de pesquisa v0.2.0</a>; os contratos não garantem preço de mercado estável nem resgate pelas moedas subjacentes.

## Referência de preço

`LatAmBasketIndex` calcula uma soma ponderada usando os valores padrão publicados: BRL 40%, MXN 30%, COP 15%, CLP 10% e ARS 5%. Cada feed informa um preço em USD. Os mercados de referência atuais na Sepolia são AMMs sintéticos do projeto, abastecidos com tokens de teste da Sera, e não mercados cambiais independentes.

## Mercado e rebalanceamento

O repositório inclui um possível mercado LUKAS/USDC do Uniswap v4. Seu hook registra observações do pool e emite um sinal quando o preço à vista difere da referência da cesta. Ele não interfere durante a troca de um usuário. O cálculo e a publicação do LPI não exigem um hook v4; a arquitetura de mercado de produção ainda está em análise.

Um keeper autorizado pode chamar o executor separado quando houver histórico TWAP suficiente:

- Acima da referência da cesta, o vault emite uma quantidade limitada de LUKAS, o executor vende os tokens no pool e devolve ao vault o valor recebido em USDC.
- Abaixo da referência, o vault libera uma quantidade limitada de USDC, o executor compra LUKAS e o vault queima os tokens adquiridos.

O executor verifica a atualidade dos feeds, o desvio do TWAP, os limites de negociação, o intervalo de espera e a saída mínima. O pool, o hook, o executor e o ciclo completo de oferta têm cobertura local com Foundry; o novo hook e o executor ainda não foram implantados na Sepolia.

## Versões da cesta

Os pesos de uma cesta finalizada não podem ser alterados. Uma composição proposta precisa ser criada e finalizada em uma implantação separada do índice. O proprietário autorizado pode apontar o hook e o vault para esse novo índice; o executor lê o índice ativo por meio do hook.

A implementação atual não oferece um fluxo de depósito e resgate da cesta para usuários nem governança on-chain pelos detentores. Consulte [tokenomics](../protocol/tokenomics) e a [visão geral dos contratos](../contracts/overview) para conhecer os limites atuais e o status da implantação.
