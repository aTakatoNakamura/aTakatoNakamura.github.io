---
routerMode: hash
theme: seriph
colorSchema: dark
htmlAttrs:
  lang: ja
title: その CSP、ちゃんと効いてる？
info: |
  社内勉強会 2026/12/09
seoMeta:
  ogTitle: その CSP、ちゃんと効いてる？
  ogDescription: CSP の基本と、今の書き方（Strict CSP）をクイズで確認する
  ogImage: https://atakatonakamura.github.io/slides/csp/og-image.png
  ogUrl: https://atakatonakamura.github.io/slides/csp/
  twitterCard: summary_large_image
  twitterTitle: その CSP、ちゃんと効いてる？
  twitterDescription: CSP の基本と、今の書き方（Strict CSP）をクイズで確認する
  twitterImage: https://atakatonakamura.github.io/slides/csp/og-image.png
class: text-center
drawings:
  persist: false
transition: slide-left
mdc: true
---

# その CSP、<br>ちゃんと効いてる？

中村崇人

<div class="abs-br m-6 flex gap-2">
  <a href="https://github.com/aTakatoNakamura" target="_blank" alt="GitHub" title="Open in GitHub"
    class="text-xl slidev-icon-btn opacity-50 !border-none !hover:text-white">
    <carbon-logo-github />
  </a>
</div>

---
layout: center
---

# 自己紹介

<div class="grid grid-cols-[1fr_2fr] gap-8 items-center">

<div class="text-center">

<img src="https://ca.slack-edge.com/TC3UL5CM6-UHLQVNZLY-146158b58f42-512" class="rounded-full w-40 h-40 mx-auto mb-4" />

### 中村崇人

</div>

<div class="text-left">

- **所属**: IoT開発本部ソリューション開発2部2課
- **趣味**: アマチュアオーケストラでバイオリン🎻弾いてます

</div>

</div>

---

# きっかけ

- フロントエンドのカンファレンスで、CSP の講演を聞いた

<div class="mt-6 p-4 rounded bg-white/10">

**アンチパターンから学ぶ！正しく Web サイトを守るためのコンテンツセキュリティーポリシー**<br>
<span class="text-sm opacity-80">Hina Nakahira（@slmhina）/ フロントエンドカンファレンス東京 2026</span>

</div>

- 今日話すこと
  1. そもそも CSP とは
  2. どう書けば効くのか（クイズ 3 問）

<!--
スライド：https://speakerdeck.com/hinalin/fec-tokyo-slides
クイズ 3 問は講演のものをそのまま借りている。
-->

---

# CSP（Content Security Policy）とは

**このページで、何をどこから読み込んでよいか**をブラウザに渡す許可リスト

```http
Content-Security-Policy: default-src 'self'; img-src 'self' https://cdn.example.com
```

- HTTP レスポンスヘッダー（または `<meta>`）で送る
- 違反したリソースは、**ブラウザが**読み込みも実行もしない

<div class="mt-6 p-4 rounded bg-white/10">

多層防御の**最後の砦**<br>
<span class="text-sm opacity-80">WAF やアプリのエスケープをすり抜けた攻撃も、ブラウザの手前で止められる</span>

</div>

---

# CSP で何を防げるか

<div class="text-sm">

| 防ぎたいもの | 主なディレクティブ | 何をする |
| --- | --- | --- |
| XSS | `script-src` | 許可していないスクリプトを実行させない |
| ページの改ざん | `script-src` `style-src` | 差し込まれたスクリプトやスタイルを効かせない |
| クリックジャッキング | `frame-ancestors` | 他サイトの iframe に埋め込ませない |
| 情報の持ち出し | `connect-src` `form-action` | 通信先・フォームの送信先を絞る |

</div>

<div class="mt-6">

今日の中心は **`script-src`**。ほとんどの攻撃は「スクリプトを動かす」ところから始まる

</div>

---

# なぜ今、CSP の話？

- **CSP を正しく設定していれば防げたかもしれない漏えいが、直近にもある**<br>
  <span class="text-sm opacity-80">講演によると、クレジットカード情報の漏えいが 1 か月で 5 件。1 件は後ほど紹介</span>
- 古くからある仕組みだが、**書き方の常識は 10 年前から変わっている**

---
layout: section
---

# クイズ

この CSP は安全？ 危ない？

<div class="flex justify-center gap-10 mt-6 text-2xl">
  <span>⭕ 安全</span>
  <span>❌ 危険</span>
