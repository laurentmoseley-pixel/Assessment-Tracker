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
  const SETUP = '(function(){\n  const st = function(id, strand, text){ return {id:id, strand:strand, ref:"", text:text, key:false, ht:"", retired:false}; };\n  state.frameworks.push({id:"fw_te", name:"Test English", subjectId:"", kind:"levels", version:"", active:true, levels:[\n    {id:"lv8", name:"FLS 8", map:"FLS8", equiv:"", statements:[\n      st("a", "Reading", "Retell a familiar story"), st("b", "Writing", "Write my name"), st("c", "Speaking and Listening", "Listen to a story and answer a question"),\n      st("a2", "Reading", "Reading - Retell a familiar story"), st("b2", "Wrting", "Write my name"), st("c2", "Speaking and Listen", "Speaking and Listen - Listen to a story and answer a question"),\n      st("d", "Reading", "Read words"), st("e", "Reading", "Read words with -ing endings")]},\n    {id:"lv8b", name:"FLS Level 8", map:"", equiv:"", statements:[st("a3", "Reading", "Reading - Retell a familiar story"), st("f", "Writing", "Use a full stop")]},\n    {id:"lv9", name:"FLS 9", map:"FLS9", equiv:"", statements:[st("g", "Reading", "Answer who and where questions")]}]});\n  state.frameworks.push({id:"fw_tm", name:"Test Maths", subjectId:"", kind:"levels", version:"", active:true, levels:[\n    {id:"m1", name:"Level 1", map:"1", equiv:"", statements:[st("m_a", "Shape", "Name 2D shapes"), st("m_b", "Space", "Name 2D shapes"), st("m_c", "", "25. Physics - Light - shadows.")]}]});\n  const ps = state.pupils.slice(0, 5).map(function(p){ return p.id; });\n  const mk = function(pid, fw, marks){ state.fwMarks.push({id:uid("fm"), pupilId:pid, fwId:fw, marks:marks, reasons:{}}); };\n  mk(ps[0], "fw_te", {a2:[3, "2026-10-05", "AB"]});                                          /* only the copy */\n  mk(ps[1], "fw_te", {a:[2, "2026-10-01", "AB", "note on clean"], a2:[3, "2026-11-01", "CD"]});   /* both, the copy later: a clash */\n  mk(ps[2], "fw_te", {a:[3, "2026-10-01", "AB"], b2:[1, "2026-09-01", "EF"], c2:[2, "2026-09-02", "EF"], f:[3, "2026-09-03", "EF"]});\n  mk(ps[3], "fw_te", {a:[3, "2026-11-02", "AB"], a2:[3, "2026-09-01", "AB"], a3:[2, "2026-08-01", "GH"]});\n  mk(ps[4], "fw_tm", {m_a:[3, "2026-10-01", "AB"], m_b:[1, "2026-10-01", "AB"]});\n  calcRev++; markDirty();\n  return JSON.stringify(ps);\n})()';
  await go("assessment_tracker_V39.html", SLT, {width:1366, height:900}, [(pg) => pg.evaluate((c) => window.eval(c + "; switchTab('data'); openFwDups(); document.querySelector('#modalBody details').open = true;"), SETUP), ax("#modalScrim")], "fwdups-preview");
  await go("assessment_tracker_V39.html", SLT, {width:1366, height:900}, [(pg) => pg.evaluate((c) => window.eval(c + "; downloadBlob = function(){}; switchTab('data'); openFwDups(); document.getElementById('fwDupGo').click();"), SETUP), (pg) => pg.waitForTimeout(500), ax("#modalScrim")], "fwdups-check");
  await browser.close(); srv.close();
})();
