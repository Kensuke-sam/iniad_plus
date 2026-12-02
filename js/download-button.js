$(function(){
    // manifest の matches には ace.toyo.ac.jp も含まれるため、PDF 作成 UI は MOOCs だけに出す
    if(window.location.hostname !== "moocs.iniad.org") return;

    const presentations = collectPresentationItems();
    const lecturePageUrls = collectLecturePageUrls();
    // 講義まとめボタンは講義の最初のページにだけ出す。講義内のページが 1 つだけならページ単位のボタンと同じ結果になるため出さない
    const canBundleLecture = lecturePageUrls.length >= 2 && lecturePageUrls[0] === resolveLecturePageUrl("#");
    const courseLectureUrls = collectCourseLectureUrls();
    if(!presentations.length && !canBundleLecture && !courseLectureUrls.length) return;

    const $mountPoint = getMountPoint();
    if(!$mountPoint.length) return;

    const $container = $('<div id="slide_download_group" class="iniadpp-download-group"></div>');

    if(courseLectureUrls.length){
        const $courseRow = $('<div class="iniadpp-download-row"></div>');
        const $courseButton = $('<button type="button" class="iniadpp-course-button btn"></button>');
        $courseButton.html("<i class='fa fa-download'></i> <b>この科目の全講義のスライドを講義ごとにPDFにする</b>");
        $courseButton.data("lectureUrls", courseLectureUrls);
        $courseRow.append($courseButton);
        $container.append($courseRow);
    }

    if(canBundleLecture){
        const $lectureRow = $('<div class="iniadpp-download-row"></div>');
        const $lectureButton = $('<button type="button" class="iniadpp-lecture-button btn"></button>');
        $lectureButton.html("<i class='fa fa-download'></i> <b>この講義のスライドをまとめて1つのPDFにする</b>");
        $lectureButton.data("pageUrls", lecturePageUrls);
        $lectureRow.append($lectureButton);
        $container.append($lectureRow);
    }

    if(presentations.length === 1){
        $container.append(buildActionRow({
            label: "スライド",
            items: presentations,
            mainClass: "btn-success"
        }));
    } else if(presentations.length > 1){
        const $bulkRow = $('<div class="iniadpp-download-row"></div>');
        $bulkRow.append(createButton({
            text: "このページのスライドを一括で学習用PDFにする",
            className: "btn-success",
            items: presentations
        }));
        $container.append($bulkRow);

        const $rows = $('<div class="iniadpp-download-rows"></div>');
        for(let i = 0; i < presentations.length; i++){
            $rows.append(buildActionRow({
                label: "資料" + (i + 1),
                items: [presentations[i]],
                mainClass: "btn-primary"
            }));
        }
        $container.append($rows);
    }

    $mountPoint.append($container);
});

function collectPresentationItems(root, baseUrl){
    const items = [];
    const seen = new Set();
    const iframeSet = $("iframe", root || document);

    for(let i = 0; i < iframeSet.length; i++){
        const src = iframeSet[i].getAttribute("src");
        if(!src) continue;

        let normalized = "";
        try {
            // ページ由来の iframe src は部分文字列一致で信用せず、service worker と同じ基準で検証する
            const url = new URL(src, baseUrl || window.location.href);
            if(!isAllowedPresentationUrl(url)) continue;
            url.searchParams.delete("download");
            url.searchParams.delete("iniadpp_download");
            url.searchParams.delete("iniadpp_job");
            normalized = url.toString();
        } catch(err){
            continue;
        }

        if(seen.has(normalized)) continue;
        seen.add(normalized);
        items.push({ url: normalized });
    }

    return items;
}

function isAllowedPresentationUrl(url){
    return url.protocol === "https:"
        && url.hostname === "docs.google.com"
        && url.pathname.indexOf("/presentation/d/e/") === 0;
}

const LECTURE_PAGE_FETCH_CONCURRENCY = 3;
const LECTURE_PAGE_FETCH_TIMEOUT_MS = 15 * 1000;

// root と baseUrl は、科目まとめで取得した講義ページの文書とその URL。省略時は表示中のページ
function collectLecturePageUrls(root, baseUrl){
    const urls = [];
    const seen = new Set();

    $(".pagination li", root || document).each(function(){
        const $li = $(this);
        const $link = $li.children("a").first();
        const label = ($link.length ? $link.text() : $li.text()).replace(/\s+/g, "");
        // « » などの前後移動リンクを除き、番号付きのページだけを講義内のページとして扱う
        if(!/^\d+$/.test(label)) return;

        const url = resolveLecturePageUrl($link.attr("href"), baseUrl);
        if(!url || seen.has(url)) return;
        seen.add(url);
        urls.push(url);
    });

    return urls;
}

