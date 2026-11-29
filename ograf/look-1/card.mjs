import { BaseGraphic, esc, crestHtml, EV_CSS } from "./shared.mjs";
export default class Card extends BaseGraphic {
  get css() { return EV_CSS; }
  build() { this.stage.innerHTML = `<div class="ev wipe"></div>`; }
  render() {
    const d = this.data, red = d.color === "red";
    this.stage.querySelector(".ev").innerHTML = crestHtml(d.crest) +
      `<div class="top"><span>${esc(d.nr)} ${esc(String(d.name || "").toUpperCase())}</span><span class="chip" style="background:var(--${red ? "red" : "yellow"})"></span></div><div class="line"></div>` +
      `<div class="sub"><div class="lbl">${esc(red ? d.labelRed : d.labelYellow)}</div></div>`;
  }
}
