// コース一覧（自分の科目すべて）と科目のトップページ（その科目だけ）に、受付中の課題で回答が保存されていないページをまとめて表示する。
// 課題の読み取りと判定は moocs_assignment_tabs.js の関数を使い、講義ページの「課題・出席まとめ」とそろえる。
const iniadppCourseAssignmentPanelId = "iniadpp-course-assignments";
// v1 は再提出ページの課題欄を除く前の版、v2 は本文に「出席」のある課題ページを課題なしとしていた版も書いていたため、
// その構成を読まないよう v3 にした。古い保存は、保存のたびに消す
const iniadppCourseAssignmentStorageKey = "iniadppCourseAssignments:v3";
const iniadppCourseAssignmentLegacyStorageKeys = ["iniadppCourseAssignments:v1", "iniadppCourseAssignments:v2"];
// 長く保存すると、後から足された課題や締切が延びた課題が「未提出なし」のままになるため、1日で読み直す
const iniadppCourseAssignmentCacheTtlMs = 24 * 60 * 60 * 1000;
// 本物の MOOCs では 6 件同時に取得しても 1 件あたりの応答時間が変わらなかった。サーバーの負担を考えてそれ以上は増やさない
const iniadppCourseAssignmentMaxConcurrent = 6;
// 「Other Courses」の見出しが見つからず全科目を拾ってしまった時に、大量の取得を始めないための上限
const iniadppCourseAssignmentMaxCourses = 40;
let iniadppCourseAssignmentCourses = [];
let iniadppCourseAssignmentOnCoursePage = false;
let iniadppCourseAssignmentRunning = false;

$(function(){
    if(window.location.hostname !== "moocs.iniad.org") return;

    if(window.location.pathname === "/courses"){
        // ローカル版のコース並べ替えは「Other Courses」の見出しを消して全科目を1つにまとめるため、その前に自分の科目を控える
        iniadppCourseAssignmentCourses = collectMoocsOwnCourses();
        if(!iniadppCourseAssignmentCourses.length) return;
        renderMoocsCourseAssignmentPanel();
        return;
    }

    // 科目のトップページでは、その科目だけを確認する
    const courseUrl = resolveMoocsCourseTopUrl(window.location.href);
    if(!courseUrl || !collectMoocsCourseLectures(document, courseUrl).length) return;
    iniadppCourseAssignmentOnCoursePage = true;
    iniadppCourseAssignmentCourses = [{
        url: courseUrl,
        title: normalizeMoocsText($(".content-header h1").first().text()) || new URL(courseUrl).pathname.split("/").pop()
    }];
    renderMoocsCourseAssignmentPanel();
});

function collectMoocsOwnCourses(){
    const root = document.querySelector(".content-wrapper") || document.body;
    const otherHeading = Array.from(root.querySelectorAll("h1, h2, h3, h4")).find(function(heading){
        return normalizeMoocsText(heading.textContent) === "Other Courses";
    });
    const courses = [];
    const seen = {};

    root.querySelectorAll("a[href]").forEach(function(link){
        // 「Other Courses」より後ろは自分が履修していない科目なので数えない
        if(otherHeading && !(link.compareDocumentPosition(otherHeading) & Node.DOCUMENT_POSITION_FOLLOWING)) return;
        const url = resolveMoocsCourseTopUrl(link.getAttribute("href"));
        if(!url || seen[url]) return;
        seen[url] = true;

        const card = link.closest(".well, .media, [class*='col-']");
        const heading = card ? card.querySelector(".media-heading") : null;
        const title = normalizeMoocsText(heading ? heading.textContent : "") || new URL(url).pathname.split("/").pop();
        courses.push({ url: url, title: title });
    });

    return courses;
}

function resolveMoocsCourseTopUrl(rawHref){
    try {
        const url = new URL(rawHref, window.location.href);
        if(url.origin !== window.location.origin) return "";
        const path = url.pathname.replace(/\/$/, "");
        if(!/^\/courses\/\d{4}\/[^/]+$/.test(path)) return "";
        return url.origin + path;
    } catch(error){
        return "";
    }
}

