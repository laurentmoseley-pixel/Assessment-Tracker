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
    await pg.screenshot({path:path.join(outDir, name + ".png")});
    console.log(name, "errors:", errs.length, errs.slice(0, 2).join(" | "));
    await ctx.close();
  };
  const SLT = {"assessmentTracker.flowPass":E.PASS, "assessmentTracker.source":"flow", "assessmentTracker.who":"SLT", "assessmentTracker.setupDone":"1", "assessmentTracker.toured":"1"};
  const ST = (id) => ({"assessmentTracker.staffentry.flowPass":E.STAFF_PASS, "assessmentTracker.staffentry.staffId":id});
  const axeRun = async (pg, sel) => { await pg.addScriptTag({content:AXE}).catch(() => {}); return pg.evaluate(async (sel) => { const r = await window.axe.run(document.querySelector(sel), {runOnly:{type:"tag", values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}, resultTypes:["violations"]}); return r.violations.map((v) => v.id + ":" + v.nodes.length + " " + v.nodes.slice(0,1).map((n) => n.target.join(" ")).join("")); }, sel); };
  const vp = {width:1366, height:768};
  const ax = (sel) => async (pg) => { const v = await axeRun(pg, sel); console.log("  axe", sel, v.length ? v.join(" | ") : "0 violations"); };
  const SETUP = `(function(){ const cnt = {}; state.pupils.forEach(function(x){ cnt[x.name] = (cnt[x.name] || 0) + 1; });
    const ps = state.pupils.filter(function(x){ return cnt[x.name] === 1; });
    ps.slice(0, 12).forEach(function(p, i){
      ["Aut1","Aut2"].forEach(function(h, j){ pctxSet(p.id, "att", "2026-27", h, [96.4, 88.1, 92.7, 79.5, 99, 93.3][(i + j) % 6], {possible:70, present:Math.round(70 * [96.4, 88.1, 92.7, 79.5, 99, 93.3][(i + j) % 6] / 100)}); });
      pctxSet(p.id, "att", "2025-26", "Year", [91.2, 85.6, 94.8][i % 3], null);
      PCTX_TERMS.forEach(function(t, k){ pctxSet(p.id, "rpi", "2025-26", t, (i * 3 + k) % 7, null); });
      pctxSet(p.id, "rpi", "2026-27", "Autumn", i % 4, null);
    });
    const p = ps[1]; window.__pid = p.id;
    state.pctx.push({id:uid("cx"), pupilId:p.id, kind:"case", year:"", period:"", num:null, data:{s:{start:"Joined in Year 7 on a part-time timetable after a managed move.", barriers:"Dysregulation at transitions; low reading age.", support:"Daily check-in with key adult; reading intervention 3x weekly.", impact:"Attendance up from 79% to 88%; RPIs down from 6 to 2 a term."}, at:"2026-11-20T10:00:00Z", by:"SLT tester"}});
    state.pctx.push({id:uid("cx"), pupilId:p.id, kind:"cnote", year:"2026-27", period:"", num:null, data:{d:"2026-11-18", t:"Reintegration plan agreed with family.", by:"SLT tester"}});
    markDirty(); })()`;
  await go("assessment_tracker_V39.html", SLT, {width:1366, height:900}, [(pg) => pg.evaluate((c) => window.eval(c + "; switchTab('pupils'); renderPupils(); document.getElementById('ctxPanel').scrollIntoView();"), SETUP), ax("#ctxPanel")], "ctx-summary");
  await go("assessment_tracker_V39.html", SLT, {width:1366, height:900}, [(pg) => pg.evaluate((c) => window.eval(c + "; switchTab('pupil'); document.getElementById('profilePupil').value = window.__pid; renderProfile(); document.querySelector('.ctxsec').scrollIntoView();"), SETUP), ax("#tab-pupil")], "ctx-profile");
  await go("assessment_tracker_V39.html", SLT, {width:1366, height:900}, [(pg) => pg.evaluate((c) => window.eval(c + "; switchTab('pupil'); document.getElementById('profilePupil').value = window.__pid; renderProfile(); document.querySelector('.casestudy').scrollIntoView();"), SETUP)], "ctx-case");
  await go("assessment_tracker_V39.html", SLT, {width:1366, height:900}, [(pg) => pg.evaluate(() => window.eval(`(function(){ openCtxImport(); const P = state.pupils.slice(0, 3).map(function(p){ return p.name; });
    withXlsx(function(){ const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Pupil name","UPN","School year","Period","Attendance %"],[P[0],"","2026-27","Aut1",93.5],[P[1],"","2026-27","Aut1",87],["Jo Unknown","","2026-27","Aut1",90],[P[2],"","2026-27","Week 3",90]]), "Attendance");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Pupil name","School year","Term","Number of RPIs"],[P[0],"2026-27","Autumn",2]]), "RPI");
      ctxRead(new File([XLSX.write(wb, {bookType:"xlsx", type:"array"})], "a.xlsx")); }); })()`)), (pg) => pg.waitForTimeout(800), ax("#modalScrim")], "ctx-import");
  await browser.close(); srv.close();
})();
