---
routerMode: hash
theme: seriph
colorSchema: dark
htmlAttrs:
  lang: ja
title: CDKが多言語で使用できる仕組み
info: |
  社内勉強会 2026/08/XX
seoMeta:
  ogTitle: CDKが多言語で使用できる仕組み
  ogDescription: TypeScript で書かれた AWS CDK が、なぜ Python や Go でも書けるのか —— jsii の仕組み
  ogImage: https://atakatonakamura.github.io/slides/jsii/og-image.png
  ogUrl: https://atakatonakamura.github.io/slides/jsii/
  twitterCard: summary_large_image
  twitterTitle: CDKが多言語で使用できる仕組み
  twitterDescription: TypeScript で書かれた AWS CDK が、なぜ Python や Go でも書けるのか —— jsii の仕組み
  twitterImage: https://atakatonakamura.github.io/slides/jsii/og-image.png
class: text-center
drawings:
  persist: false
transition: slide-left
mdc: true
---

# CDKが多言語で<br>使用できる仕組み

Typescriptで書かれているAWS CDK はなぜ、PythonやGo言語でも書けるのか

中村崇人

<div class="abs-br m-6 flex gap-2">
  <a href="https://github.com/aTakatoNakamura" target="_blank" alt="GitHub" title="Open in GitHub"
    class="text-xl slidev-icon-btn opacity-50 !border-none !hover:text-white">
    <carbon-logo-github />
  </a>
</div>

---

# [AWS CDK](https://github.com/aws/aws-cdk) とは

<v-clicks>

- **Infrastructure as Code (IaC)** ツール。AWS のインフラを**プログラミング言語**で定義する
- 書いたコードは最終的に **CloudFormation テンプレート** になる

</v-clicks>

<v-click>

```typescript
// S3 バケットを1つ定義するだけの CDK コード
const bucket = new s3.Bucket(this, "MyBucket", { versioned: true });
// → cdk synth すると CloudFormation の JSON が生成される
```

</v-click>

<v-click>

<div class="mt-4 text-lg">

CDK の実体は、**AWS のリソースを表すクラス群のライブラリ**。<br>
このライブラリは、色々な言語から使用できる。

</div>

</v-click>

---

# 多言語で書ける

<div class="grid grid-cols-2 gap-4 mt-4 text-sm">

```typescript
// TypeScript
new s3.Bucket(this, "MyBucket", {
  versioned: true,
});
```

```python
# Python
s3.Bucket(self, "MyBucket",
    versioned=True,
)
```

```go
// Go
s3.NewBucket(stack, jsii.String("MyBucket"), &s3.BucketProps{
    Versioned: jsii.Bool(true),
})
```

```csharp
// C#
new Bucket(this, "MyBucket", new BucketProps {
    Versioned = true,
});
```

</div>

<v-click>

<div class="mt-6 text-lg">

- 同じ Bucket を、それぞれの言語の書き味で書ける
- では —— この CDK、そもそも**何の言語で実装**されている？

</div>

</v-click>

---

# CDK は何の言語で実装されている？

<v-click>

<div class="mt-8 text-center text-5xl font-bold">

TypeScript のみ

</div>

</v-click>

<v-clicks>

<div class="mt-10 text-lg">

- Python 版も Go 版も、**ロジックは持っていない**
- あるのは **TypeScript の実装ひとつ**だけ
- それを多言語で使えるようにしているのが **jsii**

</div>

</v-clicks>

---

# なぜ TypeScript 1つで多言語提供？（経緯）

<div class="text-sm opacity-70 mt-1">

jsii 開発者 Romain Marcadier の「Why jsii?」で語られている経緯

</div>

<v-clicks>

- AWS SDK の経験から「**各言語で手書きするとスケールしない**」と分かっていた
- CDK は数千のリソースに高品質な抽象化を提供したい → 全言語で手書き・保守は非現実的
- 方針：「**1つの言語で書き、他言語のバインディングを生成する**」 → これが **jsii**
- TypeScript を選んだ理由：JS の普及 × **静的型情報**（Java など静的型言語のバインディング生成に必要）

</v-clicks>

<div class="text-xs opacity-50 mt-6">

