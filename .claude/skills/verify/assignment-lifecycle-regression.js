"use strict";
// 課題・出席まとめと未提出まとめの、時間がたって変わる動きの回帰テスト。driver.js と同じ環境変数（TLS_DIR、BROWSERS_DIR、REPO_DIR）で動く。
const fs = require("fs");
const https = require("https");
const path = require("path");
const puppeteer = require("puppeteer-core");

const HERE = __dirname;
const REPO = process.env.REPO_DIR || path.resolve(HERE, "../../..");
const TLS_DIR = process.env.TLS_DIR || HERE;
const BROWSERS_DIR = process.env.BROWSERS_DIR || path.join(HERE, "browsers");
const ORIGIN = "https://moocs.iniad.org";
const COURSE_CACHE_KEY = "iniadppCourseAssignments:v3";
const OLD_COURSE_CACHE_KEY = "iniadppCourseAssignments:v2";
const HOUR = 60 * 60 * 1000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---- 偽の MOOCs -------------------------------------------------------
const TEXT = '<textarea name="q1"></textarea>';
const FILE = '<input type="file" name="q1">';
const forms = {
  report: { field: TEXT, answers: {} },
  attendance: { field: TEXT, answers: {} },
  late: { field: TEXT, answers: { q1: { data: "saved" } } },
  upload: { field: FILE, answers: {} },
  course: { field: TEXT, answers: {} },
};
const container = (name) => `<div class="problem-container" data-urlprefix="/assignments/${name}"><div class="problem-contents">${forms[name].field}</div></div>`;
const LESSONS = {
  "/courses/2026/x/a": [
    "<h2>資料</h2><p>第1回の資料です。</p>",
    `<h2>課題1</h2><p>このレポートの提出をもって出席とします。</p>${container("report")}`,
    `<h2>出席確認</h2>${container("attendance")}`,
    `<h2>出席確認 2</h2>${container("attendance")}`,
  ],
  "/courses/2026/x/b": [
    "<h2>資料</h2>",
    `<h2>課題2</h2>${container("late")}<script>setTimeout(() => { document.querySelector("textarea[name=q1]").value = "saved"; }, 2000);</script>`,
  ],
  "/courses/2026/x/c": [
    "<h2>資料</h2>",
    `<h2>課題3</h2>${container("upload")}<script>document.querySelector("input[type=file]").addEventListener("change", () => fetch("/upload"));</script>`,
  ],
  "/courses/2026/y/a": [`<h2>課題4</h2>${container("course")}`],
};
const shell = (body, sidebar = "") => `<!doctype html><html><head><meta charset="utf-8"><title>fixture</title>
<style>.pagination>.active>a{background-color:#337ab7;color:#fff}</style></head><body>
<aside class="main-sidebar"><ul class="sidebar-menu"><li class="treeview"><ul class="treeview-menu">${sidebar}</ul></li></ul></aside>
<div class="content-wrapper"><section class="content-header"><h1>第1回 講義</h1></section><section class="content container-fluid">${body}</section></div></body></html>`;
const lessonPage = (lecture, n) => shell(`<ul class="pagination">${LESSONS[lecture].map((_, i) =>
  `<li class="${i + 1 === n ? "active" : ""}"><a href="${lecture}/${i + 1}">${i + 1}</a></li>`).join("")}</ul>${LESSONS[lecture][n - 1]}`);

