# HTML Email Generator

Ferramenta para automatizar a montagem de blocos HTML de email marketing (tabelas com largura fixa, padrão usado por plataformas como Salesforce Marketing Cloud), calculando automaticamente a largura de imagens que formam grupos lado a lado — eliminando o cálculo manual feito após cortar imagens no Photopea.

## Como funciona

1. Fatie a arte: use o **Fatiar arte** do próprio app (veja abaixo) ou o Photopea, ou use as imagens que o cliente já mandou fatiadas. Suba as imagens no Salesforce
2. Clique em **Colar URLs** e cole as URLs das imagens hospedadas no Salesforce, uma por linha, na ordem do email
3. A ferramenta lê as dimensões de todas e propõe os blocos: **single** (imagem na largura da arte) ou **group** (imagens estreitas seguidas, de mesma altura, lado a lado). Você confere e adiciona — ou monta bloco a bloco manualmente
4. A ferramenta calcula a largura final de cada imagem, aplicando o fator de escala entre a arte original e a largura final do email (a largura da arte é detectada sozinha pela soma das imagens do grupo)
5. Reordene blocos e imagens por drag-and-drop
6. Configure o link de cada imagem (UTM automática, link customizado, ou sem link)
7. Revise na aba de preview / check e copie o HTML gerado

## Funcionalidades

- **Fatiador de arte** opcional (cortes manuais ou sugeridos, exporta PNGs em ZIP e cria os blocos)
- **Colar URLs em lote** com montagem automática dos blocos (várias URLs na mesma linha forçam um grupo)
- **Blocos de imagem** (single/group) com cálculo automático de largura proporcional e da largura da arte (`sourceWidth` automático, com opção manual)
- **utm_content automático** pelo nome do arquivo ou pela posição (`bloco1`, `bloco2_1`…), sem sobrescrever o que foi digitado
- **Perfis de cliente** com header/footer fixos (HTML ou bloco do Content Builder via `ContentBlockByKey`), largura, base URL e UTMs: importáveis/exportáveis em `.zip` — veja [docs/perfis-de-cliente.md](docs/perfis-de-cliente.md)
- **Autosave**: o projeto aberto fica salvo no navegador e volta ao recarregar a página
- **Blocos livres**: AMPscript (vai para o topo do HTML) e HTML personalizado
- **Preview das fatias**: miniaturas na lista de blocos; ao clicar numa imagem, o painel mostra a fatia na largura final (com fundo claro/escuro/xadrez) e, nos grupos, a linha inteira com as larguras — clicar numa imagem da linha abre a configuração dela
- **Drag-and-drop em dois níveis**: reordenar blocos, e reordenar imagens dentro de um grupo
- **Sistema de links por imagem**: UTM automática (herdando configuração global do projeto; aceita URL completa, como um link de reserva, e substitui UTMs antigas), link customizado, ou sem link. Variáveis do SFMC como `%%Emailname_%%` são mantidas sem codificar
- **Configurações do projeto**: largura padrão, URL base, parâmetros UTM (source/medium/campaign)
- **Edição direta do HTML** com sincronização de volta para os blocos (src, alt e href)
- **Check de compatibilidade** por cliente de email (Outlook, Gmail, Yahoo) via `@emailens/engine`, além de verificação de link de descadastro e tag de open tracking do SFMC
- **Modo escuro** (segue o tema do sistema na primeira visita; botão 🌙/☀️ no cabeçalho)
- **Fundo de visualização** claro, escuro ou xadrez no Preview e no fatiador, para enxergar imagens com transparência (não altera o HTML)
- **Projetos em JSON**: exportar e importar o projeto inteiro (para guardar ou compartilhar)

## Fatiador de arte (opcional)

Para quando a arte chega inteira: **Fatiar arte** abre a imagem (PNG ou JPG, na resolução original) e permite:

- **Cortes horizontais** (faixas) e **verticais** (colunas dentro de uma faixa) com um clique; arrastar move o corte, o × remove
- **Sugestão automática**: detecta faixas de cor uniforme (espaços entre seções/cards) e corta no meio delas, com espaço mínimo configurável
- **Baixar ZIP** com as fatias em PNG, nomeadas na ordem do email (`prefixo_01.png`, `prefixo_02_1.png`…), mostrando o peso de cada uma
- **Criar os blocos no projeto** já com as dimensões certas, ainda sem URL

Depois do upload no SFMC, o **Colar URLs** preenche essas imagens: pelo nome do arquivo quando ele foi mantido, ou pela ordem colada quando o SFMC renomeou. Dimensões diferentes das esperadas geram aviso.

## Como as larguras são calculadas

Num bloco `group`, cada imagem recebe `larguraOriginal × (targetWidth / sourceWidth)`. As larguras finais são sempre **inteiras** — o atributo HTML `width` não aceita decimais e o Outlook arredonda do jeito dele, o que pode estourar a tabela. Para a soma bater exatamente com o `targetWidth`, o pixel que sobra do arredondamento vai para as imagens com maior parte fracionária (método dos maiores restos).

## Por que a leitura de dimensões funciona sem CORS

A CDN de imagens do Salesforce não libera `Access-Control-Allow-Origin`, então não é possível ler os bytes de uma imagem hospedada lá via `fetch()`. No entanto, carregar a imagem através de uma tag `<img>` e ler `naturalWidth`/`naturalHeight` funciona normalmente mesmo cross-origin — CORS restringe a leitura de conteúdo binário, não as dimensões de uma imagem já carregada no DOM. É assim que a ferramenta lê a largura/altura reais apenas colando a URL final, sem precisar de upload ou armazenamento de imagem próprio.

## Stack técnica

- **React + Vite** (100% front-end, sem backend)
- **@dnd-kit** para drag-and-drop
- **CodeMirror** para o editor de HTML/AMPscript
- **JSZip** para exportar as fatias
- **Vitest + jsdom** para testes

## Desenvolvimento

```bash
npm install
npm run dev     # servidor local
npm test        # testes (cálculo de larguras, geração e parser de HTML, import)
npm run lint
npm run build
npm run cli -- help   # CLI: gerar HTML, montar projeto a partir de URLs, validar perfis
```

O CLI usa o mesmo código do app; detalhes em [docs/perfis-de-cliente.md](docs/perfis-de-cliente.md#pelo-terminal-cli).

Protótipo desenvolvido com apoio do [Claude](https://claude.com), da Anthropic.
