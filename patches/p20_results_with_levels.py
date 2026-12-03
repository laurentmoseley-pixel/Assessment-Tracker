import sys; sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
F = "d_app.js"
C = "a_head_css.html"

rp(F, 'const APP_BUILD = "42.11";', 'const APP_BUILD = "42.12";')
rp(F, """/* ===== CHANGELOG =====
   V42.11""", """/* ===== CHANGELOG =====
   V42.12
   - Enter data -> Levels (and Staff entry) shows the subject's assessments for the same drop beside the
     levels, such as Star Maths with Maths, so levels and test results go in one window. In All subjects,
     the tests linked to the subjects shown come after them.
   - Alternative assessment: an Alt button by any test result (Levels and Assessment results) records that
     the pupil did something else instead, such as a GCSE paper, with a note of what. It counts as done,
     so it never shows as missing, and it isn't scored. Undo takes it back. Saved as the result "ALT" with
     the note in its context; imports accept ALT too.
   V42.11""")

# an alternative assessment: done, not scored
rp(F, """function setResult(pupilId, assessmentId, dataPointId, value){""", """/* V42.12: an alternative assessment in place of a test (a GCSE paper, say): the result "ALT", with what they
   did instead in its context. It counts as done for missing results and is never scored. */
const RES_ALT = "ALT";
function resIsAlt(v){ return /^\\s*alt(ernative)?\\s*$/i.test(String(v == null ? "" : v)); }
function resAltNote(r){ return (r && r.ctx && r.ctx.alt) || ""; }
function resSetAlt(pid, aid, dpid, note){
  if(setResult(pid, aid, dpid, RES_ALT) === false) return false;
  const r = resultFor(pid, aid, dpid);
  if(r){ r.ctx = Object.assign({}, r.ctx || {}, {alt:String(note || "").slice(0, 80)}); markDirty(); }
  return true;
}
function resMaySilently(pid, aid, dpid){ if(!ENTRY_MODE) return true; const ids = entryScopeIds; return !!(ids && ids.pupils[pid] && ids.drops[dpid] && ids.assessments[aid]); }
function resForYear(p, a, ay){ const y = yearsList(a); return !y.length || y.indexOf(String(yearAt(p, ay)).replace(/[^0-9]/g, "")) >= 0; }
function resAltBtn(pid, aid, dpid, r){
  if(!resMaySilently(pid, aid, dpid)) return "";
  const alt = r && resIsAlt(r.value);
  return ' <button type="button" class="linkbtn small noprint resaltbtn" data-resalt="' + esc(pid + "|" + aid + "|" + dpid) + '" title="' + (alt ? 'Undo: back to an empty result' : 'They did an alternative assessment instead, such as a GCSE paper') + '">' + (alt ? 'Undo' : 'Alt') + '</button>';
}
/* one test result box, for the Levels page */
function resCellHtml(p, a, dp){
  const r = resultFor(p.id, a.id, dp.id), val = r ? r.value : "", key = p.id + "|" + a.id + "|" + dp.id;
  const may = resMaySilently(p.id, a.id, dp.id), alt = !!(r && resIsAlt(val));
  const ev = r ? evaluate(p, a, r, dp) : {status:"na", detail:""};
  const lab = esc(p.name + ", " + a.name + ", " + dp.name);
  let inp;
  if(alt) inp = '<span class="resalt" title="' + esc(ev.detail) + '">' + esc(resAltNote(r) || "Other assessment") + '</span> <span class="tag t-none">Alternative</span>';
  else if(!may) inp = '<span>' + esc(val || "—") + '</span>';
  else {
    const opts = entryOptions(a);
    inp = opts
      ? '<select data-resin="' + esc(key) + '" aria-label="' + lab + '">' + [""].concat(opts).concat(val !== "" && opts.indexOf(val) < 0 ? [val] : []).map(function(o){
          return '<option value="' + esc(o) + '"' + (o === val ? ' selected' : '') + '>' + esc(o === "" ? "\\u2014" : (a.type === "level" ? levelLabel(a, parseInt(o, 10)) : o)) + '</option>'; }).join("") + '</select>'
      : '<input class="resin" data-resin="' + esc(key) + '" value="' + esc(val) + '" ' + (a.type === "age" ? 'placeholder="8.06"' : 'inputmode="decimal"') + ' aria-label="' + lab + '" autocomplete="off" spellcheck="false">';
  }
  return '<span class="rescell">' + inp + (alt ? '' : ' <span data-resst="' + esc(key) + '">' + (r && val !== "" ? statusTag(ev.status) : '') + '</span>') + resAltBtn(p.id, a.id, dp.id, r) + '</span>';
}
function resInInput(t){
  const k = t.getAttribute("data-resin").split("|");
  setResult(k[0], k[1], k[2], t.value);
}
function resInChange(t){
  const k = t.getAttribute("data-resin").split("|");
  if(resIsAlt(t.value)){ resSetAlt(k[0], k[1], k[2], ""); markOthersStale(); renderPage(activeTab); renderShell(); return; }
  setResult(k[0], k[1], k[2], t.value);
  const p = byId(state.pupils, k[0]), a = byId(state.assessments, k[1]), d = byId(state.settings.dataPoints, k[2]), r = resultFor(k[0], k[1], k[2]);
  const st = document.querySelector('[data-resst="' + k.join("|") + '"]');
  if(st) st.innerHTML = r && p && a && d ? statusTag(evaluate(p, a, r, d).status) : '';
  markOthersStale(); renderShell();
}
document.addEventListener("click", function(e){
  const b = e.target && e.target.closest && e.target.closest("[data-resalt]");
  if(!b) return;
  e.preventDefault();
  const k = b.getAttribute("data-resalt").split("|"), pid = k[0], aid = k[1], dpid = k[2];
  const r = resultFor(pid, aid, dpid);
  const redraw = function(){ markOthersStale(); renderPage(activeTab); renderShell(); };
  if(r && resIsAlt(r.value)){ setResult(pid, aid, dpid, ""); redraw(); return; }
  const p = byId(state.pupils, pid), a = byId(state.assessments, aid), d = byId(state.settings.dataPoints, dpid);
  openModal({title:"Alternative assessment", body:
    '<p>' + esc(p ? p.name : "This pupil") + ' did something else instead of ' + esc(a ? a.name : "this test") + (d ? ' at ' + esc(d.name) : '') + '. It counts as done, so it won\\u2019t show as missing, and it isn\\u2019t scored.</p>' +
    (r && r.value !== "" ? '<p class="note warn">This replaces the result <strong>' + esc(r.value) + '</strong>.</p>' : '') +
    '<label class="fld" style="width:100%">What they did instead<input id="resAltNote" value="GCSE paper" maxlength="80"></label>',
    buttons:[["Cancel", null, "ghost"], ["Save", function(){ const n = document.getElementById("resAltNote"); resSetAlt(pid, aid, dpid, n ? n.value.trim() : ""); redraw(); }, ""]],
    onOpen:function(s){ const n = s.querySelector("#resAltNote"); if(n){ setTimeout(function(){ n.focus(); n.select(); }, 30); } }});
});
/* Enter and the arrows move down and up a column of test boxes, as they do for levels */
document.addEventListener("keydown", function(e){
  const el = e.target;
  if(!el || !el.classList || !el.classList.contains("resin")) return;
  if(e.key !== "Enter" && e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  e.preventDefault();
  const k = el.getAttribute("data-resin"), col = k.slice(k.indexOf("|") + 1), host = el.closest("table") || document;
  const list = Array.prototype.filter.call(host.querySelectorAll("input.resin"), function(x){ const kk = x.getAttribute("data-resin"); return kk.slice(kk.indexOf("|") + 1) === col; });
  const i = list.indexOf(el), step = (e.key === "ArrowUp" || (e.key === "Enter" && e.shiftKey)) ? -1 : 1, nx = list[i + step];
  const nk = nx ? nx.getAttribute("data-resin") : "";
  resInChange(el);
  const again = nk ? document.querySelector('input.resin[data-resin="' + nk + '"]') : null;
  if(again){ again.focus(); try { again.select(); } catch(x){} }
});
function setResult(pupilId, assessmentId, dataPointId, value){""")
rp(F, """  const out = {status:"na", display:"", detail:""};
  if(!result || result.value==="") return out;""", """  const out = {status:"na", display:"", detail:""};
  if(!result || result.value==="") return out;
  if(resIsAlt(result.value)){ out.status = "alt"; out.display = resAltNote(result) || "Other assessment"; out.detail = "Alternative assessment completed" + (resAltNote(result) ? ": " + resAltNote(result) : ""); return out; }""")