const requests = [];
const server = https.createServer(
  { key: fs.readFileSync(path.join(TLS_DIR, "key.pem")), cert: fs.readFileSync(path.join(TLS_DIR, "cert.pem")) },
  (req, res) => {
    const url = req.url.split("?")[0];
    const dest = req.headers["sec-fetch-dest"] || "";
    requests.push({ url, dest, method: req.method, from: (req.headers.referer || "").replace(ORIGIN, "") });
    const html = (body, status = 200) => { res.writeHead(status, { "content-type": "text/html; charset=utf-8" }); res.end(body); };
    const json = (data) => { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify(data)); };

    const api = url.match(/^\/assignments\/(\w+)\/(status|problem|answers)$/);
    if (api) return json(api[2] === "status" ? { status: "open" } : api[2] === "problem" ? { html: forms[api[1]].field } : forms[api[1]].answers);
    if (url === "/upload") {
      setTimeout(() => { forms.upload.answers = { q1: { file: { filename: "r.pdf", filetype: "application/pdf" } } }; res.end(); }, 5000);
      return;
    }
    if (url === "/courses/2026/y") return html(shell("<p>course</p>", ["a", "broken"].map((l) => `<li><a href="/courses/2026/y/${l}">${l}</a></li>`).join("")));
    // HTTP 200 で返る、MOOCs のページでない案内
    if (url === "/courses/2026/y/broken") return html("<!doctype html><html><body><h1>ただいま混み合っています</h1></body></html>");
    // 取得は成功し、隠しフレームで開いた時だけ失敗する出席ページ
    if (url === "/courses/2026/x/a/4" && dest === "iframe") return html("<!doctype html><html><body><h1>503</h1></body></html>", 503);
    const lesson = url.match(/^(\/courses\/2026\/\w+\/\w+)(?:\/(\d+))?$/);
    if (lesson && LESSONS[lesson[1]]) return html(lessonPage(lesson[1], Number(lesson[2] || 1)));
    html("not found", 404);
  }
);

function findChrome() {
  const base = path.join(BROWSERS_DIR, "chrome");
  const version = fs.readdirSync(base).find((d) => d.startsWith("mac"));
  const app = fs.readdirSync(path.join(base, version)).find((d) => d.includes("chrome-"));
  return path.join(base, version, app, "Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing");
}

