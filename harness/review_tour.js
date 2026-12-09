"use strict";
/* The SLT data-story review: every insight page of the SLT tracker, made-up school only.
   For each page: a screenshot of the first screen (what a busy reader sees) and an inventory of what is
   on it (tiles, charts, tables, hints, words, height), so "too much" can be counted, not guessed.
   Run: node review_tour.js ../out/current ../out/review */
process.env.TZ = "Europe/London";
const fs = require("fs"), path = require("path"), http = require("http");
const {chromium} = require("playwright-core");
const E = require("./env");
const dir = path.resolve(process.argv[2] || "../out/current"), outDir = path.resolve(process.argv[3] || "../out/review");
fs.mkdirSync(outDir, {recursive:true});
const TIDY = fs.readFileSync(path.join(__dirname, "shots_qualsgcse.js"), "utf8").match(/const TIDY = `([\s\S]*?)`;/)[1];
const PAGES = process.env.PAGES ? process.env.PAGES.split(",") : ["dashboard","entryprog","govrep","pupil","pupils","whodoes","cases","cur","core","fwcov","quals","rms","aaa","aaaprog","compare","gaps","flags","staff"];
const INV = `(function(tab){
  const pane = document.getElementById("tab-" + tab); if(!pane) return null;
  const vis = function(el){ return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length); };
  const words = function(el){ return (el.innerText || "").split(/\\s+/).filter(Boolean).length; };
  const q = function(sel){ return Array.prototype.filter.call(pane.querySelectorAll(sel), vis); };
  const txt = function(el){ return (el.innerText || "").replace(/\\s+/g, " ").trim(); };
  return {tab:tab, title:txt(pane.querySelector(".pagehead h1") || {innerText:""}), sub:txt(pane.querySelector(".pagehead p") || {innerText:""}),
    height:pane.scrollHeight, words:words(pane),
    tiles:q(".kpi, .stat, .tritile, .herotile").map(function(k){ return txt(k).slice(0, 90); }),
    charts:q(".chartcard").map(function(c){ const h = c.querySelector("h3, h2, .cctitle"); return txt(h || c).slice(0, 90); }),
    panels:q(".panel > .panelhead h2, .panel > h2, .chartcard h3").map(function(h){ return txt(h).slice(0, 80); }),
    tables:q("table").map(function(t){ return (t.tHead ? t.tHead.rows[0].cells.length : 0) + "c x " + (t.tBodies[0] ? t.tBodies[0].rows.length : 0) + "r"; }),
    hints:q("p.hint, .hint").length, hintWords:q("p.hint").reduce(function(n, h){ return n + words(h); }, 0),
    controls:q("select, input:not([type=hidden]), button").length,
    tags:q(".tag").length};
})`;
function serve(root){ return new Promise((res) => { const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split("?")[0])); if(!fs.existsSync(f)){ r.writeHead(404); r.end(); return; } r.writeHead(200, {"content-type":"text/html; charset=utf-8"}); fs.createReadStream(f).pipe(r); }).listen(0, "127.0.0.1", () => res(srv)); }); }
(async () => {
  const site = await E.seededSite();
  const srv = await serve(dir); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch({executablePath:"/usr/bin/google-chrome", args:["--no-sandbox"]});
  const ctx = await browser.newContext({viewport:{width:+(process.env.WIDTH || 1366), height:900}});
  const flow = E.flowFor(site.sp);
  await ctx.route("**/*", async (route) => { const u = route.request().url(); if(u.startsWith("http://127.0.0.1")) return route.continue(); if(/powerplatform/.test(u)){ const r = await flow.fetch(u, {body:route.request().postData()}); return route.fulfill({status:r.status, contentType:"application/json", body:await r.text()}); } return route.abort(); });
  const SLT = {"assessmentTracker.flowPass":E.PASS, "assessmentTracker.source":"flow", "assessmentTracker.who":"SLT", "assessmentTracker.setupDone":"1", "assessmentTracker.toured":"1"};
  await ctx.addInitScript((ls) => { if(!sessionStorage.getItem("s")){ Object.keys(ls).forEach((k) => localStorage.setItem(k, ls[k])); sessionStorage.setItem("s", "1"); } }, SLT);
  const pg = await ctx.newPage(); const errs = []; pg.on("pageerror", (e) => errs.push(e.message)); pg.on("dialog", (d) => d.accept());
  await pg.goto(base + "assessment_tracker_V39.html");
  await pg.waitForFunction(() => window.eval("typeof sheetReady !== 'undefined' && sheetReady === true && !document.body.classList.contains('loading')"), null, {timeout:60000});
  if(!process.env.NOTIDY) await pg.evaluate((c) => window.eval(c + "; calcRev++;"), TIDY);
  if(process.env.THEME) await pg.evaluate((t) => document.documentElement.setAttribute("data-theme", t), process.env.THEME);
  const inv = [];
  for(const tab of PAGES){
    await pg.evaluate((t) => window.eval("switchTab(" + JSON.stringify(t) + "); window.scrollTo(0, 0);" + (t === "pupil" ? " { const p = state.pupils.filter(function(x){ return x.year == 10; })[0]; document.getElementById('profilePupil').value = p.id; renderProfile(); }" : "") + (t === "cases" ? " { const s = document.getElementById('casePupil'); const o = Array.prototype.filter.call(s.options, function(x){ return x.value; })[0]; if(o){ s.value = o.value; renderCases(); } }" : "")), tab);
    await pg.waitForTimeout(900);
    const r = await pg.evaluate((a) => window.eval(a[0] + "(" + JSON.stringify(a[1]) + ")"), [INV, tab]);
    inv.push(r);
    await pg.screenshot({path:path.join(outDir, tab + ".png"), fullPage:!!process.env.FULL});
    if(process.env.AXE){
      await pg.addScriptTag({path:require.resolve("axe-core/axe.min.js")}).catch(() => {});
      const v = await pg.evaluate(async (t) => { const r = await window.axe.run(document.querySelector("#tab-" + t), {runOnly:{type:"tag", values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}, resultTypes:["violations"]}); return r.violations.map((x) => x.id + ":" + x.nodes.length + " " + x.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" , ")); }, tab);
      console.log("  axe", tab, v.length ? v.join(" | ") : "0 violations");
    }
  }
  fs.writeFileSync(path.join(outDir, "inventory.json"), JSON.stringify(inv, null, 1));
  console.log("pages", inv.length, "errors", errs.length, errs.slice(0, 3).join(" | "));
  inv.forEach((x) => { if(x) console.log(x.tab.padEnd(10), "h", String(x.height).padStart(6), "words", String(x.words).padStart(5), "tiles", x.tiles.length, "charts", x.charts.length, "tables", x.tables.length, "hints", x.hints + "/" + x.hintWords + "w", "controls", x.controls, "|", x.title); });
  await browser.close(); srv.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