rp(F, """function compare(pupil, assessment, prev, cur, prevDp, curDp){""", """function compare(pupil, assessment, prev, cur, prevDp, curDp){
  if(resIsAlt(prev && prev.value) || resIsAlt(cur && cur.value)) return {status:"na", detail:""};""")
rp(F, """  const label = {concern:"Concern", watch:"Watch", secure:"Secure", na:"—"}[status] || "—";""", """  const label = {concern:"Concern", watch:"Watch", secure:"Secure", na:"—", alt:"Alternative"}[status] || "—";""")

# the Assessment results page: the Alt button, and an alternative shown as what they did
rp(F, """      let input;
      const opts = entryOptions(a);
      if(opts){""", """      let input;
      const opts = entryOptions(a);
      if(r && resIsAlt(val)){
        input = '<span class="resalt">' + esc(resAltNote(r) || "Other assessment") + '</span>';
      } else if(opts){""")
rp(F, """        '<td class="entrycell">'+input+'</td>'+
        '<td>'+(miss ? '<span class="tag t-missing">Missing</span>' : statusTag(ev.status))+'</td>'+""", """        '<td class="entrycell">'+input+resAltBtn(p.id, a.id, dp.id, r)+'</td>'+
        '<td>'+(miss ? '<span class="tag t-missing">Missing</span>' : statusTag(ev.status))+'</td>'+""")