let failures = 0;
function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}: ${name}${ok ? "" : ` — got ${JSON.stringify(actual)}, want ${JSON.stringify(expected)}`}`);
}

let browser = null;
(async () => {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  browser = await puppeteer.launch({
    executablePath: findChrome(),
    headless: true,
    ignoreDefaultArgs: ["--disable-extensions"],
    args: [
      `--disable-extensions-except=${REPO}`,
      `--load-extension=${REPO}`,
      `--host-resolver-rules=MAP moocs.iniad.org 127.0.0.1:${server.address().port}, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1`,
      "--ignore-certificate-errors",
      "--no-first-run",
      // 4つのタブを同時に動かすため、裏のタブのタイマーを間引かせない
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--disable-backgrounding-occluded-windows",
    ],
  });

  const errors = [];
  const open = async (url) => {
    const page = await browser.newPage();
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(ORIGIN + url);
    return page;
  };
  const states = (page) => page.$$eval(".pagination li", (els) => els.map((e) => e.getAttribute("data-iniadpp-assignment-state")));
  // 状態が want になるまで待つ。途中で現れた状態もすべて返す
  const watch = async (page, index, want, timeoutMs) => {
    const seen = [];
    const until = Date.now() + timeoutMs;
    while (Date.now() < until) {
      const state = (await states(page))[index];
      if (state && seen[seen.length - 1] !== state) seen.push(state);
      if (state === want) break;
      await sleep(100);
    }
    return seen;
  };

  const classification = async () => {
    const page = await open("/courses/2026/x/a/1");
    await Promise.all([watch(page, 2, "attendance", 12000), watch(page, 3, "unknown", 12000)]);
    const [material, report, attendance, broken] = await states(page);
    check("a report that mentions 出席 in its text is still an assignment", report, "submit");
    check("a page with 出席 in its heading is an attendance page", attendance, "attendance");
    check("an attendance page that failed to render is 未確認, not 対象なし", broken, "unknown");
    check("a page without assignments has no state", material, "none");
    const colors = await page.$eval(".pagination li.active > a", (el) => {
      const probe = document.createElement("ul");
      probe.className = "pagination";
      probe.innerHTML = '<li class="iniadpp-assignment-tab-submitted"><a>1</a></li>';
      el.closest(".content-wrapper").appendChild(probe);
      const result = [el, probe.querySelector("a")].map((e) => getComputedStyle(e).backgroundColor);
      probe.remove();
      return result;
    });
    check("the open page without assignments does not look 提出済み", colors[0] === colors[1], false);
  };

  const lateAnswersAndTyping = async () => {
    const page = await open("/courses/2026/x/b/2");
    const seen = await watch(page, 1, "submitted", 12000);
    check("a saved answer that MOOCs fills in late never shows 未提出", [seen.includes("submit"), seen[seen.length - 1]], [false, "submitted"]);

    await sleep(6000);
    const before = requests.length;
    await page.$eval("textarea[name=q1]", (el) => { el.value = "draft"; el.dispatchEvent(new Event("input", { bubbles: true })); });
    // 入力の 2.5 秒後に確認が始まる。取り直しが無いことも見るため、終わるまで待つ
    await sleep(4500);
    check("an unsaved change turns the page back to 未提出", (await states(page))[1], "submit");
    const others = requests.slice(before).filter((r) => r.from === "/courses/2026/x/b/2" && r.url.startsWith("/courses/") && r.url !== "/courses/2026/x/b/2");
    check("typing does not reload the other pages of the lecture", others, []);
  };

  const slowUpload = async () => {
    const page = await open("/courses/2026/x/c/2");
    await watch(page, 1, "submit", 12000);
    await sleep(3000);
    await (await page.$("input[type=file]")).uploadFile(__filename);
    const seen = await watch(page, 1, "submitted", 20000);
    check("an upload that takes 5 seconds becomes 提出済み without another action", seen[seen.length - 1], "submitted");
  };

  const courseSummary = async () => {
    const page = await open("/courses/2026/y");
    const lecture = ORIGIN + "/courses/2026/y/a";
    const run = async (ageMs, closed, key = COURSE_CACHE_KEY) => {
      await page.evaluate((storageKey, value) => { localStorage.clear(); localStorage.setItem(storageKey, JSON.stringify(value)); }, key, {
        lectures: { [lecture]: { savedAt: Date.now() - ageMs, pages: [{ url: lecture, label: "1", endpoints: [] }] } },
        closed,
      });
      await page.click(".iniadpp-course-assignments__start");
      await page.waitForFunction(() => /確認が終わりました/.test(document.querySelector("#iniadpp-course-assignments .iniadpp-assignment-dashboard__notice").textContent));
      return page.$eval("#iniadpp-course-assignments .iniadpp-assignment-dashboard__notice", (el) => el.textContent);
    };
    await page.waitForSelector(".iniadpp-course-assignments__start");
    check("course summary: a structure saved 23 hours ago is reused", /未提出は 0 件/.test(await run(23 * HOUR, {})), true);
    const notice = await run(25 * HOUR, { [ORIGIN + "/assignments/course"]: Date.now() - 25 * HOUR });
    check("course summary: an assignment added or reopened after 1 day is found", /未提出は 1 件/.test(notice), true);
    check("course summary: a page that is not MOOCs is reported as unchecked", /確認できなかったページがあります/.test(notice), true);
    check("course summary: a structure saved by an older version is not reused", /未提出は 1 件/.test(await run(HOUR, {}, OLD_COURSE_CACHE_KEY)), true);
    check("course summary: the old saved data is removed", await page.evaluate((key) => localStorage.getItem(key), OLD_COURSE_CACHE_KEY), null);
    const saved = await page.evaluate((key) => Object.keys(JSON.parse(localStorage.getItem(key)).lectures), COURSE_CACHE_KEY);
    check("course summary: a page that is not MOOCs is not saved", saved, [lecture]);
  };

  await Promise.all([classification(), lateAnswersAndTyping(), slowUpload(), courseSummary()]);
  check("inspection only reads from MOOCs", requests.filter((r) => r.method !== "GET"), []);
  check("no uncaught page errors", errors, []);

  // フル版だけが service worker を持つ。登録に失敗すると PDF ボタンが返事を待ったまま固まる
  if ((JSON.parse(fs.readFileSync(path.join(REPO, "manifest.json"), "utf8")).background || {}).service_worker) {
    check("the service worker is registered", browser.targets().some((t) => t.type() === "service_worker"), true);
  }
})()
  .catch((error) => { failures++; console.error(error); })
  .finally(async () => {
    if (browser) await browser.close();
    server.close();
    console.log(failures ? `${failures} FAILED` : "ALL PASS");
    process.exitCode = failures ? 1 : 0;
  });
