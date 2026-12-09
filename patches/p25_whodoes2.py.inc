# included by p25_onepage.py: Who does what gets qualification columns and a Show filter
import re as _re
_src_path = "/home/claude/work/src/parts/d_app.js"
_s = open(_src_path).read()
_a = _s.index("function whoPupils(){")
_b = _s.index("/* ===================== The overview page ===================== */")
assert _a < _b and "function renderWhoDoes(){" in _s[_a:_b] and "function whoOnChange(t){" in _s[_a:_b]
_new = open("/home/claude/assessment-tracker/patches/p25_whodoes2.js").read()
_s = _s[:_a] + _new + "\n" + _s[_b:]
open(_src_path, "w").write(_s)
rp(F, """let wdSel = {year:"", group:""};""", """let wdSel = {year:"", group:"", show:""};""")
rp("b_body.html", """        <label class="fld" style="flex-direction:row;align-items:center;gap:8px">Teaching group<select id="wdGroup"></select></label></div></div>
    <div class="panel"><div id="wdBody"></div></div>""", """        <label class="fld" style="flex-direction:row;align-items:center;gap:8px">Teaching group<select id="wdGroup"></select></label>
        <label class="fld" style="flex-direction:row;align-items:center;gap:8px">Show<select id="wdShow"></select></label></div></div>
    <div class="panel"><div id="wdBody"></div></div>""")
