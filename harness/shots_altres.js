/* V42.12: screenshots of test results beside the levels, and the alternative assessment box, on screen and as printed. Made-up pupils only.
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
  switchTab("curentry");
  const s = document.getElementById("ceSubject"); s.value = "su_maths"; s.dispatchEvent(new Event("change", {bubbles:true}));
  const dp = orderedDataPoints()[orderedDataPoints().length - 1];
  const d = document.getElementById("ceDrop"); d.value = dp.id; d.dispatchEvent(new Event("change", {bubbles:true}));
  const i = document.querySelectorAll("#ceTable input.resin")[2]; const k = i.getAttribute("data-resin").split("|");
  resSetAlt(k[0], k[1], k[2], "GCSE paper 1"); bigSaveOK = true; renderCurEntry();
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
  await go("levels-results", {width:1300, height:800}, async (pg) => {
    await pg.addScriptTag({content:AXE}).catch(() => {});
    const v = await pg.evaluate(async () => { const r = await window.axe.run(document.querySelector("#ceTable"), {runOnly:{type:"tag", values:["wcag2a","wcag2aa","wcag21aa"]}, resultTypes:["violations"]}); return r.violations.map((x) => x.id + ":" + x.nodes.length); });
    console.log("  axe", v.length ? v.join(" | ") : "0 violations");
    await pg.screenshot({path:path.join(outDir, "levels-results.png")});
  });
  await go("levels-alt-modal", {width:1300, height:800}, async (pg) => {
    await pg.evaluate(() => window.eval('document.querySelectorAll("#ceTable [data-resalt]")[0].click();'));
    await pg.waitForTimeout(300); await pg.screenshot({path:path.join(outDir, "levels-alt-modal.png")});
  });
  await browser.close(); srv.close();
})();
