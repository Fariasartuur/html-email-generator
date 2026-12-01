# HTML Email Generator

Ferramenta para automatizar a montagem de blocos HTML de email marketing (tabelas com largura fixa, padrão usado por plataformas como Salesforce Marketing Cloud), calculando automaticamente a largura de imagens que formam grupos lado a lado — eliminando o cálculo manual feito após cortar imagens no Photopea.

## Como funciona

1. Corte as imagens no Photopea (ou ferramenta equivalente) e suba no Salesforce, como já é feito hoje
2. Clique em **Colar várias URLs de uma vez** e cole as URLs das imagens hospedadas no Salesforce, uma por linha, na ordem do email
3. A ferramenta lê as dimensões de todas e propõe os blocos: **single** (imagem na largura da arte) ou **group** (imagens estreitas seguidas, de mesma altura, lado a lado). Você confere e adiciona — ou monta bloco a bloco manualmente
4. A ferramenta calcula a largura final de cada imagem, aplicando o fator de escala entre a arte original e a largura final do email (a largura da arte é detectada sozinha pela soma das imagens do grupo)
5. Reordene blocos e imagens por drag-and-drop
6. Configure o link de cada imagem (UTM automática, link customizado, ou sem link)
7. Revise na aba de preview / check e copie o HTML gerado

## Funcionalidades

- **Colar URLs em lote** com montagem automática dos blocos (várias URLs na mesma linha forçam um grupo)
- **Blocos de imagem** (single/group) com cálculo automático de largura proporcional e da largura da arte (`sourceWidth` automático, com opção manual)
- **utm_content automático** pelo nome do arquivo ou pela posição (`bloco1`, `bloco2_1`…), sem sobrescrever o que foi digitado
- **Presets de cliente** (largura, base URL, UTM source/medium, padrão de utm_content) salvos no navegador
- **Autosave**: o projeto aberto fica salvo no navegador e volta ao recarregar a página
- **Blocos livres**: AMPscript (vai para o topo do HTML) e HTML personalizado
- **Drag-and-drop em dois níveis**: reordenar blocos, e reordenar imagens dentro de um grupo
- **Sistema de links por imagem**: UTM automática (herdando configuração global do projeto), link customizado, ou sem link
- **Configurações do projeto**: largura padrão, URL base, parâmetros UTM (source/medium/campaign)
- **Edição direta do HTML** com sincronização de volta para os blocos (src, alt e href)
- **Check de compatibilidade** por cliente de email (Outlook, Gmail, Yahoo) via `@emailens/engine`, além de verificação de link de descadastro e tag de open tracking do SFMC
- **Projetos em JSON**: exportar e importar o projeto inteiro (para guardar ou compartilhar)

## Como as larguras são calculadas

Num bloco `group`, cada imagem recebe `larguraOriginal × (targetWidth / sourceWidth)`. As larguras finais são sempre **inteiras** — o atributo HTML `width` não aceita decimais e o Outlook arredonda do jeito dele, o que pode estourar a tabela. Para a soma bater exatamente com o `targetWidth`, o pixel que sobra do arredondamento vai para as imagens com maior parte fracionária (método dos maiores restos).

## Por que a leitura de dimensões funciona sem CORS

A CDN de imagens do Salesforce não libera `Access-Control-Allow-Origin`, então não é possível ler os bytes de uma imagem hospedada lá via `fetch()`. No entanto, carregar a imagem através de uma tag `<img>` e ler `naturalWidth`/`naturalHeight` funciona normalmente mesmo cross-origin — CORS restringe a leitura de conteúdo binário, não as dimensões de uma imagem já carregada no DOM. É assim que a ferramenta lê a largura/altura reais apenas colando a URL final, sem precisar de upload ou armazenamento de imagem próprio.

## Stack técnica

- **React + Vite** (100% front-end, sem backend)
- **@dnd-kit** para drag-and-drop
- **CodeMirror** para o editor de HTML/AMPscript
- **Vitest + jsdom** para testes

## Desenvolvimento

```bash
npm install
npm run dev     # servidor local
npm test        # testes (cálculo de larguras, geração e parser de HTML, import)
npm run lint
npm run build
```

Protótipo desenvolvido com apoio do [Claude](https://claude.com), da Anthropic.