出典: [Why jsii?（Romain Marcadier, 2022）](https://romainmuller.dev/posts/2022-10-03/)

</div>

---

# 目次

1. 全体像 —— 「1ソース → 多言語」の3ステップ
2. ① `.jsii` アセンブリ —— 公開APIを JSON で書き出す
3. ② pacmak —— 各言語のパッケージを自動生成する
4. ③ 実行時ブリッジ —— 裏で Node.js が動く
5. 実践：jsii を使ってみる

---
layout: section
---

# 全体像

「1ソース → 多言語」の3ステップ

---

# 基本方針：ロジックは1実装、各言語は薄いプロキシ

<v-clicks>

- 各言語に配られる Python / Go / … のパッケージは、**ロジックを持たない**
- 中身は「本物（TypeScript / JS）を呼びに行くだけの**薄いプロキシ**」
- 本物のロジックは、実行時に**裏で動く Node.js** が担当する

</v-clicks>

<v-click>

<div class="mt-6 text-lg">

つまり Python から <code>Bucket()</code> を呼ぶと、実際には裏の Node が本物の <code>Bucket</code> を生成している。<br>
これを成立させる仕掛けが、大きく3つある。

</div>

</v-click>

---

# 3ステップで多言語になる

<div class="mt-6">

<div class="flex items-start gap-4 mb-4">
  <div class="text-xl font-bold w-52 shrink-0 text-left whitespace-nowrap opacity-70">① コンパイル</div>
  <div>TS をコンパイルしつつ、<b>公開APIの形</b>を <code>.jsii</code> という JSON に書き出す</div>
</div>

<div class="flex items-start gap-4 mb-4">
  <div class="text-xl font-bold w-52 shrink-0 text-left whitespace-nowrap opacity-70">② コード生成</div>
  <div><code>pacmak</code> が <code>.jsii</code> を読み、各言語の<b>ネイティブパッケージ</b>を生成（PyPI / Maven / NuGet / Go module）</div>
</div>

<div class="flex items-start gap-4 mb-4">
  <div class="text-xl font-bold w-52 shrink-0 text-left whitespace-nowrap opacity-70">③ 実行時ブリッジ</div>
  <div>生成コードは、裏で起動した <b>Node 子プロセス</b>に呼び出しを転送して本物を動かす</div>
</div>

</div>

<v-click>

<div class="mt-6 text-lg">

①② は**ビルド時**（ライブラリ作者側）、③ は**実行時**（利用者側）の話。順番に見ていく。

</div>

</v-click>

---
layout: section
---

# ① `.jsii` アセンブリ

API の"設計図"を JSON で書き出す

---

# `.jsii`：公開APIを丸ごと記述した JSON

<v-clicks>

- jsii コンパイラは TS の **公開された型・クラス・メソッド・プロパティ**を走査する
- それを言語非依存の JSON（`.jsii` アセンブリ）に書き出す
- いわば **IDL（インターフェース定義）**。「どんなクラスに、どんな引数のメソッドがあるか」の一覧

</v-clicks>

<v-click>

```json
// .jsii の中身（イメージ）
{
  "fqn": "aws-cdk-lib.aws_s3.Bucket",
  "kind": "class",
  "initializer": {
    "parameters": [
      { "name": "scope", "type": { "fqn": "constructs.Construct" } },
      { "name": "id",    "type": { "primitive": "string" } },
      { "name": "props", "type": { "fqn": "...BucketProps" }, "optional": true }
    ]
  }
}
```

</v-click>

<v-click>

<div class="mt-4 text-lg">

ロジックは入っていない。API の**「形」だけ**が入っている。

</div>

</v-click>

---
layout: section
---

# ② pacmak によるコード生成

`.jsii` から各言語のパッケージを作る

---

# pacmak：形からネイティブパッケージを生成する

<v-clicks>

- `pacmak`（package maker）が `.jsii` を入力に、各言語の**慣用的な**パッケージを生成する
- Python なら `snake_case` に、Java なら `camelCase` + package 名に…と**言語の作法に合わせる**
- 生成物はそのまま **PyPI / Maven Central / NuGet / Go module** に公開できる

</v-clicks>

<v-click>

```python
# 生成された Python コード（イメージ）— ロジックはない
class Bucket(...):
    def __init__(self, scope, id, *, versioned=None):
        props = BucketProps(versioned=versioned)
        # ↓ 本物(JS)の Bucket を「作れ」と裏へ依頼するだけ
        jsii.create(Bucket, self, [scope, id, props])

    def add_lifecycle_rule(self, *, expiration=None):
        # ↓ メソッド呼び出しも裏へ転送するだけ
        return jsii.invoke(self, "addLifecycleRule", [ ... ])
```

</v-click>

<v-click>

<div class="mt-4 text-lg">

利用者から見れば普通の Python クラス（Go でも Java でも同様）。<br>
中身は全て「裏へ転送」で、**ロジックの重複はない**。

</div>

</v-click>

---
layout: section
---

# ③ 実行時ブリッジ

裏で Node.js が動いている

---

# Python を動かすと、裏で Node が起動する

<v-clicks>

- 生成パッケージは、その言語用の**ランタイムクライアント**に依存している
- 初回呼び出し時、クライアントが **Node.js の子プロセス**（jsii kernel）を起動する
- ホスト言語（Python / Go / JVM / .NET）と kernel が **JSON メッセージ**で会話する

</v-clicks>

<v-click>

<div class="mt-4 flex items-center justify-center gap-3 text-center">
  <div class="px-4 py-3 rounded bg-blue-500/20">
    <div class="font-bold">ホストプロセス</div>
    <div class="text-sm opacity-80">Python / Go / Java / C#<br>（薄いプロキシ）</div>
  </div>
  <div class="text-sm opacity-70">◀── JSON ──▶<br>STDIN / STDOUT</div>
  <div class="px-4 py-3 rounded bg-green-500/20">
    <div class="font-bold">kernel プロセス</div>
    <div class="text-sm opacity-80">Node.js<br>（本物の TS/JS ロジック）</div>
  </div>
</div>

</v-click>

<v-click>

<div class="mt-6 text-lg">

ホスト側は「Bucket を作れ」「このメソッドを呼べ」と**指示を送るだけ**。<br>
実際の処理は全て Node 側で実行される。

</div>

</v-click>

---
layout: section
---

# 実践：jsii を使ってみる

TypeScript で書いて、多言語パッケージを生成する

[demoコード](https://github.com/aTakatoNakamura/aTakatoNakamura.github.io/tree/main/apps/slides/internalStudy/jsii/jsii-demo)

---

# ① TypeScript でクラスを書く

<v-clicks>

- 普通の TypeScript。ただし jsii の制約を守る
- `export` した **クラス** が、そのまま各言語の API になる

</v-clicks>

<v-click>

```typescript
// lib/index.ts
/**
 * TypeScript で1回書けば、jsii 経由で Python などから使えるクラス。
 */
export class Greeter {
  public greet(name: string) {
    return `Hello, ${name}!`;
  }
}
```

</v-click>

---

# ② package.json に jsii 設定を書く

<div class="text-lg mt-2">

どの言語向けに、どんな名前で出すかを `jsii` セクションで指定する。

</div>

```json
// package.json（抜粋）
{
  "main": "lib/index.js",
  "types": "lib/index.d.ts",
  "scripts": {
    "build": "jsii",         // tsc の代わりに jsii でコンパイル
    "package": "jsii-pacmak" // 各言語パッケージを生成
  },
  "jsii": {
    "outdir": "dist",
    "targets": {
      "python": { "distName": "hello-jsii", "module": "hello_jsii" }
    }
  }
}
```

<div class="text-sm mt-2 opacity-70">

Java / .NET / Go を出すときは <code>targets</code> に並べて書くだけ。

</div>

---

# ③ ビルドして Python から呼ぶ

<div class="mt-2">

```bash
npm run build     # jsii:        TS をコンパイル → .js / .d.ts / .jsii を生成
npm run package   # jsii-pacmak: .jsii から dist/python に wheel を生成
```

</div>

<v-click>

<div class="mt-2">

```bash
pip install dist/python/hello_jsii-0.1.0-py3-none-any.whl
python example.py     # => Hello, Python!
```

</div>

</v-click>

<v-clicks>

- `example.py` は `from hello_jsii import Greeter` で呼ぶだけ
- 呼び出すと**裏で Node.js が起動**し、本物の `greet()` を実行して結果を返す
- 各レジストリに **publish** すれば、他言語から普通に import できる

</v-clicks>

---

# まとめ

<v-clicks>

- CDK は多言語に移植しているのではなく、TypeScript の実装が**1個あるだけ**
- **① `.jsii`**：公開APIを言語非依存の JSON（設計図）に書き出す
- **② pacmak**：設計図から各言語のパッケージ（薄いプロキシ）を自動生成する
- **③ 実行時**：裏で **Node** が本物を動かし、JSON で会話。オブジェクトは**参照**で渡す
- 代償として「Node が必要 / IPC コスト / 書ける TS の制限」がある

</v-clicks>

---
layout: center
---

# 参考リンク

- [jsii（GitHub）](https://github.com/aws/jsii)
- [Runtime Architecture — the jsii reference](https://aws.github.io/jsii/overview/runtime-architecture/)
- [The jsii type system](https://aws.github.io/jsii/specification/2-type-system/)
- [The jsii kernel API](https://aws.github.io/jsii/specification/3-kernel-api/)
- [Why jsii?（Romain Muller）](https://romainmuller.dev/posts/2022-10-03/)
