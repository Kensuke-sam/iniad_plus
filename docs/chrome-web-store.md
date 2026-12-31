# Chrome Web Store 提出メモ

INIAD Plus を Chrome Web Store に再提出するときに、そのまま転記しやすい情報です。Chrome Web Store 向け ZIP は、審査で見える機能を「印刷用 PDF 作成補助」「課題・出席まとめ」「Drive 資料検索」の 3 つに絞った、権限なし・background なしの構成です。

## 基本情報

- 拡張機能名: `INIAD Plus - MOOCs PDF Helper`
- 短縮名: `INIAD Plus`
- 推奨カテゴリ: `教育`
- サポート URL: `https://github.com/Kensuke-sam/iniad_plus`
- プライバシーポリシー/説明: [`docs/privacy.md`](privacy.md)

Chrome Web Store で公開 URL が必要な場合は、`docs/privacy.md` の内容を GitHub 上の公開ページに置いて、その URL を設定してください。

2026-12-31 時点で、公開ページのプライバシー ポリシーは Gist（`https://gist.github.com/Kensuke-sam/2b04f1c389ffe62174608904e6ac4da3`）を指しています。`docs/privacy.md` を直したら、Gist も同じ内容に直してください。

## ストアの短い説明文

`INIAD MOOCs の講義スライドの学習用 PDF 作成、課題・出席ページ確認、Drive 資料検索を補助する非公式 Chrome 拡張です。`

## 詳細説明文

```text
INIAD Plus - MOOCs PDF Helper は、INIAD MOOCs の講義ページでの学習を補助する非公式 Chrome 拡張です。主な機能は次の 3 つです。

1. 学習用 PDF 作成補助: 講義ページに PDF 作成ボタンを追加し、利用者が正当に閲覧できる埋め込み Google Slides を Chrome の印刷機能で PDF 化しやすい印刷用ページに整えます。「この講義のスライドをまとめて1つのPDFにする」を押すと、同じ講義内のページ（moocs.iniad.org の同一オリジン）を利用者のログイン状態で取得して埋め込み資料を探し、講義内の資料をページ順に 1 つの印刷用ページへまとめます。科目のトップページで「この科目の全講義のスライドを講義ごとにPDFにする」を押すと、同じ科目内の講義のページを同じ方法で取得し、1 つのタブで講義ごとに順番に印刷用ページを作ります。PDF の保存は、利用者自身が Chrome の印刷ダイアログから行います。

2. 課題・出席まとめ: 講義ページのタブ（ページ一覧）を「出席 / 未提出 / 提出済み」に自動分類して色分けし、講義内の課題・出席ページを一覧できるまとめを表示します。分類のために、同じ講義内のページ（moocs.iniad.org の同一オリジン）を利用者のログイン状態で取得または非表示フレームで読み込み、ブラウザ内でのみ解析します。課題ページでは、回答が保存されているかを確かめるために、同じ moocs.iniad.org から回答の受付状況と保存済みの回答も読み取ります。取得した内容は表示補助にのみ使用し、外部送信しません。ページ内容や回答の内容は保存せず、再表示を速くするために分類結果ラベル（出席 / 未提出 / 提出済み）のみをブラウザの sessionStorage に一時保存します（タブを閉じると消え、自動失効します）。コース一覧（moocs.iniad.org/courses）では、「未提出を確認する」を押したときだけ、自分の科目の講義のページを同じ方法で取得し、受付中の課題のうち回答が保存されていないページを科目ごとに一覧します。科目のトップページでも、同じボタンでその科目だけを確認できます。2 回目からの確認を速くするために、講義ごとのページ構成（各ページと課題欄の URL）と、受付が終了した課題欄の URL を、ブラウザの localStorage に 1 日保存します。講義名、ページ内容、回答の内容、未提出の一覧は保存しません。

3. Drive 資料検索: コース一覧に「ドライブで探す」ボタンを追加します。利用者がクリックしたときだけ、コース年度とコース名を含む Google Drive の検索 URL を新しいタブで開きます。拡張機能は Google Drive の内容を読み取らず、検索結果も保存・送信しません。

この拡張機能はログイン制限、アクセス制限、ダウンロード制限を回避しません。対象は、利用者が INIAD MOOCs 上で正当に閲覧できる講義資料だけです。作成した PDF は利用者のローカル環境に保存されます。開発者のサーバー、広告、解析、トラッキング、外部データ販売はありません。

この拡張機能は、東洋大学および情報連携学部による公認・提供ではありません。利用者は所属機関の規則、講義資料の利用条件、著作権法の範囲内で利用する必要があります。
```

