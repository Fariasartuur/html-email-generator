# HTML Email Generator

Ferramenta para automatizar a montagem de blocos HTML de email marketing (tabelas com largura fixa, padrão usado por plataformas como Salesforce Marketing Cloud), calculando automaticamente a largura de imagens que formam grupos lado a lado — eliminando o cálculo manual feito após cortar imagens no Photopea.

## Como funciona

1. Corte as imagens no Photopea (ou ferramenta equivalente) e suba no Salesforce, como já é feito hoje
2. No editor, monte blocos: **single** (uma imagem ocupando a largura toda) ou **group** (2+ imagens lado a lado)
3. Cole a URL da imagem hospedada no Salesforce em cada imagem do bloco — as dimensões são lidas automaticamente
4. A ferramenta calcula a largura final de cada imagem, aplicando o fator de escala entre a arte original e a largura final do email
5. Reordene blocos e imagens por drag-and-drop
6. Configure o link de cada imagem (UTM automática, link customizado, ou sem link)
7. Copie o HTML gerado

## Funcionalidades

- **Autenticação Google** com sessão persistente (OAuth Authorization Code + refresh token via serverless function, sem exigir login repetido)
- **Projetos salvos no Google Drive** do usuário (formato JSON, numa pasta própria criada pelo app — sem acesso ao restante do Drive)
- **Blocos de imagem** (single/group) com cálculo automático de largura proporcional
- **Drag-and-drop em dois níveis**: reordenar blocos, e reordenar imagens dentro de um grupo
- **Sistema de links por imagem**: UTM automática (herdando configuração global do projeto), link customizado, ou sem link
- **Configurações do projeto**: largura padrão, URL base, parâmetros UTM (source/medium/campaign)
- **Geração de HTML** compatível com o padrão de tabelas usado em clientes de email

## Stack técnica

- **React + Vite**
- **@dnd-kit** para drag-and-drop
- **Google Drive API** para persistência (sem backend de banco de dados)
- **Vercel Serverless Functions** para a troca de tokens OAuth (a única peça de servidor do projeto — necessária porque a renovação de sessão via refresh token exige o client secret, que não pode ficar exposto no frontend)

## Por que a leitura de dimensões funciona sem CORS

A CDN de imagens do Salesforce não libera `Access-Control-Allow-Origin`, então não é possível ler os bytes de uma imagem hospedada lá via `fetch()`. No entanto, carregar a imagem através de uma tag `<img>` e ler `naturalWidth`/`naturalHeight` funciona normalmente mesmo cross-origin — CORS restringe a leitura de conteúdo binário, não as dimensões de uma imagem já carregada no DOM. É assim que a ferramenta lê a largura/altura reais apenas colando a URL final, sem precisar de upload ou armazenamento de imagem próprio.


Protótipo desenvolvido com apoio do [Claude](https://claude.com), da Anthropic.