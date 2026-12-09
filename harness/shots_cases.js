"use strict";
process.env.TZ = "Europe/London";
const fs = require("fs"), path = require("path"), http = require("http");
const {chromium} = require("playwright-core");
const E = require("./env");
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const dir = path.resolve(process.argv[2] || "../out/current"), outDir = path.resolve(process.argv[3] || "../out/shots");
fs.mkdirSync(outDir, {recursive:true});
function serve(root){ return new Promise((res) => { const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split("?")[0])); if(!fs.existsSync(f)){ r.writeHead(404); r.end(); return; } r.writeHead(200, {"content-type":"text/html; charset=utf-8"}); fs.createReadStream(f).pipe(r); }).listen(0, "127.0.0.1", () => res(srv)); }); }
(async () => {
  const site = await E.seededSite();
  const srv = await serve(dir); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch({executablePath:"/usr/bin/google-chrome", args:["--no-sandbox"]});
  const go = async (file, ls, vp, steps, name, theme) => {
    const ctx = await browser.newContext({viewport:vp});
    const flow = E.flowFor(site.sp);
    await ctx.route("**/*", async (route) => { const u = route.request().url(); if(u.startsWith("http://127.0.0.1")) return route.continue(); if(/powerplatform/.test(u)){ const r = await flow.fetch(u, {body:route.request().postData()}); return route.fulfill({status:r.status, contentType:"application/json", body:await r.text()}); } return route.abort(); });
    await ctx.addInitScript((ls) => { if(!sessionStorage.getItem("s")){ Object.keys(ls).forEach((k) => localStorage.setItem(k, ls[k])); sessionStorage.setItem("s", "1"); } }, ls);
    const pg = await ctx.newPage(); const errs = []; pg.on("console", (m) => { if(m.type() === "error") errs.push(m.text()); }); pg.on("pageerror", (e) => errs.push(e.message));
    pg.on("dialog", (d) => d.accept());
    await pg.goto(base + file);
    await pg.waitForFunction(() => window.eval("typeof sheetReady !== 'undefined' && sheetReady === true && !document.body.classList.contains('loading')"), null, {timeout:60000});
    if(theme) await pg.evaluate((t) => window.eval("setTheme(" + JSON.stringify(t) + ")"), theme);
    await pg.waitForTimeout(600);
    for(const s of steps){ await s(pg); await pg.waitForTimeout(400); }
    await pg.screenshot({path:path.join(outDir, name + ".png"), fullPage:!!process.env.FULL});
    console.log(name, "errors:", errs.length, errs.slice(0, 2).join(" | "));
    await ctx.close();
  };
  const SLT = {"assessmentTracker.flowPass":E.PASS, "assessmentTracker.source":"flow", "assessmentTracker.who":"SLT", "assessmentTracker.setupDone":"1", "assessmentTracker.toured":"1"};
  const ST = (id) => ({"assessmentTracker.staffentry.flowPass":E.STAFF_PASS, "assessmentTracker.staffentry.staffId":id});
  const axeRun = async (pg, sel) => { await pg.addScriptTag({content:AXE}).catch(() => {}); return pg.evaluate(async (sel) => { const r = await window.axe.run(document.querySelector(sel), {runOnly:{type:"tag", values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}, resultTypes:["violations"]}); return r.violations.map((v) => v.id + ":" + v.nodes.length + " " + v.nodes.slice(0,1).map((n) => n.target.join(" ")).join("")); }, sel); };
  const vp = {width:1366, height:768};
  const ax = (sel) => async (pg) => { const v = await axeRun(pg, sel); console.log("  axe", sel, v.length ? v.join(" | ") : "0 violations"); };
  const SETUP = `(function(){ const cnt = {}; state.pupils.forEach(function(x){ cnt[x.name] = (cnt[x.name] || 0) + 1; });
    const p = state.pupils.filter(function(x){ return cnt[x.name] === 1 && (state.curResults || []).filter(function(r){ return r.pupilId === x.id && r.kind === "level" && r.value; }).length >= 6; })[0];
    casePid = p.id;
    if(!pctxCase(p.id)){
      [["2025-26","Aut1",76.2],["2025-26","Aut2",79],["2025-26","Spr1",84],["2025-26","Spr2",86.5],["2025-26","Sum1",88],["2025-26","Sum2",90.4],["2026-27","Aut1",91.5],["2026-27","Aut2",93]].forEach(function(a){ pctxSet(p.id, "att", a[0], a[1], a[2], null); });
      [["2024-25","Summer",9],["2025-26","Autumn",6],["2025-26","Spring",4],["2025-26","Summer",2],["2026-27","Autumn",1]].forEach(function(a){ pctxSet(p.id, "rpi", a[0], a[1], a[2], null); });
      state.pupils.filter(function(q){ return q.id !== p.id; }).slice(0, 20).forEach(function(q, i){ pctxSet(q.id, "att", "2026-27", "Aut2", 80 + (i * 7) % 19, null); });
      state.pctx.push({id:uid("cx"), pupilId:p.id, kind:"case", year:"", period:"", num:null, data:{s:{start:"Joined in Year 3 on a part-time timetable after a managed move.", barriers:"Dysregulation at transitions; low reading age.", support:"Key adult check-in each morning; reading intervention three times a week.", impact:"", next:"Full-time from January; key adult reviews weekly with family."}, from:"2025-09-01", at:"2026-11-20T10:00:00Z", by:"SLT tester"}});
      state.pctx.push({id:uid("cx"), pupilId:p.id, kind:"cnote", year:"2025-26", period:"", num:null, data:{d:"2025-11-03", t:"Key adult in place; morning check-ins started.", by:"SLT tester"}});
      state.pctx.push({id:uid("cx"), pupilId:p.id, kind:"cnote", year:"2025-26", period:"", num:null, data:{d:"2026-03-02", t:"Reading intervention started.", by:"SLT tester"}});
      markDirty();
    } })()`;
  await go("assessment_tracker_V39.html", SLT, {width:1366, height:900}, [(pg) => pg.evaluate((c) => window.eval(c + "; caseAnon = true; switchTab('cases'); renderCases();"), SETUP), (pg) => pg.waitForTimeout(400), ax("#tab-cases")], "cases-top");
  await go("assessment_tracker_V39.html", SLT, {width:1366, height:900}, [(pg) => pg.evaluate((c) => window.eval(c + "; caseAnon = true; switchTab('cases'); renderCases(); document.querySelector('#caseBody .govsum').scrollIntoView();"), SETUP), (pg) => pg.waitForTimeout(500)], "cases-charts");
  await go("assessment_tracker_V39.html", SLT, {width:1366, height:900}, [(pg) => pg.evaluate((c) => window.eval(c + "; caseAnon = true; switchTab('cases'); renderCases(); document.querySelector('#caseBody .casetl').scrollIntoView({block:'end'});"), SETUP), (pg) => pg.waitForTimeout(300)], "cases-timeline");
  await go("assessment_tracker_V39.html", SLT, {width:1366, height:900}, [(pg) => pg.evaluate((c) => window.eval(c + "; caseAnon = true; switchTab('cases'); renderCases(); document.querySelector('#caseBody .csubs').scrollIntoView();"), SETUP), (pg) => pg.waitForTimeout(500)], "cases-subjects");
  await go("assessment_tracker_V39.html", SLT, {width:1366, height:900}, [(pg) => pg.evaluate((c) => window.eval(c + "; caseAnon = true; switchTab('cases'); renderCases();"), SETUP), (pg) => pg.waitForTimeout(400)], "cases-dark", "dark");
  await go("assessment_tracker_V39.html", SLT, {width:820, height:1000}, [(pg) => pg.evaluate((c) => window.eval(c + "; caseAnon = true; switchTab('cases'); renderCases();"), SETUP), (pg) => pg.waitForTimeout(400)], "cases-narrow");
  await browser.close(); srv.close();
})();