function resolveLecturePageUrl(rawHref, baseUrl){
    try {
        const base = baseUrl || window.location.href;
        // 表示中のページは href="#" になっている
        const url = (!rawHref || rawHref === "#")
            ? new URL(base)
            : new URL(rawHref, base);
        if(url.origin !== window.location.origin) return "";
        url.hash = "";
        return url.href;
    } catch(err){
        return "";
    }
}

async function collectLectureDeckUrls(pageUrls){
    const results = new Array(pageUrls.length);
    let nextIndex = 0;

    async function worker(){
        while(nextIndex < pageUrls.length){
            const index = nextIndex++;
            results[index] = await fetchLecturePagePresentationUrls(pageUrls[index], index + 1);
        }
    }

    const workers = [];
    for(let i = 0; i < Math.min(LECTURE_PAGE_FETCH_CONCURRENCY, pageUrls.length); i++){
        workers.push(worker());
    }
    await Promise.all(workers);

    // PDF 内の順番は講義のページ順にし、同じ資料が複数ページに埋め込まれていても 1 回だけ入れる
    const deckUrls = [];
    const seen = new Set();
    results.forEach(function(urls){
        urls.forEach(function(url){
            if(seen.has(url)) return;
            seen.add(url);
            deckUrls.push(url);
        });
    });
    return deckUrls;
}

async function fetchLecturePagePresentationUrls(pageUrl, pageNumber){
    if(pageUrl === resolveLecturePageUrl("#")){
        return collectPresentationItems().map(function(item){ return item.url; });
    }

    let response;
    try {
        response = await fetch(pageUrl, {
            credentials: "include",
            signal: createLecturePageFetchTimeoutSignal()
        });
    } catch(err){
        throw new Error(pageNumber + " ページ目を読み込めませんでした");
    }
    if(!response.ok){
        throw new Error(pageNumber + " ページ目を読み込めませんでした（HTTP " + response.status + "）");
    }
    // ログイン切れでログイン画面へ転送された場合などに、別のページを講義ページとして扱わない
    if(!isExpectedLecturePageResponse(response, pageUrl)){
        throw new Error(pageNumber + " ページ目を読み込めませんでした。ログイン状態を確認してください");
    }

    const doc = new DOMParser().parseFromString(await response.text(), "text/html");
    return collectPresentationItems(doc, pageUrl).map(function(item){ return item.url; });
}

function isExpectedLecturePageResponse(response, pageUrl){
    if(!response.redirected) return true;
    try {
        const actual = new URL(response.url);
        const expected = new URL(pageUrl);
        return actual.origin === expected.origin
            && actual.pathname.replace(/\/+$/, "") === expected.pathname.replace(/\/+$/, "");
    } catch(err){
        return false;
    }
}

function createLecturePageFetchTimeoutSignal(){
    if(typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"){
        return AbortSignal.timeout(LECTURE_PAGE_FETCH_TIMEOUT_MS);
    }
    return undefined;
}

function getLectureTitle(){
    return $(".content-header h1").first().text().replace(/\s+/g, " ").trim();
}

// extra は科目まとめで足す情報（残りの講義 next と、何講義目か course）
function buildLectureBundleUrl(deckUrls, title, extra){
    const url = new URL(deckUrls[0]);
    // クエリには目印だけを付け、残りの資料と講義名は Google のサーバーへ送られないハッシュで渡す
    url.searchParams.set("iniadpp_bundle", "1");
    url.hash = "iniadpp_bundle=" + encodeURIComponent(JSON.stringify(Object.assign({
        decks: deckUrls.slice(1),
        title: title
    }, extra)));
    return url.toString();
}

// 科目のトップページ（/courses/<年度>/<科目>）でだけ、サイドバーに並ぶ講義の URL を集める
function collectCourseLectureUrls(){
    const coursePath = window.location.pathname.replace(/\/+$/, "");
    if(!/^\/courses\/[^/]+\/[^/]+$/.test(coursePath)) return [];

    const urls = [];
    const seen = new Set();
    $(".sidebar-menu .treeview-menu a[href]").each(function(){
        let url;
        try {
            url = new URL($(this).attr("href"), window.location.href);
        } catch(err){
            return;
        }
        if(url.origin !== window.location.origin) return;

        // 科目の直下（/courses/<年度>/<科目>/<講義>）へのリンクだけを講義として扱う
        const path = url.pathname.replace(/\/+$/, "");
        if(path.indexOf(coursePath + "/") !== 0) return;
        if(path.slice(coursePath.length + 1).indexOf("/") !== -1) return;

        url.pathname = path;
        url.search = "";
        url.hash = "";
        if(seen.has(url.href)) return;
        seen.add(url.href);
        urls.push(url.href);
    });
    return urls;
}