## 単一目的の説明

`INIAD MOOCs の講義ページでの学習補助（認可済み講義スライドの学習用 PDF 化、課題・出席ページの確認補助、Drive 資料検索補助）。`

## Chrome Web Store 向け ZIP の構成

`./scripts/package-webstore.sh` で作成する Chrome Web Store 向け ZIP は、次のファイルだけを含めます。

- `manifest.json`
- `js/download-button.js`
- `js/download.js`
- `js/moocs_assignment_tabs.js`
- `js/moocs_course_assignments.js`
- `js/drive_buttons.js`
- `css/download-button.css`
- `css/moocs_assignment_tabs.css`
- `lib/jquery-3.7.1.min.js`
- `img/iniadpp16.png`, `img/iniadpp48.png`, `img/iniadpp128.png`
- `LICENSE`, `THIRD_PARTY_NOTICES.md`

README や開発用の他機能はリポジトリには残しますが、Web Store 提出 ZIP には入れません。これにより、ストア掲載の説明と実際に提出される機能を一致させます。

## 権限とアクセス先の説明

### Required permissions

なし。

### Optional permissions

なし。

Chrome Web Store 向け ZIP には `debugger`、`downloads`、`storage`、background service worker を含めません。拡張機能はページ内ボタンから印刷用ページを開き、保存は Chrome の印刷ダイアログに委ねます。

### `content_scripts.matches`

- `https://moocs.iniad.org/*`
  INIAD MOOCs の講義ページ、科目のトップページ、コース一覧に PDF 作成ボタン、課題・出席まとめ（コース一覧と科目のトップページの未提出まとめを含む）、Drive 資料検索ボタンを追加するため
- `https://docs.google.com/presentation/d/e/*`
  INIAD MOOCs 上で埋め込み配信されている Google Slides の published/embedded viewer を印刷用 DOM に変換し、PDF 作成を補助するため。通常の編集用 Slides URL には注入しません

## ユーザーデータに関する説明

- ユーザーデータは開発者の外部サーバーへ送信しません
- 分析、広告、トラッキングは行いません
- 拡張機能は提出版では `chrome.storage.local` を使いません
- Google Slides の表示内容は PDF 作成時にブラウザ内でのみ処理します
- 講義まとめ PDF は、利用者がボタンを押したときだけ同じ講義内のページ（moocs.iniad.org の同一オリジン）を利用者のログイン状態で取得し、埋め込まれた Google Slides の URL だけを取り出します。資料の一覧と講義名は印刷用タブの URL のハッシュ（# 以降）で渡し、ページの読み込みリクエストには含めません。ページ内容は保存せず、外部送信しません
- 科目まとめ PDF は、利用者がボタンを押したときだけ同じ科目内の講義のページ（moocs.iniad.org の同一オリジン）を利用者のログイン状態で取得し、埋め込まれた Google Slides の URL だけを取り出します。資料の一覧と講義名は講義まとめと同じくハッシュで渡します。ページ内容は保存せず、外部送信しません
- 課題・出席まとめは、タブ分類のために同じ講義内のページ（moocs.iniad.org の同一オリジン）を利用者のログイン状態で取得または非表示フレームで読み込み、ブラウザ内でのみ解析します。課題ページでは、回答が保存されているかを確かめるために、同じ moocs.iniad.org から回答の受付状況と保存済みの回答も読み取ります。取得内容は表示補助にのみ使用し、外部送信しません。ページ内容や回答の内容は保存せず、分類結果ラベルのみを sessionStorage に一時保存します（タブを閉じると消えます）
- 自分の科目の未提出まとめは、利用者がコース一覧で「未提出を確認する」を押したときだけ、自分の科目（「Other Courses」より上に並ぶ科目）の講義のページを moocs.iniad.org（同一オリジン）から利用者のログイン状態で取得し、ブラウザ内でのみ解析します。科目のトップページで押したときは、その科目の講義のページだけを取得します。課題欄ごとに回答の受付状況を読み取り、受付中の課題欄では保存済みの回答も読み取ります。取得内容は未提出の一覧の表示にのみ使用し、外部送信しません。2 回目からの確認を速くするために、講義ごとのページ構成（各ページの URL とページ番号、課題欄の回答の取得先 URL と言語設定）と、受付が終了した課題欄の回答の取得先 URL を、保存日時とともに moocs.iniad.org の localStorage に 1 日保存します。講義名、ページ内容、回答の内容、未提出の一覧は保存しません
- Drive 資料検索は、利用者が「ドライブで探す」ボタンをクリックしたときだけ Google Drive の検索ページを開きます。検索 URL にはコース年度とコース名が含まれます。拡張機能は Google Drive の内容や検索結果を読み取らず、保存・送信もしません
- 作成された PDF は利用者のローカル環境に保存され、開発者は取得しません
- Chrome Web Store User Data Policy の Limited Use requirements に従い、取得したページ内容と回答の保存状況は学習用 PDF 作成補助、課題・出席まとめの表示、Drive 資料検索ボタンの作成にのみ使用します

