import sys; sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
F = "d_app.js"
C = "a_head_css.html"

rp(F, 'const APP_BUILD = "42.4";', 'const APP_BUILD = "42.5";')
rp(F, """/* ===== CHANGELOG =====
   V42.4""", """/* ===== CHANGELOG =====
   V42.5
   - Curriculum statements can carry a descriptor: what to look for before signing off. It shows
     under the statement on Sign off, Class results and the pupil page, and is edited in the
     framework's Edit or the criteria workbook's new Descriptor column. Stored with the statement
     in StatementsJson (no new lists or columns); statements without one are stored exactly as before.
   - Importing the criteria workbook only changes Key, Half-term and Descriptor when the file has
     that column (a file without a Key column used to clear every key statement), and puts the
     levels and statements in the file's order.
   - The import preview says how many statements will be kept, added and retired, before anything changes.
   V42.4""")

# ---------- the stored statement: an 8th entry, only when there is a descriptor ----------
rp(F, '''      const all = L.statements.map(function(s){ return [s.id, s.strand || "", s.ref || "", s.text, s.key ? 1 : 0, s.ht || "", s.retired ? 1 : 0]; });''',
      '''      const all = L.statements.map(function(s){ const a = [s.id, s.strand || "", s.ref || "", s.text, s.key ? 1 : 0, s.ht || "", s.retired ? 1 : 0]; if(s.desc) a.push(s.desc); return a; });''')
rp(F, '''text:String(a[3] || ""), key:!!a[4], ht:String(a[5] || ""), retired:!!a[6]}); });''',
      '''text:String(a[3] || ""), key:!!a[4], ht:String(a[5] || ""), retired:!!a[6], desc:String(a[7] || "")}); });''')
rp(F, '''            return {id:sid(s.id), strand:str(s.strand), ref:str(s.ref), text:str(s.text), key:!!s.key, ht:FW_HALFTERMS.indexOf(s.ht) >= 0 ? s.ht : "", retired:!!s.retired};''',
      '''            return {id:sid(s.id), strand:str(s.strand), ref:str(s.ref), text:str(s.text), key:!!s.key, ht:FW_HALFTERMS.indexOf(s.ht) >= 0 ? s.ht : "", retired:!!s.retired, desc:str(s.desc).slice(0, FW_DESC_MAX)};''')
rp(F, '''const FW_PART_CHARS = 24000;''', '''const FW_DESC_MAX = 600;                       /* V42.5: a statement's descriptor, what to look for */
const FW_PART_CHARS = 24000;''')
rp(F, '''L.statements.push({id:fwNewId("s", taken), strand:"", ref:"", text:"New statement", key:false, ht:"", retired:false}); }''',
      '''L.statements.push({id:fwNewId("s", taken), strand:"", ref:"", text:"New statement", key:false, ht:"", retired:false, desc:""}); }''')

# ---------- the criteria workbook: read the Descriptor column, and note which columns the file has ----------
rp(F, '''  const fws = {}, order = [];
  rows.forEach(function(r, i){
    const fn = col(r, ["framework"]), text = fwClean(col(r, ["statement", "text"])), lvl = col(r, ["level"]);''',
      '''  const fws = {}, order = [];
  /* V42.5: Key, Half-term and Descriptor only change when the file has that column */
  const hdr = rows.length ? Object.keys(rows[0]).map(ioKey) : [];
  const has = function(keys){ return keys.some(function(k){ return hdr.indexOf(k) >= 0; }); };
  const cols = {key:has(["keyy", "key"]), ht:has(["halfterm", "ht"]), desc:has(FW_DESC_COLS)};
  rows.forEach(function(r, i){
    const fn = col(r, ["framework"]), text = fwClean(col(r, ["statement", "text"])), lvl = col(r, ["level"]);''')
rp(F, '''      fws[fn] = {name:fwBaseName(fn) || fn, title:fn, kind:kind, subjectId:su ? su.id : fwGuessSubject(sn || fn), version:(/\\bV(\\d+)\\b/i.exec(fn) || [])[0] || "", levels:[], byLevel:{}, issues:[], file:"workbook"};''',
      '''      fws[fn] = {name:fwBaseName(fn) || fn, title:fn, kind:kind, subjectId:su ? su.id : fwGuessSubject(sn || fn), version:(/\\bV(\\d+)\\b/i.exec(fn) || [])[0] || "", levels:[], byLevel:{}, issues:[], file:"workbook", cols:cols};''')
