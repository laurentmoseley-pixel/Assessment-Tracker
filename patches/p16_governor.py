import sys; sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
F = "d_app.js"
B = "b_body.html"
C = "a_head_css.html"

rp(F, """     The case study is no longer on the pupil page, which links to it instead.
   V42.7""", """     The case study is no longer on the pupil page, which links to it instead.
   - Summary for governors, worked out from the data: a headline, findings with their evidence, what
     followed each intervention on the timeline, answers to the questions governors ask (attending?
     safer? progress as expected, against before joining and against other pupils? lasting? what next?)
     and the gaps in the evidence. Print for governors leaves the name out.
   V42.7""")
rp(F, '''function pctxShortTerm(r){ return r.period.slice(0, 3) + " " + String(r.year).slice(2); }''', '''function pctxShortTerm(r){ return r.period + " " + r.year; }''')

# the summary, at the top of the case study
rp(F, '''    '<h3>Progress since ' + esc(fmtDate(from) || "the start") + '</h3><div class="kpis">' +''', '''    caseGovernorHtml(p, F, cs, notes) +
    '<h3>Progress since ' + esc(fmtDate(from) || "the start") + '</h3><div class="kpis">' +''')
# what followed each update on the timeline
rp(F, '''  const tl = notes.map(function(n){ const d = n.data || {}; return {d:d.d || "", cls:"", html:'<strong>' + esc(fmtDate(d.d || "")) + '</strong>' + (d.by ? ' <span class="muted small">' + esc(d.by) + '</span>' : '') +
      ' <button class="linkbtn small noprint" data-case-del="' + esc(n.id) + '" aria-label="Remove this update">Remove</button><br>' + esc(d.t || "").replace(/\\n/g, "<br>")}; })''',
'''  const tl = notes.map(function(n){ const d = n.data || {}, after = caseAfter(F, d.d || ""); return {d:d.d || "", cls:"", html:'<strong>' + esc(fmtDate(d.d || "")) + '</strong>' + (d.by ? ' <span class="muted small">' + esc(d.by) + '</span>' : '') +
      ' <button class="linkbtn small noprint" data-case-del="' + esc(n.id) + '" aria-label="Remove this update">Remove</button><br>' + esc(d.t || "").replace(/\\n/g, "<br>") +
      (after ? '<br><span class="small casefollow">Since then: ' + esc(after) + '</span>' : '')}; })''')
rp(F, '''  if(act === "print-case"){ try { window.print(); } catch(e){} return true; }''', '''  if(act === "print-case"){ try { window.print(); } catch(e){} return true; }
  if(act === "print-case-gov"){
    const was = caseAnon; caseAnon = true; renderCases();
    document.body.classList.add("print-gov");
    const done = function(){ window.removeEventListener("afterprint", done); document.body.classList.remove("print-gov"); if(caseAnon !== was){ caseAnon = was; renderCases(); } };
    window.addEventListener("afterprint", done);
    try { window.print(); } catch(e){}
    setTimeout(done, 2000);
    return true;
  }''')
rp(B, '''        <button class="btn subtle" data-act="print-case"><svg class="ic sm"><use href="#i-print"/></svg>Print</button></div></div>
    <div class="panel"><div id="caseBody"></div></div>''', '''        <button class="btn subtle" data-act="print-case"><svg class="ic sm"><use href="#i-print"/></svg>Print</button>
        <button class="btn subtle" data-act="print-case-gov"><svg class="ic sm"><use href="#i-print"/></svg>Print for governors</button></div></div>
    <div class="panel"><div id="caseBody"></div></div>''')
rp(C, '''.casehdr{display:flex;''', '''.govsum{border:1px solid var(--line);border-left:4px solid var(--brand);border-radius:12px;padding:14px 16px;margin:10px 0 18px;background:var(--panel)}
.govsum h3{margin:0 0 6px}
.govhead{font-size:15px;line-height:1.5;margin:0 0 10px}
.govlist{list-style:none;margin:0;padding:0}
.govlist li{display:flex;gap:10px;align-items:flex-start;margin:0 0 8px;line-height:1.45}
.govlist .gi{flex:0 0 22px;height:22px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:700}
.gi.g-good{background:var(--secure-bg);color:var(--secure)}.gi.g-watch{background:var(--watch-bg);color:var(--watch)}.gi.g-concern{background:var(--concern-bg);color:var(--concern)}.gi.g-info{background:var(--hover);color:var(--ink-soft)}
.govqa dt{font-weight:600;margin-top:8px}.govqa dd{margin:2px 0 0 0}
.casefollow{color:var(--ink-soft)}
.casehdr{display:flex;''')

