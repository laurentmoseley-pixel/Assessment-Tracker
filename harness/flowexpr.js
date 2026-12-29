/* Works out Power Automate expressions, enough of the language for the ones in docs/. It is strict on purpose: an
   unknown function, a missing index or a bad percent code throws, as the real thing fails the step. */
"use strict";
function parse(s){
  let p = 0;
  const ws = () => { while(/\s/.test(s[p] || "")) p++; };
  const post = (e) => { for(;;){ let safe = false; if(s[p] === "?" && s[p + 1] === "["){ safe = true; p++; } if(s[p] !== "[") return e; p++; const i = one(); ws(); if(s[p] !== "]") throw new Error("expected ] at " + p); p++; e = {k:"i", e, i, safe}; } };
  function one(){
    ws();
    if(s[p] === "'"){ let v = ""; p++; for(;;){ if(p >= s.length) throw new Error("open string"); if(s[p] === "'"){ if(s[p + 1] === "'"){ v += "'"; p += 2; continue; } p++; break; } v += s[p++]; } return post({k:"s", v}); }
    let m = /^-?\d+/.exec(s.slice(p)); if(m){ p += m[0].length; return {k:"s", v:+m[0]}; }
    m = /^[A-Za-z]+/.exec(s.slice(p)); if(!m) throw new Error("at " + p + ": " + s.slice(p, p + 30)); p += m[0].length; ws();
    if(s[p] !== "("){ if(m[0] in {null:1, true:1, false:1}) return {k:"s", v:JSON.parse(m[0])}; throw new Error("expected ( after " + m[0]); }
    p++; const a = []; ws(); if(s[p] !== ")") for(;;){ a.push(one()); ws(); if(s[p] === ","){ p++; continue; } break; }
    if(s[p] !== ")") throw new Error("expected ) at " + p + ": " + s.slice(p, p + 40)); p++; return post({k:"f", n:m[0], a});
  }
  const r = one(); ws(); if(p !== s.length) throw new Error("left over: " + s.slice(p)); return r;
}
const F = {
  and:(...a) => a.every(Boolean), or:(...a) => a.some(Boolean), not:(a) => !a, equals:(a, b) => a === b, lessOrEquals:(a, b) => a <= b,
  contains:(c, v) => { if(c == null) throw new Error("contains(null)"); return c.includes(v); },   /* capitals matter */
  toLower:(s) => s.toLowerCase(), toUpper:(s) => s.toUpperCase(), startsWith:(a, b) => a.toLowerCase().startsWith(b.toLowerCase()),   /* capitals don't */
  split:(a, b) => a.split(b), concat:(...a) => a.join(""), createArray:(...a) => a, first:(a) => a.length ? a[0] : null, last:(a) => a.length ? a[a.length - 1] : null, length:(a) => a.length,
  decodeUriComponent, string:(v) => v == null ? "" : typeof v === "string" ? v : JSON.stringify(v), json:(v) => JSON.parse(v), coalesce:(...a) => { const x = a.find((y) => y != null); return x == null ? null : x; },
  empty:(v) => v == null || v.length === 0, setProperty:(o, k, v) => Object.assign({}, o, {[k]:v})
};
function decodeUriComponent(s){ return decodeURIComponent(s); }
function ev(e, c){
  if(e.k === "s") return e.v;
  if(e.k === "i"){ const o = ev(e.e, c), i = ev(e.i, c); if(o == null){ if(e.safe) return null; throw new Error("index of null"); } if(Array.isArray(o) && (i < 0 || i >= o.length) && !e.safe) throw new Error("index out of range"); return o[i] === undefined ? null : o[i]; }
  if(e.n === "if") return ev(e.a[0], c) ? ev(e.a[1], c) : ev(e.a[2], c);
  const f = c[e.n] || F[e.n]; if(!f) throw new Error("unknown function " + e.n); return f(...e.a.map((x) => ev(x, c)));
}
const memo = {};
module.exports = (s, c) => ev(memo[s] || (memo[s] = parse(s)), c);
