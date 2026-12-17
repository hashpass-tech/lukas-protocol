---
sidebar_position: 1
---

# O que é $LUKAS?

LUKAS (LKS) é uma visão de moeda digital regional com um token atualmente testado em testnets. Ele foi projetado para referenciar o LatAm Peso Index (LPI), definido pelo projeto, um cálculo ponderado de cinco preços de moedas. O LPI não é colateral nem direito de resgate. As entradas atuais dos mercados de pesos são sintéticas, não cotações FX em tempo real, e o repositório não demonstra estabilização de preço, reservas em pesos ou resgate de usuários verificados on-chain. Essa visão não garante preço de mercado nem valor estável.

## Principais recursos

### Referência regional da cesta
O LPI usa pesos publicados para BRL, MXN, COP, CLP e ARS. O índice é um parâmetro definido pelo projeto, não um índice cambial oficial ou administrado de forma independente.

### Ponderação explícita
Os pesos canônicos são BRL 40%, MXN 30%, COP 15%, CLP 10% e ARS 5%. São parâmetros escolhidos pelo projeto; não são derivados de cálculos de PIB ou volume de comércio.

### Contratos de protótipo
O repositório inclui código de token, oráculo, hook, vault e rebalanceamento. O novo hook e o ciclo completo de rebalanceamento têm cobertura de testes local, mas não foram implantados na Sepolia. O design proposto não garante que LUKAS seja negociado pelo valor do LPI nem que possa ser resgatado por moeda.

## Casos de uso potenciais

Estes são objetivos de design, não recursos de produto atualmente garantidos:

- Explorar integrações de pagamentos internacionais na América Latina
- Comparar os preços de mercado do token com um parâmetro regional de moedas
- Testar integrações de finanças descentralizadas em mercados sintéticos de pesos
