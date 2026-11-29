import { BaseGraphic, esc } from "./shared.mjs";
export default class Fulltime extends BaseGraphic {
  get css() { return `
    .ft { position:absolute; left:333px; top:815px; width:1254px; height:210px; font-weight:800; }
    .tag { position:absolute; left:542px; top:0; width:167px; height:36px; background:var(--accent); color:#fff; font-size:24px; letter-spacing:1px; display:flex; align-items:center; justify-content:center; }
    .sc { position:absolute; left:0; top:36px; width:1254px; height:40px; background:rgba(0,0,0,.72); display:flex; font-size:22px; font-weight:700; }
    .sc div { flex:1; display:flex; align-items:center; justify-content:center; gap:18px; }
    .main { position:absolute; left:0; top:76px; width:1254px; height:84px; background:var(--dark); display:flex; align-items:center; justify-content:center; gap:26px; font-size:34px; }
    .tn { width:380px; text-transform:uppercase; letter-spacing:1px; } .tn.h { text-align:right; } .tn.a { text-align:left; }
    .cr { width:60px; height:60px; object-fit:contain; }
    .bx { width:83px; height:64px; background:var(--score-bg); color:var(--score-text); display:flex; align-items:center; justify-content:center; font-size:46px; margin:0 1px; }
    .haz { position:absolute; left:0; top:160px; width:1254px; height:26px; background:repeating-linear-gradient(115deg,var(--accent) 0 14px,#000 14px 28px); }
  `; }
  build() { this.stage.innerHTML = `<div class="ft wipe"></div>`; }
  render() {
    const d = this.data, cr = (u) => (u ? `<img class="cr" src="${esc(u)}" onerror="this.remove()">` : "");
    const sc = (l) => (l || []).map((t) => `<span>${esc(String(t).toUpperCase())}</span>`).join("");
    this.stage.querySelector(".ft").innerHTML = `<div class="tag">${esc(d.label)}</div><div class="sc"><div>${sc(d.homeScorers)}</div><div>${sc(d.awayScorers)}</div></div>` +
      `<div class="main">${cr(d.homeLogo)}<div class="tn h">${esc(d.homeName)}</div><div class="bx">${esc(d.homeScore ?? 0)}</div><div class="bx">${esc(d.awayScore ?? 0)}</div><div class="tn a">${esc(d.awayName)}</div>${cr(d.awayLogo)}</div><div class="haz"></div>`;
  }
}
