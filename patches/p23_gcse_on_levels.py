import sys; sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
F = "d_app.js"

rp(F, 'const APP_BUILD = "42.14";', 'const APP_BUILD = "42.15";')
rp(F, """/* ===== CHANGELOG =====
   V42.14""", """/* ===== CHANGELOG =====
   V42.15
   - Enter levels: a pupil on GCSE grades in a subject now gets a GCSE grade box there (GCSE grade
     now, for the drop), the same record as their GCSE page under Qualifications, so staff can type
     it in either place and it shows in both. Before, they had no box, and "Include GCSE years for
     levels" gave them a level box whose value didn't count once a GCSE grade existed. That tick box
     is gone.
   - Data checks: levels recorded for pupils who were on GCSE grades in that subject, with no GCSE
     grade now for the same drop, can be moved into GCSE grade now (one at a time or all at once).
   V42.14""")

# the tick box goes
rp("b_body.html", """        <label class="fld" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="ceAllYears">Include GCSE years for levels</label>
""", "")
rp(F, """  const allYrs = document.getElementById("ceAllYears").checked;""",
"""  const allYrs = false;      /* V42.15: pupils on GCSE grades get a GCSE box here, not a level box */""")

# everyone who takes the subject; a pupil on GCSE grades (where the subject has a GCSE page) gets a GCSE box
rp(F, """  const fits = function(p, s){ return mayEnter(p, s) && takesLevels(p, s, ay) && (kind!=="level" ? usesGcse(p, ay, s.id) : (!usesGcse(p, ay, s.id) || allYrs || !gPage[s.id])); };""",
"""  const fits = function(p, s){ return mayEnter(p, s) && takesLevels(p, s, ay) && (kind!=="level" ? usesGcse(p, ay, s.id) : true); };
  /* V42.15: on GCSE grades in this subject: the box is their GCSE grade now for this drop, the same
     record as the GCSE page under Qualifications */
  const gcseBox = function(p, s){ return kind === "level" && !!gPage[s.id] && usesGcse(p, ay, s.id); };
  const prevOfKind = function(pid, sid, k){ for(let i=pos-1;i>=0;i--){ const x = curGet(idx, pid, sid, dps[i].id, k); if(x) return x; } return null; };""")
rp(F, """      if(qf){ if(!qualGradeIn) return false; const own = qualOwnAt(p.id, qf.q.id, dp.id); return !(own && own.grade); }
      return !curGet(idx, p.id, s.id, dpForKind, kind); }); });""",
"""      if(qf){ if(!qualGradeIn) return false; const own = qualOwnAt(p.id, qf.q.id, dp.id); return !(own && own.grade); }
      if(gcseBox(p, s)) return !curGet(idx, p.id, s.id, dp.id, "predicted");
      return !curGet(idx, p.id, s.id, dpForKind, kind); }); });""")
rp(F, """  /* V42.2: pupils on GCSE grades here are entered under Qualifications; say so, with a way there */
  const seenG = {};
  const gcseHere = kind==="level" && !allYrs ? state.pupils.filter(function(p){
    if(seenG[p.id]) return false; seenG[p.id] = true;
    return (!ySel.value || String(p.year)===ySel.value) && (!gSel.value || p.group===gSel.value) && (grid ? subs : [su]).some(function(s){ return gPage[s.id] && mayEnter(p, s) && takesLevels(p, s, ay) && usesGcse(p, ay, s.id); });
  }).length : 0;""",
"""  /* V42.15: pupils on GCSE grades here get a GCSE box; say so, with a way to their GCSE page for targets and exam results */
  const gcseHere = pupils.filter(function(p){ return colSubs.some(function(s){ return fits(p, s) && !qualHere(p, s) && gcseBox(p, s); }); }).length;""")
