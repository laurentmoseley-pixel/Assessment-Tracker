"use strict";
/* V42.19 screenshots: Progress -> Qualifications with GCSE, the GCSE report, and the grid's buttons.
   The made-up school's older pupils carry high levels in every subject; TIDY turns those into GCSE
   grades of a believable size, with targets, so the pictures look like a real Year 10-11. */
process.env.TZ = "Europe/London";
const fs = require("fs"), path = require("path"), http = require("http");
const {chromium} = require("playwright-core");
const E = require("./env");
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const dir = path.resolve(process.argv[2] || "../out/current"), outDir = path.resolve(process.argv[3] || "../out/shots");
fs.mkdirSync(outDir, {recursive:true});
const TIDY = `(function(){
  let s = 11; const r = function(){ s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const base = {}, ay = currentAY(), tg = {};
  state.curResults.forEach(function(x){
    if(!isGcseSubject(byId(state.subjects, x.subjectId))) return;
    if(x.kind === "level" && levelIsGrade(x)) x.kind = "predicted";
    if(x.kind !== "predicted") return;
    const k = x.pupilId + "|" + x.subjectId;
    if(!(k in base)) base[k] = 1 + Math.floor(r() * 6);
    x.value = String(Math.max(1, Math.min(9, base[k] + (r() < 0.3 ? 1 : 0) - (r() < 0.2 ? 1 : 0))));
  });
  state.curResults = state.curResults.filter(function(x){ return x.kind !== "target"; });
  Object.keys(base).forEach(function(k){ const a = k.split("|"); state.curResults.push({id:"tg_" + k, pupilId:a[0], subjectId:a[1], dataPointId:"", kind:"target", value:String(Math.min(9, base[k] + (r() < 0.6 ? 1 : 0)))}); });
  calcRev++;
})()`;
function serve(root){ return new Promise((res) => { const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split("?")[0])); if(!fs.existsSync(f)){ r.writeHead(404); r.end(); return; } r.writeHead(200, {"content-type":"text/html; charset=utf-8"}); fs.createReadStream(f).pipe(r); }).listen(0, "127.0.0.1", () => res(srv)); }); }
(async () => {
  const site = await E.seededSite();
  const srv = await serve(dir); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch({executablePath:"/usr/bin/google-chrome", args:["--no-sandbox"]});
  const go = async (file, ls, vp, steps, name, opts) => {
    opts = opts || {};
    const ctx = await browser.newContext({viewport:vp});
    const flow = E.flowFor(site.sp);
    await ctx.route("**/*", async (route) => { const u = route.request().url(); if(u.startsWith("http://127.0.0.1")) return route.continue(); if(/powerplatform/.test(u)){ const r = await flow.fetch(u, {body:route.request().postData()}); return route.fulfill({status:r.status, contentType:"application/json", body:await r.text()}); } return route.abort(); });
    await ctx.addInitScript((ls) => { if(!sessionStorage.getItem("s")){ Object.keys(ls).forEach((k) => localStorage.setItem(k, ls[k])); sessionStorage.setItem("s", "1"); } }, ls);
    const pg = await ctx.newPage(); const errs = []; pg.on("console", (m) => { if(m.type() === "error") errs.push(m.text()); }); pg.on("pageerror", (e) => errs.push(e.message));
    pg.on("dialog", (d) => d.accept());
    await pg.goto(base + file);
    await pg.waitForFunction(() => window.eval("typeof sheetReady !== 'undefined' && sheetReady === true && !document.body.classList.contains('loading')"), null, {timeout:60000});
    if(opts.theme) await pg.evaluate((t) => window.eval("setTheme(" + JSON.stringify(t) + ")"), opts.theme);
    await pg.evaluate((c) => window.eval(c), TIDY);
    await pg.waitForTimeout(400);
    for(const s of steps){ await s(pg); await pg.waitForTimeout(400); }
    await pg.screenshot({path:path.join(outDir, name + ".png"), fullPage:!!opts.full});
    console.log(name, "errors:", errs.length, errs.slice(0, 2).join(" | "));
    await ctx.close();
  };
  const SLT = {"assessmentTracker.flowPass":E.PASS, "assessmentTracker.source":"flow", "assessmentTracker.who":"SLT", "assessmentTracker.setupDone":"1", "assessmentTracker.toured":"1"};
  const axeRun = async (pg, sel) => { await pg.addScriptTag({content:AXE}).catch(() => {}); return pg.evaluate(async (sel) => { const r = await window.axe.run(document.querySelector(sel), {runOnly:{type:"tag", values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}, resultTypes:["violations"]}); return r.violations.map((v) => v.id + ":" + v.nodes.length + " " + v.nodes.slice(0,1).map((n) => n.target.join(" ")).join("")); }, sel); };
  const ax = (sel) => async (pg) => { const v = await axeRun(pg, sel); console.log("  axe", sel, v.length ? v.join(" | ") : "0 violations"); };
  const ev = (code) => (pg) => pg.evaluate((c) => window.eval(c), code);
  const F = "assessment_tracker_V39.html";
  await go(F, SLT, {width:1366, height:1100}, [ev("switchTab('quals'); document.getElementById('qlYear').value = '11'; renderQuals();"), ax("#tab-quals")], "v4219-quals-top");
  await go(F, SLT, {width:1366, height:1000}, [ev("switchTab('quals'); document.getElementById('qlYear').value = '11'; renderQuals(); document.getElementById('gcseReport').scrollIntoView();")], "v4219-quals-report");
  await go(F, SLT, {width:1366, height:900}, [ev("switchTab('qualentry'); renderQualEntry(); document.getElementById('qeQual').value = 'gcse:*'; document.getElementById('qeYear').value = '11'; renderQualEntry();"), ax("#tab-qualentry")], "v4219-grid-buttons");
  await go(F, SLT, {width:1366, height:1000}, [ev("switchTab('quals'); document.getElementById('qlYear').value = '10'; renderQuals(); document.getElementById('gcseReport').scrollIntoView();"), ax("#gcseReport")], "v4219-report-dark", {theme:"dark"});
  await browser.close(); srv.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
