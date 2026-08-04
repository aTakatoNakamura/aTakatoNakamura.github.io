# hello-jsii

TypeScript で1回書いたクラスを、jsii 経由で Python から使うデモ。

## 1. パッケージをビルドする

```bash
npm install
npm run build      # jsii: TS をコンパイルし .jsii アセンブリを生成
npm run package    # jsii-pacmak: dist/ に各言語パッケージを生成
```

生成された Python パッケージ（wheel / sdist）は `dist/python/` に出力される。

## 2. Python から動かす

### 前提

- **Node.js** が必要（実行時に jsii ランタイムが Node を起動して本物の TS/JS を動かすため）

### 方法 A: venv を使う（推奨・環境を汚さない）

```bash
python3 -m venv .venv
source .venv/bin/activate                                   # プロンプトに (.venv) が付く
pip install dist/python/hello_jsii-0.1.0-py3-none-any.whl
python example.py                                           # => Hello, Python!
```

> `python example.py` で `ModuleNotFoundError: No module named 'hello_jsii'` が出る場合、
> venv が有効化されていない（別ターミナルでは `source .venv/bin/activate` をやり直す）。
> 有効化せず直接叩くなら `./.venv/bin/python example.py`。

### 方法 B: 今の Python に直接入れる（venv なし）

```bash
python -m pip install dist/python/hello_jsii-0.1.0-py3-none-any.whl
python example.py                                           # => Hello, Python!
```

> グローバル環境に `hello-jsii` / `jsii` などが入る。実験用途向け。
> 消すには `python -m pip uninstall hello-jsii jsii attrs cattrs typeguard publication`。

### TS を直して作り直したとき（`--force-reinstall`）

`lib/index.ts` を変更して `npm run build && npm run package` し直しても、
バージョン（`0.1.0`）が同じままだと pip は「もう入っている」と判断してスキップする。
その場合は `--force-reinstall` で入れ直す（`--no-deps` は依存を入れ直さず速くするため）。

**どの環境に入れ直すかは「叩いた pip がどれか」で決まる**ので、対象を明示するのが安全:

```bash
npm run build && npm run package

# venv に入れ直す（方法 A）: venv の pip を直接指定
./.venv/bin/pip install --force-reinstall --no-deps dist/python/hello_jsii-0.1.0-py3-none-any.whl
./.venv/bin/python example.py                              # => Hello, Python!

# 今の Python に入れ直す（方法 B）
python -m pip install --force-reinstall --no-deps dist/python/hello_jsii-0.1.0-py3-none-any.whl
python example.py                                          # => Hello, Python!
```

> `--force-reinstall` を付けずに動かすと、**変更前の挙動のまま**になって混乱しやすい。
> （毎回 `package.json` の `version` を上げるなら `--force-reinstall` は不要。）

## 3. 仕組みのポイント

- `pip install` した wheel に**ロジックは無い**（薄いプロキシ + 本物の JS がバンドルされている）
- `Greeter().greet("Python")` を呼ぶと、依存の `jsii` Python ランタイムが**裏で Node.js を起動**し、
  JSON で「作れ」「呼べ」を伝えて本物を実行 → 結果を返す
- そのため Python 単体では動かず、**Node.js が実行環境に必要**
