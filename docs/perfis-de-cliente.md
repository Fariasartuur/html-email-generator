# Perfis de cliente

Um perfil guarda o que se repete em todo email de um cliente: largura, base URL, UTMs, padrão de `utm_content`, pasta do Content Builder e as seções fixas (header e footer). Com um perfil aplicado, você só monta o **body**.

A ferramenta não vem com clientes: cada pessoa importa os próprios perfis. No repositório só existe um perfil de exemplo, em [`examples/clients/exemplo`](../examples/clients/exemplo).

## Formato

Um perfil é uma pasta:

```
comgas/
  client.json
  header.html   (opcional)
  footer.html   (opcional)
```

`client.json`:

```json
{
  "schemaVersion": 1,
  "id": "comgas",
  "name": "Comgás",
  "settings": {
    "defaultWidth": 600,
    "baseUrl": "https://www.comgas.com.br",
    "utmContentPattern": "filename",
    "utm": { "source": "salesforce", "medium": "email" }
  },
  "header": { "type": "html", "file": "header.html" },
  "footer": { "type": "contentBlock", "key": "footer-padrao" },
  "sfmc": { "contentBuilderFolder": "Comgás/Emails" },
  "notes": ""
}
```

| Campo | O que é |
|---|---|
| `id` | Identificador (opcional; é gerado a partir do `name`). Perfis com o mesmo id se substituem ao importar. |
| `settings.utmContentPattern` | `filename` (nome do arquivo), `position` (`bloco1`, `bloco2_1`…) ou `none` |
| `settings.utm` | `source` e `medium`; `campaign` é opcional e serve para uma campanha padrão dinâmica, como `%%Emailname_%%` (fica sem codificar no link). Uma campanha avulsa digitada no projeto sempre tem prioridade |
| `header` / `footer` | Veja abaixo |
| `sfmc.contentBuilderFolder` | Pasta onde os emails desse cliente ficam no Content Builder (usada pela automação com o Claude) |

### Header e footer

| Tipo | Exemplo | No HTML final |
|---|---|---|
| Nenhum | `{ "type": "none" }` | nada |
| HTML em arquivo | `{ "type": "html", "file": "header.html" }` | o conteúdo do arquivo |
| HTML embutido | `{ "type": "html", "html": "<table>…</table>" }` | o conteúdo do campo |
| Bloco do SFMC | `{ "type": "contentBlock", "key": "header-wp" }` | `%%=ContentBlockByKey("header-wp")=%%` |

O bloco do SFMC é a melhor opção quando o header/footer **já existe** no Content Builder: se alguém atualizar o bloco lá, todos os emails passam a usar a versão nova. No preview do app ele aparece como uma faixa indicativa, porque o conteúdo real só existe dentro do SFMC.

O HTML final fica assim: blocos AMPscript → tabela principal com **header**, blocos do email, **footer** e a tag de open tracking (que não é repetida se o header/footer já tiver uma).

### Trechos opcionais

Arquivos extras na pasta (ex.: `snippets/primeiro-nome.amp`) são ignorados pelo app e pelo CLI, mas ficam versionados junto do perfil e podem ser usados pela skill do Claude ou colados num bloco AMPscript quando o email precisar.

## No app

- **⚙️ → Perfis de cliente**: importar (`.zip` da pasta ou `.json` com o HTML embutido), exportar `.zip`, aplicar ao projeto, excluir, ou criar um perfil a partir das configurações atuais.
- **Novo projeto** pergunta qual perfil usar.
- Os perfis ficam salvos no navegador. Para backup, levar para outro computador ou passar para alguém, exporte o `.zip`.
- O projeto guarda uma **cópia** do header/footer, então o JSON exportado do projeto funciona mesmo para quem não tem o perfil.
- O header/footer não são editáveis no app: edite os arquivos da pasta e importe de novo.

## Guardando os perfis num repositório

Sugestão: um repositório **privado** só com os perfis (ex.: `minha-agencia-email-clients`), com uma pasta por cliente:

```
email-clients/
  comgas/
  pontes/
  wepink/
```

Assim os perfis ficam versionados, dá para compartilhar com a equipe e o Claude consegue ler o perfil certo quando você pede "monta o email da Comgás".

## Pelo terminal (CLI)

O CLI usa o mesmo código do app, então o HTML é idêntico.

```bash
# valida um perfil (pasta, .zip ou .json)
npm run cli -- check-profile ../email-clients/comgas

# monta o projeto a partir das URLs (uma por linha; várias na mesma linha = grupo)
npm run cli -- layout urls.txt --client ../email-clients/comgas --name "Black Friday" --campaign bf_2026 -o projeto.json

# preenche as imagens sem URL (projeto criado pelo fatiador), pelo nome do arquivo ou pela ordem
npm run cli -- fill projeto.json urls.txt

# gera o HTML
npm run cli -- generate projeto.json -o email.html
```

O `projeto.json` gerado pelo CLI pode ser aberto no app (**Importar JSON**) para ajustes visuais.
