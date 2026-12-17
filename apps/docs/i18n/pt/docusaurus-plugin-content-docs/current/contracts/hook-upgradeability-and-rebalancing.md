---
sidebar_position: 5
---

# Atualizações do hook LUKAS e rebalanceamento

**Status da implementação:** O proxy atualizável do hook, as observações TWAP, a fábrica de permissões CREATE2, a troca de versão da cesta e o executor de rebalanceamento integrado ao vault foram implementados e passaram nos testes locais de ponta a ponta do Uniswap v4. Nenhum novo hook, executor ou pool LUKAS/USDC foi implantado na Sepolia.

## Arquitetura

O mercado LUKAS usa um único pool LUKAS/USDC. Os pools de referência dos pesos são entradas separadas do `LatAmBasketIndex`; eles não são mercados LUKAS separados.

```mermaid
flowchart LR
  P[Uniswap v4 LUKAS/USDC pool] --> H[UUPS hook proxy]
  H --> O[Tick observations and deviation events]
  O --> K[Authorized keeper]
  K --> E[Bounded rebalance executor]
  E --> P
  B[LatAmBasketIndex] --> H
  B --> E
  E --> V[StabilizerVault]
  V --> E
```

O hook verifica o par LUKAS/USDC e as casas decimais dos tokens (LUKAS 18, USDC 6). Nas trocas, ele registra o tick atual, informa o desvio do preço à vista em relação ao preço justo da cesta e emite um sinal de rebalanceamento quando o limite configurado é ultrapassado. Se uma leitura do oráculo falhar, o hook permite que a troca do usuário seja concluída e emite `OracleObservationUnavailable`; o executor rejeita separadamente dados desatualizados da cesta.

O hook armazena um histórico de ticks com registro de horário de 2.048 entradas por pool e registra no máximo uma observação por segundo. Isso mantém a janela mínima exigida de 30 minutos mesmo com um novo registro de horário por segundo, e a busca binária mantém as consultas ao histórico em tempo logarítmico. A API aceita janelas de até 7 dias, mas janelas maiores ainda exigem que a observação inicial permaneça no buffer circular; se ela faltar, a chamada causa revert. Os proxies existentes mantêm os campos originais do buffer de 64 entradas para preservar a compatibilidade de armazenamento. Após atualizar um proxy, o proprietário deve chamar `migrateObservationHistory(key)` uma vez por pool ativo antes de retomar as negociações normais; a primeira troca também migra o histórico automaticamente, se necessário.

Um keeper autorizado chama o executor separado. Ele está vinculado a um PoolKey, inicia pausado, rejeita feeds da cesta desatualizados, escolhe a direção com base no TWAP do hook e executa uma troca de entrada exata pelo PoolManager. Limites de entrada configurados pelo proprietário, um limite de desvio, um intervalo de espera e uma derrapagem máxima de 5% restringem cada negociação.

- **Acima da referência:** o executor chama o vault para emitir para si uma quantidade limitada de LUKAS, vende os tokens no pool e envia o resultado em USDC de volta ao vault como colateral.
- **Abaixo da referência:** o vault libera uma quantidade limitada de USDC para o executor, que compra LUKAS, devolve os tokens adquiridos ao vault e chama o vault para queimá-los.

Os dois fluxos são uma única transação atômica. Uma falha na troca, na verificação da saída mínima, na transferência do token, no limite do vault ou na queima reverte toda a operação. O executor não é executado automaticamente pelo hook; um keeper precisa chamá-lo.

## Composição e atualizações da cesta

Os valores padrão atuais do código-fonte são BRL 40%, MXN 30%, COP 15%, CLP 10% e ARS 5%; o manuscrito os trata como pesos de protótipo escolhidos pelo projeto, não como uma metodologia regional validada. Uma nova cesta pode definir uma composição diferente antes da finalização; a finalização exige que os cinco pesos totalizem 10.000 pontos-base e, então, os bloqueia. A cesta de teste atual da Sepolia permanece não finalizada. O proprietário ainda pode trocar os feeds após a finalização.

