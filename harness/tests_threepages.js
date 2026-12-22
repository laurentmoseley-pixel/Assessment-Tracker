/* V43.16: Before vs at, AAA & progress and Qualifications: every figure, colour, line and ribbon opens its pupils, by mouse
   and by keyboard; Qualifications shows the one picked and keeps it. Run: TRACKER_DIR=../out/current node tests_threepages.js */
"use strict";
process.env.TZ = process.env.TZ || "Europe/London";
const E = require("./env"), awkward = require("./awkward");
let fails = 0, n = 0; const ok = (c, m) => { n++; if(!c) fails++; console.log((c ? "ok   " : "FAIL ") + m); };
(async () => {
  const site = await E.seededSite({model:awkward(1)}), t = await E.openSlt(site.sp), j = (c) => JSON.parse(t.ev(`(function(){ ${c} })()`));
  for(const [tab, least] of [["rms", 40], ["aaaprog", 60], ["quals", 60]]){
    const r = j(`switchTab("${tab}"); document.querySelectorAll("#tab-${tab} details").forEach(function(d){ d.open = true; }); const bad = []; let k = 0;
      document.querySelectorAll("#tab-${tab} [data-who]").forEach(function(b, i){ const W = WHO[b.getAttribute("data-who")]; k++; if(!W){ bad.push("no list: " + b.textContent); return; }
        if(i % 2 && b.getAttribute("role") === "button") b.dispatchEvent(new KeyboardEvent("keydown", {key:"Enter", bubbles:true})); else b.dispatchEvent(new MouseEvent("click", {bubbles:true}));
        const rows = document.querySelectorAll("#modalBody .whotable tbody tr").length, txt = document.getElementById("modalBody").textContent; if(rows !== W.list.length || !rows || /undefined|NaN|\\[object/.test(txt)) bad.push(W.title + ": " + rows + " of " + W.list.length); closeModal(); });
      return JSON.stringify({k:k, bad:bad, junk:/undefined|NaN|\\[object/.test(document.getElementById("tab-${tab}").textContent)});`);
    ok(r.k >= least && !r.bad.length, tab + ": " + r.k + " figures each open their pupils" + (r.bad.length ? ": " + r.bad.slice(0, 3).join("; ") : "")); ok(!r.junk, tab + ": no broken text");
  }
  let r = j(`const o = []; const ks = [].map.call(document.querySelectorAll("#qualsBody .qln"), function(b){ return b.getAttribute("data-qlpick"); }); ks.forEach(function(k){ document.querySelector('.qln[data-qlpick="' + k + '"]').click(); o.push([document.querySelector('.qln[data-qlpick="' + k + '"] strong').textContent, document.querySelector("#qlOne h2").textContent, document.querySelectorAll('.qln[aria-pressed="true"]').length]); }); renderQuals(); return JSON.stringify({o:o, keep:document.querySelector("#qlOne h2").textContent});`);
  ok(r.o.length > 8 && r.o.every((x) => x[0] === x[1] && x[2] === 1) && r.keep === r.o[r.o.length - 1][1], "Qualifications shows the one picked, one at a time, and keeps it");
  r = j(`document.getElementById("qlType").value = "btec"; renderQuals(); const a = [document.querySelectorAll("#qualsBody .qln").length, document.querySelector("#qlOne h2").textContent]; document.getElementById("qlType").value = ""; document.getElementById("qlFind").value = "zzz"; renderQuals(); a.push(document.getElementById("qualsBody").textContent.indexOf("Nothing matches") >= 0); document.getElementById("qlFind").value = ""; renderQuals(); return JSON.stringify(a);`);
  ok(r[0] === 2 && /BTEC/.test(r[1]) && r[2], "Type and Find narrow the list and the one shown");
  r = j(`const o = {}; ["3", "11"].forEach(function(y){ rmsYear = y; progYear = y; switchTab("rms"); renderRms(); switchTab("aaaprog"); renderAaaProgress(); o[y] = [document.getElementById("rmsBody").textContent, document.getElementById("progBody").textContent].map(function(x){ return x.length > 40 && !/undefined|NaN/.test(x); }); }); rmsYear = ""; progYear = ""; return JSON.stringify(o);`);
  ok(r["3"].concat(r["11"]).every(Boolean), "one year group at a time draws cleanly, with and without pathways");
  t.close(); console.log(n - fails + " passed, " + fails + " failed"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error("FAILED", e && e.stack || e); process.exit(1); });