rp(F, '''      key:/^(y|yes|1|true|key|x|✓)$/i.test(col(r, ["keyy", "key"])), ht:FW_HALFTERMS.filter(function(h){ return ioKey(h) === ioKey(ht); })[0] || "", line:i + 2});''',
      '''      key:/^(y|yes|1|true|key|x|✓)$/i.test(col(r, ["keyy", "key"])), ht:FW_HALFTERMS.filter(function(h){ return ioKey(h) === ioKey(ht); })[0] || "",
      desc:fwClean(col(r, FW_DESC_COLS)).slice(0, FW_DESC_MAX), line:i + 2});''')
rp(F, '''function fwParseWorkbook(wb){''', '''const FW_DESC_COLS = ["descriptor", "whattolookfor", "description"];
function fwParseWorkbook(wb){''')

# ---------- merging: descriptors, the file's columns, the file's order ----------
rp(F, '''          statements:L.statements.map(function(s){ out.added++; return {id:fwNewId("s", taken), strand:s.strand || "", ref:s.ref || "", text:s.text, key:!!s.key, ht:s.ht || "", retired:false}; })};''',
      '''          statements:L.statements.map(function(s){ out.added++; return {id:fwNewId("s", taken), strand:s.strand || "", ref:s.ref || "", text:s.text, key:!!s.key, ht:s.ht || "", retired:false, desc:s.desc || ""}; })};''')
rp(F, '''  if(inc.version) same.version = inc.version;
  inc.levels.forEach(function(L){
    let mine = same.levels.filter(function(x){ return ioKey(x.name) === ioKey(L.name); })[0];
    if(!mine){ mine = {id:fwNewId("lv", taken), name:L.name, map:L.map || "", equiv:L.equiv || "", statements:[]}; same.levels.push(mine); }
    if(L.equiv) mine.equiv = L.equiv;
    const byText = {};
    mine.statements.forEach(function(s){ byText[ioKey(s.text)] = s; });
    const seen = {};
    L.statements.forEach(function(s){
      const hit = byText[ioKey(s.text)];
      if(hit){
        seen[hit.id] = true; hit.retired = false; out.kept++;
        hit.strand = s.strand || hit.strand; hit.ref = s.ref || hit.ref;
        if(inc.file === "workbook"){ hit.key = !!s.key; hit.ht = s.ht || ""; }
      } else {
        const n = {id:fwNewId("s", taken), strand:s.strand || "", ref:s.ref || "", text:s.text, key:!!s.key, ht:s.ht || "", retired:false};
        mine.statements.push(n); seen[n.id] = true; out.added++;
      }
    });
    if(!inc.noRetire) mine.statements.forEach(function(s){ if(!seen[s.id] && !s.retired){ s.retired = true; out.retired++; } });
  });
  return out;''',
      '''  if(inc.version) same.version = inc.version;
  const book = inc.file === "workbook", cols = inc.cols || {key:true, ht:true, desc:false}, lvOrder = [];
  inc.levels.forEach(function(L){
    let mine = same.levels.filter(function(x){ return ioKey(x.name) === ioKey(L.name); })[0];
    if(!mine){ mine = {id:fwNewId("lv", taken), name:L.name, map:L.map || "", equiv:L.equiv || "", statements:[]}; same.levels.push(mine); }
    if(lvOrder.indexOf(mine) < 0) lvOrder.push(mine);
    if(L.equiv) mine.equiv = L.equiv;
    const byText = {};
    mine.statements.forEach(function(s){ byText[ioKey(s.text)] = s; });
    const seen = {}, seq = [];
    L.statements.forEach(function(s){
      const hit = byText[ioKey(s.text)];
      if(hit){
        if(!seen[hit.id]) seq.push(hit);
        seen[hit.id] = true; hit.retired = false; out.kept++;
        hit.strand = s.strand || hit.strand; hit.ref = s.ref || hit.ref;
        if(book){ if(cols.key) hit.key = !!s.key; if(cols.ht) hit.ht = s.ht || ""; if(cols.desc) hit.desc = s.desc || ""; }
      } else {
        const n = {id:fwNewId("s", taken), strand:s.strand || "", ref:s.ref || "", text:s.text, key:!!s.key, ht:s.ht || "", retired:false, desc:s.desc || ""};
        mine.statements.push(n); seen[n.id] = true; seq.push(n); out.added++;
      }
    });
    if(!inc.noRetire) mine.statements.forEach(function(s){ if(!seen[s.id] && !s.retired){ s.retired = true; out.retired++; } });
    /* V42.5: the workbook's order; statements not in the file go after */
    if(book) mine.statements = seq.concat(mine.statements.filter(function(s){ return !seen[s.id]; }));
  });
  /* and the levels in the file's order, when the file has every level that has statements */
  if(book && same.levels.every(function(x){ return lvOrder.indexOf(x) >= 0 || !fwLive(x).length; }))
    same.levels = lvOrder.concat(same.levels.filter(function(x){ return lvOrder.indexOf(x) < 0; }));
  return out;''')

