/* V42.13: screenshots of a coverage subject (PSHE): the coverage view, sign off and the pupil profile, on screen and as printed. Made-up pupils only.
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
  const su = byId(state.subjects, "su_pshe"), taken = {};
  state.frameworks.push({id:"fw_cov", name:"PSHE coverage", subjectId:su.id, kind:"coverage", version:"1", active:true, levels:[
    {id:"lv_k2", name:"Key Stage 2 (ages 7–11)", map:"", equiv:"", statements:["Families and people who care for me","Caring friendships","Respectful relationships","Online relationships","Being safe"].map(function(t, k){ return {id:"k2_" + k, strand:"Relationships education", ref:"", text:t, key:false, ht:"", retired:false}; })},
    {id:"lv_k3", name:"Key Stage 3 (ages 11–14)", map:"", equiv:"", statements:["Families: marriage, civil partnership and stable relationships","Respectful relationships, including friendships","Online and media: rights and responsibilities","Being safe: consent and exploitation","Mental wellbeing: talking about emotions","Drugs, alcohol and tobacco: the facts and the law"].map(function(t, k){ return {id:"k3_" + k, strand:k < 4 ? "Relationships and sex education" : "Health education", ref:"", text:t, key:false, ht:"", retired:false}; })},
    {id:"lv_k4", name:"Key Stage 4 (ages 14–16)", map:"", equiv:"", statements:["Intimate and sexual relationships, including sexual health","Healthy lifestyles and first aid","Changing adolescent body"].map(function(t, k){ return {id:"k4_" + k, strand:"Health education", ref:"", text:t, key:false, ht:"", retired:false}; })}]});
  calcRev++; revision++;
  state.pupils.forEach(function(p, i){ ["k2_0","k2_1","k2_2","k3_0","k3_1","k3_4"].forEach(function(s, k){ if((i + k) % 3 !== 0) fwSet(p.id, "fw_cov", s, 3); }); });
  calcRev++; revision++; bigSaveOK = true; markDirty();
  window.__covPid = state.pupils.filter(function(p){ return covSchoolAge(p) === 13; })[0].id;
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
  await go("cov-view", {width:1300, height:1000}, async (pg) => {
    await pg.evaluate(() => window.eval('switchTab("fwcov"); fwcSel.fw = "fw_cov"; fwcSel.view = "cover"; fwcSel.year = ""; renderFwCov(); window.scrollTo(0, 0);'));
    await pg.waitForTimeout(300);
    await pg.addScriptTag({content:AXE}).catch(() => {});
    const v = await pg.evaluate(async () => { const r = await window.axe.run(document.querySelector("#fwcBody"), {runOnly:{type:"tag", values:["wcag2a","wcag2aa","wcag21aa"]}, resultTypes:["violations"]}); return r.violations.map((x) => x.id + ":" + x.nodes.length); });
    console.log("  axe", v.length ? v.join(" | ") : "0 violations");
    await pg.screenshot({path:path.join(outDir, "cov-view.png")});
  });
  await go("cov-signoff", {width:1300, height:800}, async (pg) => {
    await pg.evaluate(() => window.eval('switchTab("fwentry"); fwSel.fw = "fw_cov"; fwSel.level = ""; fwSel.year = "9"; renderFwEntry(); window.scrollTo(0, 0);'));
    await pg.waitForTimeout(300); await pg.screenshot({path:path.join(outDir, "cov-signoff.png")});
  });
  await go("cov-profile", {width:1200, height:900}, async (pg) => {
    await pg.evaluate(() => window.eval('switchTab("pupil"); renderProfile(); document.getElementById("profilePupil").value = window.__covPid; renderProfile(); const r = document.querySelector("tr[data-fwcov]"); if(r) r.scrollIntoView({block:"center"});'));
    await pg.waitForTimeout(300); await pg.screenshot({path:path.join(outDir, "cov-profile.png")});
  });
  await browser.close(); srv.close();
})();
