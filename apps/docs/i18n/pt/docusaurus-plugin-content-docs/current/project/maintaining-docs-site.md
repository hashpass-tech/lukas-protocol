# Manutenção do site de documentação

## Iniciar um servidor local por idioma

O Docusaurus serve uma localidade por servidor de desenvolvimento. Todos os scripts do workspace usam a porta `3001`; execute o site de documentação em apenas uma localidade por vez:

| Localidade | Comando | URL local |
| --- | --- | --- |
| Inglês | `pnpm dev:docs` | `http://localhost:3001/documentation/` |
| Espanhol | `pnpm dev:docs:es` | `http://localhost:3001/documentation/es/` |
| Português brasileiro | `pnpm dev:docs:pt` | `http://localhost:3001/documentation/pt/` |

A raiz de cada localidade redireciona para a página de introdução correspondente. Encerre o servidor atual antes de iniciar outra localidade na porta `3001`. `pnpm dev:all` inicia o site de documentação em inglês junto com a aplicação web.

Os comandos de inicialização em espanhol e português limpam os dados gerados pelo Docusaurus antes de compilar cada localidade, reconstruindo as rotas e os metadados dos documentos traduzidos. Encerre qualquer servidor que já esteja na porta `3001` e use `pnpm dev:docs:es` para espanhol ou `pnpm dev:docs:pt` para português. O comando padrão `pnpm dev:docs` serve apenas inglês. Reinicie o servidor do idioma correspondente depois de alterar traduções ou se um pacote antigo exibir um erro de rota ou metadados.

Se a porta `3001` já estiver em uso, defina uma porta alternativa para o novo servidor, por exemplo: `PORT=3901 pnpm dev:docs:pt`.

## Adicionar e atualizar traduções

Os arquivos Markdown em inglês ficam em `apps/docs/docs/`. Mantenha cada página traduzida no caminho correspondente em `apps/docs/i18n/es/docusaurus-plugin-content-docs/current/` ou `apps/docs/i18n/pt/docusaurus-plugin-content-docs/current/`. Preserve o código, os endereços, os comandos e os destinos dos links ao traduzir títulos, texto e rótulos voltados ao usuário.

Os termos legais e as páginas de privacidade têm uma única fonte em `packages/legal-content/`; `pnpm dev:docs:*` e a compilação da documentação sincronizam esses arquivos traduzidos automaticamente.

Para as mensagens da interface do Docusaurus, gere as chaves ausentes com:

```bash
pnpm --filter docs exec docusaurus write-translations --locale es
pnpm --filter docs exec docusaurus write-translations --locale pt
```

Em seguida, traduza as mensagens JSON geradas em `apps/docs/i18n/<locale>/`. Não deixe mensagens geradas em inglês nos arquivos localizados.

## Verificar cobertura e compilação

Antes de publicar, execute a verificação de cobertura das traduções e compile todas as localidades configuradas:

```bash
pnpm docs:translations:check
pnpm --filter docs build
```
