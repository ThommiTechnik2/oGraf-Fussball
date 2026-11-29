import { BaseGraphic, esc } from "./shared.mjs";
export default class Referees extends BaseGraphic {
  get css() { return `
    .box { position:absolute; left:185px; top:202px; width:520px; font-weight:800; }
    .ttl { background:#000; color:#fff; font-size:40px; letter-spacing:2px; padding:10px 22px; text-transform:uppercase; border-bottom:3px solid var(--accent); }
    .r { background:#fff; color:#000; margin-top:4px; padding:6px 22px 8px; }
    .r small { display:block; font-size:22px; color:#555; text-transform:uppercase; letter-spacing:1px; } .r span { font-size:38px; }
  `; }
  build() { this.stage.innerHTML = `<div class="fade"><div class="box"></div></div>`; }
  render() {
    const d = this.data;
    this.stage.querySelector(".box").innerHTML = `<div class="ttl row" style="--i:0">${esc(d.title)}</div>` +
      (d.rows || []).map((r, i) => `<div class="r row" style="--i:${i + 1}"><small>${esc(r.role)}</small><span>${esc(r.name)}</span></div>`).join("");
  }
}
