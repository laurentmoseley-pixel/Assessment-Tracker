/* V42.11: screenshots of the pupil profile's top section and the governors report's attendance, RPIs and progress section, on screen and as printed. Made-up pupils only.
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
  const terms = [["2024-25","Autumn"],["2024-25","Spring"],["2024-25","Summer"],["2025-26","Autumn"],["2025-26","Spring"],["2025-26","Summer"],["2026-27","Autumn"]];
  state.pupils.forEach(function(p, i){
    if(i % 5 !== 4) state.results.push({id:uid("re"), pupilId:p.id, assessmentId:"as_sread", dataPointId:P.id, value:String(320 + (i * 37) % 380)});
    if(i % 4 !== 3) state.results.push({id:uid("re"), pupilId:p.id, assessmentId:"as_sread", dataPointId:D.id, value:String(340 + (i * 41) % 380)});
    const base = 72 + (i * 13) % 26, slope = (i % 3) - 1;
    terms.forEach(function(t, k){ if(i % 7 === 6 && k < 3) return; pctxSet(p.id, "att", t[0], t[1], Math.max(40, Math.min(100, Math.round((base + slope * k * 2 + ((i * k) % 5)) * 10) / 10)), null); });
    if(i % 2 === 0){ pctxSet(p.id, "rpi", "2025-26", "Autumn", i % 5 === 0 ? 4 : 1, null); pctxSet(p.id, "rpi", "2025-26", "Spring", i % 3 === 0 ? 2 : 0, null); pctxSet(p.id, "rpi", "2025-26", "Summer", 1, null); pctxSet(p.id, "rpi", "2026-27", "Autumn", i % 7 === 0 ? 3 : 0, null); }
  });
  bigSaveOK = true; markDirty();
  window.__triPid = state.pupils.filter(function(p, i){ return i % 2 === 0 && usesGcse(p, currentAY(), state.subjects[0].id); })[0].id;
})()`;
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
  await go("tri-profile", {width:1200, height:1000}, async (pg) => {
    await pg.evaluate(() => window.eval('switchTab("pupil"); renderProfile(); document.getElementById("profilePupil").value = window.__triPid; renderProfile(); window.scrollTo(0, 0);'));
    await pg.waitForTimeout(400);
    await pg.addScriptTag({content:AXE}).catch(() => {});
    const v = await pg.evaluate(async () => { const r = await window.axe.run(document.querySelector(".triwrap"), {runOnly:{type:"tag", values:["wcag2a","wcag2aa","wcag21aa"]}, resultTypes:["violations"]}); return r.violations.map((x) => x.id + ":" + x.nodes.length); });
    console.log("  axe", v.length ? v.join(" | ") : "0 violations");
    await pg.screenshot({path:path.join(outDir, "tri-profile.png")});
  });
  await go("tri-profile-dark", {width:1200, height:900}, async (pg) => {
    await pg.evaluate(() => window.eval('switchTab("pupil"); renderProfile(); document.getElementById("profilePupil").value = window.__triPid; renderProfile(); window.scrollTo(0, 0);'));
    await pg.waitForTimeout(400); await pg.screenshot({path:path.join(outDir, "tri-profile-dark.png")});
  }, {theme:"dark"});
  await go("tri-gov", {width:1200, height:1000}, async (pg) => {
    await pg.evaluate(() => window.eval('switchTab("govrep"); renderGovReport(); Array.prototype.filter.call(document.querySelectorAll("#govBody h2"), function(h){ return /together/.test(h.textContent); })[0].scrollIntoView({block:"start"});'));
    await pg.waitForTimeout(400); await pg.screenshot({path:path.join(outDir, "tri-gov.png")});
  });
  await browser.close(); srv.close();
})();