function renderMoocsCourseAssignmentPanel(){
    if(document.getElementById(iniadppCourseAssignmentPanelId)) return;

    const $panel = $(buildMoocsCourseAssignmentPanelHtml());
    $panel.find(".iniadpp-assignment-dashboard__head h2").text(
        iniadppCourseAssignmentOnCoursePage ? "この科目の未提出まとめ" : "自分の科目の未提出まとめ"
    );
    $panel.find(".iniadpp-course-assignments__intro").text(iniadppCourseAssignmentOnCoursePage ?
        "この科目の受付中の課題から、回答が保存されていないページを探します。" :
        "自分の科目（" + iniadppCourseAssignmentCourses.length + "件）の受付中の課題から、回答が保存されていないページを探します。"
    );

    // 科目のトップページでは「この科目の全講義のスライドを講義ごとにPDFにする」ボタンのすぐ下に置く
    const $pdfGroup = iniadppCourseAssignmentOnCoursePage ? $("#slide_download_group").first() : $();
    if($pdfGroup.length){
        $pdfGroup.after($panel);
        return;
    }

    const $target = $(".content-header").first();
    if($target.length){
        $target.after($panel);
    } else {
        $(".content-wrapper").first().prepend($panel);
    }
}

function buildMoocsCourseAssignmentPanelHtml(){
    return [
        '<section id="' + iniadppCourseAssignmentPanelId + '" class="iniadpp-assignment-dashboard iniadpp-course-assignments">',
        '    <div class="iniadpp-assignment-dashboard__head">',
        '        <h2></h2>',
        '        <button type="button" class="btn btn-primary btn-sm iniadpp-course-assignments__start">未提出を確認する</button>',
        '    </div>',
        '    <p class="iniadpp-course-assignments__intro"></p>',
        '    <div class="iniadpp-assignment-dashboard__notice" role="status" hidden></div>',
        '    <div class="iniadpp-course-assignments__results" aria-busy="false"></div>',
        '    <div class="iniadpp-course-assignments__foot">',
        '        <span>受付終了の課題とページの構成を1日保存して、2回目からの確認を速くしています。</span>',
        '        <button type="button" class="btn btn-link btn-xs iniadpp-course-assignments__reset">保存を使わずに確認し直す</button>',
        '    </div>',
        '</section>'
    ].join("");
}

async function startMoocsCourseAssignmentCheck(ignoreCache){
    if(iniadppCourseAssignmentRunning) return;
    const $panel = $("#" + iniadppCourseAssignmentPanelId);
    if(!$panel.length) return;

    const courses = iniadppCourseAssignmentCourses;
    if(courses.length > iniadppCourseAssignmentMaxCourses){
        setMoocsCourseAssignmentNotice("error", "科目が" + courses.length + "件見つかり、自分の科目だけを見分けられませんでした。確認は始めていません。");
        return;
    }

    iniadppCourseAssignmentRunning = true;
    setMoocsCourseAssignmentBusy(true);
    const $results = $panel.find(".iniadpp-course-assignments__results").empty();
    let unsubmittedCount = 0;
    let failedCourseCount = 0;

    try {
        const cache = ignoreCache ? createEmptyMoocsCourseAssignmentCache() : readMoocsCourseAssignmentCache();
        const limit = createMoocsTaskLimiter(iniadppCourseAssignmentMaxConcurrent);

        // 科目を1つずつ待つと小さい科目の間に取得の空きができるため、全科目をまとめて流し、表示だけ一覧の順にする
        const inspections = courses.map(function(course){
            return inspectMoocsCourseAssignments(course, cache, limit).catch(function(error){
                console.warn("[INIAD Plus] Failed to inspect course assignments:", course.url, error);
                return { items: [], failures: 1, courseFailed: true };
            }).then(function(result){
                // 途中で閉じられても確認済みの分を次回に使えるよう、表示の順番を待たずに科目が終わるたびに保存する
                writeMoocsCourseAssignmentCache(cache);
                return result;
            });
        });

        for(let i = 0; i < courses.length; i++){
            const course = courses[i];
            setMoocsCourseAssignmentNotice("loading", iniadppCourseAssignmentOnCoursePage ?
                "この科目の課題を確認しています。" :
                "科目 " + (i + 1) + " / " + courses.length + " を確認しています（" + course.title + "）。見つかった未提出から順に表示します。");

            const result = await inspections[i];
            unsubmittedCount += result.items.length;
            if(result.failures) failedCourseCount++;
            appendMoocsCourseAssignmentResult($results, course, result);
        }

        if(failedCourseCount){
            setMoocsCourseAssignmentNotice("error", "確認が終わりました。未提出は " + unsubmittedCount + " 件です。" + (iniadppCourseAssignmentOnCoursePage ?
                "確認できなかったページがあります。" :
                "確認できなかったページがある科目が " + failedCourseCount + " 件あります。"));
        } else if(unsubmittedCount){
            setMoocsCourseAssignmentNotice("success", "確認が終わりました。未提出は " + unsubmittedCount + " 件です。");
        } else {
            setMoocsCourseAssignmentNotice("success", "確認が終わりました。受付中で未提出の課題は見つかりませんでした。");
        }
    } finally {
        iniadppCourseAssignmentRunning = false;
        setMoocsCourseAssignmentBusy(false);
    }
}