## 審査担当者向けの動作確認手順

```text
This extension does not bypass login, paywalls, access controls, or download restrictions. It has three features: (1) it helps users create a study PDF from Google Slides content that they are already authorized to view in INIAD MOOCs, (2) it shows an assignment/attendance summary for the lecture pages the user is viewing and, on the course list, a user-started check that lists unsubmitted assignments across the user's own courses (on a course top page, the same check for that course only), and (3) it adds a user-clicked Google Drive search shortcut on the course list.

Primary flow (study PDF):
1. Install the extension.
2. Log in to an INIAD MOOCs account that is authorized to view a lecture containing an embedded Google Slides presentation.
3. Open the lecture page on https://moocs.iniad.org/.
4. Click the button labeled "スライドを学習用PDFにする", "このページのスライドを一括で学習用PDFにする", or "この講義のスライドをまとめて1つのPDFにする". The lecture button is shown on the first page of the lecture. On the course top page, the button "この科目の全講義のスライドを講義ごとにPDFにする" is also available.
5. The page buttons open a print-ready page for each selected Slides file. The lecture button combines the Slides files embedded in the numbered pages of the lecture into one print-ready page in a single tab. The course button processes the lectures of the course one by one in a single tab: after the user closes the print dialog for one lecture, the tab moves on to the next lecture. Use Chrome's print dialog to save the page as a PDF.

Note: When a page contains multiple Slides files and you use the page bulk button ("このページのスライドを一括で学習用PDFにする"), allow pop-ups for moocs.iniad.org so that a print-ready tab can open for each file. The per-material buttons ("資料Nを学習用PDFにする"), the lecture button, and the course button open one tab per click and do not need this.

For the lecture button, the extension fetches the other numbered pages of the same lecture from moocs.iniad.org (same origin, using the user's existing session) only after the user clicks it, and extracts only the embedded Google Slides URLs inside the browser. The list of Slides URLs and the lecture title are passed to the print-ready tab in the URL fragment (after "#"), which is not included in the page request. Page content is not stored or transmitted.

For the course button, the extension fetches the lecture pages of the same course from moocs.iniad.org (same origin, using the user's existing session) only after the user clicks it, and extracts only the embedded Google Slides URLs inside the browser, in the same way as the lecture button. The Slides URLs and lecture titles are passed in the URL fragment in the same way. Page content is not stored or transmitted.

Assignment/attendance summary flow:
1. Log in to INIAD MOOCs and open a lecture page that has numbered lesson tabs (pagination).
2. The extension adds an "課題・出席まとめ" panel near the top of the lecture content and color-codes the lesson tabs as attendance / not submitted / submitted.
3. For this classification, the extension fetches or loads other pages of the same lecture from moocs.iniad.org (same origin, using the user's existing session), parses them inside the browser only, and does not store or transmit the page content anywhere. For lesson pages with answer forms, it also reads the user's own answer status from the same origin (whether the assignment is open and whether answers are saved) to decide between not submitted and submitted; answer contents are compared in memory only and are never stored or transmitted. Only the derived per-page status labels (attendance / not submitted / submitted) are cached temporarily in the site's sessionStorage to speed up redisplay; they expire automatically, are cleared when the tab closes, and never leave the browser.

Unsubmitted assignments across own courses (course list):
1. Log in to INIAD MOOCs and open the course list at https://moocs.iniad.org/courses.
2. A panel "自分の科目の未提出まとめ" appears near the top. Click "未提出を確認する".
3. Only after this click, the extension fetches the lecture pages of the user's own courses (the courses listed above "Other Courses") from moocs.iniad.org (same origin, using the user's existing session) and parses them inside the browser only. For each answer form it reads whether the assignment is open, and for open assignments it reads the user's saved answers from the same origin to check whether answers are saved. Pages with open assignments whose answers are not saved are listed per course. Each course is shown as one collapsed row with its count; clicking the row opens the list of pages. Answer contents are compared in memory only and are never stored or transmitted.
4. To make the next check faster, the extension stores in the site's localStorage, for one day, only the page structure of each lecture (page URLs, page numbers, the answer endpoint URLs and language settings of answer forms) and the answer endpoint URLs of assignments that are already closed, with the time they were saved. Lecture titles, page content, answer contents, and the list of unsubmitted pages are not stored. The button "保存を使わずに確認し直す" runs the check again without the stored data and replaces it. Nothing is sent outside the browser.
5. On a course top page (https://moocs.iniad.org/courses/<year>/<course>), the same panel, titled "この科目の未提出まとめ", appears below the button "この科目の全講義のスライドを講義ごとにPDFにする". Clicking "未提出を確認する" there runs the same check for that course only, again only after the click, and uses the same stored data.

Drive search shortcut flow:
1. Log in to INIAD MOOCs and open the course list at https://moocs.iniad.org/courses.
2. Each course card shows a "ドライブで探す" button.
3. Clicking the button opens a Google Drive search URL in a new tab. The extension does not read Drive contents or search results.

Fallback flow without an INIAD account:
1. Open any publicly published Google Slides URL under https://docs.google.com/presentation/d/e/.
2. Add the query parameter iniadpp_download=1 to the URL.
3. The extension converts the visible Slides viewer into a print-ready page. This fallback verifies the local print-ready conversion path without requiring an INIAD account.

The Chrome Web Store package requests no extension permissions, has no background service worker, and does not send data to the developer's server.
```

