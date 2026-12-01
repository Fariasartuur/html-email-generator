# HTML Email Generator

Ferramenta para automatizar a montagem de blocos HTML de email marketing (tabelas com largura fixa, padrão usado por plataformas como Salesforce Marketing Cloud), calculando automaticamente a largura de imagens que formam grupos lado a lado — eliminando o cálculo manual feito após cortar imagens no Photopea.

## Como funciona

1. Corte as imagens no Photopea (ou ferramenta equivalente) e suba no Salesforce, como já é feito hoje
2. No editor, monte blocos: **single** (uma imagem ocupando a largura toda) ou **group** (2+ imagens lado a lado)
3. Cole a URL da imagem hospedada no Salesforce em cada imagem do bloco — as dimensões são lidas automaticamente
4. A ferramenta calcula a largura final de cada imagem, aplicando o fator de escala entre a arte original e a largura final do email
5. Reordene blocos e imagens por drag-and-drop
6. Configure o link de cada imagem (UTM automática, link customizado, ou sem link)
7. Revise na aba de preview / check e copie o HTML gerado

## Funcionalidades

- **Blocos de imagem** (single/group) com cálculo automático de largura proporcional
- **Blocos livres**: AMPscript (vai para o topo do HTML) e HTML personalizado
- **Drag-and-drop em dois níveis**: reordenar blocos, e reordenar imagens dentro de um grupo
- **Sistema de links por imagem**: UTM automática (herdando configuração global do projeto), link customizado, ou sem link
- **Configurações do projeto**: largura padrão, URL base, parâmetros UTM (source/medium/campaign)
- **Edição direta do HTML** com sincronização de volta para os blocos (src, alt e href)
- **Check de compatibilidade** por cliente de email (Outlook, Gmail, Yahoo) via `@emailens/engine`, além de verificação de link de descadastro e tag de open tracking do SFMC
- **Projetos em JSON**: exportar e importar o projeto inteiro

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
