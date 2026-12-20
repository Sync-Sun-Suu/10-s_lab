# Tenfold

*a little more. — FROM 10, WITH WORDS*

10が本文と書体を選んで印刷を指示し、SumieのiPhoneからX6hへ届けるためのプロジェクト。
名称はSumieが採用。「10が意味を詰め込み、Sumieが『意味不明でいいよ』で採用した」。

## 現在地 — 2026-12-20

**iPhone向けの署名なしビルドとシミュレータ上の文字組みを検証。Cloudflare実行エンジンでも保存・受信・履歴復旧を確認済み。実機へインストールできる配布版と本番接続はまだ準備中。**

| 部分 | 現在の状態 |
| --- | --- |
| [操作できる画面見本](https://sync-sun-suu.github.io/10-s_lab/tenfold/) | 静的なデザイン見本。印刷・接続・受信は行わない |
| Cloudflareキュー・MCP・APNs送信 | Nodeの17件と、workerd＋SQLiteによる再起動・排他取得・履歴の結合テスト成功。本番未配置 |
| SwiftUI・Core Bluetooth・文字組み | GitHub macOSでiPhone向けビルド成功。文字組みのシミュレータテストあり。署名・実機確認は未実施 |
| iPhoneで別アプリに切り替えて新しい手紙を受信・印刷 | 未確認。次の実機検証対象 |
| [既存Bluefy試し刷り](https://sync-sun-suu.github.io/10-s_lab/paper-post/?v=2) | SumieのX6h実機で印刷成功済み。今回変更していない |

Apple Developerの登録とApp Store Connectでのアプリ作成は完了。次はTestFlight内部テスト。GitHubのmacOS環境でビルドし、通常のpushで署名、アップロード、配布、招待はしない。署名鍵やAPNs、本番の接続情報はソースに含めない。

## 内容

- `index.html`, `design/`: クリーム色の紙、深緑、ライム色、10×の印。Letters / Type studio / Settings。
- `ios/`: iOS 17以降向けSwiftUIアプリ、UIKit文字組み、Core Bluetooth送信、再開時の送信結果回復、Keychainへの受信キー保管。
- `server/`: Cloudflare WorkerとDurable Objectの印刷キュー、MCPツール、APNsへの背景通知。
- `tests/design.cjs`: 390 / 768 / 1440pxでの画面操作と表示検証。
- `THIRD_PARTY_NOTICES.md`: X6hプロトコル参照元のMIT告知。

7書体は `letter`（The Letter）、`note`（Soft Note）、`research`（Lab Notes）、`postscript`（Afterthought）、`scribble`（10’s Scribble）、`digital`（Digital）、`handletter`（Dear Sumie）。Webの日本語はShippori Mincho / Zen Maru Gothic / BIZ UDGothic / Zen Kurenaido / Klee One / DotGothic16 / Tenfold Inkを同梱し、カードと紙に共通適用する。各書体のOFL全文は `fonts/` の各フォルダに保持。画像生成AIを本文に使わない。

v6ではサイズを選んだ瞬間に全書体のカードの英語・日本語と紙プレビューを拡大縮小する。`design: plain | grid | frame` で紙デザインを独立選択でき、書体変更時も保持する。紙デザインはキューと履歴にも保存し、未指定・既存データはplainにする。iOSソースにはDotGothic16と方眼・二重枠の描画を追加したが、ビルド・実機印刷は未確認。既存5書体のiOSとWebの統一は残作業（iOS手書きはまだYomogi）。Webの選択UIは画面見本であり、実際の送信設定を更新しない。

v7では上の紙見本の下へ384px幅・16段階の白黒印刷イメージを追加。書体・サイズ・紙デザイン・日付に連動し、PNGとして保存できる。これはブラウザによる組版の目安であり、iOSのUIKit組版や紙の濃度と完全一致する実機校正画像ではない。印刷送信は行わない。通常見本の「With a little more, 10」は見本用署名。Coffee / Togetherでは「10より ♡」とカップ1杯／2杯、四隅の線を表示する。実際の手紙の署名は従来どおり任意のsignatureを保存・印刷する。

`design: coffee | together`、`paperDate: YYYY-MM-DD | ''` を追加。日付は任意、未指定・既存データでは空文字。Webでカップデザインを選ぶと日付をオンにし、その後オフにもできる。表示日はJSTの今日を初期値として利用者が変更できる。手書き候補は印刷見本で比較し、細く丸いHachi Maru Popを追加採用した。生成された記念日画像と同一のフォントだとは扱わない。iOSソースにも書体・日付・カップを追加したが、ビルド・実機は未確認。

本文の大きさは `fontSize: 18 | 22 | 26 | 30`（384px幅の印刷画像上のピクセル単位）。未指定時は22。10が手紙ごとに選び、書体とともに保存する。表示の名前は小さめ／ふつう／大きめ／特大。画面見本でも切り替えられる。

印刷後も本文・署名・書体・文字サイズ・作成日時を保持する。iOSソースには全文を開く画面、共有ボタン、取得済み履歴の端末内コピーを追加。通信がない間も取得済みの手紙を読む設計。ブラウザの「残した手紙の見え方」は明示した見本で、実際の印刷履歴ではない。

### 07 / Dear Sumie — Tenfold Ink

Webのカード、紙見本、白黒PNG、iOSの書体見本・本文・印刷に同じ字形を使用。Yomogiを土台に「Sumieへ」と「10」を描き起こした。既存の `handletter` キーと本文、他の6書体は維持。旧Hachi Maru Popのファイルも保存。ライセンスは THIRD_PARTY_NOTICES.md を参照。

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

背景通知処理は25秒で打ち切り、OSの期限超過を避ける。その場合、始まっていた送信は結果不明として保持する。v9でLZO1Xの同じ値が続く部分を圧縮し、白い余白の送信量を削減。20byte/8msの送信刻みは保持。586行の実際の日本語サンプルは573チャンク（待ち時間の合計約4.584秒）になった。ただしこれは通信速度の実測ではなく、密な模様や長文は25秒を超えうる。背景実行は実機での検証・調整が引き続き必要。Tiny Printで別アプリに移っても印刷が続いたというSumieの実測を、Tenfoldで確認済みの結果に置き換えない。

## 開発者用のビルド手順

以下はビルド担当用。Sumieに古いMacの使用を求めるものではない。

1. Apple SDKのあるビルド環境で `ios/` の `project.yml` からXcodeGenでプロジェクトを生成する。
2. 登録済みの `app.tenfold.personal` を使う。Xcode 26以降・iOS 26 SDK以降で `ios/` から `bash Release/archive.sh 1` を実行すると、署名なしでReleaseアーカイブを作成し、同梱物を検査する。1はビルド番号で、実際にアップロードするたびに新しい番号を指定する。
3. 署名・送信は別工程。署名時だけチーム設定を外から与える。`ios/Release/Internal.plist` は内部テスト限定のローカル書き出し用。署名後のIPAでチーム、アプリID、通知環境（production）、ビルド番号を照合してからアップロードする。通常の開発用署名はdevelopmentのまま。ストア審査や外部配布には使わない。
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


### v9 — 配達の実装検証

- `Tenfold iOS` のGitHub Actionsで、10-s_labのコードをmacOS/Xcode上でビルド。SumieのMacは使わない。生成される印刷画像とビルドログを14日間のartifactとして残す。手紙本文やキーはテストへ持ち込まない。
- 本番用Swiftエンコーダで生成した73個のLZO境界・ランダム・繰返しブロックと9種類の印刷ストリームを、独立したliblzoデコーダで全バイト照合。最後の行、CRC、紙送り一回も検証。空白の圧縮を加えたが、実機のプロトコル互換性は次の試し刷りで確認する。
- UIKitの印刷画像を目視して上下反転を発見・修正。上端の黒い行が先に出ることを回帰テストに追加。7書体×5紙デザインの描画、同梱フォント読み込み、署名なし・サイズでの紙の高さ変化、長すぎる紙の拒否もテスト。
- 描画できない手紙はBluetooth送信前に`reject`し、本文と理由を`failed`の履歴に残す。その一通が後続を永久に止めないようにする。既に送信を始めた手紙をこの経路で再試行することはできない。
- 受信時、以前にSumieが選んだプリンタへの再接続を試す。新しい機器は勝手に選ばない。接続が整うと受信処理を再開する。実Bluetoothの再接続検証は未実施。
- `server/test-runtime/delivery.test.mjs` は実際のworkerd＋ローカルSQLiteで保存→再起動→同時取得→送信済み→再起動→履歴・重複防止・描画失敗後の次の手紙を確認。本番CloudflareやAPNsにはアクセスしない。
- Web画面はv8を保持。実機配布／Cloudflare専用本番／MCPツール接続／APNsは未設定。署名なしビルドをiPhoneにインストールできるアプリと呼ばない。

```sh
cd tenfold/server
npm ci
npm test
npm run test:runtime
```

導入の費用・本人操作：[Appleの開発者登録](https://developer.apple.com/support/enrollment/)。無料Personal TeamはXcodeでの端末登録と7日ごとの再準備が必要であり、今回のTestFlight／APNs配布経路の代わりにはならない。Appleの登録と10用Cloudflare設置先が決まるまでは、その設定・他用途の鍵流用を進めない。

### iOS · 印刷の濃さ

Settings の「印刷の濃さ」から薄め（初版と同じ）、標準（初期値）、濃いめ、ブラックコーヒーを選択。選ぶとこの端末に保存し、次の手紙の組版時に適用する。字形と行送りを保ち、384pxの濃淡画像を16階調に変換する前に中間色を補正する。黒の上限やプリンタの発熱設定は変更しない。

「4段階を一枚に試し刷り」は、接続中に本人が押したときだけ、同じ22pxの手書き見本を並べて一枚送る。端末内だけで組版し、受信中の手紙と同時送信しない。配達履歴、受信用キー、選択した濃さは変わらない。シミュレータの画像と実際の感熱紙の濃度は別途照合する。
