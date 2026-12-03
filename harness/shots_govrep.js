/* V42.9: screenshots of the Governors report, on screen and as printed. Made-up pupils only.
   Run: node shots_govrep.js ../out/current ../out/shots */
"use strict";
process.env.TZ = "Europe/London";
const fs = require("fs"), path = require("path"), http = require("http");
const {chromium} = require("playwright-core");
const E = require("./env");
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const dir = path.resolve(process.argv[2] || "../out/current"), outDir = path.resolve(process.argv[3] || "../out/shots");
fs.mkdirSync(outDir, {recursive:true});
function serve(root){ return new Promise((res) => { const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split("?")[0])); if(!fs.existsSync(f)){ r.writeHead(404); r.end(); return; } r.writeHead(200, {"content-type":"text/html; charset=utf-8"}); fs.createReadStream(f).pipe(r); }).listen(0, "127.0.0.1", () => res(srv)); }); }
const SETUP = `(function(){
  const drops = orderedDataPoints(), D = drops[drops.length - 1], P = drops[drops.length - 2];
  if(!state.assessments.some(function(a){ return a.id === "as_sread"; }))
    state.assessments.push({id:"as_sread", name:"Star Reading scaled score", subject:"English", type:"scaled", active:true, cfg:{concernBelow:400, watchBelow:500, declineBy:25}});
  state.pupils.forEach(function(p, i){
    if(i % 5 !== 4) state.results.push({id:uid("re"), pupilId:p.id, assessmentId:"as_sread", dataPointId:P.id, value:String(320 + (i * 37) % 380)});
    if(i % 4 !== 3) state.results.push({id:uid("re"), pupilId:p.id, assessmentId:"as_sread", dataPointId:D.id, value:String(340 + (i * 41) % 380)});
    if(i % 6 !== 5) pctxSet(p.id, "att", "2026-27", "Aut1", 70 + (i * 13) % 30, null);
    if(i % 3 !== 2) pctxSet(p.id, "att", "2025-26", "Year", 72 + (i * 11) % 27, null);
    if(i % 2 === 0) pctxSet(p.id, "rpi", "2026-27", "Autumn", i % 7 === 0 ? 3 : 0, null);
    if(i % 2 === 0) pctxSet(p.id, "rpi", "2025-26", "Autumn", i % 5 === 0 ? 4 : 1, null);
  });
  const picks = PATHWAYS.map(function(k){ return state.pupils.filter(function(p){ return p.pathway === k; }).slice(0, 2); }).reduce(function(a, b){ return a.concat(b); }, []);
  const p0 = picks[0];
  state.pctx.push({id:uid("cx"), pupilId:p0.id, kind:"case", year:"", period:"", num:null, data:{s:{start:"Joined in Year 9 after a managed move.", barriers:"Dysregulation at transitions; low reading age.", support:"Key adult check-in each morning; reading intervention three times a week.", impact:"Attendance up and RPIs down since the key adult started.", next:"Full timetable from January; key adult reviews weekly with family."}, from:"2025-09-01", at:"2026-11-20T10:00:00Z", by:"SLT tester"}});
  const r = govEnsure(D.id, acYearOf(D.date));
  r.data.picks = picks.map(function(p, i){ return {p:p.id, t:i === 0 ? "well" : (i === 3 ? "concern" : "")}; });
  r.data.c = {sum:"A steady half-term. Progress is up in most subjects; attendance remains the priority.", prog:"Science dipped after staff changes; a new subject lead starts in January."};
  govDp = D.id; govCmp = ""; govYear = "";
  bigSaveOK = true; markDirty(); switchTab("govrep"); renderGovReport(); })()`;
(async () => {
  const site = await E.seededSite();
  const srv = await serve(dir); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch({executablePath:"/usr/bin/google-chrome", args:["--no-sandbox"]});
  const go = async (name, vp, after, opts) => {
    opts = opts || {};
    const ctx = await browser.newContext({viewport:vp, deviceScaleFactor:opts.dpr || 1});
    const flow = E.flowFor(site.sp);
    await ctx.route("**/*", async (route) => { const u = route.request().url(); if(u.startsWith("http://127.0.0.1")) return route.continue(); if(/powerplatform/.test(u)){ const r = await flow.fetch(u, {body:route.request().postData()}); return route.fulfill({status:r.status, contentType:"application/json", body:await r.text()}); } return route.abort(); });
    const SLT = {"assessmentTracker.flowPass":E.PASS, "assessmentTracker.source":"flow", "assessmentTracker.who":"SLT", "assessmentTracker.setupDone":"1", "assessmentTracker.toured":"1"};
    await ctx.addInitScript((ls) => { if(!sessionStorage.getItem("s")){ Object.keys(ls).forEach((k) => localStorage.setItem(k, ls[k])); sessionStorage.setItem("s", "1"); } }, SLT);
    const pg = await ctx.newPage(); const errs = []; pg.on("console", (m) => { if(m.type() === "error") errs.push(m.text()); }); pg.on("pageerror", (e) => errs.push(e.message)); pg.on("dialog", (d) => d.accept());
    await pg.goto(base + "assessment_tracker_V39.html");
    await pg.waitForFunction(() => window.eval("typeof sheetReady !== 'undefined' && sheetReady === true && !document.body.classList.contains('loading')"), null, {timeout:60000});
    if(opts.theme) await pg.evaluate((t) => window.eval("setTheme(" + JSON.stringify(t) + ")"), opts.theme);
    await pg.evaluate((c) => window.eval(c), SETUP);
    await pg.waitForTimeout(1500);
    await pg.evaluate(() => window.eval("if(typeof closeModal === 'function' && document.querySelector('.modal')) closeModal(true);"));
    await pg.waitForTimeout(300);
    await after(pg);
    console.log(name, "errors:", errs.length, errs.slice(0, 2).join(" | "));
    await ctx.close();
  };
  await go("gov-top", {width:1366, height:1000}, async (pg) => {
    await pg.addScriptTag({content:AXE}).catch(() => {});
    const v = await pg.evaluate(async () => { const r = await window.axe.run(document.querySelector("#tab-govrep"), {runOnly:{type:"tag", values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}, resultTypes:["violations"]}); return r.violations.map((x) => x.id + ":" + x.nodes.length + " " + x.nodes.slice(0, 1).map((n) => n.target.join(" ")).join("")); });
    console.log("  axe", v.length ? v.join(" | ") : "0 violations");
    await pg.screenshot({path:path.join(outDir, "gov-top.png")});
  }, {dpr:2});
  await go("gov-full", {width:1366, height:1000}, async (pg) => { await pg.screenshot({path:path.join(outDir, "gov-full.png"), fullPage:true}); });
  await go("gov-dark", {width:1366, height:1000}, async (pg) => { await pg.evaluate(() => document.querySelector("#govBody table.govcmp").scrollIntoView({block:"center"})); await pg.waitForTimeout(200); await pg.screenshot({path:path.join(outDir, "gov-dark.png")}); }, {theme:"dark"});
  await go("gov-phone", {width:390, height:844}, async (pg) => { await pg.screenshot({path:path.join(outDir, "gov-phone.png"), fullPage:true}); });
  await go("gov-print", {width:1100, height:1000}, async (pg) => {
    await pg.emulateMedia({media:"print"});
    await pg.screenshot({path:path.join(outDir, "gov-print.png"), fullPage:true});
    await pg.pdf({path:path.join(outDir, "gov-print.pdf"), format:"A4", printBackground:true, margin:{top:"12mm", bottom:"12mm", left:"10mm", right:"10mm"}});
  });
  await browser.close(); srv.close();
})();