// スライドのない講義は除き、講義の並び順のまま { title, deckUrls } の配列を返す
async function collectCourseLectures(lectureUrls, onProgress){
    const lectures = [];
    for(let i = 0; i < lectureUrls.length; i++){
        onProgress(i + 1, lectureUrls.length);
        const lecture = await fetchCourseLecture(lectureUrls[i], i + 1);
        if(lecture.deckUrls.length) lectures.push(lecture);
    }
    return lectures;
}

async function fetchCourseLecture(lectureUrl, lectureNumber){
    const fallbackLabel = lectureNumber + " 番目の講義";
    let response;
    try {
        response = await fetch(lectureUrl, {
            credentials: "include",
            signal: createLecturePageFetchTimeoutSignal()
        });
    } catch(err){
        throw new Error(fallbackLabel + "を読み込めませんでした");
    }
    if(!response.ok){
        throw new Error(fallbackLabel + "を読み込めませんでした（HTTP " + response.status + "）");
    }
    // 講義の URL は最初のページへ転送される。講義の外（ログイン画面など）へ転送されたら講義として扱わない
    if(!isWithinLecturePath(response.url, lectureUrl)){
        throw new Error(fallbackLabel + "を読み込めませんでした。ログイン状態を確認してください");
    }

    const doc = new DOMParser().parseFromString(await response.text(), "text/html");
    const title = $(".content-header h1", doc).first().text().replace(/\s+/g, " ").trim() || fallbackLabel;
    const pageUrls = collectLecturePageUrls(doc, response.url);
    if(!pageUrls.length){
        // ページ送りのない講義は、取得したページだけを見る
        return {
            title: title,
            deckUrls: collectPresentationItems(doc, response.url).map(function(item){ return item.url; })
        };
    }

    try {
        return { title: title, deckUrls: await collectLectureDeckUrls(pageUrls) };
    } catch(err){
        throw new Error(title + " の" + (err && err.message ? err.message : err));
    }
}

function isWithinLecturePath(actualUrl, lectureUrl){
    try {
        const actual = new URL(actualUrl);
        const lecture = new URL(lectureUrl);
        const actualPath = actual.pathname.replace(/\/+$/, "");
        const lecturePath = lecture.pathname.replace(/\/+$/, "");
        return actual.origin === lecture.origin
            && (actualPath === lecturePath || actualPath.indexOf(lecturePath + "/") === 0);
    } catch(err){
        return false;
    }
}

// 講義ごとのジョブを順番に処理できるのは、service worker のキューがある Chrome のフル機能版だけ
function hasServiceWorkerQueue(){
    const runtimeApi = getRuntimeApi();
    if(!runtimeApi) return false;
    try {
        const manifest = runtimeApi.getManifest();
        return !!(manifest && manifest.background && manifest.background.service_worker);
    } catch(err){
        return false;
    }
}

function buildCourseQueueItems(lectures){
    return lectures.map(function(lecture, index){
        return {
            url: buildLectureBundleUrl(lecture.deckUrls, lecture.title, {
                course: { current: index + 1, total: lectures.length }
            })
        };
    });
}

// キューがない構成では 1 つのタブで講義を順番に処理する。残りの講義はハッシュで次の講義へ引き継ぐ
function buildCourseChainUrl(lectures){
    return buildLectureBundleUrl(lectures[0].deckUrls, lectures[0].title, {
        next: lectures.slice(1).map(function(lecture){
            return { decks: lecture.deckUrls, title: lecture.title };
        }),
        course: { current: 1, total: lectures.length }
    });
}

function getMountPoint(){
    if($(".pad-block").length){
        return $($(".pad-block")[0]);
    }
    if($(".content").length){
        return $($(".content")[0]);
    }
    return $("body");
}

function buildActionRow(opts){
    const $row = $('<div class="iniadpp-download-row"></div>');
    $row.append(createButton({
        text: opts.label + "を学習用PDFにする",
        className: opts.mainClass,
        items: opts.items
    }));
    return $row;
}

function createButton(options){
    const $button = $('<button type="button" class="iniadpp-download-button btn"></button>');
    $button.addClass(options.className);
    $button.html("<i class='fa fa-download'></i> <b>" + options.text + "</b>");
    $button.data("items", options.items);
    return $button;
}