# the Levels page: the subject's tests for the same drop beside the levels
rp(F, """  const tools = '<div class="row noprint" style="margin:0 0 8px;gap:8px"><button class="btn ghost sm" data-act="ce-fill-prev">""", """  /* V42.12: the tests linked to the subjects shown, for the same drop */
  const resAs = (kind === "level" || kind === "predicted") ? (state.assessments || []).filter(function(a){ const s = a.active !== false && asmSubjectId(a); return s && colSubs.some(function(x){ return x.id === s; }); }) : [];
  const resHead = resAs.map(function(a){ return '<th class="resh" title="' + esc(a.name + ', ' + dp.name) + '">' + esc(shortAsmName(a)) + '</th>'; }).join("");
  const resCells = function(p){ return resAs.map(function(a){ return '<td class="rescol">' + (resForYear(p, a, ay) ? resCellHtml(p, a, dp) : '<span class="cell-na" title="Not set for Year ' + esc(String(yearAt(p, ay))) + '">\\u2014</span>') + '</td>'; }).join(""); };
  const tools = '<div class="row noprint" style="margin:0 0 8px;gap:8px"><button class="btn ghost sm" data-act="ce-fill-prev">""")
rp(F, """      colSubs.map(function(s){ return '<th class="subj">'+esc(s.name)+'</th>'; }).join("")+'</tr></thead><tbody>'+""", """      colSubs.map(function(s){ return '<th class="subj">'+esc(s.name)+'</th>'; }).join("")+resHead+'</tr></thead><tbody>'+""")
rp(F, """'Doesn’t take this subject')+'">—</span>')+'</td>'; }).join("")+'</tr>';""", """'Doesn’t take this subject')+'">—</span>')+'</td>'; }).join("")+resCells(p)+'</tr>';""")
rp(F, """      '<th>'+esc(kind==="target" ? "Target" : dp.name)+'</th><th>Status</th>'+fwSuggestHead(su, kind)+'</tr></thead><tbody>'+""", """      '<th>'+esc(kind==="target" ? "Target" : dp.name)+'</th><th>Status</th>'+fwSuggestHead(su, kind)+resHead+'</tr></thead><tbody>'+""")
rp(F, """          '<td data-cest="'+p.id+'">'+st.html+'</td>'+fwSuggestCell(p, su, dp, kind)+'</tr>';""", """          '<td data-cest="'+p.id+'">'+st.html+'</td>'+fwSuggestCell(p, su, dp, kind)+resCells(p)+'</tr>';""")

# typing in a result box saves as it goes; leaving it shows its status
rp(F, """    if(t.hasAttribute("data-entry")){
      const a = byId(state.assessments, document.getElementById("entryAssessment").value);""", """    if(t.hasAttribute("data-resin")){ resInInput(t); return; }
    if(t.hasAttribute("data-entry")){
      const a = byId(state.assessments, document.getElementById("entryAssessment").value);""")
rp(F, """    if(t.hasAttribute("data-entry")){ renderEntry(); markOthersStale(); renderShell(); return; }""", """    if(t.hasAttribute("data-resin")){ resInChange(t); return; }
    if(t.hasAttribute("data-entry")){ renderEntry(); markOthersStale(); renderShell(); return; }""")

# imports take ALT
rp(F, """    if(st.numeric && num(v) == null){ checkMsg(ck, "error", "Results", r.__row,""", """    if(resIsAlt(v)){ r.PupilId = p; r.AssessmentId = a; r.DataDropId = d; r.ResultValue = RES_ALT; r.Title = uniqueId("re", cellText(r.ResultId), "re"); results.push(r); return; }
    if(st.numeric && num(v) == null){ checkMsg(ck, "error", "Results", r.__row,""")

rp(C, """.govcmp th{white-space:normal;vertical-align:bottom}""", """.govcmp th{white-space:normal;vertical-align:bottom}
.rescell{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}
input.resin{width:70px}
.resalt{font-size:12px;font-style:italic;color:var(--ink-soft)}
th.resh{border-left:2px solid var(--line-strong);white-space:nowrap}
td.rescol{border-left:2px solid var(--line-strong)}
.resaltbtn{font-size:12px}""")
print("p20 applied")
