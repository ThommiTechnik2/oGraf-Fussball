import { BaseGraphic, esc } from "./shared.mjs";
export default class Results extends BaseGraphic {
  get css() { return `
    .res { position:absolute; left:1146px; top:706px; width:660px; font-weight:800; }
    .hd { height:73px; background:var(--lt-logo-bg); color:#fff; display:flex; align-items:center; justify-content:space-between; padding:0 22px 0 20px; font-size:30px; border-bottom:3px solid #fff; box-sizing:border-box; }
    .hd img { height:50px; max-width:90px; object-fit:contain; }
    .r { margin-top:6px; height:44px; background:#fff; color:#000; display:flex; align-items:center; font-size:26px; padding:0 14px; }
    .r .a { flex:1; } .r .c { width:90px; text-align:center; font-variant-numeric:tabular-nums; } .r .b { flex:1; text-align:right; }
  `; }
  build() { this.stage.innerHTML = `<div class="res fade"></div>`; }
  render() {
    const d = this.data, rows = d.rows || [];
    this.stage.querySelector(".res").innerHTML = `<div class="hd row" style="--i:0"><span>${esc(d.title)}</span>${d.logo ? `<img src="${esc(d.logo)}" onerror="this.remove()">` : ""}</div>` +
      rows.map((x, i) => `<div class="r row" style="--i:${i + 1}"><span class="a">${esc(x.home)}</span><span class="c">${esc(x.homeScore)}:${esc(x.awayScore)}</span><span class="b">${esc(x.away)}</span></div>`).join("");
  }
}