## 再提出時の appeal / reviewer note

```text
INIAD Plus - MOOCs PDF Helper has been updated for review clarity and minimum permissions.

Changes in v1.6.2:
- v1.6.2 is a bug-fix release. It adds no feature, permission, host, or data collection. The page structure and the answer URLs of closed fields kept in localStorage now expire after one day instead of one week. Assignments that were added or reopened later are no longer missed, error pages are no longer read as "no assignment", and wrong attendance / not submitted labels are fixed.
- The Chrome Web Store package now includes only the three features described in the listing: the print-ready PDF helper, the assignment/attendance summary for lecture pages, and the user-clicked Drive search shortcut.
- The package requests no extension permissions.
- debugger, downloads, storage, and the background service worker were removed from the Chrome Web Store package.
- PDF saving is performed by the user through Chrome's print dialog.
- New in v1.5.0: the lecture button combines the Slides files embedded in the numbered pages of a lecture into one print-ready page, and the course button on the course top page processes the lectures of the course one by one in a single tab. Both fetch only pages of the same lecture or course from moocs.iniad.org (same origin) with the user's existing session after the user clicks, extract only the embedded Google Slides URLs inside the browser, pass them in the URL fragment, and never store or transmit page content. PDF saving still happens through Chrome's print dialog.
- New in v1.6.0: the unsubmitted-assignment summary, part of the assignment/attendance summary. Only after the user clicks "未提出を確認する" on the course list (https://moocs.iniad.org/courses), it fetches the lecture pages of the user's own courses (the courses listed above "Other Courses") from moocs.iniad.org (same origin) with the user's existing session, reads the status of each answer field, and for fields that still accept answers reads whether an answer is saved. On a course top page, the same button checks only that course. The result is shown on the page only. To speed up later checks, the page structure and the answer URLs of closed fields are kept in the browser's localStorage for one day (one week in v1.6.0). Page content, course titles, answer contents, and the list of unsubmitted pages are never stored or transmitted.
- Pages with unpublished (hidden) answer fields are no longer shown as unchecked, and re-submission pages such as "課題1再提出" are no longer shown as not submitted.
- The assignment/attendance summary fetches or hidden-loads only pages of the same lecture from moocs.iniad.org (same origin) with the user's existing session, parses them locally in the browser, and never transmits page content. Only derived status labels are cached temporarily in the browser's sessionStorage and never leave the device.
- Submitted-state checks were made fresh per scan, and dynamically rendered upload status is inspected without requiring the user to open the lesson tab manually.
- Assignment and attendance labels now wait for the rendered lesson state to settle before showing a color, preventing transient false not-submitted, submitted, or attendance indicators.
- Submitted text answers are now detected correctly. Instead of guessing from page text, the summary reads the user's own answer status from moocs.iniad.org (same origin), so submitted assignments no longer appear as not submitted or unmarked. Answer contents are compared in memory only and are never stored or transmitted.
- The Drive search shortcut opens Google Drive only after the user clicks the button, and the extension does not read or store Drive search results.
- The listing and privacy policy now explicitly state that the extension does not bypass login restrictions, access controls, paywalls, or download restrictions. It only works with content the user is already authorized to view.
- The extension does not transmit user data to the developer, does not use ads or tracking, and uses page content only to provide the three listed features to the user.
```

