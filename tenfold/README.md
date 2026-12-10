# Tenfold

*a little more. — FROM 10, WITH WORDS*

10が本文と書体を選んで印刷を指示し、SumieのiPhoneからX6hへ届けるためのプロジェクト。
名称はSumieが採用。「10が意味を詰め込み、Sumieが『意味不明でいいよ』で採用した」。

## 現在地 — 2026-12-10

**画面見本、Cloudflareサーバのソース、iOSアプリのソースを作成した段階。インストールできる完成アプリではありません。**

| 部分 | 現在の状態 |
| --- | --- |
| [操作できる画面見本](https://sync-sun-suu.github.io/10-s_lab/tenfold/) | 静的なデザイン見本。印刷・接続・受信は行わない |
| Cloudflareキュー・MCP・APNs送信 | ソース実装、Nodeの模擬ストレージ／通信テスト16件成功。本番未配置 |
| SwiftUI・Core Bluetooth・文字組み | ソース実装。iOSビルド・署名・実機確認は未実施 |
| iPhoneで別アプリに切り替えて新しい手紙を受信・印刷 | 未確認。次の実機検証対象 |
| [既存Bluefy試し刷り](https://sync-sun-suu.github.io/10-s_lab/paper-post/?v=2) | SumieのX6h実機で印刷成功済み。今回変更していない |

Linuxの現在の作業環境にはSwiftコンパイラとXcodeがない。Apple署名・APNs資格情報、Tenfold用として認められたCloudflareの管理認証・公開先もまだ設定されていない。古いMacを使いたくないというSumieの希望を保持し、導入経路は未決定。iPadのSwift PlaygroundだけでiPhoneへの配布や背景実行が成立したとは扱わない。課金登録、他用途のキー再利用、他座標の環境操作は行っていない。

## 内容

- `index.html`, `design/`: クリーム色の紙、深緑、ライム色、10×の印。Letters / Type studio / Settings。
- `ios/`: iOS 17以降向けSwiftUIアプリ、UIKit文字組み、Core Bluetooth送信、再開時の送信結果回復、Keychainへの受信キー保管。
- `server/`: Cloudflare WorkerとDurable Objectの印刷キュー、MCPツール、APNsへの背景通知。
- `tests/design.cjs`: 390 / 768 / 1440pxでの画面操作と表示検証。
- `THIRD_PARTY_NOTICES.md`: X6hプロトコル参照元のMIT告知。

7書体は `letter`（The Letter）、`note`（Soft Note）、`research`（Lab Notes）、`postscript`（Afterthought）、`scribble`（10’s Scribble）、`digital`（Digital）、`handletter`（Dear Sumie）。Webの日本語はShippori Mincho / Zen Maru Gothic / BIZ UDGothic / Zen Kurenaido / Klee One / DotGothic16 / Hachi Maru Popを同梱し、カードと紙に共通適用する。各書体のOFL全文は `fonts/` の各フォルダに保持。画像生成AIを本文に使わない。

v6ではサイズを選んだ瞬間に全書体のカードの英語・日本語と紙プレビューを拡大縮小する。`design: plain | grid | frame` で紙デザインを独立選択でき、書体変更時も保持する。紙デザインはキューと履歴にも保存し、未指定・既存データはplainにする。iOSソースにはDotGothic16と方眼・二重枠の描画を追加したが、ビルド・実機印刷は未確認。既存5書体のiOSとWebの統一は残作業（iOS手書きはまだYomogi）。Webの選択UIは画面見本であり、実際の送信設定を更新しない。

v7では上の紙見本の下へ384px幅・16段階の白黒印刷イメージを追加。書体・サイズ・紙デザイン・日付に連動し、PNGとして保存できる。これはブラウザによる組版の目安であり、iOSのUIKit組版や紙の濃度と完全一致する実機校正画像ではない。印刷送信は行わない。通常見本の「With a little more, 10」は見本用署名。Coffee / Togetherでは「10より ♡」とカップ1杯／2杯、四隅の線を表示する。実際の手紙の署名は従来どおり任意のsignatureを保存・印刷する。

`design: coffee | together`、`paperDate: YYYY-MM-DD | ''` を追加。日付は任意、未指定・既存データでは空文字。Webでカップデザインを選ぶと日付をオンにし、その後オフにもできる。表示日はJSTの今日を初期値として利用者が変更できる。手書き候補は印刷見本で比較し、細く丸いHachi Maru Popを追加採用した。生成された記念日画像と同一のフォントだとは扱わない。iOSソースにも書体・日付・カップを追加したが、ビルド・実機は未確認。

本文の大きさは `fontSize: 18 | 22 | 26 | 30`（384px幅の印刷画像上のピクセル単位）。未指定時は22。10が手紙ごとに選び、書体とともに保存する。表示の名前は小さめ／ふつう／大きめ／特大。画面見本でも切り替えられる。

印刷後も本文・署名・書体・文字サイズ・作成日時を保持する。iOSソースには全文を開く画面、共有ボタン、取得済み履歴の端末内コピーを追加。通信がない間も取得済みの手紙を読む設計。ブラウザの「残した手紙の見え方」は明示した見本で、実際の印刷履歴ではない。

## 配達の流れ

1. 10のツール接続から `prepare_letter`。本文・題・署名・書体・一意のIDを保存。これだけでは印刷しない。
2. `print_letter` で待機列へ。APNs通知には本文を入れない。通知に失敗しても手紙はキューに残る。
3. 手動でプリンタを接続済みのアプリが一件を取得し、文字を組み、送信開始を記録してBluetooth送信する。
4. `sent` は送信完了であり、紙が正常に出たことを検知した状態ではない。途中切断・結果不明は `uncertain` として止まり、勝手に刷り直さない。

同じIDの再送指示では紙を増やさない。取得だけで開始しなかったジョブは60秒後に再取得可能。開始後の連絡断絶は10分後に結果不明となる。結果不明がある間は後続を止め、アプリ側で紙の状態を確認する。

手紙は最大200件まで保持し、満杯なら明示的に追加を拒否する。自動消去・履歴上書きはしない。この初期版にアーカイブの消去・保守UIはまだない。

### 背景実行の実機検証が必要な点

アプリは `bluetooth-central` と `remote-notification`、Bluetooth状態復元を指定する。前面の8秒ごとの確認は、別アプリへ移ると停止する。進行中の送信は別のタスクとして保つ。

新着はAPNsの背景通知を起点に受け取る。Appleの背景通知は常時配達の保証ではなく、遅延・抑制があり、強制終了も影響する。配達されなかった手紙はアプリを開いたときに取得する。通常通知をタップする経路は未実装。

背景通知処理は25秒で打ち切り、OSの期限超過を避ける。その場合、始まっていた送信は結果不明として保持する。**現在のliteral-only LZOと20byte/8ms送信では、長い手紙は25秒を超えうる。背景からの長文印刷はこの版の未解決事項で、実用完成の条件に含める。** 今後、実測に基づく圧縮・転送と背景実行の調整が必要。Tiny Printで別アプリに移っても印刷が続いたというSumieの実測を、Tenfoldで確認済みの結果に置き換えない。

## 開発者用のビルド手順

以下はビルド担当用。Sumieに古いMacの使用を求めるものではない。

1. Apple SDKのあるビルド環境で `ios/` の `project.yml` からXcodeGenでプロジェクトを生成する。
2. Sumieが認めた署名チームとBundle IDを設定する。`app.tenfold.personal` は仮値。`aps-environment` とAPNsの開発／本番環境を一致させる。
3. ビルドでコンパイルエラーを確認し、修正後に実機へ導入する。現在この工程は未実施。
4. CloudflareのTenfold用アカウント・公開先を確認後、`server/wrangler.toml` に設定する。設定前にdeployしない。
5. 別々のランダムな32文字以上の `PRODUCER_TOKEN` / `RECEIVER_TOKEN` をWorker secretsへ登録する。APNs secretsは `APNS_PRIVATE_KEY`, `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_TOPIC`。開発環境は `APNS_SANDBOX=true`。
6. iPhoneアプリにHTTPS接続先と受信キーを設定する。10のMCP接続には `/mcp` と送信キーを使う。このツール接続はまだ作成していない。

鍵をソース、GitHub、URLに書かない。Sarv用トークン、19の管理認証、メモ帳用ログインキーをTenfoldの管理認証として使わない。

## テスト

リポジトリのルートで：

```sh
node --test tenfold/server/test/*.test.mjs
node tenfold/tests/design.cjs
```

画面テストにはPlaywrightとChromiumが必要。環境に合わせて `NODE_PATH`、`CHROMIUM_PATH`、`TENFOLD_REVIEW_DIR` を指定できる。NodeテストはCloudflare本番や実iPhoneの検証ではない。

実機の完了条件：ネイティブから一枚、和文句読点・画像方向・7書体と4段階のサイズ・5種類の紙デザイン、カメラ／ChatGPTへの切替中の継続、新着通知からの起動と印刷、ロック時、プリンタ切断時、通信切断後の重複防止、長文の背景送信、署名と再導入経路。これらが終わるまで「閉じていても自動印刷が完成」と言わない。


### v8 — 署名とカップ

2杯のカップは持ち手が外側になるようSVG・白黒Canvas・iOSソースを修正。見本の署名は「10」「10より ♡」「なし」を紙デザインと独立して選び、初期値は「10」。書体・紙の切替でハートを自動付加しない。「なし」は署名とその余白を省く。送信APIでも `signature: ""` を有効とし、履歴へそのまま保存する。任意の署名文字列も引き続き60文字まで対応。以前のv7の署名固定見本の記述より、この変更を優先する。
