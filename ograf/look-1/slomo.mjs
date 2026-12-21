import { BaseGraphic, esc, wait } from "./shared.mjs";
// Slomo-Trenner mit echtem Alpha: playAction spielt die Sequenz einmal ab und blendet sich selbst aus.
// Darum stepCount 0 im Manifest: kein Schritt, auf dem die Grafik stehen bleibt, currentStep ist immer undefined.
export default class Slomo extends BaseGraphic {
  get css() { return `
    .sl { position:absolute; inset:0; visibility:hidden; font-weight:800; }
    .sl.play { visibility:visible; }
    .sl > * { position:absolute; opacity:0; }
    .band { left:-60%; top:390px; width:220%; height:300px; transform:skewX(-18deg); background:linear-gradient(90deg,transparent 0,#000 18%,#000 82%,transparent 100%); }
    .edge { left:-60%; top:380px; width:220%; height:10px; transform:skewX(-18deg); background:var(--accent); } .edge.b { top:690px; }
    .label { left:0; top:440px; width:1920px; text-align:center; font-size:170px; letter-spacing:14px; text-transform:uppercase; }
    .logo { left:810px; top:60px; width:300px; height:300px; object-fit:contain; }
    .sl.play > * { animation-duration:var(--ms,1200ms); animation-timing-function:linear; animation-fill-mode:both; }
    .sl.play .band { animation-name:sweep; } .sl.play .edge { animation-name:sweepEdge; } .sl.play .label, .sl.play .logo { animation-name:labelIn; }
    @keyframes sweep { 0%{transform:translateX(-45%) skewX(-18deg);opacity:0} 25%{opacity:1} 75%{opacity:1} 100%{transform:translateX(45%) skewX(-18deg);opacity:0} }
    @keyframes sweepEdge { 0%{transform:translateX(-55%) skewX(-18deg);opacity:0} 25%{opacity:1} 75%{opacity:1} 100%{transform:translateX(55%) skewX(-18deg);opacity:0} }
    @keyframes labelIn { 0%{transform:translateX(-160px);opacity:0} 30%{opacity:1} 70%{opacity:1} 100%{transform:translateX(160px);opacity:0} }
  `; }
  build() { this.stage.innerHTML = `<div class="sl"><div class="band"></div><div class="edge"></div><div class="edge b"></div><img class="logo"><div class="label"></div></div>`; }
  render() {
    const d = this.data, el = this.stage.querySelector(".sl"), img = el.querySelector(".logo");
    el.style.setProperty("--ms", (Number(d.durationMs) || 1200) + "ms");
    el.querySelector(".label").textContent = d.text || "Slow Motion";
    if (d.logo) { img.style.display = ""; img.src = d.logo; img.onerror = () => (img.style.display = "none"); } else img.style.display = "none";
  }
  async playAction(params) {
    const el = this.stage.querySelector(".sl"), ms = Number(this.data.durationMs) || 1200;
    const lauf = (this.lauf = (this.lauf || 0) + 1); // Nummer dieses Durchlaufs
    el.classList.remove("play");
    if (params && params.skipAnimation) return { statusCode: 200, currentStep: undefined }; // ohne Animation gibt es nichts zu zeigen
    void el.offsetWidth; el.classList.add("play");
    await wait(ms + 40);
    if (lauf === this.lauf) el.classList.remove("play"); // inzwischen neu ausgelöst: der neue Durchlauf räumt selbst auf
    return { statusCode: 200, currentStep: undefined };
  }
  async stopAction() { this.stage.querySelector(".sl").classList.remove("play"); return { statusCode: 200 }; }
}
