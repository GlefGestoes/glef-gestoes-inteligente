# Como atualizar o Radar e o Blog

Tudo é feito pelo **Painel do Editor**: https://www.glef.com.br/editor.html
(o painel não publica nada sozinho: ele gera os arquivos e você os envia ao GitHub).

## Atualizar o Radar Tributário
1. Abra o painel, aba **Radar Tributário**.
2. Preencha o formulário (título, resumo, base legal, vigência, quem é afetado, o que fazer, prazo e **link da fonte oficial**).
3. Clique em **Adicionar ao Radar** e depois em **Baixar radar.json**.
4. No GitHub: pasta `dados` > **Add file** > **Upload files** > arraste o `radar.json` > **Commit changes**.

Para tirar um item vencido: use o botão **Remover** ao lado dele no painel e baixe o `radar.json` de novo.

## Publicar um artigo no Blog
1. Painel, aba **Blog**. Preencha título, categoria, resumo e o texto.
2. Clique em **Gerar artigo**, confira em **Pré-visualizar** e baixe os dois arquivos: o artigo (`.html`) e o `posts.json`.
3. No GitHub: pasta `blog` > **Add file** > **Upload files** > arraste os dois > **Commit changes**.

### Marcações do texto
- Parágrafos: separe com uma linha em branco.
- `## Título de seção` e `### Subtítulo`
- `- item` para listas
- `**texto**` para negrito
- `[texto do link](https://endereco)` para links

## Atualizar a Reforma Tributária (consulta por NCM e serviços)
Página: https://www.glef.com.br/reforma-tributaria.html. Os dados vêm de duas planilhas que você mantém no **Google Drive** (a de produtos por NCM e a de serviços). O site não tem servidor nem banco de dados: ele lê arquivos `.json` da pasta `dados/reforma`.

1. No Drive, edite a planilha e use **Arquivo > Fazer download > Microsoft Excel (.xlsx)**.
2. Abra o painel: https://www.glef.com.br/editor-reforma.html e solte o(s) arquivo(s) `.xlsx` (os dois de uma vez, se quiser).
3. Confira o resumo (linhas lidas, data de referência, avisos) e clique em **Baixar**. Saem `produtos.json`, `enquadramentos.json` e `servicos.json`.
4. No GitHub: pasta `dados/reforma` > **Add file** > **Upload files** > arraste os arquivos > **Commit changes**.

Regras para a planilha não quebrar o site:
- Não renomeie as abas nem os títulos das colunas (a ordem das colunas pode mudar).
- A data de referência vem da aba **Início** (linha "Dados conferidos em dd/mm/aaaa") e aparece na página.
- As alíquotas padrão (CBS e IBS por ano) vêm da aba **Parâmetros**. A página calcula as alíquotas efetivas a partir delas e das reduções de cada código.
- Textos do **Leia-me** e do **Início** são exibidos na aba "Leia-me e fontes" e nas descrições da página.

### Opcional: ler direto do Google Drive
Dá para o site ler a planilha publicada, sem passar pelo GitHub: publique cada aba na web como CSV, copie o código `2PACX-...` e o `gid` de cada aba para `dados/reforma/config.json` e troque `"fonte"` para `"drive"`. Se o Drive não responder, o site usa os arquivos `.json` automaticamente. Atenção: nesse modo os números são lidos como aparecem na planilha, então mantenha as colunas de porcentagem com casas decimais suficientes.

## Regras de ouro
- Toda atualização tributária precisa de **fonte oficial** (gov.br, Diário Oficial, Receita, eSocial, Planalto).
- Confira datas e valores antes de publicar e revise o Radar toda semana (remova o que já venceu).
- Se o Radar ou o Blog aparecer em branco após publicar, o arquivo JSON provavelmente ficou com erro: gere de novo pelo painel (ele sempre produz um arquivo válido).
