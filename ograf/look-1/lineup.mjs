import { BaseGraphic, esc } from "./shared.mjs";

/* Position (Kürzel) -> [Tiefe von hinten nach vorn, Querlage links 0 .. rechts 1] */
const POS = {
  TW:[0,.5], LV:[1,.08], LIV:[1,.3], IV:[1,.5], RIV:[1,.7], RV:[1,.92], LWB:[2,.05], RWB:[2,.95], LAV:[2,.05], RAV:[2,.95], LIB:[1,.5],
  ZDM:[3,.5], LDM:[3,.35], RDM:[3,.65], ZM:[3.5,.5], LZM:[3.5,.35], RZM:[3.5,.65],
  LM:[4,.1], RM:[4,.9], ZOM:[4.5,.5], LOM:[4.5,.35], ROM:[4.5,.65],
  LA:[5,.12], RA:[5,.88], HS:[5.5,.5], LS:[6,.35], RS:[6,.65], ST:[6,.5], F9:[5.8,.5],
};
const ALIAS = { GK:"TW", LB:"LV", RB:"RV", CB:"IV", LCB:"LIV", RCB:"RIV", SV:"IV", SW:"LIB", CDM:"ZDM", DM:"ZDM", "6":"ZDM", CM:"ZM", "8":"ZM", AM:"ZOM", CAM:"ZOM", OM:"ZOM", "10":"ZOM",
  LW:"LA", RW:"RA", LF:"LA", RF:"RA", MS:"ST", CF:"ST", "9":"ST", SP:"ST", "HÄNGENDE SPITZE":"HS" };
const info = (c) => { const k = String(c || "").toUpperCase().replace(/[.\s]/g, ""); return POS[ALIAS[k] || k] || [3.5, .5]; };

/* Zeilen der Aufstellung: mit Formation ("4-2-3-1") nach Position sortiert und in Linien geteilt, sonst nach Spalte "line" */
function layoutRows(starters, formation) {
  const nums = (String(formation || "").match(/\d+/g) || []).map(Number);
  const gks = starters.filter((p) => info(p.position)[0] === 0), field = starters.filter((p) => info(p.position)[0] !== 0);
  const ok = nums.length && nums.reduce((a, b) => a + b, 0) === field.length && gks.length === 1;
  const rows = [];
  if (ok) {
    const sorted = field.map((p, n) => ({ p, n, d: info(p.position)[0], u: info(p.position)[1] })).sort((a, b) => a.d - b.d || a.n - b.n);
    const K = nums.length; let at = 0;
    nums.forEach((cnt, r) => {
      const list = sorted.slice(at, at + cnt); at += cnt;
      list.sort((a, b) => a.u - b.u || a.n - b.n);
      rows.push({ v: K === 1 ? .5 : .76 - r * (.76 - .22) / (K - 1), list: list.map((x) => x.p) });
    });
    rows.push({ v: .93, list: gks, gkRow: true });
  } else {
    const V = { 1: .93, 2: .76, 3: .6, 4: .42, 5: .24 };
    for (const ln of [5, 4, 3, 2, 1]) rows.push({ v: V[ln], list: starters.filter((p) => (p.line || 3) === ln), gkRow: ln === 1 });
  }
  return rows.filter((r) => r.list.length);
}

