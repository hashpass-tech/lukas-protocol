---
sidebar_position: 1
---

# O que é $LUKAS?

$LUKAS é um projeto comunitário de memecoin. Sua referência de preço pretendida é o LatAm Peso Index (LPI), definido pelo projeto e calculado com a ponderação dos preços de cinco moedas latino-americanas. O repositório atual contém contratos protótipos e ambientes de teste de mercado em testnet, não uma stablecoin de produção nem um sistema de resgate funcional.

## Principais recursos

### Referência regional da cesta
O LPI usa pesos publicados para BRL, MXN, COP, CLP e ARS. O índice é um parâmetro definido pelo projeto, não um índice cambial oficial ou administrado de forma independente.

### Ponderação explícita
Os pesos canônicos são BRL 40%, MXN 30%, COP 15%, CLP 10% e ARS 5%. São parâmetros escolhidos pelo projeto; não são derivados de cálculos de PIB ou volume de comércio.

### Contratos de protótipo
O repositório inclui código de token, oráculo, hook, vault e rebalanceamento. O novo hook e o ciclo completo de rebalanceamento têm cobertura de testes local, mas não foram implantados na Sepolia. O design atual não garante que LUKAS seja negociado pelo valor do LPI nem que possa ser resgatado por moeda.

## Casos de uso potenciais

Estes são objetivos de design, não recursos de produto atualmente garantidos:

- Explorar integrações de pagamentos internacionais na América Latina
- Comparar os preços de mercado do token com um parâmetro regional de moedas
- Testar integrações de finanças descentralizadas em mercados sintéticos de pesos
