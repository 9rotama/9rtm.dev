---
title: ターミナル用に合成フォントを作る
emoji: "🧩"
published_at: 2026-12-06
published: true
tags: [font, setup]
---

みなさんの好きなコーディングフォントは何ですか？

正確にはコーディングはあまりしなくなり、吟味する機会はターミナルが主になるかなと思います。(もうターミナルも使ってないかもしれませんが...)

私は[Iosevka](https://github.com/be5invis/iosevka)を2年程続けて使っています。

好きな所は、送り幅が小さく1行に文字量が多く表示できたり、他のフォントの字形を取り入れたStylistic Setsや言語ごとに適したリガチャなど、細かなカスタマイズができたりするところです。

カスタマイズはwebページ上で行うことができ、ページ内で書き出したTOMLを使って[公式ソースからビルド](https://github.com/be5invis/Iosevka/blob/main/doc/custom-build.md)できます。(ビルドせずとも、プリセットであれば[Releases](https://github.com/be5invis/Iosevka/releases)からダウンロードしてすぐ使えます)

https://typeof.net/Iosevka/customizer

他にもJetBrains MonoやIBM Plex Monoなどフリーのものだけでも選択肢がたくさんあると思います。

## 日本語と合わせる課題

人によりますが、コーディングフォントを選ぶ時、日本語も美しく表示できるかが重要な考慮点になると思います。

大半のコーディングフォントはCJKを含まないため、それだけ指定すると和文はシステムフォントやアプリのデフォルトフォントにフォールバックされます。

これにより、和文と欧文で書風やウェイトが揃わなかったり、フォールバック先がHan Unification（中華フォント）だったりするケースがあり、気になる人もいると思います。

そこで、和文のフォントを別に設定したい場合は以下の選択肢が挙げられます。

1. 既製の合成フォントを使う(UDEV Gothic, Moralerspaceなど)
2. ターミナルの設定でフォールバックフォントを指定する

**1**: 文字を見分けやすくしたり和欧間の幅やサイズを整えたりする配慮が既にされているため、困ることがほとんどないです。ただし、作られていない新しい組み合わせはもちろん無いです。

**2**: 例として[Ghostty](https://ghostty.org/docs/config/reference#font-family)では`font-family = "JetBrains Mono", "M PLUS 1"`のように優先順で複数のファミリを指定できます。([WezTerm](https://wezterm.org/config/fonts.html#fallback)もできる)

一方、AlacrittyやGNOME Terminalなど、1ファミリしか指定できないアプリもあります。

また複数ファミリを指定できる場合でも、特定の文字だけフォールバック側を優先させるような設定は難しい場合があります。
(なおGhosttyでは[font-codepoint-map](https://ghostty.org/docs/config/reference#font-codepoint-map)というコードポイント単位の範囲指定ができるらしい😦)

ということで、自分で合成フォントを作ってみます。

## できたもの

今回はカスタマイズしたIosevkaに2つの日本語フォントを組み合わせた2パターンで作りました。

1. **Kurogoma Gothic**: Iosevka + M PLUS 1 Code
2. **Kurogoma Gothic S**: Iosevka + LINE Seed JP

![](https://media.9rtm.dev/notes/merge-fonts-for-coding/kurogoma-gothic-specimen-066e6a6e6426.png)

バリアントはRegular/Bold/Italic/Bold Italicの4種だけ生成しています。

なお、Iosevkaのカスタマイズでは主に以下の項目を変えています。

- `variants`の`inherits = "ss14"`
  - JetBrains Mono風の字形にする
- `spacing = term`
  - 矢印などのシンボルを、ターミナルに適するよう幅狭にする

グリフ自体も一部加工しており、丸数字(①❶)の拡大、全角スペースの可視化を行っています。

![](https://media.9rtm.dev/notes/merge-fonts-for-coding/kurogoma-gothic-circled-c20cd25191d4.png)

具体は後述します。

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
    E --> F["全角空白の可視化"]
    F --> G(["TTFを出力"])
```

欧文側のIosevkaはカスタマイズを含めたビルドを先に行い、その後囲み文字の加工を行います。
ビルド処理自体は公式ソース内のスクリプトを呼び出すだけです。

和文側のフォントは、IosevkaのItalicと合わせる場合に合わせて水平シアーを適用します。

そしてot-builderを使って合成し、TTFに出力します。
合成時は、同じコードポイントは両方のフォントにある時にIosevkaを優先し、Iosevkaにない文字は和文側に落とすようにします。

### npm scripts周り

## 考慮点

todo: 混植以外に対応が必要だったことについて説明します　的な導入文

### 和文の斜体化

todo

### 囲み数字を拡大する

todo: libghosttyだと曖昧幅の問題が...(my-fontの直近のPRに背景があるはず！)

### 空白の可視化

todo

## ライセンス

todo:
