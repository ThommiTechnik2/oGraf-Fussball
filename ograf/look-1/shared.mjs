// Gemeinsame Basis für alle Grafiken dieses Looks (Web Component, OGraf).
// Alle Zeiten sind Vielfache von 20 ms (Produktion 50p).
// Regeln: https://github.com/ebu/ograf/blob/main/v1/specification/docs/Specification.md

export const STYLE_MAP = {
  accent: "--accent", timeBg: "--time-bg", timeText: "--time-text", nameBg: "--name-bg", nameText: "--name-text",
  scoreBg: "--score-bg", scoreText: "--score-text", dark: "--dark", grey: "--grey", ltBg: "--lt-bg", ltText: "--lt-text",
  ltLogoBg: "--lt-logo-bg", homeStripe: "--home-stripe", awayStripe: "--away-stripe",
  yellow: "--yellow", red: "--red", subIn: "--sub-in", subOut: "--sub-out", line: "--line",
  sbX: "--sb-x", sbY: "--sb-y", ltCx: "--lt-cx", ltY: "--lt-y",
};

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const BASE_CSS = `
  :host { position:absolute; inset:0; display:block; pointer-events:none; font-family:var(--font, 'Barlow Condensed','Arial Narrow',Arial,sans-serif); color:#fff;
    --accent:#F25F0C; --time-bg:#000; --time-text:#fff; --name-bg:#1B1B1B; --name-text:#fff; --score-bg:#fff; --score-text:#000; --dark:#000; --grey:#262626;
    --lt-bg:#fff; --lt-text:#000; --lt-logo-bg:#0A1F5C; --home-stripe:#000; --away-stripe:#F25F0C;
    --in:400ms; --out:280ms; --stagger:60ms; --yellow:#FFD60A; --red:#E63946; --sub-in:#2EC4B6; --sub-out:#E63946; --line:#fff; --sb-x:96px; --sb-y:54px; --lt-cx:976px; --lt-y:896px; }
  .stage { position:absolute; inset:0; }
  img { display:block; }
  .wipe { opacity:0; transition:opacity var(--out) linear; }
  .wipe.on { opacity:1; transition:none; animation:wipeIn var(--in) cubic-bezier(.3,0,.2,1) both; }
  .fade { opacity:0; transition:opacity var(--out) linear; }
  .fade.on { opacity:1; transition:opacity var(--in) linear; }
  .row { opacity:0; transform:translateX(-30px); transition:opacity var(--out) linear, transform var(--out) linear; }
  .on .row { opacity:1; transform:none; transition:opacity var(--in) linear, transform var(--in) cubic-bezier(.2,.8,.2,1); transition-delay:calc(var(--i) * var(--stagger)); }
  @keyframes wipeIn { from { clip-path:inset(0 100% 0 0); } to { clip-path:inset(0 0 0 0); } }
`;

export class BaseGraphic extends HTMLElement {
  constructor() { super(); this.root = this.attachShadow({ mode: "open" }); this.data = {}; this.on = false; }
  get css() { return ""; }
  build() {}   // DOM einmal aufbauen
  render() {}  // DOM aus this.data aktualisieren

  async load(params = {}) {
    this.data = { ...(params.data || {}), style: { ...((params.data || {}).style || {}) } };
    this.on = false; // nach dem Laden ist nichts zu sehen, das nächste Play ist Schritt 0
    this.root.innerHTML = `<style>${BASE_CSS}${this.css}</style><div class="stage"></div>`;
    this.stage = this.root.querySelector(".stage");
    this.applyStyle();
    this.build();
    this.render();
  }
  async dispose() { if (this.onDispose) this.onDispose(); this.root.innerHTML = ""; }

  applyStyle() {
    const s = this.data.style || {};
    for (const [k, v] of Object.entries(STYLE_MAP)) if (s[k] !== undefined && s[k] !== "") this.style.setProperty(v, typeof s[k] === "number" ? s[k] + "px" : s[k]);
    if (s.font) this.style.setProperty("--font", `'${s.font}','Arial Narrow',Arial,sans-serif`);
    if (s.inMs) this.style.setProperty("--in", s.inMs + "ms");
    if (s.outMs) this.style.setProperty("--out", s.outMs + "ms");
    if (s.staggerMs !== undefined && s.staggerMs !== "") this.style.setProperty("--stagger", s.staggerMs + "ms");
  }
  get inMs() { return Number((this.data.style || {}).inMs) || 400; }
  get outMs() { return Number((this.data.style || {}).outMs) || 280; }

  async updateAction(params = {}) {
    const d = params.data || {};
    this.data = { ...this.data, ...d, style: { ...this.data.style, ...(d.style || {}) } };
    const laufend = params.skipAnimation ? this.animationen() : []; // z. B. eine Einfahrt, die weiterlaufen soll
    this.applyStyle();
    this.render();
    if (params.skipAnimation) this.ansEnde(laufend);
    return { statusCode: 200 };
  }
  // stepCount 1: Schritt 0 = sichtbar, currentStep undefined = nicht zu sehen.
  // Zielschritt: goto geht vor, sonst aktueller Schritt + delta. Ab Schritt 1 fährt die Grafik aus.
  async playAction(params) {
    const { goto, delta, skipAnimation } = params || {};
    const ziel = goto != null && goto >= 0 ? goto : (this.on ? 0 : -1) + (delta ?? 1);
    if (ziel >= 1) return { ...(await this.stopAction({ skipAnimation })), currentStep: undefined };
    this.setOn(true);
    if (skipAnimation) this.ansEnde(); else await wait(this.inMs);
    return { statusCode: 200, currentStep: 0 };
  }
  async stopAction(params) {
    const { skipAnimation } = params || {};
    this.setOn(false);
    if (skipAnimation) this.ansEnde(); else await wait(this.outMs);
    return { statusCode: 200 };
  }
  // skipAnimation: CSS-Animationen und -Übergänge springen ans Ende, noch bevor ein Bild gezeichnet wird.
  animationen() { return this.stage.getAnimations({ subtree: true }); }
  ansEnde(ausser = []) { for (const a of this.animationen()) if (!ausser.includes(a)) a.finish(); }
  async customAction() {}
  setOn(v) { this.on = v; this.onToggle(v); }
  onToggle(v) { this.stage.querySelectorAll(".wipe, .fade").forEach((e) => e.classList.toggle("on", v)); }
}

// Wappen-Kreis für Karte/Wechsel: Teamfarbe, optional Logo
export const crestHtml = (c = {}) =>
  `<div class="crest" style="background:${esc(c.color || "#555")};color:${esc(c.text || "#fff")}">${c.logo ? `<img src="${esc(c.logo)}" onerror="this.remove()">` : ""}</div>`;

// gemeinsames CSS für Karte und Wechsel (Wappen | Balken | Akzentlinie | graue Zeile)
export const EV_CSS = `
  .ev { position:absolute; left:calc(var(--sb-x) - 30px); top:calc(var(--sb-y) - 6px); width:514px; height:90px; font-weight:800; }
  .ev .crest { position:absolute; left:0; top:0; width:64px; height:64px; border-radius:50%; box-sizing:border-box; border:3px solid #fff; overflow:hidden; z-index:2; display:flex; align-items:center; justify-content:center; font-size:26px; }
  .ev .crest img { width:100%; height:100%; object-fit:contain; background:#fff; }
  .ev .top { position:absolute; left:59px; top:9px; width:454px; height:40px; background:var(--dark); display:flex; align-items:center; justify-content:center; font-size:28px; letter-spacing:1px; }
  .ev .top .chip { position:absolute; right:12px; top:7px; width:15px; height:26px; border-radius:2px; }
  .ev .top .arr { margin-left:12px; font-size:22px; }
  .ev .line { position:absolute; left:59px; top:49px; width:454px; height:3px; background:var(--accent); }
  .ev .sub { position:absolute; left:79px; top:52px; width:434px; background:var(--grey); font-size:22px; text-align:center; letter-spacing:1px; padding:3px 0; }
  .ev .sub div { height:32px; line-height:32px; } .ev .sub div.lbl { height:26px; line-height:26px; }
`;