rp(F, """    host.innerHTML = '<div class="empty">'+(gcseHere
      ? 'No pupils on levels here. '+gcseHere+' pupil'+(gcseHere===1?' is':'s are')+' on GCSE grades: '+gcseGoBtn+', or tick <em>Include GCSE years for levels</em>.' : 'No pupils match.')+'</div>';""",
"""    host.innerHTML = '<div class="empty">No pupils match.</div>';""")
rp(F, """    const cur = curGet(idx, p.id, s.id, dpForKind, kind);
    const prev = prevOf(p.id, s.id);
    const st = ceStatus(p, s, dp, kind, idx);
    return '<input class="lvlin'+""",
"""    if(gcseBox(p, s)){
      const gc = curGet(idx, p.id, s.id, dp.id, "predicted"), gp = prevOfKind(p.id, s.id, "predicted"), gs = ceStatus(p, s, dp, "predicted", idx);
      return '<span style="white-space:nowrap"><input class="lvlin gcsein'+(gs.cls ? ' '+gs.cls : '')+'" data-curin="1" data-ctx="predicted|'+dp.id+'" data-pid="'+p.id+'" data-sid="'+s.id+'" data-row="'+row+'" data-col="'+col+'"'+
        ' value="'+esc(gc ? gc.value : "")+'" placeholder="'+esc(grid && gp ? gp.value : "")+'" data-prev="'+esc(gp ? gp.value : "")+'"'+
        ' autocomplete="off" spellcheck="false" maxlength="5" title="'+esc(gs.title || "GCSE grade now (9\\u20131 or U): the same grade as on the GCSE page under Qualifications")+'" aria-label="'+esc(p.name+" "+s.name+", GCSE grade now")+'">'+
        ' <span class="muted gcsetag" style="font-size:11px">GCSE</span></span>';
    }
    const cur = curGet(idx, p.id, s.id, dpForKind, kind);
    const prev = prevOf(p.id, s.id);
    const st = ceStatus(p, s, dp, kind, idx);
    return '<input class="lvlin'+""")
rp(F, """    (gcseHere ? '<p class="hint noprint" style="margin:0 0 8px">'+gcseHere+' pupil'+(gcseHere===1?'':'s')+' here '+(gcseHere===1?'is':'are')+' on GCSE grades: '+gcseGoBtn+'.</p>' : '');""",
"""    (gcseHere ? '<p class="hint noprint" style="margin:0 0 8px">'+gcseHere+' pupil'+(gcseHere===1?'':'s')+' here '+(gcseHere===1?'is':'are')+' on GCSE grades: '+(gcseHere===1?'their box is marked':'their boxes are marked')+' <strong>GCSE</strong> and take a GCSE grade now (9\\u20131 or U), the same grade as under Qualifications. For targets and exam results, '+gcseGoBtn+'.</p>' : '');""")
rp(F, """      pupils.map(function(p, r){
        const prev = prevOf(p.id, su.id);
        let extra = "";
        if(kind==="level"){""",
"""      pupils.map(function(p, r){
        const prev = prevOf(p.id, su.id);
        let extra = "";
        const onG = gcseBox(p, su);
        if(onG){
          const t = curGet(idx, p.id, su.id, "", "target"), gp = prevOfKind(p.id, su.id, "predicted");
          extra = '<td><span class="muted sm">GCSE target</span> '+(t ? esc(t.value) : '<span class="muted">none</span>')+'</td><td class="muted">'+(gp ? esc(gp.value) : '\\u2014')+'</td>';
        } else if(kind==="level"){""")
