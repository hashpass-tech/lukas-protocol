---
sidebar_position: 1
---

# What is $LUKAS?

LUKAS (LKS) is a regional digital-currency vision with a token currently being tested on testnets. It is designed to reference the project-defined LatAm Peso Index (LPI), a weighted calculation over five currency-price inputs. The LPI is not collateral or a redemption right. Current peso-market inputs are synthetic rather than live FX rates, and the repository does not show live-verified price stabilization, peso reserves, or user redemption. The vision does not guarantee a market price or stable value.

## Key Features

### Regional basket reference
The LPI uses published weights for BRL, MXN, COP, CLP, and ARS. The index is a project-defined benchmark, not an official or independently administered FX index.

### Explicit weighting
The canonical weights are BRL 40%, MXN 30%, COP 15%, CLP 10%, and ARS 5%. They are project-selected parameters; they are not derived from GDP or trade-volume calculations.

### Prototype contracts
The repository includes token, oracle, hook, vault, and rebalancing code. The new hook and full rebalancing cycle have local test coverage but are not deployed on Sepolia. The proposed design does not guarantee that LUKAS trades at the LPI value or can be redeemed for currency.

## Potential Use Cases

These are design goals, not currently guaranteed product capabilities:

- Explore cross-border payment integrations in Latin America
- Compare token market prices with a regional currency benchmark
- Test decentralized-finance integrations against synthetic peso markets
