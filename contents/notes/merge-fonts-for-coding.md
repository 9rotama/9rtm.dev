---
title: ターミナル用に合成フォントを作る
emoji: "🧩"
published_at: 2026-12-14
published: true
tags: [font, setup]
---

みなさんの好きなコーディングフォントは何ですか？

最近はコーディングはあまりしなくなり、吟味する機会はターミナルが主になるかなと思います。(各エージェントのGUIが便利なので、ターミナルも使ってないかもしれませんが...)

私は[Iosevka](https://github.com/be5invis/iosevka)を2年程続けて使っています。

好きなところは、送り幅が小さく1行に多くの文字を表示できたり、他のフォントの字形を取り入れたStylistic Setsや言語ごとに適したリガチャなど、細かなカスタマイズができたりするところです。

カスタマイズはwebページ上で行うことができ、ページ内で書き出したTOMLを使って[公式ソースからビルド](https://github.com/be5invis/Iosevka/blob/main/doc/custom-build.md)できます。(ビルドせずとも、プリセットであれば[Releases](https://github.com/be5invis/Iosevka/releases)からダウンロードしてすぐ使えます)

https://typeof.net/Iosevka/customizer

他にもJetBrains MonoやIBM Plex Monoなどフリーのものだけでも選択肢がたくさんあると思います。

## 日本語と合わせる課題

人によりますが、コーディングフォントを選ぶとき、日本語も美しく表示できるかが重要な考慮点になると思います。

大半のコーディングフォントはCJKを含まないため、それだけ指定すると和文はシステムフォントやアプリのデフォルトフォントにフォールバックされます。

これにより、和文と欧文で書風やウェイトが揃わなかったり、フォールバック先が中華フォント(Han Unification)だったりするケースがあり、気になる人もいると思います。

そこで、和文のフォントを別に設定したい場合は以下の選択肢が挙げられます。

1. 既製の合成フォントを使う(UDEV Gothic, Moralerspaceなど)
2. ターミナルの設定でフォールバックフォントを指定する

1の場合、文字を見分けやすくしたり和欧間の幅やサイズを整えたりする配慮が既にされているため、困ることがほとんどないです。ただし、作られていない新しい組み合わせはもちろんないです。

2の場合、例として[Ghostty](https://ghostty.org/docs/config/reference#font-family)では`font-family = "JetBrains Mono", "M PLUS 1"`のように優先順で複数のファミリを指定できます。([WezTerm](https://wezterm.org/config/fonts.html#fallback)もできる)

一方、AlacrittyやGNOME Terminalなど、1ファミリしか指定できないアプリもあります。

また複数ファミリを指定できる場合でも、特定の文字だけ優先順位を変える設定は難しい場合があります。
(Ghosttyでは[font-codepoint-map](https://ghostty.org/docs/config/reference#font-codepoint-map)というコードポイント単位の範囲指定ができるらしい🫪)

ということで、自分で合成フォントを作ってみます。

## できたもの

今回は、カスタマイズしたIosevkaに2つの日本語フォントを組み合わせた2パターンで作りました。

1. **Kurogoma Gothic**: Iosevka + M PLUS 1 Code
2. **Kurogoma Gothic S**: Iosevka + LINE Seed JP

![Kurogoma GothicとKurogoma Gothic Sの文字見本。それぞれ「いろはにほへと」、英文のパングラム、日本語を含むJavaScriptのコードを表示している](https://media.9rtm.dev/notes/merge-fonts-for-coding/kurogoma-gothic-specimen-066e6a6e6426.png)

スタイルはRegular/Bold/Italic/Bold Italicの4種だけ生成しています。

なお、Iosevkaのカスタマイズでは主に以下の項目を変えています。

- `variants`の`inherits = "ss14"`
  - JetBrains Mono風の字形にする
- `spacing = term`
  - 矢印などのシンボルを、ターミナルに適するよう幅狭にする

グリフ自体も一部加工しており、丸数字(①❶)の拡大、全角スペースの可視化を行っています。
(詳細は後述します)

## 実装

合成処理には、OpenTypeフォント(TrueType含む)をNode.jsで扱える[ot-builder](https://ot-builder.github.io/tutorial/intro)を基盤に実装しています。

全体的な処理フローは以下のとおりです。

```mermaid
flowchart TD
    subgraph latin [欧文]
        A[/"Iosevka\n(カスタムビルド)"/] --> B["囲み文字の拡大"]
    end
    subgraph jp [和文]
        C[/"M PLUS 1 CodeまたはLINE Seed JPのTTF"/] --> D["(Italicのみ)字形を傾ける"]
    end
    B --> E["ot-builderで合成"]
    D --> E
    E --> F["全角スペースの可視化"]
    F --> G(["TTFを出力"])
```

欧文側のIosevkaはカスタマイズを含めたビルドを先に行い、その後囲み文字の加工を行います。
ビルド処理自体は公式ソース内のスクリプトを呼び出すだけです。

和文側のフォントは、IosevkaのItalicの傾きに合わせてせん断変形を適用します。

そしてot-builderを使って合成し、TTFに出力します。
同じコードポイントが両方のフォントにあるときにはIosevkaを優先し、Iosevkaにない文字は和文フォントを採用します。

### 環境周り

my-fontというリポジトリを作って、そこにビルドの実装を入れています。
ディレクトリ構成は以下のとおりです。

```
kurogoma-gothic/
├── scripts/                    # 合成処理・インストール処理などのTypeScript実装
│   ├── build-iosevka.ts        # Iosevkaをビルドする
│   ├── merge-fonts.ts          # Iosevkaと日本語フォントを合成する
│   ├── enclosed-glyphs.ts      # ①やⒶなどの囲み文字を描き直す(merge-fonts.tsが使う)
│   ├── install-fonts.ts        # 生成したTTFを~/Library/Fontsにコピーする
│   └── local-env.ts            # .env.localを読み込む
├── dist/                       # 生成されたフォント(Git管理外)
├── .env.local                  # フォントのパスなど、マシンごとの設定(Git管理外)
├── .env.local.example          # .env.localのひな形
├── package.json
├── package-lock.json
└── private-build-plans.toml    # Iosevkaのビルド設定
```

ビルド処理は全てscripts/にまとめ、できたフォントをdistに書き出す構成です。

合成に使うフォントはコミットせず、envに該当フォントのディレクトリをそれぞれ指定して、そこから参照するようにしています。

npm scriptsもいくつか定義しています。

```json
"scripts": {
    "build:iosevka": "node scripts/build-iosevka.ts",
    "merge:mplus": "node scripts/merge-fonts.ts --source mplus",
    "merge:line-seed": "node scripts/merge-fonts.ts --source line-seed",
    "install:fonts": "node scripts/install-fonts.ts",
}
```

`build:iosevka`/`merge:*`はビルドで順々に実行するものです。

加えて`install:fonts`でOSのインストール場所(macOSなので`~/Library/Fonts`)に直接フォントをコピーできるようにしています。

### Iosevkaをビルドする

envを読んで手元のIosevkaリポジトリのクローン先に行き、my-fontにある`private-build-plans.toml`をIosevkaディレクトリにコピーしてからIosevkaのビルドスクリプトを呼びます。

ビルドでは全ウェイト・全幅の生成で巨大な処理が走るため、並列数を指定せずに実行したところCPUが爆発しました。
2並列に制限するようコマンド引数を指定しました。

```sh
npm --prefix <IOSEVKA_ROOT> run build -- --jCmd 2 ttf::KurogomaLatin
```

### 和文の斜体化

生成するスタイルのうち斜体(Italic/Bold Italic)を作る際、和文側には斜体がないため機械的な変形を施します。

傾ける角度θはIosevka Italicの形状から9.4°と設定し、グリフ内のポイントごとに新しいx座標x′を計算します↓

```
x′ = x + (y − 1000/3) × tanθ
```

- `1000`: 1文字分のy軸のユニット(1emに対するユニット数が1000のため)
- `/3`: 傾ける基準の高さを下から1/3とする

![RegularとItalicの比較。Italicでは「Hi日本」の欧文と和文が同じ9.4°で傾いている](https://media.9rtm.dev/notes/merge-fonts-for-coding/kurogoma-gothic-italic-1d319c133367.png)

### 縦書きメトリクスの設定

Iosevkaは縦書き用の情報である`vhea`と`vmtx`がないため、合成時に補う必要があります。

#### `vhea`: フォント全体の縦書き設定

和文フォント側の設定をそのままコピーします。

その中にある統計的な値(`minStartSideBearing`/`maxExtent`/`numberOfLongMetrics`など)はIosevkaとの合成で変わってしまいますが、その再計算はot-builderが担ってくれます。

#### `vmtx`: グリフごとの縦書きの送り幅

和文側は元々あるのでそのまま使います。

Iosevka側には、和文側と同じ値(`vertical = { start: 880, end: -120 }`)を各グリフに一括で設定します。

Iosevkaは半角幅だから500ユニットじゃね?と思ってClaudeに聞いてみたら、「英字を横に寝かせるのはアプリ側の処理で、そのときは横書きの送り幅(`hmtx`)が参照される。`vmtx`は結局見ない」ということでした。なるほど。

## 混植以外にやったこと

和欧混植すること以外に、ターミナル上で見やすくするために2点ほど加工を行いました。

### 1. 囲み文字を拡大する

①❷といった囲み文字はIosevkaに既に含まれていますが、幅が半角のため小さいフォントサイズで中の文字が判別しにくいです。私はターミナルのフォントサイズを13〜14ptで使っているため凝視してようやく見えるくらいです。

![囲み文字を拡大する前のターミナル表示。文中や箇条書きの囲み数字が小さく、中の数字を読み取れない](https://media.9rtm.dev/notes/merge-fonts-for-coding/2026-12-13-17-09-09-e35fe298c34d.png)

和文フォント側の囲み文字は全角のため、そちらを優先する設定をしたいところでしたが、East Asian Widthの壁に当たりました。

https://www.unicode.org/reports/tr11/tr11-38.html

UnicodeのEast Asian Widthは、文字ごとに「東アジアの環境で何幅で表示するか」を決める属性です。

- Wide(全角): あ、漢
- Narrow(半角): a、1、!
- **Ambiguous**(曖昧): ①、○、★、※、←

①のような文字は、日本語環境では全角、欧米では半角で使われてきているため、Unicodeではどちらにも決めないとしてAmbiguousに分類されています。

そして、ターミナルやTUIアプリにおいてはAmbiguousを半角(1セル)で扱うことがほとんどです。
表示が崩れないようターミナル側とTUIアプリ側で扱いを統一する必要があり、現実的に全角表示は厳しそうでした。

そのため、半角の範囲で囲み文字をできるだけ大きくする対応を行いました。

![囲み文字の加工前と加工後の比較。①⑳❷⑫③Ⓐⓑの囲みが半角の枠いっぱいまで広がり、中の文字も大きくなっている](https://media.9rtm.dev/notes/merge-fonts-for-coding/kurogoma-gothic-circled-7c51c4d77cf2.png)

元のグリフから変えているのは、囲みを細く枠いっぱいに近づけているところと、枠の拡大に合わせ文字も拡大しているところです。

内部の文字の拡大率は、囲みにpaddingを取った角丸領域を上限とした二分探索で求めているため、角丸の部分で字がはみ出さないようになっています。

![囲み文字を拡大した後のターミナル表示。文中や箇条書きの囲み数字が大きくなり、1桁の数字は読み取れる](https://media.9rtm.dev/notes/merge-fonts-for-coding/2026-12-13-17-09-31-343de28eb8aa.png)

1桁の囲み数字においては、多少判別しやすくなりました。⑪などの2桁の数字はありえないほど縦長になり、元々とれる横幅が限界だったので厳しいです🫥

作る過程として、毎回本体を直してビルドすると時間がかかるため、Artifactで先にイメージを作りそれを見ながら改善をしました。HTMLさまさまです

### 全角スペースの幅の修正と可視化

M PLUS 1 Codeと合成したバージョンでは、M PLUS側が全角スペース(U+3000)の送り幅を500でもっているため、半角(1セル)で表示されていました。
そのため、Iosevkaの半角スペース(U+0020)の2倍の送り幅を採用するようにして、2セルで表示するよう修正しました。
![全角スペースの修正前と修正後の比較。「全角」と「スペース」の2語の間に全角スペースを1つ入れたテキストを表示している。修正前は全角スペースが半角幅で表示され、修正後は全角幅になり、点線の正方形が表示される](https://media.9rtm.dev/notes/merge-fonts-for-coding/kurogoma-gothic-ideographic-space-80a0ef6dff5f.png)

加えて、全角スペースを区別できるように点線の正方形を表示するグリフを追加しています。日本語対応のコーディングフォントでよく見かけるやつです。

## ライセンス周りの確認

今回合成の元になったフォントはOFL 1.1で、改変や改変版の再配布が可能です。

my-fontリポジトリはprivateに設定しており、私的利用に留めている現時点ではあまり考慮する点はありません。
もし公開するとなった場合、元のフォントを同梱しない形なら、OFL.txtと元の著作権表示を含めれば十分かなという所感です。

## 終わりに

作成して1ヶ月以上経ちますが、特に大きな問題なく使えています。

概ねVibe Codingで雑に依頼して作っており、作るときよりも理解して文章にする方が時間がかかります。

特に、実装内の計算処理やOpenTypeの仕様については全然理解してなかったため、[eli5](https://github.com/dreambigou/eli5)でClaudeに解説してもらったところすんなり頭に入りました。

認知負荷の軽減を頑張る日々です。