function setMoocsCourseAssignmentBusy(isBusy){
    const $panel = $("#" + iniadppCourseAssignmentPanelId);
    $panel.find(".iniadpp-course-assignments__start, .iniadpp-course-assignments__reset").prop("disabled", isBusy);
    $panel.find(".iniadpp-course-assignments__start").text(isBusy ? "確認しています…" : "未提出を確認する");
    $panel.find(".iniadpp-course-assignments__results").attr("aria-busy", isBusy ? "true" : "false");
}

function setMoocsCourseAssignmentNotice(state, message){
    $("#" + iniadppCourseAssignmentPanelId).find(".iniadpp-assignment-dashboard__notice")
        .removeClass("iniadpp-assignment-dashboard__notice--loading iniadpp-assignment-dashboard__notice--success iniadpp-assignment-dashboard__notice--error")
        .addClass("iniadpp-assignment-dashboard__notice--" + state)
        .prop("hidden", false)
        .text(message);
}

function appendMoocsCourseAssignmentResult($results, course, result){
    if(!result.items.length && !result.failures) return;

    // 科目が多いと一覧が長くなるため、科目ごとに件数だけの1行に畳み、押した科目だけ開く。
    // 確認中も畳んだまま足していき、結果が出た途端に一覧が伸び縮みしないようにする
    const hasItems = result.items.length > 0;
    const $course = $(hasItems ? "<details></details>" : "<div></div>").addClass("iniadpp-course-assignments__course");
    const $summary = $(hasItems ? "<summary></summary>" : "<div></div>").addClass("iniadpp-course-assignments__summary");
    // 科目のトップページでは見出しと同じ科目なので、科目名は出さない
    if(!iniadppCourseAssignmentOnCoursePage){
        $summary.append($('<span class="iniadpp-course-assignments__course-title"></span>').text(course.title));
    }
    if(hasItems){
        $summary.append($('<span class="iniadpp-assignment-dashboard__badge iniadpp-assignment-dashboard__badge--submit iniadpp-course-assignments__count"></span>').text("未提出 " + result.items.length + "件"));
    }
    if(result.failures){
        $summary.append($('<span class="iniadpp-course-assignments__error"></span>').text(
            result.courseFailed ? "この科目のページを読み込めませんでした" : "確認できなかったページ " + result.failures + "件"
        ));
    }
    $course.append($summary);

    if(hasItems){
        const $list = $('<div class="iniadpp-assignment-dashboard__list"></div>');
        result.items.forEach(function(item){
            const $link = $('<a class="iniadpp-assignment-dashboard__item"></a>').attr("href", item.url);
            $link.append($('<span class="iniadpp-assignment-dashboard__badge iniadpp-assignment-dashboard__badge--submit"></span>').text("未提出"));
            $link.append($('<span class="iniadpp-assignment-dashboard__page"></span>').text(item.lectureTitle + "・ページ " + item.label));
            $list.append($link);
        });
        $course.append($list);
    }

    $results.append($course);
}

