"use strict";
/* V42.21 screenshots: the pupil overview for a Year 9 on levels and a Year 11 on GCSE grades, with made-up
   attendance, RPIs and a pathway move this year. */
process.env.TZ = "Europe/London";
const fs = require("fs"), path = require("path"), http = require("http");
const {chromium} = require("playwright-core");
const E = require("./env");
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const dir = path.resolve(process.argv[2] || "../out/current"), outDir = path.resolve(process.argv[3] || "../out/shots");
fs.mkdirSync(outDir, {recursive:true});
const TIDY = fs.readFileSync(path.join(__dirname, "shots_qualsgcse.js"), "utf8").match(/const TIDY = `([\s\S]*?)`;/)[1];
const CTX = `(function(){
  state.pctx = state.pctx || [];
  const pick = function(y){ return state.pupils.filter(function(p){ return p.year == y; })[2]; };
  [pick(9), pick(11)].forEach(function(p, k){
    const att = [["2025-26","Aut1",82],["2025-26","Aut2",85],["2025-26","Spr1",84],["2025-26","Spr2",86],["2026-27","Aut1",90],["2026-27","Aut2",91]];
    att.forEach(function(a){ state.pctx.push({id:"pc_a_" + p.id + a[1] + a[0], pupilId:p.id, kind:"att", year:a[0], period:a[1], num:a[2] - k * 4}); });
    [["2025-26","Spring",6],["2025-26","Summer",4],["2026-27","Autumn",1]].forEach(function(r){ state.pctx.push({id:"pc_r_" + p.id + r[1] + r[0], pupilId:p.id, kind:"rpi", year:r[0], period:r[1], num:r[2]}); });
    state.pctx.push({id:"pc_a_" + p.id + "y25", pupilId:p.id, kind:"att", year:"2025-26", period:"Year", num:84 - k * 4});
    state.pctx.push({id:"pc_a_" + p.id + "y26", pupilId:p.id, kind:"att", year:"2026-27", period:"Year", num:91 - k * 4});
    state.pathwayLogs.push({id:"lg_x" + k, pupilId:p.id, ts:"2026-10-06T10:00", from:"attune_school", to:"attune_learn", reason:"review", notes:"", action:"", staff:"SLT", type:"move"});
    p.pathway = "attune_learn";
  });
  calcRev++; revision++;
  window.__p9 = pick(9).id; window.__p11 = pick(11).id;
})()`;
function serve(root){ return new Promise((res) => { const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split("?")[0])); if(!fs.existsSync(f)){ r.writeHead(404); r.end(); return; } r.writeHead(200, {"content-type":"text/html; charset=utf-8"}); fs.createReadStream(f).pipe(r); }).listen(0, "127.0.0.1", () => res(srv)); }); }
(async () => {
  const site = await E.seededSite();
  const srv = await serve(dir); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch({executablePath:"/usr/bin/google-chrome", args:["--no-sandbox"]});
  const go = async (steps, name, opts) => {
    opts = opts || {};
    const ctx = await browser.newContext({viewport:opts.vp || {width:1366, height:900}});
    const flow = E.flowFor(site.sp);
    await ctx.route("**/*", async (route) => { const u = route.request().url(); if(u.startsWith("http://127.0.0.1")) return route.continue(); if(/powerplatform/.test(u)){ const r = await flow.fetch(u, {body:route.request().postData()}); return route.fulfill({status:r.status, contentType:"application/json", body:await r.text()}); } return route.abort(); });
    const SLT = {"assessmentTracker.flowPass":E.PASS, "assessmentTracker.source":"flow", "assessmentTracker.who":"SLT", "assessmentTracker.setupDone":"1", "assessmentTracker.toured":"1"};
    await ctx.addInitScript((ls) => { if(!sessionStorage.getItem("s")){ Object.keys(ls).forEach((k) => localStorage.setItem(k, ls[k])); sessionStorage.setItem("s", "1"); } }, SLT);
    const pg = await ctx.newPage(); const errs = []; pg.on("pageerror", (e) => errs.push(e.message)); pg.on("console", (m) => { if(m.type() === "error") errs.push(m.text()); }); pg.on("dialog", (d) => d.accept());
    await pg.goto(base + "assessment_tracker_V39.html");
    await pg.waitForFunction(() => window.eval("typeof sheetReady !== 'undefined' && sheetReady === true && !document.body.classList.contains('loading')"), null, {timeout:60000});
    if(opts.theme) await pg.evaluate((t) => window.eval("setTheme(" + JSON.stringify(t) + ")"), opts.theme);
    await pg.evaluate((c) => window.eval(c), TIDY); await pg.evaluate((c) => window.eval(c), CTX);
    for(const s of steps){ await pg.evaluate((c) => window.eval(c), s); await pg.waitForTimeout(500); }
    if(opts.axe){ await pg.addScriptTag({content:AXE}); const v = await pg.evaluate(async (sel) => { const r = await window.axe.run(document.querySelector(sel), {runOnly:{type:"tag", values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}, resultTypes:["violations"]}); return r.violations.map((v) => v.id + ":" + v.nodes.length + " " + v.nodes.slice(0,1).map((n) => n.target.join(" ")).join("")); }, opts.axe); console.log("  axe", opts.axe, v.length ? v.join(" | ") : "0 violations"); }
    await pg.screenshot({path:path.join(outDir, name + ".png")});
    console.log(name, "errors:", errs.length, errs.slice(0, 2).join(" | "));
    await ctx.close();
  };
  const open = (who) => "switchTab('pupil'); document.getElementById('profilePupil').value = window." + who + "; renderProfile(); window.scrollTo(0, 0);";
  await go([open("__p9")], "v4221-overview-y9", {axe:".pov"});
  await go([open("__p11")], "v4221-overview-y11", {axe:".pov"});
  await go([open("__p9")], "v4221-overview-dark", {theme:"dark"});
  await go([open("__p9")], "v4221-overview-narrow", {vp:{width:820, height:1000}});
  await browser.close(); srv.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
