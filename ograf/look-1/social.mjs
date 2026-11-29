import { BaseGraphic, esc } from "./shared.mjs";
export default class Social extends BaseGraphic {
  get css() { return `
    .so { position:absolute; left:97px; top:937px; width:399px; font-weight:800; }
    .so.wipe.on { animation-duration:120ms; }
    .z1 { height:46px; background:var(--dark); color:#fff; display:flex; align-items:center; gap:12px; padding:0 14px; font-size:28px; border-bottom:3px solid var(--accent); }
    .z2 { height:40px; background:var(--grey); color:#fff; display:flex; align-items:center; gap:12px; padding:0 14px; font-size:24px; }
    img { height:28px; width:28px; object-fit:contain; }
  `; }
  build() { this.stage.innerHTML = `<div class="so wipe"></div>`; }
  render() {
    const d = this.data, ic = (p) => (p ? `<img src="${esc(p)}" onerror="this.remove()">` : "");
    this.stage.querySelector(".so").innerHTML = `<div class="z1">${ic(d.icon1)}<span>${esc(d.line1)}</span></div>` + (d.line2 ? `<div class="z2">${ic(d.icon2)}<span>${esc(d.line2)}</span></div>` : "");
  }
}
