# FIC 2026

Uma retrospectiva em português do Brasil e japonês. Cada integrante conta o ano em primeira pessoa, com voz sintética e um retrato animado. Os destaques vão de janeiro a 14 de dezembro de 2026.

ブラジルポルトガル語と日本語で、2026年1月から12月14日までを振り返ります。メンバーごとの合成音声に合わせて、切り絵の顔が動きます。

## Uso

Abra o site com o link da equipe ou informe o código de acesso. Clique em um rosto ou role a página para mudar de pessoa. O ícone de corrente copia um link de acesso que abre direto na pessoa escolhida. A narração começa automaticamente quando o navegador permite. Em caso de bloqueio, toque na página para ouvir desde o início. As setas do teclado avançam ou voltam cinco segundos na barra de áudio. A troca de idioma reinicia a narração atual.

チーム用リンクを開くか、合言葉を入力してください。顔を選ぶかスクロールすると、次のメンバーの話を聞けます。リンクのアイコンを押すと、その人から再生できるチーム用リンクをコピーできます。自動再生がブロックされた場合は、画面をタップすると最初から再生されます。再生バーでは左右キーで5秒ずつ移動できます。言語を切り替えると、その人の話を最初から再生します。

## Manutenção

O GitHub Pages publica a raiz de `main`. O site usa HTML, CSS, módulos JavaScript e fontes locais. Para testar, sirva esta pasta em localhost com `python3 -m http.server 8000 --bind 127.0.0.1`. Rode os testes de animação e navegação com `node --test`.

Mantenha o código da equipe, o link completo, as fontes de pesquisa, as fotos e os áudios originais fora deste repositório. Os arquivos em `data/` são cifrados antes da publicação. O navegador usa o código para abri-los. Qualquer pessoa que receba o código ou o link completo poderá ver e salvar o material.

Para atualizar o conteúdo, use Node.js 22 ou posterior e FFmpeg, com os caminhos externos da pasta de produção e do arquivo do código de acesso.

```sh
node scripts/pack.mjs /caminho/privado/conteudo /caminho/privado/acesso.key
```

A pasta de produção contém `people.json` com id, nome, posição nos dois idiomas (`role.pt` e `role.ja`) e doze listas mensais por pessoa, `faces/` com as camadas WebP e miniaturas, e `audio/` com cada MP3 e seu arquivo de movimento a 100 Hz. Publique todos os arquivos de dados juntos. O código de acesso e os identificadores das fontes ficam fora do pacote.