# ---------- the import preview: what will happen, before anything changes ----------
rp(F, '''function fwImportCommit(){''', '''/* V42.5: run the merge on a copy, to say what the import will do */
function fwDryRun(F){
  const keep = state.frameworks;
  try { state.frameworks = JSON.parse(JSON.stringify(keep || [])); return fwMerge(JSON.parse(JSON.stringify(F))); }
  catch(e){ return null; }
  finally { state.frameworks = keep; }
}
function fwImportCommit(){''')
rp(F, '''      const mapped = F.levels.filter(function(L){ return L.map; }).length;''',
      '''      const mapped = F.levels.filter(function(L){ return L.map; }).length;
      const dry = fwDryRun(F), dsc = F.levels.reduce(function(a, L){ return a + L.statements.filter(function(s){ return s.desc; }).length; }, 0);''')
rp(F, '''        '<td>' + n + '</td>' +
        '<td><select data-fwimp-kind="' + i + '">''',
      '''        '<td>' + n + (dry ? '<div class="small" data-fwimp-dry="' + i + '">' + dry.kept + ' kept, ' + dry.added + ' new, ' + (dry.retired ? '<strong>' + dry.retired + ' retired</strong>' : '0 retired') + '</div>' : '') +
          (dsc ? '<div class="muted small">' + dsc + ' with a descriptor</div>' : '') + '</td>' +
        '<td><select data-fwimp-kind="' + i + '">''')
rp(F, '''    '<p class="hint">Problems don’t stop the import; fixing them in the source keeps things tidy.''',
      '''    '<p class="hint"><strong>Retired</strong> statements are in the tracker but not in the file: they are hidden, with their sign-offs kept, and can be brought back in Edit. If that isn’t what you expect, cancel and check the file. ' +
    'Problems don’t stop the import; fixing them in the source keeps things tidy.''')
rp(F, '''      'A framework that is already here is updated in place: sign-offs are kept, new statements are added, and statements no longer in the file are retired (kept with their history, but hidden).</p>' +''',
      '''      'A framework that is already here is updated in place: sign-offs are kept, new statements are added, and statements no longer in the file are retired (kept with their history, but hidden). ' +
      'In the workbook, a <strong>Descriptor</strong> column sets what to look for under each statement; Key, Half-term and Descriptor are left as they are when the file has no such column.</p>' +''')

# ---------- export: the criteria workbook gets the Descriptor column ----------
rp(F, '''    const rows = [["Framework", "Subject", "Kind", "Level", "Strand", "Ref", "Statement", "Key (Y)", "Half-term", "Order"]];''',
      '''    const rows = [["Framework", "Subject", "Kind", "Level", "Strand", "Ref", "Statement", "Descriptor", "Key (Y)", "Half-term", "Order"]];''')
rp(F, '''        fwLive(L).forEach(function(s){ rows.push([f.name, su ? su.name : "", FW_KINDS[f.kind] || f.kind, L.name, s.strand, s.ref, s.text, s.key ? "Y" : "", s.ht || "", ++n]); });''',
      '''        fwLive(L).forEach(function(s){ rows.push([f.name, su ? su.name : "", FW_KINDS[f.kind] || f.kind, L.name, s.strand, s.ref, s.text, s.desc || "", s.key ? "Y" : "", s.ht || "", ++n]); });''')
rp(F, '''    if(rows.length === 1) rows.push(["English", "English", FW_KINDS.levels, "Level 4", "Reading", "", "Draw inferences such as characters’ feelings from their actions, and justify them with evidence", "Y", "Aut2", 1]);''',
      '''    if(rows.length === 1) rows.push(["English", "English", FW_KINDS.levels, "Level 4", "Reading", "", "Draw inferences such as characters’ feelings from their actions, and justify them with evidence", "Explains how a character feels, quoting the words or actions in the text that show it", "Y", "Aut2", 1]);''')
rp(F, '''    ws["!cols"] = [{wch:24}, {wch:16}, {wch:18}, {wch:20}, {wch:18}, {wch:7}, {wch:90}, {wch:8}, {wch:10}, {wch:7}];''',
      '''    ws["!cols"] = [{wch:24}, {wch:16}, {wch:18}, {wch:20}, {wch:18}, {wch:7}, {wch:70}, {wch:70}, {wch:8}, {wch:10}, {wch:7}];''')