async function inspectMoocsCourseAssignments(course, cache, limit){
    const top = await limit(function(){ return fetchMoocsCourseDocument(course.url); });
    assertMoocsInspectionResponseUrl(top.response, course.url);
    const lectures = collectMoocsCourseLectures(top.doc, course.url);

    const lectureResults = await Promise.all(lectures.map(function(lecture){
        return inspectMoocsLectureAssignments(lecture, cache, limit).catch(function(error){
            console.warn("[INIAD Plus] Failed to inspect lecture assignments:", lecture.url, error);
            return { items: [], failures: 1 };
        });
    }));

    return lectureResults.reduce(function(total, lectureResult){
        return {
            items: total.items.concat(lectureResult.items),
            failures: total.failures + lectureResult.failures
        };
    }, { items: [], failures: 0 });
}

function collectMoocsCourseLectures(doc, courseUrl){
    const course = new URL(courseUrl);
    const coursePath = course.pathname.replace(/\/$/, "");
    const lectures = [];
    const seen = {};

    doc.querySelectorAll(".sidebar-menu .treeview-menu a[href]").forEach(function(link){
        let url;
        try {
            url = new URL(link.getAttribute("href"), courseUrl);
        } catch(error){
            return;
        }
        const path = url.pathname.replace(/\/$/, "");
        // 科目の直下にある講義だけを対象にし、ほかの科目や講義内のページへのリンクは使わない
        if(url.origin !== course.origin || path.indexOf(coursePath + "/") !== 0) return;
        if(path.slice(coursePath.length + 1).indexOf("/") !== -1) return;

        const lectureUrl = url.origin + path;
        if(seen[lectureUrl]) return;
        seen[lectureUrl] = true;
        lectures.push({
            url: lectureUrl,
            title: normalizeMoocsText(link.textContent) || path.split("/").pop()
        });
    });

    return lectures;
}

async function inspectMoocsLectureAssignments(lecture, cache, limit){
    const pages = await getMoocsLecturePageStructure(lecture, cache, limit);
    let failures = 0;

    const pageStates = await Promise.all(pages.map(function(page){
        if(!page.endpoints.length) return Promise.resolve("none");
        return Promise.all(page.endpoints.map(function(endpoint){
            return limit(function(){ return inspectMoocsCourseAnswerEndpoint(endpoint, cache); })
                .catch(function(error){
                    console.warn("[INIAD Plus] Failed to inspect course assignment:", page.url, error);
                    return "error";
                });
        })).then(function(states){
            // 講義ページのまとめと同じく、1つでも未提出の課題欄があるページを未提出とする
            if(states.indexOf("submit") !== -1) return "submit";
            if(states.indexOf("error") !== -1){
                failures++;
                return "unknown";
            }
            return "none";
        });
    }));

    const items = [];
    pages.forEach(function(page, index){
        if(pageStates[index] === "submit"){
            items.push({ url: page.url, label: page.label, lectureTitle: lecture.title });
        }
    });
    return { items: items, failures: failures };
}

async function getMoocsLecturePageStructure(lecture, cache, limit){
    const cachedPages = readCachedMoocsLecturePages(cache, lecture.url);
    if(cachedPages) return cachedPages;

    const first = await limit(function(){ return fetchMoocsCourseDocument(lecture.url); });
    // 講義の URL は最初のページへ移動する。講義の外（ログイン画面など）へ移動した時は読まない
    const firstUrl = resolveMoocsLecturePageUrl(first.response.url || lecture.url, lecture.url, lecture.url);
    if(!firstUrl) throw new Error("MOOCs lecture page was redirected away from the requested lecture.");

    const links = collectMoocsLecturePageLinks(first.doc, firstUrl, lecture.url);
    const pages = await Promise.all(links.map(async function(link){
        let doc = first.doc;
        if(link.url !== firstUrl){
            const page = await limit(function(){ return fetchMoocsCourseDocument(link.url); });
            assertMoocsInspectionResponseUrl(page.response, link.url);
            doc = page.doc;
        }
        return {
            url: link.url,
            label: link.label,
            endpoints: collectMoocsCourseAnswerEndpoints(doc, link.url)
        };
    }));

    // 1ページでも読めなかった講義は Promise.all が失敗するため、欠けた構成は保存されない
    cache.lectures[lecture.url] = { savedAt: Date.now(), pages: pages };
    return pages;
}