rp(F, '''function caseOnClick(e){''', r'''/* ----- V42.8: the intelligence. Everything here is worked out from the tracker's own figures. ----- */
/* what followed a date: the last attendance figure before it against the latest after it, and the same for RPIs */
function caseAfter(F, d){
  if(!d) return "";
  const bits = [];
  const ab = F.att.filter(function(x){ return x.d < d; }), aa = F.att.filter(function(x){ return x.d >= d; });
  if(ab.length && aa.length){ const a = ab[ab.length - 1].r.num, z = aa[aa.length - 1].r.num; if(a !== z) bits.push("attendance " + pctxPct(a) + " → " + pctxPct(z)); }
  const rb = F.rpi.filter(function(x){ return x.d < d; }), ra = F.rpi.filter(function(x){ return x.d >= d; });
  if(rb.length && ra.length){ const a = rb[rb.length - 1].r.num, z = ra[ra.length - 1].r.num; if(a !== z) bits.push("RPIs " + a + " → " + z + " a term"); }
  return bits.join(", ");
}
/* average levels a year across subjects, between a start date and now */
function casePace(pid, from, idx){
  const ps = [];
  (state.subjects || []).forEach(function(su){
    if(!su.active) return;
    const ser = levelSeries(pid, su.id, idx); if(ser.length < 2) return;
    const before = ser.filter(function(x){ return from && String(x.dp.date) <= from; });
    const a = before.length ? before[before.length - 1] : ser[0], z = ser[ser.length - 1];
    if(a === z) return;
    const yrs = yearsBetween(a.dp.date, z.dp.date), sa = resultScore(a.r), sz = resultScore(z.r);
    if(yrs >= 0.25 && sa != null && sz != null) ps.push((sz - sa) / yrs);
  });
  return ps.length ? ps.reduce(function(s, v){ return s + v; }, 0) / ps.length : null;
}
function caseInsights(p, F, cs, notes){
  const out = {head:[], find:[], qa:[], gaps:[]}, idx = curIndex(), rate = curCfg().rate;
  const pct = function(v){ return pctxPct(v); }, r1 = function(v){ return Math.round(v * 100) / 100; };
  const since = F.from ? "since " + fmtDate(F.from) : "since the case study began";
  const months = F.from ? Math.max(0, Math.round((yearsBetween(F.from, todayIso()) || 0) * 12)) : null;
  /* attendance */
  const A = F.attA, Z = F.attB, attIn = F.att.filter(function(x){ return !F.from || x.d >= F.from; });
  let attAns = "";
  if(A && Z && A !== Z){
    const d = Math.round((Z.r.num - A.r.num) * 10) / 10;
    const crossed = A.r.num < 90 && Z.r.num >= 90, fell = A.r.num >= 90 && Z.r.num < 90;
    const tone = d >= 2 ? "good" : (d <= -2 ? "concern" : "info");
    out.find.push({t:tone, h:"Attendance " + (d > 0 ? "up " + d + " points" : (d < 0 ? "down " + Math.abs(d) + " points" : "unchanged")),
      x:pct(A.r.num) + " (" + pctxShortTerm(A.r) + ") to " + pct(Z.r.num) + " (" + pctxShortTerm(Z.r) + ")" + (crossed ? ", out of persistent absence" : (fell ? ", now below 90% (persistent absence)" : ""))});
    if(Math.abs(d) >= 2) out.head.push("attendance has " + (d > 0 ? "risen" : "fallen") + " from " + pct(A.r.num) + " to " + pct(Z.r.num) + (crossed ? ", out of persistent absence" : ""));
    attAns = (d > 0 ? "Yes. " : (d < 0 ? "No. " : "About the same. ")) + "From " + pct(A.r.num) + " to " + pct(Z.r.num) + ".";
  } else if(Z){ attAns = "Latest figure " + pct(Z.r.num) + " (" + pctxShortTerm(Z.r) + "); nothing earlier to compare with."; }
  /* how they compare with other pupils in the same period */
  if(Z){
    const same = (state.pctx || []).filter(function(r){ return r.kind === "att" && r.year === Z.r.year && r.period === Z.r.period && r.num != null && r.pupilId !== p.id; });
    if(same.length >= 4){
      const below = same.filter(function(r){ return r.num < Z.r.num; }).length, avg = same.reduce(function(s, r){ return s + r.num; }, 0) / same.length;
      out.find.push({t:Z.r.num >= avg ? "good" : "info", h:"Attendance against other pupils", x:pct(Z.r.num) + " in " + pctxShortTerm(Z.r) + ", against a school average of " + pct(avg) + ": higher than " + below + " of " + same.length + " pupils"});
      attAns += " The school average then was " + pct(avg) + ".";
    }
  }
  if(attAns) out.qa.push({q:"Are they in school more?", a:attAns});
  /* RPIs */
  const RA = F.rpiA, RZ = F.rpiB;
  let rpiAns = "";
  if(RA && RZ && RA !== RZ){
    const d = RZ.r.num - RA.r.num, pc = RA.r.num ? Math.round(-d / RA.r.num * 100) : null;
    out.find.push({t:d < 0 ? "good" : (d > 0 ? "concern" : "info"), h:d < 0 ? "Fewer RPIs" + (pc ? " (down " + pc + "%)" : "") : (d > 0 ? "More RPIs" : "RPIs unchanged"),
      x:RA.r.num + " in " + pctxShortTerm(RA.r) + " to " + RZ.r.num + " in " + pctxShortTerm(RZ.r)});
    if(d < 0) out.head.push("restrictive physical interventions have fallen from " + RA.r.num + " to " + RZ.r.num + " a term");
    rpiAns = (d < 0 ? "Fewer RPIs: " : (d > 0 ? "No: more RPIs, " : "No change: ")) + RA.r.num + " a term (" + pctxShortTerm(RA.r) + ") to " + RZ.r.num + " (" + pctxShortTerm(RZ.r) + ").";
  } else if(RZ) rpiAns = RZ.r.num + " RPIs in " + pctxShortTerm(RZ.r) + "; nothing earlier to compare with.";
  if(rpiAns) out.qa.push({q:"Are they safer and better regulated?", a:rpiAns + " RPIs are a sign of dysregulation, not the whole picture: read with the timeline."});
  /* progress in levels, against what is expected, before joining, and other pupils */
  const pace = casePace(p.id, F.from, idx);
  let progAns = "";
  if(F.subs.length){
    const steps = F.subs.reduce(function(s, x){ return s + x.steps; }, 0);
    const ranked = F.subs.filter(function(x){ return x.pace != null; }).slice().sort(function(a, b){ return b.pace - a.pace; });
    if(pace != null){
      const vs = pace >= rate ? "at or above" : (pace >= rate * 0.75 ? "a little below" : "below");
      out.find.push({t:pace >= rate ? "good" : (pace >= rate * 0.75 ? "watch" : "concern"), h:"Progress " + vs + " what we expect",
        x:r1(pace) + " levels a year on average across " + F.subs.length + " subject" + (F.subs.length === 1 ? "" : "s") + " (" + (steps >= 0 ? "+" : "") + steps + " steps), against an expected " + rate + " a year"});
      progAns = r1(pace) + " levels a year against the " + rate + " we expect";
      if(pace >= rate) out.head.push("they are making progress at " + r1(pace) + " levels a year, " + (pace >= rate * 1.2 ? "faster than" : "in line with") + " the " + rate + " we expect");
    }
    const pm = typeof pupilMetrics === "function" ? pupilMetrics(p, idx) : null;
    if(pm && pm.preRate != null && pm.rmsRate != null && pm.preRate > 0){
      const k = pm.rmsRate / pm.preRate;
      out.find.push({t:k >= 1.2 ? "good" : (k < 0.9 ? "watch" : "info"), h:k >= 1.2 ? "Faster progress than before they joined" : "Progress compared with before they joined",
        x:r1(pm.rmsRate) + " levels a year at " + schoolShort() + " against " + r1(pm.preRate) + " a year before" + (k >= 1.2 ? " (" + (Math.round(k * 10) / 10) + " times as fast)" : "")});
      if(k >= 1.5) out.head.push("their progress here is " + (Math.round(k * 10) / 10) + " times the rate before they joined");
      progAns += (progAns ? "; " : "") + r1(pm.rmsRate) + " a year here against " + r1(pm.preRate) + " before joining";
    }
    if(pace != null){
      const others = state.pupils.filter(function(q){ return q.id !== p.id; }).map(function(q){ return casePace(q.id, F.from, idx); }).filter(function(v){ return v != null; });
      if(others.length >= 4){
        const slower = others.filter(function(v){ return v < pace; }).length;
        out.find.push({t:slower >= others.length / 2 ? "good" : "info", h:"Progress against other pupils", x:"Over the same period, faster than " + slower + " of " + others.length + " pupils with levels to compare"});
        progAns += (progAns ? "; " : "") + "faster than " + slower + " of " + others.length + " pupils over the same time";
      }
    }
    if(ranked.length >= 2){
      const top = ranked[0], low = ranked[ranked.length - 1];
      out.find.push({t:"info", h:"Strongest and slowest subjects", x:top.su.name + " (" + r1(top.pace) + " a year, " + top.a.label + " to " + top.z.label + ")" + (low !== top ? "; slowest " + low.su.name + " (" + r1(low.pace) + " a year)" : "")});
    }
  }
  if(F.secZ > F.secA) out.find.push({t:"good", h:(F.secZ - F.secA) + " curriculum statement" + (F.secZ - F.secA === 1 ? "" : "s") + " secured " + since, x:F.secZ + " secure in all"});
  const qa = F.quals.filter(function(x){ return x.achieved; });
  if(qa.length){ out.find.push({t:"good", h:qa.length + " qualification" + (qa.length === 1 ? "" : "s") + " achieved", x:qa.map(function(x){ return qualTitle(x.q); }).join("; ")}); out.head.push("they have achieved " + qa.map(function(x){ return qualTitle(x.q); }).join(" and ")); }
  if(F.pwA && F.pwZ && F.pwA !== F.pwZ){
    const better = PATHWAYS.indexOf(F.pwZ) < PATHWAYS.indexOf(F.pwA);
    out.find.push({t:better ? "good" : "watch", h:"AAA pathway: " + PATHWAY_LABELS[F.pwA] + " → " + PATHWAY_LABELS[F.pwZ], x:better ? "moved towards Attain" : "moved away from Attain"});
  }
  if(progAns) out.qa.push({q:"Are they making the progress we would expect?", a:progAns.charAt(0).toUpperCase() + progAns.slice(1) + "."});
  /* is it lasting: the last two figures */
  const last2 = function(list){ return list.length >= 2 ? [list[list.length - 2].r.num, list[list.length - 1].r.num] : null; };
  const la = last2(F.att), lr = last2(F.rpi), lastBits = [];
  if(la) lastBits.push(la[1] >= la[0] ? "attendance held or rose in the latest period (" + pct(la[0]) + " → " + pct(la[1]) + ")" : "attendance dipped in the latest period (" + pct(la[0]) + " → " + pct(la[1]) + ")");
  if(lr) lastBits.push(lr[1] <= lr[0] ? "RPIs held or fell in the latest term (" + lr[0] + " → " + lr[1] + ")" : "RPIs rose in the latest term (" + lr[0] + " → " + lr[1] + ")");
  if(lastBits.length){
    const dip = (la && la[1] < la[0]) || (lr && lr[1] > lr[0]);
    out.qa.push({q:"Is the improvement lasting?", a:lastBits.join("; ") + "." + (dip ? " Worth asking what changed." : "")});
    if(dip) out.find.push({t:"watch", h:"A recent dip", x:lastBits.filter(function(b){ return /dipped|rose in the latest term/.test(b); }).join("; ")});
  }
  /* what seems to have made a difference */
  const inside = notes.filter(function(n){ const d = (n.data || {}).d || ""; return !F.from || d >= F.from; });
  const eff = inside.slice().reverse().map(function(n){ const d = n.data || {}; return {n:n, a:caseAfter(F, d.d || "")}; }).filter(function(x){ return x.a; });
  if(eff.length){
    out.find.push({t:"info", h:"What followed the support", x:eff.slice(0, 3).map(function(x){ const t = String(x.n.data.t || ""); return "after “" + (t.length > 60 ? t.slice(0, 57) + "…" : t) + "” (" + fmtDate(x.n.data.d) + "): " + x.a; }).join("; ") + ". These show what happened next, not proof of cause."});
  }
  const s = (cs.data && cs.data.s) || {};
  out.qa.push({q:"What happens next, and who is responsible?", a:s.next ? s.next : "Not written yet: add it under Next steps."});
  /* gaps in the evidence */
  if(!F.att.length) out.gaps.push("No attendance figures: import them from Pupils → Pupil list.");
  else if(!attIn.length) out.gaps.push("No attendance figures since the case study began.");
  if(!F.rpi.length) out.gaps.push("No RPI figures. If there have been none, record 0 for each term so the case study can show it.");
  const dropsSince = F.subs.length ? Math.max.apply(null, F.subs.map(function(x){ return x.ser.filter(function(y){ return !F.from || String(y.dp.date) > F.from; }).length; })) : 0;
  if(!F.subs.length) out.gaps.push("No levels recorded yet.");
  else if(dropsSince < 2) out.gaps.push("Only " + dropsSince + " data drop since the start, so progress in levels is an early read.");
  if(months != null && months < 6) out.gaps.push("The case study began " + months + " month" + (months === 1 ? "" : "s") + " ago: too soon to judge impact firmly.");
  ["start", "impact", "next"].forEach(function(k){ if(!String(s[k] || "").trim()) out.gaps.push("“" + PCTX_CASE.filter(function(c){ return c[0] === k; })[0][1] + "” is empty."); });
  const lastNote = notes[0] ? (notes[0].data || {}).d : "";
  if(!lastNote) out.gaps.push("No updates on the timeline yet.");
  else if(yearsBetween(lastNote, todayIso()) > 0.25) out.gaps.push("The last update was on " + fmtDate(lastNote) + ", over three months ago.");
  return out;
}
function caseGovernorHtml(p, F, cs, notes){
  const I = caseInsights(p, F, cs, notes);
  const who = caseAnon ? "This pupil" : String(p.name).split(" ")[0];
  const head = I.head.length ? who + " " + (F.from ? "since " + fmtDate(F.from) : "") + ": " + I.head.slice(0, 3).join("; ") + "." : "Not enough figures yet to sum up their progress. The gaps below say what would help.";
  const icon = {good:"✓", watch:"!", concern:"×", info:"i"};
  return '<div class="govsum"><h3>Summary for governors</h3><p class="govhead">' + esc(head) + '</p>' +
    (I.find.length ? '<ul class="govlist">' + I.find.map(function(f){ return '<li><span class="gi g-' + f.t + '" aria-hidden="true">' + icon[f.t] + '</span><span><strong>' + esc(f.h) + '.</strong> ' + esc(f.x) + '</span></li>'; }).join("") + '</ul>' : '') +
    '<details open class="mt"><summary><strong>Questions governors may ask</strong></summary><dl class="govqa">' + I.qa.map(function(x){ return '<dt>' + esc(x.q) + '</dt><dd>' + esc(x.a) + '</dd>'; }).join("") + '</dl></details>' +
    (I.gaps.length ? '<details class="mt noprint"' + (I.gaps.length <= 3 ? ' open' : '') + '><summary><strong>Gaps in the evidence</strong> <span class="muted small">(' + I.gaps.length + ')</span></summary><ul class="small">' + I.gaps.map(function(g){ return '<li>' + esc(g) + '</li>'; }).join("") + '</ul></details>' : '') +
    '<p class="hint" style="margin:8px 0 0">Worked out from the tracker’s figures. The story below gives the context only people can.</p></div>';
}
function caseOnClick(e){''')
print("p16 applied")