rp(F, """        const st = qf ? ceQualStatus(p, qf, dp) : ceStatus(p, su, dp, kind, idx);
        if(qf) extra = extra.replace(/<td[^>]*>[\\s\\S]*?<\\/td>/g, '<td class="muted">—</td>');
        return '<tr class="'+st.rowCls+'" data-cerow="'+p.id+'"><td>'+esc(p.name)+'</td><td>'+esc(yearAt(p, ay))+'</td>'+extra+
          '<td class="entrycell">'+inputHtml(p, su, r, 0)+'</td>'+
          '<td data-cest="'+p.id+'">'+st.html+'</td>'+fwSuggestCell(p, su, dp, kind)+resCells(p)+'</tr>';""",
"""        const st = qf ? ceQualStatus(p, qf, dp) : ceStatus(p, su, dp, onG ? "predicted" : kind, idx);
        if(qf) extra = extra.replace(/<td[^>]*>[\\s\\S]*?<\\/td>/g, '<td class="muted">—</td>');
        return '<tr class="'+st.rowCls+'" data-cerow="'+p.id+'"><td>'+esc(p.name)+'</td><td>'+esc(yearAt(p, ay))+'</td>'+extra+
          '<td class="entrycell">'+inputHtml(p, su, r, 0)+'</td>'+
          '<td data-cest="'+p.id+'">'+st.html+'</td>'+fwSuggestCell(p, su, dp, onG && !qf ? "predicted" : kind)+resCells(p)+'</tr>';""")
# the suggestion beside the box that changed follows that box's kind
rp(F, """  const kind = inQe ? "predicted" : (document.getElementById("ceKind").value || "level"), p = byId(state.pupils, pid);
  if(!su || !dp || !p) return;
  const fw = fwForSubject(su.id, pid);""",
"""  const ck = el && el.getAttribute ? String(el.getAttribute("data-ctx") || "").split("|")[0] : "";
  const kind = inQe ? "predicted" : (ck || document.getElementById("ceKind").value || "level"), p = byId(state.pupils, pid);
  if(!su || !dp || !p) return;
  const fw = fwForSubject(su.id, pid);""")

# data check: levels for pupils on GCSE grades -> GCSE grade now
rp(F, """  out.push(ea);
  /* 10. GCSE-year subjects with nothing recorded this school year */""",
"""  out.push(ea);
  /* 9b. V42.15: a level recorded while the pupil was on GCSE grades in that subject (the old "Include GCSE
     years for levels" box), with no GCSE grade now for the same drop: it doesn't count as their GCSE grade */
  const lg = {id:"levelgcse", title:"Levels recorded for pupils on GCSE grades",
    why:"These pupils were on GCSE grades in the subject, so this level doesn't count once a GCSE grade is entered, and doesn't show as their GCSE grade. If it was meant as their GCSE grade now (4D for a GCSE 4D, say), move it there. If it really was a level, click Ignore.",
    head:["Pupil","Subject","Drop","Level"], items:[]};
  const lgPage = gcsePageSubjects(), lgIdx = curIndex();
  (state.curResults||[]).forEach(function(r){
    if(r.kind !== "level" || !r.dataPointId || !lgPage[r.subjectId]) return;
    const p = byId(state.pupils, r.pupilId), d = byId(state.settings.dataPoints, r.dataPointId), su = byId(state.subjects||[], r.subjectId);
    if(!p || !d || !d.date || !usesGcse(p, acYearOf(d.date), r.subjectId)) return;
    if(curGet(lgIdx, r.pupilId, r.subjectId, r.dataPointId, "predicted")) return;
    if(!parseCurInput(r.value, "", "predicted").ok) return;
    const k = "levelgcse:" + r.id; if(ign(k)) return;
    lg.items.push({key:k, cells:[pName(p), esc(su ? su.name : r.subjectId), esc(d.name)+' <span class="muted sm">Year '+esc(String(yearAt(p, acYearOf(d.date))))+'</span>', esc(r.value)],
      fix:[["level-to-gcse", r.id, "Make it GCSE grade now"]], pid:p.id});
  });
  out.push(lg);
  /* 10. GCSE-year subjects with nothing recorded this school year */""")
