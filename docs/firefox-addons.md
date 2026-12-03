# Firefox Add-ons 提出メモ

INIAD Plus を Firefox Add-ons に提出するときに、そのまま転記しやすい情報をまとめたメモです。

## 基本情報

- 拡張機能名: `INIAD Plus - MOOCs PDF Helper`
- 短縮名: `INIAD Plus`
- 推奨カテゴリ: `教育` または `仕事効率化`
- 対応 Firefox: `140.0` 以降
- サポート URL: `https://github.com/Kensuke-sam/iniad_plus`
- プライバシーポリシー/説明: [`docs/privacy.md`](privacy.md)

## ストアの短い説明文

`INIAD Plus は、INIAD MOOCs の講義スライドの学習用 PDF 作成、課題・出席確認、Drive 資料検索を補助する非公式 Firefox 拡張です。`

## 詳細説明文

```text
INIAD Plus は、INIAD MOOCs の講義ページで利用者が正当に閲覧できる Google スライド資料を、学習用 PDF として保存しやすくするための非公式 Firefox 拡張です。講義ページに PDF 作成ボタンを追加し、Firefox の印刷ダイアログから資料をローカルに保存できます。

主な機能:
- INIAD MOOCs の認可済み講義スライドを学習用 PDF として保存
- 講義内に複数資料がある場合の PDF 作成ページ生成
- 講義内の全ページの資料をページ順に 1 つの PDF にまとめる講義まとめ（ボタンを押したときだけ、同じ講義内のページを moocs.iniad.org から取得して埋め込み資料を探します）
- 科目の全講義を講義ごとの PDF にする科目まとめ（科目のトップページでボタンを押したときだけ、同じ科目内の講義のページを moocs.iniad.org から取得して埋め込み資料を探します。1 つのタブで講義を順番に処理します）
- 講義ページのタブを「出席 / 未提出 / 提出済み」に自動分類して強調表示する課題・出席まとめ
- コース一覧で「未提出を確認する」を押すと、自分の科目の受付中の課題から回答が保存されていないページを一覧する未提出まとめ（ボタンを押したときだけ、自分の科目の講義のページを moocs.iniad.org から取得します。科目のトップページでは、その科目だけを確認できます）
- コース一覧から Google Drive の検索ページを開く「ドライブで探す」ボタン
- メモ、大学ポータル (ACE) からの時間割 JSON 生成と MOOCs への取り込み、表示補助などの学習補助機能
- 設定やメモはブラウザ内の localStorage に保存（課題・出席まとめの分類結果ラベルは sessionStorage に一時保存。未提出まとめのページ構成と受付終了の課題欄の URL は localStorage に 1 週間保存。PDF 作成ジョブの進行状態（対象スライドの URL とタブ ID）は拡張機能内ストレージに最長 2 時間だけ一時保存）
- 作者のサーバーや外部サービスへのデータ送信なし

この拡張機能は、東洋大学および情報連携学部による公認・提供ではありません。主要な動作対象は moocs.iniad.org、docs.google.com/presentation/d/e/*、および時間割 JSON 生成のための www.ace.toyo.ac.jp/ct/home です。
```

## ローカル Chrome 版との差分

Chrome Web Store 提出版も権限なし・印刷ダイアログ保存の最小構成です。ここでの差分は、リポジトリのローカル Chrome フル機能版（optional で自動ダウンロードあり）との比較です。

- Firefox 版は自動 PDF ダウンロードではなく印刷ダイアログから保存します
- Firefox 用パッケージは拡張機能の `permissions` を要求しません（`debugger` / `downloads` / `storage` を含めません）
- Firefox 用 manifest では、AMO のデータ収集申告として `browser_specific_settings.gecko.data_collection_permissions.required: ["none"]` を指定し、この manifest 項目を利用できる Firefox `140.0` 以降を対象にします
- Firefox 用パッケージは `scripts/package-firefox.sh` で作成します

## 今回の更新内容（v1.5.0）

`講義内の全ページのスライドを 1 つの PDF にまとめる「講義まとめ」と、科目のトップページから全講義を講義ごとの PDF にする「科目まとめ」を追加しました。どちらもボタンを押したときだけ moocs.iniad.org の同じ講義・科目のページを取得し、埋め込まれた Google スライドの URL だけをブラウザ内で取り出します。ページ内容は保存も送信もしません。引き続き印刷ダイアログから保存する権限なしの構成です。`
