"use strict";
// メモ、コースの並び替え、背景色の回帰テスト。driver.js と同じ環境変数（TLS_DIR、BROWSERS_DIR、REPO_DIR）で動く。
const fs = require("fs");
const https = require("https");
const path = require("path");
const puppeteer = require("puppeteer-core");

const HERE = __dirname;
const REPO = process.env.REPO_DIR || path.resolve(HERE, "../../..");
const TLS_DIR = process.env.TLS_DIR || HERE;
const BROWSERS_DIR = process.env.BROWSERS_DIR || path.join(HERE, "browsers");
const ORIGIN = "https://moocs.iniad.org";
const LESSON = ORIGIN + "/courses/2026/a/01";
const MEMO_KEY = encodeURIComponent(LESSON);
const RED = "rgb(255, 0, 0)";

const shell = (body) => `<!doctype html><html><head><meta charset="utf-8"><title>fixture</title></head><body>
<header class="main-header">H</header>
<aside class="main-sidebar"><ul class="sidebar-menu"><li class="active"><a href="/courses">Courses 2026</a></li></ul></aside>
<div class="content-wrapper">${body}</div></body></html>`;
const card = (n) => `<div class="well"><div class="media"><div class="media-body"><h4 class="media-heading">Course ${n}</h4></div></div></div>`;
const PAGES = {
  "/courses": shell(`<section class="content container-fluid"><h4>My Courses</h4><div class="flex">${["A", "B", "C"].map(card).join("")}</div><h4>Other Courses</h4><div class="flex">${["D", "E"].map(card).join("")}</div></section>`),
  "/account": shell('<section class="content container-fluid"><p>account</p></section>'),
};
const LESSON_PAGE = shell('<section class="content container-fluid"><div class="pad-block"><p>text</p></div></section>');

const cookies = [];
const server = https.createServer(
  { key: fs.readFileSync(path.join(TLS_DIR, "key.pem")), cert: fs.readFileSync(path.join(TLS_DIR, "cert.pem")) },
  (req, res) => {
    cookies.push(req.headers.cookie || "");
    res.setHeader("content-type", "text/html; charset=utf-8");
    res.end(PAGES[req.url.split("?")[0]] || LESSON_PAGE);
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
    ],
  });

  const errors = [];
  const open = async (url, readySelector) => {
    const page = await browser.newPage();
    page.on("dialog", (d) => d.accept().catch(() => {}));
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(url);
    await page.waitForSelector(readySelector);
    return page;
  };
  const click = (page, selector) => page.$eval(selector, (el) => el.click());

  // ---- メモ ----
  const tabA = await open(LESSON, "#mynote");
  const stored = () => tabA.evaluate((k) => {
    try { return JSON.parse(localStorage[k]).filter(Boolean).map(decodeURIComponent); } catch (e) { return null; }
  }, MEMO_KEY);
  const type = (cnt, text) => tabA.$eval(`.mymemo-contents[cnt="${cnt}"] textarea`, (el, value) => {
    el.value = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, text);
  const openMemos = async (items) => {
    await tabA.evaluate((k, v) => { localStorage[k] = JSON.stringify(v); }, MEMO_KEY, items);
    await tabA.reload();
    await tabA.waitForSelector("#mynote");
    await click(tabA, "#mynote");
  };
  const loadOtherTab = async () => { await (await open(ORIGIN + "/courses", "#showdefault")).close(); };

  await openMemos(["A", "B", "C"]);
  await type(0, "");
  await loadOtherTab();
  await type(0, "A2");
  check("memo: rewriting a cleared memo keeps the other memos", await stored(), ["A2", "B", "C"]);

  await openMemos(["A", "B", "C"]);
  await click(tabA, '.mymemo-contents[cnt="0"] .memodelete');
  await loadOtherTab();
  await click(tabA, '.mymemo-contents[cnt="1"] .memodelete');
  check("memo: deleting two memos deletes exactly those two", await stored(), ["C"]);

  await click(tabA, '.mymemo-contents[cnt="2"] .memodelete');
  await loadOtherTab();
  check("memo: a page without memos leaves no stored key", await tabA.evaluate((k) => localStorage.getItem(k), MEMO_KEY), null);

  // ---- コースの並び替え ----
  const courses = await open(ORIGIN + "/courses", "#showdefault");
  const order = () => courses.$$eval(".flex .media-heading", (els) => els.map((e) => e.textContent.replace("Course ", "")).join(""));
  await courses.evaluate(() => { const flex = document.querySelector(".flex"); flex.appendChild(flex.firstElementChild); });
  await click(courses, "#class-sort-regist");
  await click(courses, "#showdefault");
  check("sort: the default view shows the original order", await order(), "ABCDE");
  await click(courses, "#showdefault");
  check("sort: returning shows the order the user set", await order(), "BCDEA");
  await courses.reload();
  await courses.waitForSelector("#showdefault");
  check("sort: the registered order survives a reload", await order(), "BCDEA");

  // ---- 背景色 ----
  const colors = (page) => page.$$eval(".content-wrapper, .content-wrapper .container-fluid", (els) => els
    .map((e) => getComputedStyle(e).backgroundColor).filter((c) => c !== "rgba(0, 0, 0, 0)"));
  const allRed = (list) => list.length > 0 && list.every((c) => c === RED);
  const account = await open(ORIGIN + "/account", "#bgc_input");
  await account.$eval("#bgc_input", (el) => { el.value = "#ff0000"; });
  await Promise.all([account.waitForNavigation(), click(account, "#bgc_change")]);
  await account.waitForSelector("#bgc_input");
  check("color: the chosen color is visible", allRed(await colors(account)), true);
  check("color: the settings form shows the chosen color", await account.$eval("#bgc_input", (el) => el.value), "#ff0000");
  cookies.length = 0;
  const lesson = await open(LESSON, "#mynote");
  check("color: the color applies on other pages", allRed(await colors(lesson)), true);
  check("color: the color is not sent to the server", cookies.some((c) => c.includes("bgcolor")), false);

  await lesson.evaluate(() => {
    localStorage.removeItem("bgcolor");
    document.cookie = "bgcolor=#ff0000; max-age=31536000; path=/";
  });
  await lesson.reload();
  await lesson.waitForSelector("#mynote");
  check("color: a color saved by an older version is kept", allRed(await colors(lesson)), true);
  check("color: the old cookie is removed", await lesson.evaluate(() => document.cookie), "");

  await account.reload();
  await account.waitForSelector("#bgc_delete");
  await Promise.all([account.waitForNavigation(), click(account, "#bgc_delete")]);
  await account.waitForSelector("#bgc_input");
  check("color: deleting the setting restores the default", (await colors(account)).includes(RED), false);

  check("no uncaught page errors", errors, []);
})()
  .catch((error) => { failures++; console.error("FAIL: test run stopped —", error); })
  .finally(async () => {
    if (browser) await browser.close();
    server.close();
    console.log(failures ? `\n===== ${failures} FAILED =====` : "\n===== ALL PASS =====");
    process.exitCode = failures ? 1 : 0;
  });
