---
sidebar_position: 1
---

# Visão geral dos contratos inteligentes

O sistema de contratos inteligentes do $LUKAS foi desenvolvido em Solidity e implantado em redes compatíveis com Ethereum.

## Contratos principais

### LukasToken.sol
O principal contrato ERC-20 que implementa o token $LUKAS.

**Principais funções:**
- `transfer()`: Transfere tokens entre endereços
- `approve()`: Aprova um limite de gasto
- `transferFrom()`: Transfere em nome de outro endereço

### SyntheticPesoAMM.sol
Um AMM reutilizável de produto constante, usado apenas para referências de preço controladas em testnet. Ele aceita tokens públicos de teste como ativos-base, mantém participações de LP e reservas, e fornece um feed TWAP de 30 minutos. Não fornece taxas de câmbio independentes; a proporção inicial das reservas define o preço de teste.

A configuração atual da Sepolia usa tokens de teste da Sera (ARST, BRZ, COPM, CHLT, MXNB e Sera USDC) em pools do projeto. A Sera fornece os tokens do faucet e sua própria exchange baseada em livro de ofertas; não fornece esses AMMs nem seus preços de teste. Consulte [Pools de referência dos pesos na Sepolia](./sepolia-peso-pools) para ver os contratos e endereços.

### LukasHook.sol e LukasRebalanceExecutor.sol

O repositório contém um hook candidato para um pool LUKAS/USDC do Uniswap v4. Ele valida o par, acompanha os ticks do pool para calcular um preço ponderado pelo tempo, compara o preço à vista com a referência da cesta LatAm e emite sinais de desvio e rebalanceamento. Não negocia, emite nem queima tokens dentro do callback de troca. Se o oráculo da cesta estiver indisponível, as trocas continuam e o hook emite um evento de indisponibilidade; o executor ainda rejeita dados desatualizados da cesta. Calcular e publicar o LPI não exige um hook v4; a arquitetura de mercado de produção continua em análise.

Um keeper autorizado pode usar o executor separado quando o hook tiver histórico TWAP suficiente. Acima da referência da cesta, o executor solicita que o vault emita uma quantidade limitada de LUKAS, vende os tokens no pool e devolve ao vault o valor recebido em USDC. Abaixo da referência, o vault libera uma quantidade limitada de USDC, o executor compra LUKAS, transfere os tokens de volta e o vault os queima. Essas etapas são atômicas e aplicam verificações de feed desatualizado, TWAP, desvio, quantidade, intervalo de espera e saída mínima.

O hook UUPS pode apontar para uma nova implantação da cesta sem alterar o endereço do hook do pool. A composição pode ser definida durante a preparação de um novo índice e os pesos ficam bloqueados após a finalização, mas o proprietário ainda pode trocar os feeds depois. Os valores padrão do código-fonte são BRL 40%, MXN 30%, COP 15%, CLP 10% e ARS 5%; são parâmetros do projeto, não um método de índice validado de forma independente. O token LUKAS não é um proxy; seu código-fonte `2.0.0` reforça as restrições de queima do emissor, enquanto qualquer token já implantado exige uma migração separada.

O ciclo completo passou nos testes locais do PoolManager com AMMs sintéticos dos pesos. Nem o novo hook/executor nem o ciclo completo foram implantados na Sepolia.

Consulte [Atualização do hook e rebalanceamento](./hook-upgradeability-and-rebalancing) para saber mais sobre o design do proxy, as regras de atualização, o status dos testes e as etapas de implantação.

### Controles de segurança atuais

- A implementação UUPS bloqueia seu próprio inicializador e restringe as atualizações ao proprietário configurado.
- A implantação do proxy do hook verifica o bitmap exato de permissões do Uniswap v4 (`0x2040`).
- A execução do rebalanceamento exige um operador configurado, feeds da cesta atualizados, um TWAP maduro, limites de entrada por token, intervalo de espera, saída mínima e limites de colateral/oferta do vault.
- Recomenda-se usar multisig e timelock para controlar as atualizações; os contratos atuais não implementam timelock. Não se afirma que esses contratos tenham sido auditados.

## Desenvolvimento

Os contratos são desenvolvidos com [Foundry](https://book.getfoundry.sh/), um conjunto de ferramentas de desenvolvimento para Ethereum de alta velocidade.

```bash
# Build contracts
forge build

# Run tests
forge test

# Deploy
cd packages/contracts
forge script script/DeploySepoliaAll.s.sol:DeploySepoliaAll \
  --rpc-url sepolia --account "$DEPLOYER_KEYSTORE" \
  --sender "$DEPLOYER_ADDRESS" --broadcast
```
