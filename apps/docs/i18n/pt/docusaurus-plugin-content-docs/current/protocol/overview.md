---
sidebar_position: 2
---

# Visão geral do protocolo

LUKAS é um projeto comunitário de memecoin cujo valor de referência pretendido é o LatAm Peso Index (LPI), definido pelo projeto. Este repositório contém um protótipo voltado a testnets. Ele não garante preço de mercado estável, valor de colateral ou resgate pelas moedas subjacentes.

## Referência da cesta

O LPI calcula uma soma ponderada dos preços em USD configurados para cinco moedas:

| Moeda | Peso |
| --- | ---: |
| BRL | 40% |
| MXN | 30% |
| COP | 15% |
| CLP | 10% |
| ARS | 5% |

Esses pesos são parâmetros escolhidos pelo projeto. O LPI não é um índice cambial oficial ou administrado de forma independente. Os AMMs de referência da Sepolia usam pools do projeto com tokens de teste da Sera; as proporções de suas reservas são preços de teste sintéticos, não cotações cambiais independentes.

## Fluxo de rebalanceamento previsto

1. Os feeds de preços configurados fornecem preços em USD para as moedas da cesta.
2. `LatAmBasketIndex` calcula o valor de referência ponderado.
3. Se um mercado for selecionado, os usuários poderão negociar LUKAS contra USDC em um pool; o preço poderá se afastar da referência.
4. O `LukasHook` candidato do repositório observa um pool v4 e emite um sinal de desvio. Ele não negocia nem altera a oferta durante a troca. Publicar o LPI não exige esse hook e a arquitetura de mercado de produção continua provisória.
5. Um keeper autorizado separadamente pode chamar `LukasRebalanceExecutor`, que fica pausado por padrão. Acima da referência, ele solicita ao vault a emissão de uma quantidade limitada de LUKAS e vende os tokens no pool. Abaixo da referência, solicita uma quantidade limitada de USDC, compra LUKAS e devolve os tokens ao vault para queima.

O executor verifica a atualidade dos feeds, o histórico TWAP, os limites de desvio e de negociação, o intervalo de espera e a saída mínima. Cada fluxo de rebalanceamento é atômico. Esta é uma configuração-base do código-fonte local; o novo hook, o executor e o pool LUKAS/USDC não foram implantados na Sepolia.

## Componentes neste repositório

| Componente | Função e limite atual |
| --- | --- |
| `LukasToken` | Token ERC-20. A versão 2.0.0 do código-fonte não é um proxy; sua adoção exige uma implantação e migração separadas. |
| `LatAmBasketIndex` | Calcula a referência ponderada em USD e bloqueia os pesos quando finalizado. Uma nova composição exige uma versão separada do índice. |
| `SyntheticPesoAMM` | Mercado de teste controlado para cenários de preço dos pesos; sem lastro cambial. |
| `LukasHook` | Hook UUPS e observador de desvios; a nova versão existe apenas localmente. |
| `LukasRebalanceExecutor` | Fluxo separado do keeper, pausado por padrão, para ações limitadas de emissão/venda e compra/queima. |
| `StabilizerVault` | Mantém colateral e processa ações limitadas de emissão/queima. Seus métodos legados de gerenciamento de liquidez continuam incompletos. |

A implementação atual não oferece um fluxo de depósito e resgate da cesta voltado aos usuários nem governança on-chain pelos detentores. Propriedade por multisig, política de timelock, testes em fork da Sepolia e verificação de endereços na rede ativa continuam sendo etapas de implantação pendentes.

## Status da implantação

O repositório registra um hook simplificado legado e endereços antigos de contratos na Amoy e na Sepolia. Nem todos esses registros foram consultados novamente nas redes ativas. A Sepolia também tem registros de pools sintéticos de referência de tokens de pesos, enquanto a nova cesta ainda aguarda finalização e o novo hook/executor/pool não foi implantado. Consulte o [status de implantação dos contratos](../contracts/deployment), os [pools de pesos na Sepolia](../contracts/sepolia-peso-pools) e o [design do hook e do rebalanceamento](../contracts/hook-upgradeability-and-rebalancing).
