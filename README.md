# FIC 2026

Uma retrospectiva em português do Brasil e japonês. Cada integrante conta o ano em primeira pessoa, com voz sintética e um retrato animado. Os destaques vão de janeiro a 14 de dezembro de 2026.

ブラジルポルトガル語と日本語で、2026年1月から12月14日までを振り返ります。メンバーごとの合成音声に合わせて、切り絵の顔が動きます。

## Uso

[Abrir a retrospectiva](https://igormidev.github.io/fic-2026/). O site é público. Clique em um rosto ou role a página para mudar de pessoa. O ícone de corrente copia um link que abre direto na pessoa escolhida. As setas do teclado avançam ou voltam cinco segundos na barra de áudio. A troca de idioma reinicia a narração atual.

[一年の振り返りを見る](https://igormidev.github.io/fic-2026/)。ログインは不要です。上部の顔を選ぶか、スクロールしてメンバーを切り替えられます。リンクのアイコンを押すと、その人のページを直接開けるリンクがコピーされます。再生バーでは左右キーで5秒ずつ移動できます。言語を切り替えると、同じ人のナレーションが最初から再生されます。

## Convites e áudio

O link principal abre o primeiro perfil. Cada convite tem uma página própria para a prévia no Slack e um parâmetro `inicio` de 1 a 9. Os links antigos continuam funcionando. O site descarta o fragmento antigo e conserva o perfil selecionado.

O navegador pode iniciar a reprodução com som assim que receber os primeiros dados do MP3. Quando a política do navegador exige interação, a narração fica no início e a página tenta novamente no primeiro gesto permitido. O mudo vale para a sessão atual e a pausa manual cancela as tentativas.

## Manutenção

O GitHub Pages publica a raiz de `main`. O site usa HTML, CSS, módulos JavaScript e fontes locais. Para testar, sirva esta pasta em localhost com `python3 -m http.server 8000 --bind 127.0.0.1`. Rode os testes com `node --test`.

Para verificar a reprodução, abra a página diretamente em um perfil novo e compare com um perfil em que a reprodução automática seja permitida. Observe os eventos de mídia, a posição e o estado de mudo antes de interagir. Em testes automatizados, registre o resultado de dentro da página antes de usar comandos que possam simular ativação do usuário.

Depois de alterar `index.html`, rode `node scripts/previews.mjs` para atualizar as nove páginas de convite e `node scripts/previews.mjs --check` para validar o resultado. Mantenha a ordem das capas alinhada à ordem dos perfis.

Para atualizar o conteúdo, use Node.js 22 ou posterior e FFmpeg.

```sh
node scripts/pack.mjs /caminho/privado/conteudo
```

A pasta de produção contém `people.json` com id, nome, posição nos dois idiomas (`role.pt` e `role.ja`) e doze listas mensais por pessoa, `faces/` com as camadas WebP e miniaturas, e `audio/` com cada MP3 e seu arquivo de movimento a 100 Hz. Os arquivos finais em `data/` são públicos. Mantenha as fotos de origem, as referências de pesquisa e os arquivos privados de produção fora deste repositório.