function collectMoocsLecturePageLinks(doc, pageUrl, lectureUrl){
    const pages = [];
    const seen = {};

    doc.querySelectorAll(".pagination li").forEach(function(item){
        const link = item.querySelector("a");
        const label = (link ? link.textContent : item.textContent).replace(/\s+/g, "");
        if(!/^\d+$/.test(label)) return;

        const rawHref = link ? link.getAttribute("href") : "";
        const url = !rawHref || rawHref === "#" ? pageUrl : resolveMoocsLecturePageUrl(rawHref, pageUrl, lectureUrl);
        if(!url || seen[url]) return;
        seen[url] = true;
        pages.push({ url: url, label: label });
    });

    if(!pages.length) pages.push({ url: pageUrl, label: "1" });
    return pages;
}

function resolveMoocsLecturePageUrl(rawHref, baseUrl, lectureUrl){
    try {
        const url = new URL(rawHref, baseUrl);
        const lecture = new URL(lectureUrl);
        const lecturePath = lecture.pathname.replace(/\/$/, "");
        const path = url.pathname.replace(/\/$/, "");
        if(url.origin !== lecture.origin) return "";
        if(path !== lecturePath && path.indexOf(lecturePath + "/") !== 0) return "";
        url.hash = "";
        return url.href;
    } catch(error){
        return "";
    }
}

function collectMoocsCourseAnswerEndpoints(doc, pageUrl){
    // 出席・再提出のページは講義ページのまとめでも回答の保存状況を読まないため、ここでも対象にしない
    if(!hasMoocsSavedAnswerContainer(doc)) return [];
    return Array.from(doc.querySelectorAll(".problem-container[data-urlprefix]")).map(function(container){
        return {
            base: resolveMoocsAnswerEndpoint(container.getAttribute("data-urlprefix"), pageUrl),
            lang: container.getAttribute("data-lang") || ""
        };
    });
}

async function inspectMoocsCourseAnswerEndpoint(endpoint, cache){
    if(Object.prototype.hasOwnProperty.call(cache.closed, endpoint.base)) return "closed";

    const status = await readMoocsInspectionJson(endpoint.base + "/status");
    if(status.status === "closed" || status.status === "graded"){
        cache.closed[endpoint.base] = Date.now();
        return "closed";
    }
    // 「現在この問題は非公開です」の課題欄はまだ回答できないため、未提出に数えない。公開後に備えて保存もしない
    if(status.status === "hidden") return "hidden";
    if(status.status !== "open") throw new Error("MOOCs answer status is unavailable.");

    const problemAnswers = await readMoocsProblemAnswers(endpoint.base, endpoint.lang);
    return areMoocsProblemAnswersSaved(problemAnswers.fields, problemAnswers.answers) ? "submitted" : "submit";
}

async function fetchMoocsCourseDocument(url){
    const response = await fetch(url, {
        credentials: "include",
        cache: "no-store",
        signal: createMoocsFetchTimeoutSignal(iniadppLessonFetchTimeoutMs)
    });
    if(!response.ok) throw new Error("HTTP " + response.status);
    const doc = new DOMParser().parseFromString(await response.text(), "text/html");
    // 混雑時の案内など、MOOCs のページでないものを「課題なし」と読んで保存しない
    if(!doc.querySelector(".content-wrapper")) throw new Error("MOOCs returned an unexpected page.");
    return { response: response, doc: doc };
}

function createEmptyMoocsCourseAssignmentCache(){
    return { lectures: {}, closed: {} };
}