const CX = 1260, Y0 = 170, Y1 = 1000, HW0 = 330, HW1 = 610;
const hw = (y) => HW0 + (y - Y0) / (Y1 - Y0) * (HW1 - HW0);
const P = (u, v) => { const y = Y0 + v * (Y1 - Y0); return [CX + (u - .5) * 2 * hw(y), y]; };
function pitchSvg() {
  const L = (a, b) => { const p = P(...a), q = P(...b); return `M${p[0].toFixed(1)} ${p[1].toFixed(1)} L${q[0].toFixed(1)} ${q[1].toFixed(1)}`; };
  const d = [L([0,0],[1,0]), L([1,0],[1,1]), L([1,1],[0,1]), L([0,1],[0,0]), L([0,.5],[1,.5]),
    L([.2,0],[.2,.16]), L([.2,.16],[.8,.16]), L([.8,.16],[.8,0]), L([.2,1],[.2,.84]), L([.2,.84],[.8,.84]), L([.8,.84],[.8,1]),
    L([.36,0],[.36,.06]), L([.36,.06],[.64,.06]), L([.64,.06],[.64,0]), L([.36,1],[.36,.94]), L([.36,.94],[.64,.94]), L([.64,.94],[.64,1])].join(" ");
  const c = P(.5, .5);
  return `<svg class="pitch" width="1920" height="1080" viewBox="0 0 1920 1080"><g fill="none" stroke="var(--line)" stroke-width="3" opacity=".85"><path d="${d}"/><ellipse cx="${c[0]}" cy="${c[1]}" rx="${hw(c[1]) * .2}" ry="${hw(c[1]) * .2 * .32}"/></g></svg>`;
}
const SHIRT = (fill, txt, nr) => `<svg class="shirt" viewBox="0 0 80 80"><path d="M24 8 L10 16 L2 34 L16 40 L20 32 L20 72 L60 72 L60 32 L64 40 L78 34 L70 16 L56 8 Q40 22 24 8 Z" fill="${esc(fill)}" stroke="rgba(0,0,0,.35)" stroke-width="2"/><text x="40" y="54" fill="${esc(txt)}">${esc(nr)}</text></svg>`;

export default class Lineup extends BaseGraphic {
  get css() { return `
    .lu { position:absolute; inset:0; font-weight:800; }
    .pitch { position:absolute; left:0; top:0; }
    .head { position:absolute; left:185px; top:202px; width:430px; background:#fff; color:#000; display:flex; align-items:center; gap:16px; padding:10px 18px; box-sizing:border-box; font-size:44px; text-transform:uppercase; }
    .head .fm { margin-left:auto; font-size:26px; color:#555; } .head img { width:56px; height:56px; object-fit:contain; }
    .bench { position:absolute; left:185px; top:292px; width:430px; }
    .bench .ttl { background:#000; color:#fff; font-size:26px; letter-spacing:2px; padding:6px 18px; text-transform:uppercase; border-bottom:3px solid var(--accent); }
    .bench .b { background:#fff; color:#000; font-size:30px; height:38px; line-height:38px; padding:0 18px; margin-top:4px; display:flex; } .bench .b i { font-style:normal; width:44px; }
    .bench .b.coach { background:#000; color:#fff; margin-top:12px; }
    .pl { position:absolute; width:0; height:0; } .pl .in { position:absolute; left:0; top:0; transform-origin:center top; }
    .shirt { position:absolute; left:-40px; top:-40px; width:80px; height:80px; }
    .shirt text { font-family:var(--font-num, inherit); font-weight:800; font-size:34px; text-anchor:middle; }
    .nm { position:absolute; left:50%; top:46px; transform:translateX(-50%); background:#fff; color:#000; padding:0 10px; font-size:24px; line-height:30px; white-space:nowrap; text-transform:uppercase; }
    .nm.cap { background:var(--lt-logo-bg); color:#fff; }
  `; }
  build() { this.stage.innerHTML = `<div class="lu fade"></div>`; }
  render() {
    const d = this.data, starters = d.starters || [], bench = d.bench || [];
    let i = 0, out = pitchSvg();
    for (const { v, list, gkRow } of layoutRows(starters, d.formation)) {
      list.forEach((p, j) => {
        const [x, y] = P((j + 1) / (list.length + 1), v), s = .72 + .28 * ((y - Y0) / (Y1 - Y0));
        out += `<div class="pl" style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}px"><div class="in row" style="--i:${i++};transform:scale(${s.toFixed(2)})">${SHIRT(gkRow ? d.gkShirt : d.shirt, d.shirtText, p.nr)}<div class="nm ${p.captain ? "cap" : ""}">${esc(p.last)}</div></div></div>`;
      });
    }
    out += `<div class="head row" style="--i:0">${d.logo ? `<img src="${esc(d.logo)}" onerror="this.remove()">` : ""}<span>${esc(d.teamName)}</span>${d.formation ? `<small class="fm">${esc(d.formation)}</small>` : ""}</div>`;
    out += `<div class="bench row" style="--i:1"><div class="ttl">${esc(d.benchTitle)}</div>` + bench.map((p) => `<div class="b"><i>${esc(p.nr)}</i>${esc(p.last)}</div>`).join("") + (d.coach ? `<div class="b coach"><i>T</i>${esc(d.coach)}</div>` : "") + `</div>`;
    this.stage.querySelector(".lu").innerHTML = out;
  }
}