</div>

<div class="text-sm opacity-70 mt-4">講演のクイズより</div>

---

# Q1. これは安全？

<div class="abs-tr m-6 text-sm opacity-70">⭕ 安全 / ❌ 危険</div>


```http
Content-Security-Policy: default-src 'unsafe-inline' 'unsafe-eval'
```

<v-click>

<div class="mt-6 text-3xl font-bold text-red-400">危険</div>

- `'unsafe-inline'`：差し込まれた `<script>` や `onclick=` が**全部動く**
- `'unsafe-eval'`：`eval()` や `new Function()` が使える
- XSS に対しては、**CSP が無いのとほぼ同じ**

<img :src="'mdn-unsafe-inline.png'" class="mt-4 w-full rounded" />

<div class="text-xs opacity-60 mt-1">

[MDN: コンテンツセキュリティポリシー (CSP)](https://developer.mozilla.org/ja/docs/Web/HTTP/Guides/CSP)

</div>

</v-click>

---

# でも、実際にはよく見かける

Web Almanac 2025（HTTP Archive）

<div class="grid grid-cols-3 gap-4 mt-6 text-center">
  <div class="p-4 rounded bg-white/10">CSP を送っているサイト<br><span class="text-4xl font-bold">21.9%</span></div>
  <div class="p-4 rounded bg-white/10"><code>script-src</code> に<br><code>'unsafe-inline'</code><br><span class="text-4xl font-bold">92%</span></div>
  <div class="p-4 rounded bg-white/10"><code>script-src</code> に<br><code>'unsafe-eval'</code><br><span class="text-4xl font-bold">77%</span></div>
</div>

<div class="mt-6">

**なぜ入ってしまうのか**

- 必要なリソースがブロックされ、画面が壊れる → とりあえず緩める
- 開発環境で動かなくなる → 緩めてしまう

</div>

<div class="text-xs opacity-60 mt-4">92% と 77% は、script-src を持つポリシーのうちの割合。nonce と併記されて無視されている場合も含む</div>

---

# Q2. これは安全？

<div class="abs-tr m-6 text-sm opacity-70">⭕ 安全 / ❌ 危険</div>


```http
Content-Security-Policy: script-src 'self' 'nonce-r4nd0m' 'strict-dynamic'
```

<v-click>

<div class="mt-6 text-3xl font-bold text-teal-400">安全</div>

- **Strict CSP** と呼ばれる書き方
- `nonce` が一致する `<script>` だけが動く。攻撃者は nonce を知らないので、差し込んでも動かない
- `'strict-dynamic'`：信頼したスクリプトが読み込んだスクリプトも信頼する

</v-click>

---

# なぜ「ドメインを並べる」をやめたのか

<div class="grid grid-cols-2 gap-6 mt-2">

<div class="p-4 rounded bg-white/10">

### 昔：どこから読むか

<div class="text-xs opacity-60">ヘッダー</div>

```http
script-src 'self' https://cdn.example.com
```

<div class="text-xs opacity-60 mt-2">HTML</div>

```html
<script
  src="https://cdn.example.com/lib.js"></script>
```

<span class="text-sm opacity-80">許可したドメインに、任意の JS を返せる URL（JSONP など）が一つでもあれば突破される</span>

</div>

<div class="p-4 rounded bg-white/10">

### 今：誰が読み込んだか

<div class="text-xs opacity-60">ヘッダー</div>

```http
script-src 'nonce-r4nd0m' 'strict-dynamic'
```

<div class="text-xs opacity-60 mt-2">HTML</div>

```html
<script nonce="r4nd0m"
  src="https://cdn.example.com/lib.js"></script>
```

<span class="text-sm opacity-80">リクエストごとに使い捨ての nonce を発行し、サーバーが自分で出した `<script>` にだけ付ける</span>

</div>

</div>

---

# nonce の仕組み

nonce = 一度だけ使う値

<div class="grid grid-cols-[1fr_auto_2.2fr_auto_1fr] gap-3 items-center mt-4 text-sm">

<div class="p-3 rounded bg-white/10 text-center">
  <div class="font-bold mb-1">サーバー</div>
  リクエストごとに<br>乱数を作る<br>
  <code class="text-base">r4nd0m</code>
</div>

<div class="text-2xl opacity-60">→</div>

<div class="p-3 rounded bg-white/10">
  <div class="font-bold mb-2">レスポンス（同じ値を 2 か所に書く）</div>
  <div class="mb-2"><span class="opacity-60">ヘッダー</span><br><code>script-src 'nonce-r4nd0m'</code></div>
  <div><span class="opacity-60">HTML</span></div>
  <div class="flex items-center justify-between gap-2"><code>&lt;script nonce="r4nd0m" src="/app.js"&gt;</code><span class="text-teal-400 font-bold whitespace-nowrap">実行</span></div>
  <div class="flex items-center justify-between gap-2 mt-1"><code>&lt;script&gt;盗む処理&lt;/script&gt;</code><span class="text-red-400 font-bold whitespace-nowrap">ブロック</span></div>
  <div class="text-xs opacity-60 mt-1">↑ 攻撃者が差し込んだもの。nonce が無い</div>
</div>

<div class="text-2xl opacity-60">→</div>

<div class="p-3 rounded bg-white/10 text-center">
  <div class="font-bold mb-1">ブラウザ</div>
  ヘッダーと<br>同じ nonce の<br><code>&lt;script&gt;</code> だけ実行
</div>

</div>

<div class="mt-6">

- 次のリクエストでは**別の値**になる。前の値を盗み見ても使い回せない
- だから、**HTML をリクエストごとに組み立てる仕組み**が要る（SSR、サーバー側のテンプレート、CDN のエッジで差し込む など）
- 静的な HTML をそのまま配る構成（SSG・SPA）では作れない → **hash** を使う

</div>

<!--
nonce は SSR そのものの話ではなく、「HTML をリクエストごとに作り直せるか」の話。
hash は、許可したいスクリプトの中身のハッシュをヘッダーに書く方式。ビルド時に計算できるので静的な HTML でも使える。
-->

---

# Q3. これは安全？

<div class="abs-tr m-6 text-sm opacity-70">⭕ 安全 / ❌ 危険</div>


```http
Content-Security-Policy: script-src 'self' 'nonce-r4nd0m' 'strict-dynamic' 'unsafe-inline'
```

<v-click>

<div class="mt-4 text-3xl font-bold text-teal-400">安全</div>

<div class="text-sm mt-2">

| ブラウザ | 実際に効くもの |
| --- | --- |
| 新しいブラウザ（CSP Level 3） | nonce と `'strict-dynamic'` だけ。`'self'` と `'unsafe-inline'` は**無視** |
| 古いブラウザ（CSP Level 2） | nonce と `'self'`。`'unsafe-inline'` は nonce があるので**無視** |
| もっと古いブラウザ | `'self'` と `'unsafe-inline'`。サイトを壊さないための保険 |

</div>

古いブラウザへの**後方互換のための書き方**。`'unsafe-inline'` があっても危なくない

</v-click>

<!--
講演の会場投票では「危険」が多数だった（約 7 割）。
nonce か hash があれば 'unsafe-inline' は無視される（CSP Level 2 以降）。
'strict-dynamic' があれば、許可リストのホストや 'self' も無視される（MDN script-src）。
-->

---

# Strict CSP のつらさと付き合い方

- 開発体験が落ちる
  - 必要なリソースがブロックされる
  - 手でメンテナンスし続ける必要がある
  - ツールによっては開発モードで `eval` を使う（webpack の開発モードなど） → 開発環境だけ別のポリシーにする
- 画面が壊れたからと `'unsafe-*'` を足すと、Q1 に戻ってしまう

<div class="mt-6 p-4 rounded bg-white/10">

**緩めるのではなく、Report-Only で試す**

```http
Content-Security-Policy-Report-Only: script-src 'nonce-r4nd0m' 'strict-dynamic'; ...
```

<span class="text-sm opacity-80">ブロックはせず、違反だけを報告する。画面を壊さずに影響を調べられる</span>

</div>

<div class="text-sm mt-4">

nonce か hash か：**HTML をリクエストごとに作れるなら nonce**、**静的な HTML（SSG・SPA）なら hash**（ビルド時に計算）<br>
<span class="opacity-80">外部のスクリプトを読み込まない SPA なら、まずは `script-src 'self'` だけでもかなり効く</span>

</div>

---

# XSS なんて、もう起きない？

React や Vue は、基本的にエスケープしてくれる。でも…

```tsx
// CMS から取ってきた HTML を、そのまま描画する
<div dangerouslySetInnerHTML={{ __html: article.body }} />
```

```vue
<div v-html="article.body" />
```

- CMS の本文、Markdown の変換結果、メールのテンプレート……便利なので使いがち
- サニタイズを**一か所でも忘れたら**、エスケープでは守れない
- そこで最後に止めるのが CSP

---

# 事例：六花亭オンラインショップ（2026 年 11 月発表）

<div class="text-sm opacity-80">六花亭の公式発表より</div>

- **決済画面のプログラムが改ざん**されていた
- 2026/10/21 〜 11/18 にカード情報を入力した**約 8,000 件**が流出した可能性
- カード番号・名義人・有効期限・**セキュリティコード**<br>
  <span class="text-sm opacity-80">第二報で、氏名・住所・電話番号・メールアドレスも追加</span>
- 同社はカード情報をサーバーに**保存していなかった**

<div class="mt-6 p-4 rounded bg-white/10">

カード情報を保存しない構成でも、**入力画面を書き換えられれば抜かれる**<br>
<span class="text-sm opacity-80">約 1 か月、気づかれなかった</span>

</div>

<!--
出典：六花亭「【第二報】六花亭オンラインショップへの不正アクセスによる個人情報流出の可能性に関するお詫びとお知らせ」2026/11/21
不正利用は 1 件確認（11/21 時点）。
-->

---

# CSP があれば、防げたか？

- 差し込まれたスクリプトを動かさない → **Strict CSP**
- 入力値を外部へ送らせない → **`connect-src` / `form-action`**
- 改ざん直後に気づく → **違反レポート**

<div class="mt-6 text-sm p-4 rounded bg-white/10">

**ただし、手口しだい**

- 講演によると、攻撃を受ける前は CSP が設定されていなかった
- 改ざんの詳しい手口は公表されていない
- サーバー自体を乗っ取られていれば、CSP のヘッダーも書き換えられる
- 許可済みのスクリプトの中身を書き換えられた場合も、`script-src` では止まらない

</div>

<div class="text-xs opacity-60 mt-4">「CSP があれば防げた可能性」は講演者の見解。手口が公表されていないので、確実に防げたとは言えない</div>

---

# 今日からできること

<div class="grid grid-cols-2 gap-4 text-sm">

<div class="p-4 rounded bg-white/10">

### 1. 評価ツールに通す

[CSP Evaluator](https://csp-evaluator.withgoogle.com/)（Google）

ポリシーか URL を貼ると、危ない箇所を赤く表示する。安全なポリシーの例も用意されている

</div>

<div class="p-4 rounded bg-white/10">

### 2. Report-Only で試す

`Content-Security-Policy-Report-Only`

ブロックせずに違反だけ出る。開発中なら DevTools のコンソールで確認できる

</div>

<div class="p-4 rounded bg-white/10 col-span-2">

### 3. 違反レポートを集める

```http
Reporting-Endpoints: csp="https://example.com/csp-reports"
Content-Security-Policy: ...; report-to csp
```

`report-uri` は非推奨。`report-to` は 2026 年 3 月に主要ブラウザで使えるようになった（Baseline 2026）<br>
収集基盤を自前で運用するのは大変。講演では、Sentry などの SaaS に頼るのが現実的という話だった

</div>

</div>

---

# まとめ

- CSP は、ブラウザで止める**多層防御の最後の砦**
- nonce も hash も無いのに `'unsafe-inline'` が入っていたら、XSS にはほぼ効いていない
- 今の書き方は **nonce + `'strict-dynamic'`**（Strict CSP）
- 強制する前に **Report-Only** で試す、**違反レポート**で気づく
- まずは自分の案件のヘッダーを `curl` で見るところから

---

# 参考

<div class="text-sm">

- [Hina Nakahira「アンチパターンから学ぶ！正しく Web サイトを守るためのコンテンツセキュリティーポリシー」フロントエンドカンファレンス東京 2026](https://speakerdeck.com/hinalin/fec-tokyo-slides)
- [MDN: Content-Security-Policy script-src](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src)
- [MDN: report-to](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/report-to)
- [web.dev: Strict CSP で XSS を軽減する](https://web.dev/articles/strict-csp)
- [Web Almanac 2025 Security](https://almanac.httparchive.org/en/2025/security)
- [六花亭 第二報（2026/11/21）](https://www.rokkatei.co.jp/news/info/20261121-25796/)
- [CSP Evaluator](https://csp-evaluator.withgoogle.com/)

</div>
