/* pictures of Subjects, Subject dashboard, Core subjects and a pupil list: computer, phone and dark. node shots_subjects.js <out folder> */
"use strict"; process.env.TZ = "Europe/London";
const E = require("./env"), {chromium} = require("playwright-core"), http = require("http"), fs = require("fs"), path = require("path");
const dir = path.resolve(process.env.TRACKER_DIR || "../out/current"), out = process.argv[2] || "../out/shots";
const TIDY = fs.readFileSync(path.join(__dirname, "shots_qualsgcse.js"), "utf8").match(/const TIDY = `([\s\S]*?)`;/)[1];
fs.mkdirSync(out, {recursive:true});
const srv = http.createServer((q, r) => { r.writeHead(200, {"content-type":"text/html; charset=utf-8"}); fs.createReadStream(path.join(dir, "assessment_tracker_V39.html")).pipe(r); }).listen(0, "127.0.0.1", async () => {
  const site = await E.seededSite(process.env.SEED ? {model:require("./awkward")(+process.env.SEED)} : {}), flow = E.flowFor(site.sp), b = await chromium.launch({executablePath:"/usr/bin/google-chrome", args:["--no-sandbox"]});
  await Promise.all([["computer", 1366, "light"], ["tablet", 1000, "light"], ["phone", 390, "light"], ["dark", 1366, "dark"]].map(async ([name, w, theme]) => {
    const ctx = await b.newContext({viewport:{width:w, height:900}, deviceScaleFactor:2}), errs = [];
    await ctx.route("**/*", async (rt) => { const u = rt.request().url(); if(u.startsWith("http://127.0.0.1")) return rt.continue(); if(/powerplatform/.test(u)){ const r = await flow.fetch(u, {body:rt.request().postData()}); return rt.fulfill({status:r.status, contentType:"application/json", body:await r.text()}); } return rt.abort(); });
    await ctx.addInitScript((ls) => { Object.keys(ls).forEach((k) => localStorage.setItem(k, ls[k])); }, {"assessmentTracker.flowPass":E.PASS, "assessmentTracker.source":"flow", "assessmentTracker.who":"SLT", "assessmentTracker.setupDone":"1", "assessmentTracker.toured":"1", "assessmentTracker.theme":theme});
    const pg = await ctx.newPage(); pg.on("pageerror", (e) => errs.push(e.message));
    await pg.goto("http://127.0.0.1:" + srv.address().port + "/");
    await pg.waitForFunction(() => window.eval("typeof sheetReady !== 'undefined' && sheetReady === true && !document.body.classList.contains('loading')"), null, {timeout:60000});
    await pg.evaluate((t) => window.eval(t + ";renderAll();"), TIDY);
    for(const tab of (process.env.TABS || "cur,subjdash,core").split(",")){
      const ms = await pg.evaluate((tab) => window.eval("(function(){const a=performance.now();switchTab('" + tab + "');return Math.round(performance.now()-a);})()"), tab);
      await pg.waitForTimeout(900); await pg.screenshot({path:path.join(out, tab + "-" + name + ".png"), fullPage:true});
      console.log(tab, name, "drawn in", ms, "ms, wider than the screen by", await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth), "errors", errs.length, errs[0] || "", await pg.evaluate(() => [...document.querySelectorAll(".renderfail")].map((x) => x.textContent).join()));
    }
    if(process.env.TABS) return; await pg.click("#tab-core .sjseg.well"); await pg.waitForTimeout(200); await pg.screenshot({path:path.join(out, "list-" + name + ".png")});
  }));
  await b.close(); process.exit(0);
});
