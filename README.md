# MyPromise

Promises/A+ 仕様に準拠した Promise の自作実装。

## ファイル構成

```
my-promise/
├── src/
│   └── promise.js          # MyPromise 本体
├── adapter.js               # promises-aplus-tests 用アダプタ
├── composite-diagram.drawio # 構造図（VS Code Draw.io Integration で閲覧）
├── package.json
└── README.md
```

## 実装手順

### 1. テスト環境の準備

- `npm init` でプロジェクトを初期化
- `npm install --save-dev promises-aplus-tests` で Promises/A+ 公式テストスイートを導入
- `adapter.js` に `deferred`、`resolved`、`rejected` を実装し、テストスイートが MyPromise を呼び出せるようにした
- `package.json` の `scripts.test` に `npx promises-aplus-tests adapter.js` を設定

### 2. MyPromise クラスの骨格

`src/promise.js` に state (`pending` / `fulfilled` / `rejected`)、`value`、`reason`、コールバック配列を持つクラスを定義。

### 2. constructor(executor)

- `resolve(value)`: state を `fulfilled` に変更し、`onFulfilledCallbacks` を実行
- `reject(reason)`: state を `rejected` に変更し、`onRejectedCallbacks` を実行
- `try { executor(resolve, reject) } catch (e) { reject(e) }` で executor を実行

### 4. then(onFulfilled, onRejected)

- 引数が関数でなければデフォルト関数に差し替え（仕様 2.2.1）
  - `onFulfilled`: `v => v`
  - `onRejected`: `r => { throw r }`
- `promise2 = new MyPromise(...)` を生成して返す（仕様 2.2.7）
- state に応じて分岐:
  - `fulfilled` / `rejected` → `queueMicrotask` でタスクをスケジュール（仕様 2.2.4）
  - `pending` → コールバック配列に push し、後で `resolve`/`reject` が呼ばれた時に実行
- タスク内で `resolvePromise(promise2, x, resolve, reject)` を呼び出す
  - `promise2` はクロージャで捕捉され、`queueMicrotask` による非同期実行時には代入済み

### 5. resolvePromise(promise2, x, resolve, reject)

仕様 2.3 に従い、`then` の戻り値 `x` を再帰的に解決する関数。

1. **循環参照チェック** (2.3.1): `promise2 === x` なら `TypeError` で reject
2. **x が Object / Function の場合** (2.3.2 & 2.3.3):
   - `called` フラグで resolve/reject の一度きり呼び出しを保証 (2.3.3.3.3)
   - `const then = x.then` で getter を取得（例外は catch で処理）(2.3.3.1)
   - `typeof then === 'function'` なら `then.call(x, onResolve, onReject)` を実行 (2.3.3.3)
     - `onResolve(y)`: y が更に thenable かもしれないため、再帰的に `resolvePromise` を呼ぶ (2.3.3.3.1)
     - `onReject(r)`: `reject(r)` (2.3.3.3.2)
   - `then` が関数でなければ `resolve(x)` (2.3.3.4)
3. **x がプリミティブの場合** (2.3.4): `resolve(x)` で fulfill

### 6. テストアダプタ

`adapter.js` に `deferred`、`resolved`、`rejected` を実装し、promises-aplus-tests で検証できるようにした。

## テスト

```bash
npm install
npm test
```

[promises-aplus-tests](https://github.com/nicktomlin/promises-aplus-tests) で全 872 テストケースを実行する。

## 構造図

`composite-diagram.drawio` を VS Code の [Draw.io Integration](https://marketplace.visualstudio.com/items?itemName=hediet.vscode-drawio) 拡張機能で開くと、以下の構造を確認できる:

- MyPromise クラス全体の構成（constructor、then、state、コールバック配列）
- resolvePromise 関数の分岐フロー
- コンポーネント間の呼び出し関係

### 図の線の規約

- **実線**: 実行フロー（関数呼び出し、例外、再帰）
- **点線**: クロスコンポーネント参照（別コンポーネントのデータへの参照）