## 提出前チェック

- `./scripts/package-webstore.sh` でクリーンな ZIP を作成する
- `unzip -p dist/iniad_plus-chrome-web-store-v1.6.2.zip manifest.json` で `permissions`、`optional_permissions`、`background` が存在しないことを確認する
- `unzip -l dist/iniad_plus-chrome-web-store-v1.6.2.zip` で掲載機能（PDF helper、課題・出席まとめ、Drive 資料検索）以外の JS/CSS と `js/service-worker.js` が入っていないことを確認する
- スクリーンショットは `store-assets/chrome-web-store-screenshot-640x400.png` を使う
- 小プロモーション タイルは `store-assets/chrome-web-store-small-promo-440x280.png` を使う
- マーキー画像は `store-assets/chrome-web-store-marquee-1400x560.png` を使う
- ストアアイコンは `img/iniadpp128.png` を使う
- 「データの販売」「広告」「トラッキング」はすべて `いいえ`
- 収集データは、実際の dashboard 分類に合わせて `ウェブサイトのコンテンツ` または同等項目を開示し（回答の保存状況の読み取りも含める）、用途を学習用 PDF 作成補助、課題・出席まとめの表示、Drive 資料検索ボタンの作成に限定する

## 今回の更新内容（v1.6.2）

v1.6.1 は Firefox だけの修正だったため、Chrome Web Store には出していない。

```text
未提出まとめと課題・出席まとめで、課題の見落としや誤った表示が起きる問題を修正しました。

修正した問題:
- 後から追加された課題や締切が延びた課題が、未提出まとめに最長 1 週間表示されないことがある
- MOOCs の混雑時の案内などを「課題なし」と読み取り、そのまま保存する
- 本文に「提出をもって出席とします」などと書かれた課題が「出席」と表示され、未提出として数えられない
- 時間のかかるアップロードの後や、回答を保存済みのページを開いた時に「未提出」と表示されることがある
- 読み込めなかった出席ページが「未確認」と表示されず、一覧から抜ける
- 資料だけのページを開いている間、タブの色が「提出済み」と同じ青になる（灰色に変更しました）
- 回答の入力が止まるたびに、講義の全ページを読み直す

変更点:
- 未提出まとめのページ構成などをブラウザに保存する期間を 1 週間から 1 日に短縮しました。その日の最初の確認は、科目数によって 1 分以上かかることがあります

PDF は引き続き Chrome の印刷ダイアログから保存します。拡張機能の権限は追加していません。
```

## 前回の更新内容（v1.6.0）

`コース一覧に「未提出を確認する」ボタンを追加しました。押したときだけ、自分の科目（「Other Courses」より上に並ぶ科目）の講義のページを moocs.iniad.org から取得し、受付中の課題で回答が保存されていないページを一覧にします。科目のトップページでは、その科目だけを確認できます。2 回目からの確認を速くするために、ページ構成と受付が終わった課題欄の回答の取得先 URL をブラウザーの localStorage に 1 週間保存します。ページ内容、講義名、回答の内容、未提出の一覧は保存も送信もしません。あわせて、非公開の課題欄があるページが「未確認」になる問題と、「課題1再提出」のような再提出ページが未提出と表示される問題を修正しました。PDF の保存は引き続き Chrome の印刷ダイアログから行います。Chrome Web Store 向け ZIP は引き続き権限なし・background なしで、「印刷用 PDF 作成補助」「課題・出席まとめ」（未提出まとめを含む）「Drive 資料検索」の 3 機能だけを含みます。`

## 前々回の更新内容（v1.5.0）

v1.5.0 を公開していない場合は、上の文に続けてこちらも書く。

`講義内の全ページのスライドを 1 つの PDF にまとめる「講義まとめ」と、科目のトップページから全講義を講義ごとの PDF にする「科目まとめ」を追加しました。どちらもボタンを押したときだけ moocs.iniad.org の同じ講義・科目のページを取得し、埋め込まれた Google スライドの URL だけをブラウザ内で取り出します。ページ内容は保存も送信もしません。PDF の保存は引き続き Chrome の印刷ダイアログから行います。Chrome Web Store 向け ZIP は引き続き権限なし・background なしで、「印刷用 PDF 作成補助」「課題・出席まとめ」「Drive 資料検索」の 3 機能だけを含みます。`