Para adotar uma nova composição, implante e finalize um índice de cesta separado e peça ao proprietário autorizado que aponte o hook e o vault para ele. O executor lê o índice por meio do hook, portanto sua referência muda junto com a do hook. O mesmo pool e endereço de permissões podem ser mantidos. Isso altera a referência econômica e exige análise de governança. Publicar ou calcular o LPI não exige um hook v4; a [revisão atual da arquitetura](https://github.com/hashpass-tech/lukas-protocol/blob/main/packages/manuscript/docs/ARCHITECTURE_REVIEW.md) o considera opcional.

O token LUKAS não é atualizável. A versão `2.0.0` do código-fonte restringe o emissor a queimar o próprio saldo; se o token atualmente implantado for diferente, ele não pode receber esse código no local e precisará de uma migração documentada.

## Por que o hook usa um proxy

O Uniswap v4 armazena o endereço do hook no `PoolKey` do pool. Os 14 bits menos significativos do endereço codificam as permissões exatas dos callbacks, e CREATE2 é usado para encontrar um endereço válido. Atualmente, este hook usa `beforeInitialize` e `afterSwap`, bitmap `0x2040`.

O proxy usa a implementação ERC-1967 e UUPS da OpenZeppelin. Seu inicializador é executado atomicamente durante a implantação, a implementação desativa seus próprios inicializadores, o estado do hook usa um namespace ERC-7201 e apenas o proprietário configurado pode autorizar uma atualização. Uma atualização da implementação UUPS preserva o endereço do proxy e seus bits de permissão.

Essa combinação de proxy e hook é uma inferência de design testada a partir dos mecanismos do Uniswap e da OpenZeppelin, não um padrão de atualização endossado pelo Uniswap. A suíte direcionada cobre proxies com endereços encontrados para as permissões, as duas ordens de tokens, a preservação de estado UUPS, compras/vendas limitadas, 70 trocas em blocos de 12 segundos e a migração do buffer circular de observações anterior. A suíte de ponta a ponta usa a cesta, o vault, o token, os AMMs sintéticos dos pesos e o PoolManager local do Uniswap v4 para exercitar trocas de usuários, alterações do índice, emissão/venda, compra/queima e uma proposta de mudança de versão dos pesos. Ainda são necessários um teste em fork da Sepolia e a validação automatizada do layout de armazenamento.

Se uma versão futura do hook alterar os bits de permissão, o pool antigo não poderá adotá-los. Implante um novo proxy do hook em um endereço com os novos sinalizadores, inicialize um novo PoolKey e planeje explicitamente a migração de liquidez.

## Governança das atualizações

O proprietário UUPS pode instalar novo código. Para uso em testnet, configure-o como uma multisig controlada sempre que possível. Antes da produção, submeta as atualizações a um timelock e use uma multisig como proponente/executor. O hook atual não inclui um timelock.

Em cada atualização, mantenha o armazenamento no namespace existente apenas com acréscimos, inclusive no estado de cada pool; adicione a nova configuração por meio de um reinicializador versionado de uso único, bloqueie a implementação, execute a validação automatizada de compatibilidade de armazenamento da OpenZeppelin e teste a atualização com o proxy e o PoolManager reais. `contractVersion()` acompanha a lógica da implementação separadamente da versão npm do monorepo.

## Implantação e testes

Em `packages/contracts`, use o fluxo de conta criptografada do Foundry. O token e o vault precisam de novos deploys para usar o código atual; o token não é atualizável. Configure os endereços públicos `LUKAS_POOL_MANAGER`, `LUKAS_BASKET_INDEX`, `LUKAS_STABILIZER_VAULT`, `LUKAS_TOKEN`, `LUKAS_USDC` e `LUKAS_HOOK_OWNER`. A cesta e os feeds precisam ser verificados ao vivo antes do uso.

```bash
npm run deploy:sepolia:token
npm run deploy:sepolia:token:broadcast
npm run deploy:sepolia:vault
npm run deploy:sepolia:vault:broadcast
npm run deploy:sepolia:hook-proxy
npm run deploy:sepolia:hook-proxy:broadcast
npm run deploy:sepolia:swap-stack
npm run deploy:sepolia:swap-stack:broadcast
npm run swap:sepolia:smoke
npm run swap:sepolia:smoke:broadcast
/home/ed/.foundry/bin/forge test --match-path test/LukasHookUpgradeable.t.sol -vvv
/home/ed/.foundry/bin/forge test --match-path test/LukasFullCycleE2E.t.sol -vvv
```

O primeiro comando de cada implantação apenas simula; sua variante `:broadcast` envia as transações. O script do vault também configura o novo token para que o vault seja o emissor. Depois de implantar o hook, `deploy:sepolia:swap-stack` inicializa um pool novo ao preço de referência da cesta, adiciona uma posição de liquidez de teste, implanta o executor pausado e o autoriza no vault. A posição inicial padrão é de 1.000 LUKAS e exige saldos suficientes de LUKAS e USDC. O executor começa pausado e sem operadores habilitados. O comando de teste envia um swap limitado de entrada exata pelo helper oficial `PoolSwapTest` da Uniswap na Sepolia; por padrão, vende LUKAS e verifica uma saída mínima de 95% com base no preço atualizado da cesta. Confirme os endereços do helper e do PoolManager na [lista de implantações da Uniswap](https://developers.uniswap.org/docs/protocols/v4/deployments) e verifique o bytecode e as dependências ao vivo antes de transmitir. Aguarde pelo menos a janela TWAP mínima de 30 minutos do hook antes de testar um rebalanceamento.

Os wrappers interativos `packages/contracts/deploy.sh` e `deploy-minimal.sh` usam Polygon Amoy e agora passam endereços por variáveis de ambiente, sem alterar arquivos Solidity. O script compartilhado do vault aceita Sepolia (`11155111`) e Amoy (`80002`). Defina `AMOY_USDC_ADDRESS` para substituir o endereço padrão do USDC de Amoy.

Este workspace não transmitiu novos deploys de contratos nem swaps. O host RPC da Sepolia não pôde ser resolvido e não há uma conta Foundry criptografada instalada; por isso, os scripts não foram simulados contra a Sepolia ativa nesta versão.

## Etapas pendentes

- Os AMMs com tokens de teste da Sera são ambientes controlados na Sepolia para a cesta de pesos. As proporções iniciais não estabelecem taxas cambiais de mercado.
- A cesta de teste ativa da Sepolia ainda aguarda uma transação explícita de finalização.
- A entrada legada do registro `LukasHook = 0xB6EAA80E5446895a6d7136e90c97821550e51805` está registrada como `1.0.0-simplified`; ela não é esta implementação UUPS, e seu bytecode atual não foi verificado novamente nesta atualização.
- O hook UUPS, o executor, o gerenciador de liquidez de teste e os scripts de implantação e swap existem apenas no código-fonte local. Ainda não há um novo `PoolKey`, reservas de pool ou fundos para o executor na testnet.
- O executor é acionado por um operador, não automaticamente. Seu código-fonte agora chama o vault para emissão/venda limitada e compra/queima financiada por colateral. Esses fluxos têm apenas testes locais.

Consulte os [pools de referência dos pesos na Sepolia](./sepolia-peso-pools), o [status da implantação dos contratos](./deployments) e a [política de atualização](https://github.com/hashpass-tech/lukas-protocol/blob/main/packages/contracts/docs/CONTRACT_VERSIONING.md) da implementação.

## Referências técnicas

- [Hooks do Uniswap v4: permissões, endereços CREATE2 e comportamento do PoolKey](https://developers.uniswap.org/docs/protocols/v4/concepts/hooks)
- [Estrutura de segurança do Uniswap v4](https://developers.uniswap.org/docs/protocols/v4/security)
- [Documentação de proxy e UUPS da OpenZeppelin](https://docs.openzeppelin.com/contracts/5.x/api/proxy)
- [Orientações da OpenZeppelin para contratos atualizáveis](https://docs.openzeppelin.com/upgrades-plugins/writing-upgradeable)
- [Slots de armazenamento de proxy da EIP-1967](https://eips.ethereum.org/EIPS/eip-1967)
