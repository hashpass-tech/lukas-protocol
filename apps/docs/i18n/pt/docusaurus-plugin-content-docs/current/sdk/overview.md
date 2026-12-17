# Visão geral do Lukas SDK

import SDKVersion from '@site/src/components/SDKVersion';

**Versão atual:** <SDKVersion /> | [npm](https://www.npmjs.com/package/@lukas-protocol/sdk) | [GitHub](https://github.com/hashpass-tech/lukas-protocol/tree/main/packages/lukas-sdk)

O Lukas SDK é uma biblioteca abrangente de TypeScript que oferece aos desenvolvedores uma interface clara e com segurança de tipos para interagir com os contratos inteligentes do protocolo Lukas.

## O que é o Lukas SDK?

O Lukas SDK abstrai a complexidade das interações diretas com a blockchain sem perder funcionalidade ou flexibilidade. Ele foi projetado para funcionar com aplicações web3 modernas, oferecendo suporte a vários provedores de carteira e redes, além de operações somente leitura e transacionais.

## Redes compatíveis

| Rede | ID da rede | Status |
|---------|----------|--------|
| Testnet Polygon Amoy | 80002 | Configurada; os registros de implantação são históricos e precisam de verificação on-chain |
| Testnet Sepolia | 11155111 | Configurada com endereços legados; o estado atual precisa ser verificado na rede |
| Polygon Mainnet | 137 | Apenas configuração da rede; os endereços dos contratos LUKAS são provisórios (placeholders) |

O SDK também inclui modelos para outras redes, mas eles usam endereços provisórios de contratos (placeholders). Uma entrada de rede não significa que os contratos LUKAS estejam implantados ou verificados nela.

## Principais recursos

### 🔒 Segurança de tipos
O suporte completo a TypeScript e as definições abrangentes de tipos ajudam a detectar erros durante a compilação e oferecem excelente preenchimento automático na IDE.

### 🌐 Suporte a várias redes
Alterne facilmente entre mainnet, testnets e redes personalizadas. O SDK resolve automaticamente os endereços dos contratos.

### 🔄 Gerenciamento de redes
Detecção, alternância e monitoramento automáticos de redes. Receba uma notificação quando os usuários trocarem de rede na carteira.

### 💰 Operações com tokens
Interface completa para operações com o token LUKAS, incluindo transferências, aprovações, consultas de saldo e gerenciamento de limites de gasto.

### 📊 Integração com oráculos
Consulte o valor de referência do LPI, o horário da fonte e os pesos definidos pelo projeto. Alguns contratos mantêm nomes legados relacionados a “paridade”; eles indicam desvios de preço e não implicam preço de mercado garantido.

### 🏦 Operações com o vault
Interaja com o Stabilizer Vault para executar operações de estabilização autorizadas e gerenciar colateral.

### ⚛️ Integração com React
Hooks e provedores de contexto React integrados para facilitar a integração com aplicações React.

### 🔄 Novas tentativas automáticas
Lógica integrada de novas tentativas com espera exponencial para lidar com problemas de rede.

### ✅ Amplamente testado
Suíte abrangente de testes, incluindo testes baseados em propriedades, para garantir a correção em todas as faixas de entrada.

## Arquitetura

O SDK segue uma arquitetura em camadas:

```
┌─────────────────────────────────────────┐
│        Application Layer                │
│   (React Hooks, Utilities, Examples)   │
├─────────────────────────────────────────┤
│         Service Layer                   │
│  (Token, Vault, Oracle Services)        │
├─────────────────────────────────────────┤
│          Core Layer                     │
│   (SDK Client, Contract Manager)        │
├─────────────────────────────────────────┤
│      Infrastructure Layer               │
│  (Provider, Network, Error Handling)    │
└─────────────────────────────────────────┘
```

## Componentes principais

### LukasSDK
O cliente principal do SDK, que coordena todas as operações e dá acesso a serviços individuais.

### ContractManager
Gerencia instâncias de contratos, lida com a alternância de redes e oferece acesso aos métodos dos contratos inteligentes.

### NetworkManager
Gerencia a configuração, a alternância, a detecção e o monitoramento de redes.

### ProviderManager
Gerencia a abstração do provedor de carteira e a detecção do signatário.

## Primeiros passos

Pronto para começar a desenvolver? Consulte o [Guia de instalação](./installation.md) para começar a usar o Lukas SDK.

## Alterações na v0.2.22

- **Corrigido:** erro ReactCurrentDispatcher no Next.js e em ambientes SSR
- **Corrigido:** problemas de incompatibilidade de hidratação com o contexto React
- **Aprimorado:** inicialização tardia do contexto para melhor compatibilidade com SSR
- **Aprimorado:** runtime JSX externo para evitar conflitos de empacotamento do React

## Precisa de ajuda?

- **Referência da API**: Consulte a [Documentação da API](./api-reference.md)
- **Exemplos**: Confira os [Exemplos](./examples.md)
- **Solução de problemas**: Acesse o [Guia de solução de problemas](./troubleshooting.md)
- **GitHub**: [Relate problemas ou contribua](https://github.com/hashpass-tech/lukas-protocol)
