---
routerMode: hash
theme: seriph
title: CDKが多言語で使用できる仕組み
info: |
  社内勉強会 2026/08/XX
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

# そもそも AWS CDK とは

<v-clicks>

- **Infrastructure as Code (IaC)** ツール。AWS のインフラを**プログラミング言語**で定義する
- 書いたコードは最終的に **CloudFormation テンプレート**（JSON / YAML）へ**合成 (synth)** される
- 部品となる **Construct**（例：`Bucket`, `Function`）を組み合わせてインフラを組み立てる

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
このライブラリを、色々な言語から使いたい。

</div>

</v-click>

---

# 同じ CDK が、4言語で書ける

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

- AWS CDK 本体は **TypeScript のみ**で実装されている
- Python / Go / Java / C# 版は、その TypeScript を多言語から使えるようにしたもの
- 本体は1つ。なのに4言語で書ける —— これを可能にしているのが **jsii**（AWS 製）

</div>

</v-click>

---

# なぜ多言語で提供したいのか

<v-clicks>

- CDK の利用者が使う言語はバラバラ（Python / Java / Go / C# / TypeScript…）
- AWS は「**1つの CDK ライブラリを、主要な全言語で提供する**」ことを目標にした
- だが数千の Construct クラスを**全言語で手書き・保守するのは非現実的**
- そこで「TS で1回書けば全言語で使える」仕組みとして **jsii が作られた**

</v-clicks>

<v-click>

<div class="mt-6 text-lg">

jsii は汎用ツールだが、もともと**この CDK の要求を満たすために生まれた**技術。<br>
以降はその jsii の仕組みを見ていく。

</div>

</v-click>

---

# 目次

1. 全体像 —— 「1ソース → 多言語」の3ステップ
2. ① API を JSON で書き出す（`.jsii` アセンブリ）
3. ② 各言語のパッケージを自動生成する（pacmak）
4. ③ 実行時：裏で Node.js が動いている
5. オブジェクトの受け渡し
6. 実践：jsii でライブラリを書く
7. TypeScript にかかる制約
8. CDK の設計との対応 / トレードオフ・まとめ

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
  <div class="text-xl font-bold w-40 text-right opacity-70">① コンパイル</div>
  <div>TS をコンパイルしつつ、<b>公開APIの形</b>を <code>.jsii</code> という JSON に書き出す</div>
</div>

<div class="flex items-start gap-4 mb-4">
  <div class="text-xl font-bold w-40 text-right opacity-70">② コード生成</div>
  <div><code>pacmak</code> が <code>.jsii</code> を読み、各言語の<b>ネイティブパッケージ</b>を生成（PyPI / Maven / NuGet / Go module）</div>
</div>

<div class="flex items-start gap-4 mb-4">
  <div class="text-xl font-bold w-40 text-right opacity-70">③ 実行時ブリッジ</div>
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

# やり取りは「命令」と「返信」の JSON

<div class="text-sm mt-2">

Python が `Bucket(self, "MyBucket", versioned=True)` を実行すると…

</div>

```json
// ホスト → kernel：「このクラスのインスタンスを作れ」
{ "api": "create", "fqn": "aws-cdk-lib.aws_s3.Bucket",
  "args": [ {"$jsii.byref": "...Stack@10001"}, "MyBucket",
            { "versioned": true } ] }
```

```json
// kernel → ホスト：「作った。これが参照ID」
{ "ok": { "$jsii.byref": "aws-cdk-lib.aws_s3.Bucket@10007" } }
```

<v-click>

<div class="mt-4 text-lg">

