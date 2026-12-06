# PLaMo3Translate-Desktop

**Built with PLaMo**

Mac 向けのローカル翻訳フロントエンド（Web UI / Tauri）です。翻訳モデルには Preferred Networks の
[PLaMo 3 Translate](https://plamo.preferredai.jp/)（GGUF / Ollama）を使います。

テキスト・隣席チャット・セミナー向け逐次通訳を、できるだけ端末内（Ollama）で完結させることを目指しています。

> 音声の聞き取り（Web Speech API）はブラウザ／WebView 実装に依存し、多くの環境ではクラウド側の音声認識になります。翻訳そのものは Ollama 上の PLaMo でローカル実行します。

## Features

- **翻訳** — 原文／訳文の言語指定、文脈・用語集、日本語の文体
- **会話（隣席）** — 左右分割。向かい合わせ UI ではなく、並んで使う想定
- **逐次通訳** — 聞き取り（左）と日本語訳（右）。フレーズ単位で逐次表示

## Screenshots

![PLaMo3Translate-Desktop](docs/screenshot.png)

## Install（おすすめ・DMG）

ビルド環境がなくても、**DMG だけダウンロードすればアプリは使えます。**

1. [Releases](https://github.com/akit37/Plamo3Translate-Desktop/releases) から最新の  
   `PLaMo3Translate-Desktop_*_aarch64.dmg` をダウンロード
2. DMG を開き、`PLaMo3Translate-Desktop.app` を Applications などへコピー
3. 初回は Gatekeeper で止められることがあるので、**右クリック → 開く**
4. 別途 **Ollama** を入れ、翻訳モデルを取得する（次節）

> いまのアプリは、起動時にモデルを自動ダウンロードしません。  
> Ollama 側で一度 `ollama pull` しておけば、以降はオフラインでも翻訳できます。

### Ollama とモデル（必須・初回のみ）

```bash
brew install ollama
brew services start ollama

# 推奨: PLaMo 3 Translate 2B Q4_K_M（約 1.8 GB）
ollama pull hf.co/pfnet/plamo-3-translate-2b-GGUF:Q4_K_M
```

モデルカード: [pfnet/plamo-3-translate-2b-GGUF](https://huggingface.co/pfnet/plamo-3-translate-2b-GGUF)

Hugging Face 側で PLaMo Community License への同意が求められる場合があります。

## Requirements

| 使い方 | 必要なもの |
| --- | --- |
| DMG から使う | macOS（Apple Silicon 推奨）、Ollama、上記モデル |
| ソースから開発／ビルド | 上記に加え Node.js 20+、Rust |

音声入力は **Chrome** 系が安定です（ブラウザ開発時）。アプリ（WebView）でも環境によって差があります。

## Develop from source

```bash
git clone https://github.com/akit37/Plamo3Translate-Desktop.git
cd Plamo3Translate-Desktop
npm install
```

Rust（Tauri 用）:

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source "$HOME/.cargo/env"
```

```bash
npm run tauri:dev     # デスクトップ開発（別途 npm run dev は不要）
npm run tauri:build   # 配布用 .app / .dmg を作成
npm run dev           # ブラウザのみ
```

`tauri:build` の成果物は、環境によって `src-tauri/target/release/bundle/` 配下に出ます。

## Usage notes

- 既定モデル名: `hf.co/pfnet/plamo-3-translate-2b-GGUF:Q4_K_M`
- Ollama 未起動／モデル未取得のときは、画面上部のステータスに表示されます
- 逐次通訳の区切りは「文末・短い無音・先頭フレーズの安定」を組み合わせています
- 「停止／開始」では履歴を残します。「クリア」または再読み込みで消えます

## Built with PLaMo（表示義務）

本ソフトウェアは PLaMo を利用しています。第三者へ提供・公開する場合は、
[PLaMoコミュニティライセンス契約](https://plamo.preferredai.jp/info/plamo-community-license-ja) 第4条に従い、

- **「Built with PLaMo」** を UI・README・製品ドキュメント等に明示すること
- 提供先に本契約の条件を守らせること（提供形態により詳細が異なります）

が求められます。本リポジトリの README およびアプリ UI に「Built with PLaMo」を記載しています。

## PLaMo Community License（要約・必ず原文を確認）

PLaMo 3 Translate のモデル重み・派生物には **PLaMoコミュニティライセンス契約** が適用されます。以下は便宜上の要約であり、**法的効力は原文にのみあります。**

| 区分 | 内容 |
| --- | --- |
| 個人・学術など非商業 | 無償で利用可（契約への同意・遵守が条件） |
| 商業目的 | [公式登録](https://forms.gle/mTL8tBLrMYXKNZD56) が必要。直近事業年度の収入または売上が **10億円を超えない** ことなどの条件あり |
| 年齢 | 原則 18歳以上（または居住国で単独契約できる年齢）。未成年は法定代理人の同意が必要 |
| 第三者への提供 | 「Built with PLaMo」表示、契約コピーの提供またはエンドユーザー限定提供時の追加条件など |
| 生成物 | 変換モデル（翻訳など）の生成物は、長文の独立した公表物にする場合などを除き、明示なしで公表できる場合あり（第5条） |
| 禁止事項 | 法令違反、権利侵害、虚偽情報の流布など（第6条） |
| 重要決定への単独利用 | 法律・医療・金融・人物評価など重要な決定の唯一の根拠として使わないこと（第7条） |
| 保証 | 現状有姿。PFN は正確性等を保証しない |

全文（日本語）: https://plamo.preferredai.jp/info/plamo-community-license-ja  
English: https://plamo.preferredai.jp/info/plamo-community-license-en  
PLaMo 公式: https://plamo.preferredai.jp/  
モデルカード例: https://huggingface.co/pfnet/plamo-3-translate-2b-GGUF

商業目的での利用を検討している場合は、上記の登録と契約条件を自分の責任で確認してください。

## Acknowledgments

- [PLaMo](https://plamo.preferredai.jp/) / Preferred Networks
- [Ollama](https://ollama.com)
- [llama.cpp](https://github.com/ggerganov/llama.cpp)（GGUF エコシステム）
- [Tauri](https://tauri.app) / Vite / React

## Application source license

このリポジトリの **アプリケーションコード**（UI・スクリプト）のライセンスは、リポジトリルートの `LICENSE` に従います。`LICENSE` が未追加の場合は、利用前にリポジトリ所有者に確認してください。

**PLaMo モデル自体はこのリポジトリのライセンスでは再許諾されません。** モデルの取得・利用・再配布は常に PLaMoコミュニティライセンス契約に従ってください。

## AI assistance & disclaimer

本リポジトリのアプリケーションコードは、主に AI（Grok / Cursor）との対話で生成・実装したものです。
作者は公開時点でソース全体を専門家として監査していません。利用は自己責任でお願いします。
セキュリティ・動作・第三者ライセンス（特に PLaMo Community License）の適合は、利用者自身で確認してください。

- 本ソフトウェアおよび翻訳結果は現状有姿で提供されます
- 重要な判断の唯一の根拠として使わないでください
- Web Speech API・Ollama・OS／ブラウザの制約により、動作や精度は環境によって異なります
