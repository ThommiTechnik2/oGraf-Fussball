import { BaseGraphic, esc } from "./shared.mjs";

const mmss = (ms, pad) => { const t = Math.max(0, Math.floor(ms / 1000)); return (pad ? String(Math.floor(t / 60)).padStart(2, "0") : Math.floor(t / 60)) + ":" + String(t % 60).padStart(2, "0"); };

export default class Scorebug extends BaseGraphic {
  get css() { return `
    .sb { position:absolute; left:var(--sb-x); top:var(--sb-y); font-weight:800; }
    .bar { display:flex; height:40px; }
    .bar > * { display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
    .time { width:124px; background:var(--time-bg); color:var(--time-text); font-size:30px; font-variant-numeric:tabular-nums; letter-spacing:1px; }
    .name { width:109px; background:var(--name-bg); color:var(--name-text); font-size:30px; letter-spacing:1px; }
    .st.h { width:9px; background:var(--home-stripe); } .st.a { width:8px; background:var(--away-stripe); }
    .score { width:62px; background:var(--score-bg); color:var(--score-text); font-size:32px; }
    .div { width:2px; background:#bbb; }
    .under { position:absolute; left:0; top:40px; width:124px; height:3px; background:var(--accent); }
    .comp { position:absolute; left:-46px; top:0; width:40px; height:40px; object-fit:contain; }
    .stop { position:absolute; left:var(--sb-x); top:calc(var(--sb-y) + 46px); display:flex; height:30px; font-weight:800; font-size:24px; }
    .stop > div { display:flex; align-items:center; justify-content:center; }
    .stop .a { width:124px; background:var(--time-bg); color:var(--time-text); font-variant-numeric:tabular-nums; }
    .stop .b { width:70px; margin-left:2px; background:var(--accent); color:#fff; }
  `; }
  build() {
    this.stage.innerHTML = `
      <div class="sb wipe"><img class="comp"><div class="bar"><div class="time" id="clock">00:00</div><div class="name" id="home"></div><div class="st h"></div>
        <div class="score" id="hs">0</div><div class="div"></div><div class="score" id="as">0</div><div class="st a"></div><div class="name" id="away"></div></div><div class="under"></div></div>
      <div class="stop wipe" id="stop"><div class="a" id="sclock">0:00</div><div class="b" id="splus">+0</div></div>`;
    this.q = (id) => this.stage.querySelector("#" + id);
    this.timer = setInterval(() => this.tick(), 20);
  }
  onDispose() { clearInterval(this.timer); }
  render() {
    const d = this.data;
    this.q("home").textContent = d.homeShort || ""; this.q("away").textContent = d.awayShort || "";
    this.q("hs").textContent = d.homeScore ?? 0; this.q("as").textContent = d.awayScore ?? 0;
    this.q("splus").textContent = "+" + (d.stoppageMinutes ?? 0);
    const img = this.stage.querySelector(".comp");
    if (d.competitionLogo) { img.style.display = ""; img.src = d.competitionLogo; img.onerror = () => (img.style.display = "none"); } else img.style.display = "none";
    this.stage.querySelector("#stop").classList.toggle("on", this.on && !!d.stoppageVisible);
    this.tick();
  }
  onToggle(v) {
    this.stage.querySelector(".sb").classList.toggle("on", v);
    this.stage.querySelector("#stop").classList.toggle("on", v && !!this.data.stoppageVisible);
  }
  tick() {
    const c = this.data.clock; if (!c) return;
    const end = this.data.periodEndMs || 2700000;
    const ms = c.ms + (c.running ? Date.now() + (this.data.clockOffset || 0) - c.serverTime : 0);
    this.q("clock").textContent = mmss(Math.min(ms, end), true);
    this.q("sclock").textContent = mmss(Math.max(0, ms - end), false);
  }
}
