/* V43.15: pages that answered the same question are one page with views (SLT tracker only); Home's lists.
   Made-up pupils only. Run: TRACKER_DIR=../out/current node tests_joined.js */
"use strict";
const E = require("./env"), L = E.L, assert = require("assert");
let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log("  ✓ " + m); };
(async () => {
  const site = await E.seededSite(), t = await E.openSlt(site.sp);
  const j = (s) => JSON.parse(t.ev("(function(){" + s + "})()"));
  const pages = j(`const out = []; NAV_GROUPS.forEach(function(g){ visibleTabs(g).forEach(function(x){ out.push(x[0]); }); }); return JSON.stringify(out);`);
  ok(pages.length === 21, "21 pages in the menu: " + pages.length);
  ok(["subjdash", "core", "gaps", "compare", "entryprog", "aaaentry", "staff"].every((x) => !pages.includes(x)), "the joined pages have left the menu");
  ok(t.ev(`document.querySelector('nav#tabs button[data-group="staff"]').hidden`), "My classes is left to Staff entry");
  for(const [first, views, title] of [["cur", ["cur", "core", "subjdash"], "Subjects"], ["flags", ["flags", "gaps", "compare"], "Tests"]]) for(const v of views){
    const r = j(`switchTab("${v}"); const p = document.getElementById("tab-${v}"); return JSON.stringify({act:activeTab, hid:p.hidden, h:p.querySelector("h1").textContent, on:p.querySelector(".viewsw .on").getAttribute("data-view"), n:p.querySelectorAll(".viewsw").length, vs:[].map.call(p.querySelectorAll(".viewsw [data-view]"), function(b){ return b.getAttribute("data-view"); }), nav:document.querySelector("nav#tabs .active").getAttribute("data-group"), fail:!!p.querySelector(".renderfail")});`);
    assert.deepStrictEqual(r.vs, views); ok(r.act === v && !r.hid && r.on === v && r.n === 1 && r.h.indexOf(title) === 0 && !r.fail, title + ": the " + r.h + " view opens"); }
  /* filters follow */
  const go = (v) => `document.querySelector("#tab-" + activeTab + ' [data-view="${v}"]').click();`;
  let r = j(`switchTab("cur"); const s = document.getElementById("curYear"); s.value = "9"; curSubject = "su_maths"; renderCurriculum(); ${go("subjdash")} const a = {act:activeTab, sub:sdSubject, y:document.getElementById("sdYear").value}; ${go("core")} a.core = coreYear; ${go("cur")} a.back = document.getElementById("curYear").value; curSubject = ""; document.getElementById("curYear").value = ""; ${go("core")} a.clear = coreYear; return JSON.stringify(a);`);
  ok(r.act === "subjdash" && r.sub === "su_maths" && r.y === "9" && r.core === "9" && r.back === "9" && r.clear === "", "Subjects: the year group and subject stay as you change view, and clear with it");
  r = j(`switchTab("flags"); document.getElementById("flagYear").value = "8"; renderFlags(); ${go("gaps")} const a = {g:document.getElementById("gapYear").value}; ${go("compare")} a.c = document.getElementById("cmpYear").value; return JSON.stringify(a);`);
  ok(r.g === "8" && r.c === "8", "Tests: the year group stays as you change view");
  /* Flags: a line a pupil */
  r = j(`switchTab("flags"); document.getElementById("flagYear").value = ""; renderFlags(); const ids = [].map.call(document.querySelectorAll("#flagTable tbody tr"), function(x){ return x.querySelector("[data-goto-pupil]").getAttribute("data-goto-pupil"); }), rows = buildFlagRows().filter(function(x){ return x.eval.status === "concern" || x.eval.status === "watch" || x.cmp.status === "decline"; }), u = {}; rows.forEach(function(x){ u[x.pupil.id] = 1; });
    const short = !!document.querySelector(".flagt.short"); const b = document.querySelector('[data-act="flags-all"]'); if(b) b.click(); return JSON.stringify({n:ids.length, u:Object.keys(u).length, once:new Set(ids).size, li:document.querySelectorAll("#flagTable .flagl li").length, rows:rows.length, short:short, after:!!document.querySelector(".flagt.short")});`);
  ok(r.n === r.u && r.once === r.n && r.li === r.rows, "Flags: every pupil once (" + r.n + "), with every flagged result (" + r.rows + ")");
  ok(r.short && !r.after, "the first 25 pupils show, and the button shows the rest");
  /* where the others went */
  r = j(`switchTab("entryprog"); const a = {act:activeTab, open:document.getElementById("homeEntry").open, t:document.getElementById("entryProgBody").textContent.length}; switchTab("aaaentry"); a.aaa = activeTab; switchTab("staff"); a.staff = activeTab; return JSON.stringify(a);`);
  ok(r.act === "dashboard" && r.open && r.t > 200, "Entry progress opens out on Home"); ok(r.aaa === "aaa" && r.staff === "dashboard", "old links to Log AAA updates and My classes land on the board and Home");
  ok(t.ev(`(function(){ switchTab("aaa"); const b = document.querySelector("#aaaBoard [data-aaa-pupil]"); b.click(); return document.getElementById("drawer").classList.contains("open"); })()`), "clicking a pupil on the AAA board opens the update panel");
  ok(t.ev(`["Subjects", "Subjects: Core subjects", "Subjects: One subject", "Tests: Missing results", "Entry progress"].every(function(n){ return cmdItems().some(function(x){ return x.label === n; }); })`), "search still finds each of them by name");
  ok(t.ev(`(function(){ switchTab("quals"); document.querySelector('#tab-quals [data-tab-go="qualentry"]').click(); const a = activeTab; document.querySelector('#tab-qualentry [data-tab-go="quals"]').click(); return a === "qualentry" && activeTab === "quals"; })()`), "the two Qualifications pages link to each other");
  /* Home: every figure opens its pupils */
  t.ev(`closeDrawer && closeDrawer(); switchTab("dashboard"); heroRev = -1; renderHomeHero();`); await L.until(() => t.ev(`!!document.querySelector("#homeHero .homepic .sjseg")`), 20000);
  r = j(`const out = {n:0, bad:[]}; [].forEach.call(document.querySelectorAll("#tab-dashboard [data-who]"), function(b){ const W = WHO[b.getAttribute("data-who")]; out.n++; if(!W || !W.list.length){ out.bad.push(b.textContent); return; } b.click(); if(document.querySelectorAll("#modalScrim .whotable tbody tr").length !== W.list.length) out.bad.push(W.title); closeModal(true); }); return JSON.stringify(out);`);
  ok(r.n > 30 && !r.bad.length, "Home: all " + r.n + " figures and colours open their pupils" + r.bad.join("|"));
  t.close();
  /* Staff entry is as it was */
  const s = await E.openStaff(site.sp, "st_104");
  ok(s.ev(`VIEW_SETS.length === 0 && !document.querySelector(".viewsw") && (function(){ switchTab("aaaentry"); return activeTab === "aaaentry"; })()`), "Staff entry keeps its own pages");
  s.close(); console.log(pass + " checks passed"); process.exit(0);
})().catch((e) => { console.error("FAILED", e && e.stack || e); process.exit(1); });
