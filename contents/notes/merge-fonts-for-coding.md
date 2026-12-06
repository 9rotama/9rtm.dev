---
title: マイ合成フォントを作る
emoji: "🧩"
published_at: 2026-12-06
published: true
tags: [font, setup]
---

みなさんが好きなコーディングフォントは何ですか？

正確にはコーディングはほとんどしなくなったため、吟味する機会はターミナルぐらいかなと思います。

私は[Iosevka](https://github.com/be5invis/iosevka)を2年程続けて使っています（ヨセフカと読むらしいです）。

気に入っている点は、送り幅が小さく1行にたくさんの文字を表示できるところや、他のコーディングフォントの字形を取り入れたStylistic Sets・ターミナルやプロポーショナルといった各用途に適したSpacing等カスタマイズの粒度が高いところです。

どんなカスタマイズができるのかは、実際にweb上で試してみることができます。

https://typeof.net/Iosevka/customizer

## 日本語と合わせる課題

人によりますが、コーディングフォントを選定する上で、日本語も美しく表示できるかは重要な考慮点です。

大半のコーディングフォントはCJKを含まないため、それだけ指定すると日本語部分はOSのシステムフォントにフォールバックされます。

それで構わない人もいつつ、一方で日本語部分を別に設定したい場合は以下の選択肢が挙げられます。

1. 既製の合成フォントを使う(UDEV Gothic, Sarasa Gothicなど)
2. ターミナルの設定でフォールバックフォントを指定する
3. 合成フォントを作る

**1**: 基本的にはこれで足りますが、欲しい組み合わせのものがないこともあります。

**2**: 例として[Ghostty](https://ghostty.org/docs/config/reference#font-family)では`font-family = "JetBrains Mono", "M PLUS 1"`のように優先順で複数のファミリを指定できます。([WezTerm](https://wezterm.org/config/fonts.html#fallback)も)

一方、AlacrittyやGNOME Terminalなど、1ファミリしか指定できないアプリでは困ります😞

また複数ファミリを指定できる場合でも、特定の文字だけフォールバック側を優先させるような設定は難しい場合があります。
(なおGhosttyでは[font-codepoint-map](https://ghostty.org/docs/config/reference#font-codepoint-map)でコードポイント単位の指定ができるらしい、SUGOI)

## 混植の手段

## 混植以外に対応すること

空白の可視化
和文の斜体化
縦書きメトリクスvhea

## ライセンス
