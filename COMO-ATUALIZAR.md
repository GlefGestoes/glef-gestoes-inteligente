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

## Regras de ouro
- Toda atualização tributária precisa de **fonte oficial** (gov.br, Diário Oficial, Receita, eSocial, Planalto).
- Confira datas e valores antes de publicar e revise o Radar toda semana (remova o que já venceu).
- Se o Radar ou o Blog aparecer em branco após publicar, o arquivo JSON provavelmente ficou com erro: gere de novo pelo painel (ele sempre produz um arquivo válido).
