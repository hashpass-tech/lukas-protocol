---
sidebar_position: 1
---

import CurrentVersions from '@site/src/components/CurrentVersions';

# Introdução ao $LUKAS

Boas-vindas ao **$LUKAS**, um projeto comunitário de memecoin com referência de preço baseada em uma cesta ponderada de moedas latino-americanas.

<CurrentVersions />

## O que é $LUKAS?

O LatAm Peso Index (LPI), definido pelo projeto, combina os preços em USD de cinco moedas usando os pesos abaixo. O LPI é uma medida de referência, não um índice cambial oficial ou administrado de forma independente. Os contratos e mercados deste repositório são protótipos; eles não garantem que LUKAS seja negociado pelo valor de referência nem que possa ser resgatado pelas moedas subjacentes.

### Composição das moedas

- 🇧🇷 **BRL (real brasileiro)**: 40%
- 🇲🇽 **MXN (peso mexicano)**: 30%
- 🇨🇴 **COP (peso colombiano)**: 15%
- 🇨🇱 **CLP (peso chileno)**: 10%
- 🇦🇷 **ARS (peso argentino)**: 5%

## O que significa a referência

A cesta oferece ao projeto um parâmetro regional de preço transparente. Ela não garante estabilidade de mercado: o preço de mercado do token pode diferir do LPI, e o protocolo atual não oferece um fluxo de depósito e resgate para usuários.

## Links rápidos

- 🌐 **Website:** [lukas.lat](https://lukas.lat)
- 📦 **SDK:** [@lukas-protocol/sdk](https://www.npmjs.com/package/@lukas-protocol/sdk)
- 💻 **GitHub:** [hashpass-tech/lukas-protocol](https://github.com/hashpass-tech/lukas-protocol)

## Documentação

### Protocolo
- [Visão geral do protocolo](./protocol/overview) — arquitetura atual, escopo e limites
- [Tokenomics](./protocol/tokenomics) — oferta do token, cesta e design de rebalanceamento
- [Arquitetura](./protocol/architecture) — design técnico e registros de implantação
- [Roteiro](./protocol/roadmap) — status atual da implementação e etapas pendentes
- [Integrações](./protocol/integrations) — integrações externas e seus status

### Primeiros passos
- [O que é $LUKAS?](./getting-started/what-is-lukas)
- [Como funciona](./getting-started/how-it-works)

### Conteúdo técnico
- [Contratos inteligentes](./contracts/overview)
- [Implantações dos contratos](./contracts/deployments)
- [Pools de referência dos pesos na Sepolia](./contracts/sepolia-peso-pools) — tokens sintéticos registrados, AMMs, liquidez e status do TWAP
- [Instalação do SDK](./sdk/installation)
