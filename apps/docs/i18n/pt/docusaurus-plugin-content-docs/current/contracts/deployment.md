---
sidebar_position: 2
---

# Implantação dos contratos

Instruções para implantação do protocolo Lukas, incluindo os pools controlados de referência dos pesos na Sepolia.

## Pools de referência dos pesos na Sepolia

Os scripts da Sepolia usam uma conta Foundry criptografada e identificada por nome. Configure `DEPLOYER_KEYSTORE` e o endereço público `DEPLOYER_ADDRESS` no `.env` raiz, ignorado pelo Git; o endereço precisa constar em `DEPLOYER_ADDRS`. Os scripts nunca leem `DEPLOYER_PRIVATE`. Se essa variável legada ainda estiver no seu `.env` local, importe a chave com o comando interativo do Foundry, confira o endereço público e remova a linha em texto simples. Consulte a [configuração segura de implantação](https://github.com/hashpass-tech/lukas-protocol/blob/main/packages/contracts/docs/DEPLOYMENT_SECURITY.md).

Os comandos de transmissão pedem a senha da conta no terminal. Recupere-a pelo cofre local criptografado e cole-a no prompt oculto do Foundry. Não salve a senha da conta nem a chave privada em `.env`, no histórico do shell, em argumentos de comandos ou no chat. Os scripts verificam o remetente e a rede, compilam e simulam antes de transmitir, e restringem as permissões dos artefatos Foundry.

Execute os comandos em `packages/contracts`. A verificação do faucet é somente leitura e usa o endereço público `DEPLOYER_ADDRESS`; os comandos de transmissão desbloqueiam a conta criptografada apenas quando vão enviar uma transação. Se a conta ainda não resgatou tokens no período atual do faucet da Sera, o comando explícito envia o lote configurado.

```bash
npm run faucet:sepolia:sera:check
npm run faucet:sepolia:sera:claim  # only when claimAvailable is true
npm run deploy:sepolia:public-peso-pools
npm run deploy:sepolia:public-peso-pools:broadcast
```

O manifesto de implantação armazena os endereços dos pools e todos os hashes das transações. Uma implantação concluída não é repetida ao executar novamente o comando de transmissão.

### Adicionar liquidez

Por padrão, o executor de liquidez adiciona 100 tokens-base por pool e calcula a quantidade da moeda de cotação com base nas reservas atuais de cada pool. Ele simula as aprovações e, após a confirmação delas, simula cada depósito antes de enviá-lo. Repetir um lote concluído não duplica os depósitos. Use `new-batch` para fazer outro depósito intencional.

```bash
npm run liquidity:sepolia:public-peso-pools
npm run liquidity:sepolia:public-peso-pools:broadcast
npm run liquidity:sepolia:public-peso-pools:new-batch  # deliberate later top-up
```

### Finalizar a cesta

A cesta de teste permanece não finalizada até que uma transação de finalização seja concluída com sucesso. Uma simulação em fork da Sepolia em 17 de dezembro de 2026 passou nas verificações de atualidade; execute novamente a simulação para conferir o estado atual e, quando estiver tudo pronto, transmita a transação explicitamente:

```bash
npm run finalize:sepolia:public-peso-pools
npm run finalize:sepolia:public-peso-pools:broadcast
```

Consulte os [endereços atuais de tokens e pools da Sepolia](./sepolia-peso-pools) e o [status da implantação](./deployments).

## Token, vault e hook LUKAS atualizados

O código atual de `LukasToken` é a versão 2.0.0 e não é atualizável; o script implanta um novo token com 1.000.000 LUKAS para teste. O script do vault conecta o novo token à cesta e ao USDC selecionados e configura o vault como emissor. O hook UUPS, o executor limitado e o gerenciador de liquidez exclusivo para testes passaram nos testes locais. Os scripts de implantação e swap compilam e estão prontos para simulação. Nenhum desses novos componentes foi implantado na Sepolia. Não confunda o registro legado do hook simplificado com esta implementação. Consulte o [design de atualização e rebalanceamento](./hook-upgradeability-and-rebalancing) e conclua as verificações ao vivo e em fork antes de transmitir.

O script de implantação do hook espera as variáveis públicas de configuração `LUKAS_POOL_MANAGER`, `LUKAS_BASKET_INDEX`, `LUKAS_STABILIZER_VAULT`, `LUKAS_TOKEN`, `LUKAS_USDC` e `LUKAS_HOOK_OWNER`. Depois de configurar a conta criptografada do Foundry, execute primeiro a simulação e acrescente `:broadcast` somente após revisá-la:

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
```

Simule primeiro cada etapa. Atualize `LUKAS_TOKEN`, `LUKAS_STABILIZER_VAULT`, `LUKAS_HOOK_PROXY` e os demais endereços públicos no `.env` usando recibos confirmados antes de simular a etapa seguinte. Finalize e verifique a cesta antes de usá-la. `deploy:sepolia:swap-stack` inicializa o novo pool com hook ao preço de referência da cesta, adiciona uma posição de teste (1.000 LUKAS por padrão), implanta `LukasTestLiquidityManager` e um executor pausado, e autoriza o executor no vault. A conta precisa ter saldos suficientes de LUKAS e USDC. O executor permanece pausado e sem operadores habilitados; aguarde pelo menos a janela TWAP mínima de 30 minutos do hook antes de testar um rebalanceamento.

O script de teste faz um swap de entrada exata pelo helper oficial `PoolSwapTest` da Uniswap na Sepolia. Por padrão, ele vende LUKAS; configure `LUKAS_SWAP_SELL_LUKAS=false` e `LUKAS_SWAP_AMOUNT` para testar uma entrada em USDC. O script calcula uma saída mínima de 95% com base no preço atualizado da cesta, a menos que `LUKAS_SWAP_MIN_OUT` seja configurado explicitamente. Os endereços do PoolManager e do helper são referências da [lista oficial de implantações do Uniswap v4](https://developers.uniswap.org/docs/protocols/v4/deployments); confirme que há bytecode e verifique na Sepolia o token, o vault, a cesta e o hook antes de transmitir.

A última checagem do workspace não conseguiu resolver o host RPC configurado e não há uma conta de implantação criptografada instalada; nenhuma transação foi transmitida. Consulte o [status das implantações](./deployments) para ver os limites da verificação ao vivo.

## Implantação de outros contratos

Para outras redes e contratos, instale o [Foundry](https://book.getfoundry.sh/) e use o script de implantação apropriado do projeto. Prefira uma conta criptografada do Foundry ou um signatário externo para implantações de longa duração; não coloque uma chave de produção sem criptografia em `.env`.