rp(F, """  } else if(kind==="actual-to-pred"){""",
"""  } else if(kind==="level-to-gcse"){
    /* V42.15: never over a GCSE grade now already there for that drop */
    const r = (state.curResults||[]).filter(function(x){ return x.id===arg; })[0];
    if(!r || r.kind !== "level") return;
    if((state.curResults||[]).some(function(x){ return x!==r && x.pupilId===r.pupilId && x.subjectId===r.subjectId && x.dataPointId===r.dataPointId && x.kind==="predicted"; })){
      if(!quiet) alert("There is already a GCSE grade now for that drop, so this level was left as it is.");
      return;
    }
    const v = parseCurInput(r.value, "", "predicted");
    if(!v.ok) return;
    r.kind = "predicted"; r.value = v.value;
  } else if(kind==="actual-to-pred"){""")
rp(F, """      if(!confirm(ask)) return;
      if(sec.items[0].fix[0][0]==="merge-drops"){ mergeDuplicateDrops(); return; }""",
"""      if(sec.items[0].fix[0][0]==="level-to-gcse") ask = "Move all " + sec.items.length + " into GCSE grade now?\\n\\nClick Ignore first on any that really were levels.";
      if(!confirm(ask)) return;
      if(sec.items[0].fix[0][0]==="merge-drops"){ mergeDuplicateDrops(); return; }""")

# review: this school year only, a way to keep a pupil on levels, one at a time
rp(F, """    why:"These pupils were on GCSE grades in the subject, so this level doesn't count once a GCSE grade is entered, and doesn't show as their GCSE grade. If it was meant as their GCSE grade now (4D for a GCSE 4D, say), move it there. If it really was a level, click Ignore.",""",
"""    why:"This school year, these pupils are on GCSE grades in the subject, so this level doesn't count once a GCSE grade is entered, and doesn't show as their GCSE grade. If it was meant as their GCSE grade now (4D for a GCSE 4D, say), move it there. If the pupil is really still working on levels in this subject, open Pupil settings and keep them on levels there.",""")
rp(F, """    if(!p || !d || !d.date || !usesGcse(p, acYearOf(d.date), r.subjectId)) return;""",
"""    if(!p || !d || !d.date || acYearOf(d.date) !== lgAY || !usesGcse(p, lgAY, r.subjectId)) return;""")
rp(F, """  const lgPage = gcsePageSubjects(), lgIdx = curIndex();""", """  const lgPage = gcsePageSubjects(), lgIdx = curIndex(), lgAY = currentAY();""")
rp(F, """      fix:[["level-to-gcse", r.id, "Make it GCSE grade now"]], pid:p.id});
  });
  out.push(lg);""", """      fix:[["level-to-gcse", r.id, "Make it GCSE grade now"], ["pset", p.id, "Pupil settings"]], pid:p.id});
  });
  out.push(lg);""")
# one at a time only: some will really be levels
rp(F, """(n > 1 && ["pset","del-cur","review","hide-sub"].indexOf(sec.items[0].fix[0][0]) < 0 ?""", """(n > 1 && ["pset","del-cur","review","hide-sub","level-to-gcse"].indexOf(sec.items[0].fix[0][0]) < 0 ?""")
rp(F, """      if(sec.items[0].fix[0][0]==="level-to-gcse") ask = "Move all " + sec.items.length + " into GCSE grade now?\\n\\nClick Ignore first on any that really were levels.";
""", "")
rp(F, """'+(gcseHere===1?'their box is marked':'their boxes are marked')+' <strong>GCSE</strong> and take a GCSE grade now (9\\u20131 or U), the same grade as under Qualifications. For targets and exam results, '+gcseGoBtn+'.</p>' : '');""",
"""'+(gcseHere===1?'their box is marked':'their boxes are marked')+' <strong>GCSE</strong> and take a GCSE grade now (9\\u20131 or U), the same grade as under Qualifications. For targets and exam results, '+gcseGoBtn+'. A pupil still working on levels in a subject can be kept on levels in their pupil settings.</p>' : '');""")
