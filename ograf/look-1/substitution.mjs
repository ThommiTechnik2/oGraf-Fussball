import { BaseGraphic, esc, crestHtml, EV_CSS, wait } from "./shared.mjs";
// Zeigt erst die Spieler, die rausgehen, nach phaseMs die, die reinkommen. Neuer "run" startet wieder mit RAUS.
export default class Substitution extends BaseGraphic {
  get css() { return EV_CSS; }
  build() { this.stage.innerHTML = `<div class="ev wipe"></div>`; this.phase = "out"; this.run = null; }
  onDispose() { clearTimeout(this.t); }
  render() {
    const d = this.data;
    if (d.run !== this.run) { this.run = d.run; this.phase = "out"; this.arm(); }
    const out = this.phase === "out", pairs = d.pairs || [];
    this.stage.querySelector(".ev").innerHTML = crestHtml(d.crest) +
      `<div class="top"><span>${esc(out ? d.labelOut : d.labelIn)}</span><span class="arr" style="color:${out ? "var(--sub-out)" : "var(--sub-in)"}">${out ? "\u25BC" : "\u25B2"}</span></div><div class="line"></div>` +
      `<div class="sub">${pairs.map((p) => `<div>${esc((out ? p.out : p.in).nr)} ${esc(String((out ? p.out : p.in).name || "").toUpperCase())}</div>`).join("")}</div>`;
  }
  arm() { clearTimeout(this.t); if (this.on) this.t = setTimeout(() => { this.phase = "in"; this.render(); }, Number(this.data.phaseMs) || 4000); }
  async playAction(p) { this.phase = "out"; this.render(); this.setOn(true); this.arm(); if (!(p && p.skipAnimation)) await wait(this.inMs); }
  async stopAction(p) { clearTimeout(this.t); return super.stopAction(p); }
}