- `create` / `invoke`（メソッド）/ `get`・`set`（プロパティ）などの API がある
- 標準出力が混ざらないよう、同期通信には**専用のファイルディスクリプタ (FD#3)** を使う

</div>

</v-click>

---

# オブジェクトは参照渡し、値は値渡し

<v-clicks>

- 文字列・数値・真偽値・配列・struct（データの入れ物）は **値そのまま** JSON に載せる
- `Bucket` や `Stack` のような**オブジェクトは中身を送らない**
- 代わりに `{"$jsii.byref": "Bucket@10007"}` という **参照ID** だけを送る

</v-clicks>

<v-click>

<div class="mt-6 text-lg">

- 本体は Node 側に置いたまま。ホストは「引換券（ID）」を持つだけ
- 次に「その Bucket にルールを追加」と言うときは、この ID を渡す
- 巨大なオブジェクトグラフを毎回シリアライズせずに済む

</div>

</v-click>

<v-click>

<div class="mt-4 text-lg">

Python 側の `bucket` 変数の実体は、**Node 上のオブジェクトを指すハンドル**である。

</div>

</v-click>

---
layout: section
---

# 実践：jsii でライブラリを書く

TypeScript で書いて、多言語パッケージを生成する

---

# ① TypeScript でクラスを書く

<v-clicks>

- 普通の TypeScript。ただし jsii の制約（後述）を守る
- 設定は `readonly` の **props interface**、機能は **export した class** に置く

</v-clicks>

<v-click>

```typescript
// index.ts
export interface GreeterProps {
  readonly greetee: string;
}

export class Greeter {
  private readonly greetee: string;

  public constructor(props: GreeterProps) {
    this.greetee = props.greetee;
  }

  public greet(): string {
    return `Hello, ${this.greetee}!`;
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
      "python": { "distName": "acme.hello", "module": "acme.hello" },
      "java":   { "package": "com.acme.hello",
                  "maven": { "groupId": "com.acme", "artifactId": "hello" } },
      "dotnet": { "namespace": "Acme.Hello", "packageId": "Acme.Hello" }
    }
  }
}
```

---

# ③ ビルドして各言語パッケージを生成

<div class="mt-2">

```bash
npx jsii          # TS をコンパイル → .js / .d.ts / .jsii を生成
npx jsii-pacmak   # .jsii から各言語パッケージを dist/ に生成
```

</div>

<v-clicks>

- `jsii`（＝ tsc の代わり）が `.jsii` アセンブリを書き出す
- `jsii-pacmak` が `dist/` に PyPI / Maven / NuGet / Go 用パッケージを生成する
- あとは各レジストリに **publish** すれば、他言語から普通に import できる

</v-clicks>

<v-click>

<div class="mt-4 text-lg">

TypeScript を1回書くだけで、`pip install` でも `mvn` でも使える形になる。

</div>

</v-click>

---
layout: section
---

# TypeScript にかかる制約

多言語に写せる範囲でしか書けない

---

# 公開APIは「全言語に写せる型」に限られる

<div class="text-lg mt-2">

公開APIは Python にも Go にも Java にも綺麗に写せる必要がある。<br>
そのため TS の便利な機能でも、多言語に写せないものは使えない。

</div>

<v-clicks>

<div class="mt-4">

- ❌ **メソッドのオーバーロード**（同名別シグネチャ）… 多くの言語で表現しにくい
- ❌ **ジェネリクス**、タプル、`bigint`、`symbol`、`never` … 対応言語に等価物がない
- ⚠️ **Union 型**（`string | Foo`）… 許容だが静的型言語では `Object` に潰れがちで非推奨
- ⚠️ **Promise** … メソッドの戻り値にのみ使える（プロパティ / 引数は不可）

</div>

</v-clicks>

<v-click>

<div class="mt-4 text-sm">

interface にも規約がある：<br>
`I` 始まり ＝ **振る舞いのインターフェース** / 接頭辞なし ＝ **readonly だけのデータ struct**（props の入れ物）。

</div>

</v-click>

---

# トレードオフ

<div class="mt-4">

| 得られるもの | 引き換えに払うもの |
| ------------ | ------------------ |
| ソースは TS 1個。実装の重複がない | 実行時に **Node プロセスが必要** |
| 全言語で**挙動が一致**する | IPC の**オーバーヘッド**（プロセス間通信） |
| 新機能が**全言語に自動で**行き渡る | 書ける TS が**多言語の共通部分に制限**される |
| バグ修正も1箇所で済む | デバッグが**2プロセスに跨る** |

</div>

<v-click>

<div class="mt-6 text-lg">

「N 言語ぶんの実装」を「1 実装 + 変換の仕組み」に置き換えている。<br>
CDK のように規模が大きく、多言語で挙動を揃えたいケースに向いた設計。

</div>

</v-click>

---

# CDK の設計は jsii の制約と噛み合っている

<div class="text-lg mt-2">

前ページの「TS の制約」は、実は CDK の書き味とよく対応している。

</div>

<v-clicks>

- **props オブジェクト**（`BucketProps` など）＝ jsii の**データ struct**。全言語で「名前付き引数の束」に自然に写る
- 「第1引数 scope・第2引数 id・第3引数 props」という**統一形**も、多言語で同じ形に写すため
- クラスやメソッドは jsii の**オブジェクト参照**を通じて、各言語から同じように呼べる

</v-clicks>

<v-click>

<div class="mt-4 text-lg">

CDK の API 設計と jsii の制約は、**セットで**多言語対応を成立させている。

</div>

</v-click>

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

---
layout: end
---

# ありがとうございました
