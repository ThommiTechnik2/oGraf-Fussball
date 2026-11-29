import { BaseGraphic, esc } from "./shared.mjs";

export default class Lowerthird extends BaseGraphic {
  get css() { return `
    .lt { position:absolute; left:var(--lt-cx); top:var(--lt-y); transform:translateX(-50%); font-weight:800; opacity:0; transition:opacity var(--out) linear; }
    .lt.on { opacity:1; transition:none; }
    .in { display:flex; gap:12px; height:106px; }
    .bar { display:flex; background:var(--lt-bg); color:var(--lt-text); transform-origin:center; }
    .col { display:flex; flex-direction:column; justify-content:center; padding:0 40px; white-space:nowrap; }
    .n { font-size:46px; line-height:50px; } .s { font-size:26px; line-height:30px; margin-top:2px; opacity:.85; }
    .logo { width:112px; background:var(--lt-logo-bg); display:flex; align-items:center; justify-content:center; padding:10px; box-sizing:border-box; }
    .logo img { max-width:100%; max-height:100%; object-fit:contain; }
    .lt.on .bar { animation:bar 400ms linear both; }
    .lt.on .logo { animation:fade 200ms linear 200ms both; }
    .lt.on .n { animation:fade 200ms linear 240ms both; } .lt.on .s { animation:fade 200ms linear 360ms both; }
    @keyframes bar { 0% { transform:scale(0,.04); } 40% { transform:scale(1,.04); } 100% { transform:scale(1,1); } }
    @keyframes fade { from { opacity:0; } to { opacity:1; } }
  `; }
  build() { this.stage.innerHTML = `<div class="lt"></div>`; }
  render() {
    const d = this.data, el = this.stage.querySelector(".lt"), cols = d.columns || [];
    el.innerHTML = `<div class="in"><div class="bar">${cols.map((c) => `<div class="col"><div class="n">${esc(c.name)}</div><div class="s">${esc(c.function)}</div></div>`).join("")}</div>` +
      (d.logo ? `<div class="logo"><img src="${esc(d.logo)}" onerror="this.parentNode.style.display='none'"></div>` : "") + `</div>`;
    if (this.on) { el.classList.remove("on"); void el.offsetWidth; el.classList.add("on"); } // Inhalt geändert: Animation neu starten
  }
  onToggle(v) { this.stage.querySelector(".lt").classList.toggle("on", v); }
}