$(document).on("click", ".iniadpp-download-button", async function(){
    const $button = $(this);
    const items = $button.data("items") || [];
    if(!items.length) return;

    $button.prop("disabled", true);
    try {
        const mode = await startPdfJobs(items, null);
        alert(mode === "queued"
            ? buildEnqueueMessage(items.length)
            : buildManualSaveMessage(items.length));
    } catch(err){
        console.error("[INIAD Plus PDF] PDF処理開始失敗:", err);
        alert("PDF処理の開始に失敗しました。時間をおいてもう一度試してください。");
    } finally {
        $button.prop("disabled", false);
    }
});

$(document).on("click", ".iniadpp-lecture-button", async function(){
    const $button = $(this);
    const pageUrls = $button.data("pageUrls") || [];
    if(!pageUrls.length || $button.prop("disabled")) return;

    // background がない構成（ストア版）では、講義内のページを読み込む間にクリック操作の有効期限が切れ、
    // 後から開くタブがポップアップブロックされる。クリック直後に空のタブを確保しておく
    const pendingWindow = getRuntimeApi() ? null : openPendingSaveWindow();
    const originalHtml = $button.html();
    $button.prop("disabled", true).html("<i class='fa fa-spinner fa-spin'></i> <b>講義内のスライドを集めています…</b>");
    try {
        const deckUrls = await collectLectureDeckUrls(pageUrls);
        if(!deckUrls.length){
            closePendingSaveWindow(pendingWindow);
            alert("この講義のページにはスライドが見つかりませんでした。");
            return;
        }

        const mode = await startPdfJobs([{ url: buildLectureBundleUrl(deckUrls, getLectureTitle()) }], pendingWindow);
        alert(buildLectureBundleMessage(deckUrls.length, mode));
    } catch(err){
        closePendingSaveWindow(pendingWindow);
        console.error("[INIAD Plus PDF] 講義まとめPDF処理開始失敗:", err);
        alert("講義のスライドを集められませんでした。時間をおいてもう一度試してください。\n" + (err && err.message ? err.message : err));
    } finally {
        $button.prop("disabled", false).html(originalHtml);
    }
});

$(document).on("click", ".iniadpp-course-button", async function(){
    const $button = $(this);
    const lectureUrls = $button.data("lectureUrls") || [];
    if(!lectureUrls.length || $button.prop("disabled")) return;

    const useQueue = hasServiceWorkerQueue();
    // 講義まとめと同じく、ストア版ではクリック直後に空のタブを確保しておく
    const pendingWindow = getRuntimeApi() ? null : openPendingSaveWindow("科目内の講義のスライドを集めています。このタブは閉じずにお待ちください。");
    const originalHtml = $button.html();
    $button.prop("disabled", true);
    try {
        const lectures = await collectCourseLectures(lectureUrls, function(current, total){
            $button.html("<i class='fa fa-spinner fa-spin'></i> <b>講義 " + current + " / " + total + " のスライドを集めています…</b>");
        });
        if(!lectures.length){
            closePendingSaveWindow(pendingWindow);
            alert("この科目の講義にはスライドが見つかりませんでした。");
            return;
        }

        const items = useQueue ? buildCourseQueueItems(lectures) : [{ url: buildCourseChainUrl(lectures) }];
        const mode = await startPdfJobs(items, pendingWindow);
        alert(buildCourseMessage(lectures.length, lectureUrls.length, useQueue ? mode : "chain"));
    } catch(err){
        closePendingSaveWindow(pendingWindow);
        console.error("[INIAD Plus PDF] 科目まとめPDF処理開始失敗:", err);
        alert("科目のスライドを集められませんでした。時間をおいてもう一度試してください。\n" + (err && err.message ? err.message : err));
    } finally {
        $button.prop("disabled", false).html(originalHtml);
    }
});

// 戻り値は "queued"（background が自動保存を受け付けた）か "manual"（印刷ダイアログから保存する）
async function startPdfJobs(items, pendingWindow){
    const runtimeApi = getRuntimeApi();
    if(runtimeApi){
        try {
            const response = await runtimeApi.sendMessage({
                type: "iniadpp:enqueue",
                items: items
            });
            if(response && Array.isArray(response.unacceptedIndexes)){
                const unacceptedItems = getUnacceptedEnqueueItems(items, response.unacceptedIndexes);
                if(unacceptedItems.length){
                    openManualSavePages(unacceptedItems, pendingWindow);
                }
                if(response.ok || unacceptedItems.length){
                    return "manual";
                }
            }
            if(!response || !response.ok){
                throw new Error(response && response.error ? response.error : "enqueue failed");
            }
            return response.manualSave ? "manual" : "queued";
        } catch(err){
            console.warn("[INIAD Plus PDF] background queue unavailable. Falling back to print-ready pages:", err);
        }
    }

    openManualSavePages(items, pendingWindow);
    return "manual";
}