function readMoocsCourseAssignmentCache(){
    const cache = createEmptyMoocsCourseAssignmentCache();
    let parsed;
    try {
        parsed = JSON.parse(window.localStorage.getItem(iniadppCourseAssignmentStorageKey) || "null");
    } catch(error){
        return cache;
    }
    if(!parsed || typeof parsed !== "object") return cache;

    const now = Date.now();
    const lectures = parsed.lectures && typeof parsed.lectures === "object" ? parsed.lectures : {};
    Object.keys(lectures).forEach(function(lectureUrl){
        const entry = lectures[lectureUrl];
        if(!entry || !isFreshMoocsCourseAssignmentEntry(entry.savedAt, now) || !Array.isArray(entry.pages)) return;
        cache.lectures[lectureUrl] = entry;
    });

    const closed = parsed.closed && typeof parsed.closed === "object" ? parsed.closed : {};
    Object.keys(closed).forEach(function(base){
        if(isFreshMoocsCourseAssignmentEntry(closed[base], now)) cache.closed[base] = closed[base];
    });

    return cache;
}

function isFreshMoocsCourseAssignmentEntry(savedAt, now){
    return typeof savedAt === "number" && savedAt <= now && now - savedAt < iniadppCourseAssignmentCacheTtlMs;
}

function readCachedMoocsLecturePages(cache, lectureUrl){
    const entry = cache.lectures[lectureUrl];
    if(!entry) return null;

    // localStorage は MOOCs のページからも書き換えられるため、取得先の URL を使う前に確かめ直す
    try {
        return entry.pages.map(function(page){
            const url = page && typeof page.url === "string" ? resolveMoocsLecturePageUrl(page.url, lectureUrl, lectureUrl) : "";
            if(!url || url !== page.url || !/^\d+$/.test(String(page.label)) || !Array.isArray(page.endpoints)){
                throw new Error("Invalid cached lecture page.");
            }
            return {
                url: url,
                label: String(page.label),
                endpoints: page.endpoints.map(function(endpoint){
                    if(!endpoint || typeof endpoint.base !== "string") throw new Error("Invalid cached answer endpoint.");
                    const base = resolveMoocsAnswerEndpoint(endpoint.base, url);
                    if(base !== endpoint.base) throw new Error("Invalid cached answer endpoint.");
                    return { base: base, lang: typeof endpoint.lang === "string" ? endpoint.lang : "" };
                })
            };
        });
    } catch(error){
        delete cache.lectures[lectureUrl];
        return null;
    }
}

function writeMoocsCourseAssignmentCache(cache){
    try {
        iniadppCourseAssignmentLegacyStorageKeys.forEach(function(key){ window.localStorage.removeItem(key); });
        window.localStorage.setItem(iniadppCourseAssignmentStorageKey, JSON.stringify({
            lectures: cache.lectures,
            closed: cache.closed
        }));
    } catch(error){
        // 保存できなくても、今回の確認結果の表示は続ける
    }
}

function createMoocsTaskLimiter(maxConcurrent){
    let activeCount = 0;
    const queue = [];

    function pump(){
        while(activeCount < maxConcurrent && queue.length){
            const task = queue.shift();
            activeCount++;
            Promise.resolve()
                .then(task.run)
                .then(task.resolve, task.reject)
                .then(function(){
                    activeCount--;
                    pump();
                });
        }
    }

    return function(run){
        return new Promise(function(resolve, reject){
            queue.push({ run: run, resolve: resolve, reject: reject });
            pump();
        });
    };
}

// content script は ace.toyo.ac.jp にも注入されるため、リスナ登録自体を MOOCs のコース一覧と科目のトップページに限定する
if(window.location.hostname === "moocs.iniad.org" &&
    (window.location.pathname === "/courses" || resolveMoocsCourseTopUrl(window.location.href))){
    $(document).on("click", ".iniadpp-course-assignments__start", function(){
        startMoocsCourseAssignmentCheck(false);
    });

    $(document).on("click", ".iniadpp-course-assignments__reset", function(){
        startMoocsCourseAssignmentCheck(true);
    });
}
