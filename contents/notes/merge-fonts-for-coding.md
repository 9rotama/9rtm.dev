---
title: ターミナル用に合成フォントを作る
emoji: "🧩"
published_at: 2026-12-06
published: true
tags: [font, setup]
---

みなさんの好きなコーディングフォントは何ですか？

正確にはコーディングはほとんどしなくなり、吟味する機会はターミナルぐらいかなと思います。(もうターミナルすら不要かもしれませんが...)

私は[Iosevka](https://github.com/be5invis/iosevka)を2年程続けて使っています。

気に入っている点は、送り幅が小さく1行に文字量が多く表示できるところや、他のコーディングフォントの字形を取り入れたStylistic Sets・ターミナルやプロポーショナルなど用途に適したSpacing等、カスタマイズの粒度が高いところです。

どんなカスタマイズができるかは、実際にweb上で試してみることができます。

https://typeof.net/Iosevka/customizer

他にもIBM Plex MonoやMonaspaceなど、フリーのものだけで選択肢がたくさんあると思います。

## 日本語と合わせる課題

人によりますが、コーディングフォントを選ぶ時、日本語も美しく表示できるかが重要な考慮点になると思います。

大半のコーディングフォントはCJKを含まないため、それだけ指定すると和文はシステムフォント(もしくはアプリのデフォルト)にフォールバックされます。これにより、和文と欧文で書風やウェイトが揃わなかったり、フォールバック先がHan Unification（中華フォント）だったりするケースがあり、気になる人もいると思います。
そこで、和文のフォントを別に設定したい場合は以下の選択肢が挙げられます。

1. 既製の合成フォントを使う(UDEV Gothic, Moralerspaceなど)
2. ターミナルの設定でフォールバックフォントを指定する

**1**: 文字を見分けやすくしたり和欧間の幅やサイズを整えたりする配慮が既にされているため、困ることがほとんどないです。ただし、作られていない新しい組み合わせはもちろん無いです。

**2**: 例として[Ghostty](https://ghostty.org/docs/config/reference#font-family)では`font-family = "JetBrains Mono", "M PLUS 1"`のように優先順で複数のファミリを指定できます。([WezTerm](https://wezterm.org/config/fonts.html#fallback)もできる)

一方、AlacrittyやGNOME Terminalなど、1ファミリしか指定できないアプリでは困ります😞

また複数ファミリを指定できる場合でも、特定の文字だけフォールバック側を優先させるような設定は難しい場合があります。
(なおGhosttyでは[font-codepoint-map](https://ghostty.org/docs/config/reference#font-codepoint-map)でコードポイント単位の指定ができるらしい😦)

ということで、自作の合成フォントを作ってみます。

## 作ったもの

今回は、カスタマイズしたIosevkaに2つの日本語フォントを組み合わせた2パターンで作りました。

1. **Kurogoma Gothic**: Iosevka + M PLUS 1
2. **Kurogoma Gothic S**: Iosevka + LINE Seed JP

sじゃない方の画像
sの画像

Iosevkaのカスタマイズでは、主に以下を変更しています。

- variants.inherit = ss14
  - JetBrains Mono風の字形にする
- spacing = term
  - 矢印などのシンボルを、ターミナルに適するよう幅狭にする

## 過程

## 考慮すること

### 1. 空白の可視化

### 2. 和文の斜体化

縦書きメトリクスvhea
libghosttyだと曖昧幅の問題が...

## ライセンス

①