function openManualSavePages(items, pendingWindow){
    for(let i = 0; i < items.length; i++){
        const manualUrl = createManualDownloadUrl(items[i].url);
        if(!manualUrl) continue;
        if(pendingWindow && !pendingWindow.used && !pendingWindow.win.closed){
            pendingWindow.used = true;
            pendingWindow.win.location.replace(manualUrl);
            continue;
        }
        window.open(manualUrl, "_blank", "noopener");
    }
}

function openPendingSaveWindow(message){
    let win = null;
    try {
        // noopener を付けると参照が返らず後から移動できないため、開いた直後に opener を切る
        win = window.open("", "_blank");
    } catch(err){
        win = null;
    }
    if(!win) return null;

    try {
        win.opener = null;
        win.document.title = "INIAD Plus";
        win.document.body.textContent = message || "講義内のスライドを集めています。このタブは閉じずにお待ちください。";
    } catch(err){
        // 表示用の文言を書けなくても、移動先のタブとしては使える
    }
    return { win: win, used: false };
}

function closePendingSaveWindow(pendingWindow){
    if(!pendingWindow || pendingWindow.used) return;
    try {
        pendingWindow.win.close();
    } catch(err){
        console.warn("[INIAD Plus PDF] 待機用タブを閉じられませんでした:", err);
    }
}

function buildLectureBundleMessage(deckCount, mode){
    const prefix = "講義内の " + deckCount + " 件の資料を 1 つの学習用 PDF にまとめます。取り込み中は開いたタブを表示したままにしてください。";
    return mode === "queued"
        ? prefix + "完了すると自動で保存されます。"
        : prefix + "取り込みが終わると印刷ダイアログが開くので、PDF として保存してください。";
}

// mode が "chain" のときは、1 つのタブで講義を順番に処理する
function buildCourseMessage(lectureCount, totalCount, mode){
    const skippedCount = totalCount - lectureCount;
    const prefix = "スライドのある " + lectureCount + " 講義を、講義ごとに学習用 PDF にします。"
        + (skippedCount > 0 ? "スライドのない " + skippedCount + " 講義は飛ばします。" : "");
    if(mode === "queued"){
        return prefix + "講義を順番に取り込み、終わったものから自動で保存されます。取り込み中は開いたタブを表示したままにしてください。";
    }
    if(mode === "chain"){
        return prefix + "開いたタブで 1 講義ずつ取り込みます。印刷ダイアログで PDF として保存してダイアログを閉じると、次の講義へ進みます。取り込み中はタブを表示したままにしてください。";
    }
    return prefix + "講義ごとに印刷用のタブが開くので、それぞれの印刷ダイアログから PDF として保存してください。";
}

function getUnacceptedEnqueueItems(items, indexes){
    const result = [];
    const seen = new Set();
    for(let i = 0; i < indexes.length; i++){
        const index = indexes[i];
        if(!Number.isInteger(index) || index < 0 || index >= items.length || seen.has(index)) continue;
        seen.add(index);
        result.push(items[index]);
    }
    return result;
}

function buildEnqueueMessage(count){
    return count === 1
        ? "学習用 PDF の作成を開始しました。完了まで少し待ってください。"
        : count + " 件の学習用 PDF 作成を順番に開始しました。完了まで少し待ってください。";
}

function buildManualSaveMessage(count){
    return count === 1
        ? "PDF 保存用ページを開きました。印刷ダイアログから PDF に保存してください。"
        : count + " 件の PDF 保存用ページを開きました。各タブの印刷ダイアログから PDF に保存してください。";
}

function createManualDownloadUrl(rawUrl){
    try {
        const url = new URL(rawUrl, window.location.href);
        if(!isAllowedPresentationUrl(url)) return "";
        url.searchParams.set("download", "true");
        return url.toString();
    } catch(err){
        return "";
    }
}

function getRuntimeApi(){
    if(typeof browser !== "undefined" && browser.runtime && browser.runtime.sendMessage && hasBackgroundRuntime(browser.runtime)){
        return browser.runtime;
    }
    if(typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage && hasBackgroundRuntime(chrome.runtime)){
        return chrome.runtime;
    }
    return null;
}

function hasBackgroundRuntime(runtime){
    if(!runtime || !runtime.getManifest) return false;
    try {
        const manifest = runtime.getManifest();
        return !!(manifest && manifest.background);
    } catch(err){
        return false;
    }
}