# ---------- the framework's Edit: a descriptor under each statement ----------
rp(F, '''<th style="width:62%">Statement</th><th></th></tr></thead><tbody>' +''',
      '''<th style="width:62%">Statement, and what to look for</th><th></th></tr></thead><tbody>' +''')
rp(F, '''          '<td><textarea data-fwst="text|' + esc(s.id) + '" rows="2" aria-label="Statement">' + esc(s.text) + '</textarea></td>' +''',
      '''          '<td><textarea data-fwst="text|' + esc(s.id) + '" rows="2" aria-label="Statement">' + esc(s.text) + '</textarea>' +
          '<textarea data-fwst="desc|' + esc(s.id) + '" rows="2" maxlength="' + FW_DESC_MAX + '" class="fwdescin" placeholder="What to look for (optional)" aria-label="What to look for">' + esc(s.desc || "") + '</textarea></td>' +''')
rp(F, '''    else if(parts[0] === "text"){ const v = fwClean(t.value); if(v) s.text = v; }''',
      '''    else if(parts[0] === "text"){ const v = fwClean(t.value); if(v) s.text = v; }
    else if(parts[0] === "desc") s.desc = fwClean(t.value).slice(0, FW_DESC_MAX);''')

# ---------- showing it ----------
rp(F, '''(s.ref ? '<span class="muted small">' + esc(s.ref) + '</span> ' : '') + esc(s.text) + (s.ht ? ' <span class="tag t-none small">' + esc(s.ht) + '</span>' : '') + '</td>' +''',
      '''(s.ref ? '<span class="muted small">' + esc(s.ref) + '</span> ' : '') + esc(s.text) + (s.ht ? ' <span class="tag t-none small">' + esc(s.ht) + '</span>' : '') + fwDescHtml(s) + '</td>' +''')
rp(F, '''function fwCellHtml(pid, fw, s){''', '''function fwDescHtml(s){ return s && s.desc ? '<div class="fwdesc">' + esc(s.desc) + '</div>' : ''; }
function fwStepLi(s){ return '<li>' + esc(s.text) + fwDescHtml(s) + '</li>'; }
function fwCellHtml(pid, fw, s){''')
rp(F, '''x.steps.map(function(s){ return '<li>' + esc(s.text) + '</li>'; }).join("")''', '''x.steps.map(fwStepLi).join("")''', 3)
rp(F, '''title="' + esc((s.strand ? s.strand + ": " : "") + s.text) + '">' + (i + 1)''',
      '''title="' + esc((s.strand ? s.strand + ": " : "") + s.text + (s.desc ? " \\u2014 " + s.desc : "")) + '">' + (i + 1)''')
rp(F, '''(s.key ? '<span class="fwkey">Key</span> ' : '') + esc(s.text) + '</li>'; }).join("") + '</ol></details>';''',
      '''(s.key ? '<span class="fwkey">Key</span> ' : '') + esc(s.text) + fwDescHtml(s) + '</li>'; }).join("") + '</ol></details>';''')
rp(F, '''          return '<li style="display:flex;gap:8px;align-items:flex-start;margin:2px 0">' + chip(m) + '<span>' + (s.key ? '<span class="fwkey">Key</span> ' : '') + esc(s.text) +
            (m && m.d ? ' <span class="muted small">' + esc(fmtDate(m.d)) + (m.b ? ' · ' + esc(m.b) : '') + '</span>' : '') + '</span></li>';''',
      '''          return '<li style="display:flex;gap:8px;align-items:flex-start;margin:2px 0">' + chip(m) + '<span>' + (s.key ? '<span class="fwkey">Key</span> ' : '') + esc(s.text) +
            (m && m.d ? ' <span class="muted small">' + esc(fmtDate(m.d)) + (m.b ? ' · ' + esc(m.b) : '') + '</span>' : '') + fwDescHtml(s) + '</span></li>';''')
rp(F, ''''> <span>' + (s.key ? '<span class="fwkey">Key</span> ' : '') + esc(s.text) + '</span></label>';''',
      ''''> <span>' + (s.key ? '<span class="fwkey">Key</span> ' : '') + esc(s.text) + fwDescHtml(s) + '</span></label>';''')

rp(C, '''.fwkey{display:inline-block;''', '''.fwdesc{font-size:12px;line-height:1.3;color:var(--ink-soft);margin-top:2px;font-weight:400}
.fwdescin{margin-top:4px;font-size:12px}
.fwkey{display:inline-block;''')
print("p12 applied")
