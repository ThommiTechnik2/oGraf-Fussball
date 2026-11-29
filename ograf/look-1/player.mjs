import { BaseGraphic, esc } from "./shared.mjs";
export default class Player extends BaseGraphic {
  get css() { return `
    .pl { position:absolute; left:var(--lt-cx); top:calc(var(--lt-y) - 40px); transform:translateX(-50%); font-weight:800; }
    .in { display:flex; gap:12px; height:146px; }
    .bar { display:flex; background:var(--lt-bg); color:var(--lt-text); transform-origin:center; }
    .col { display:flex; flex-direction:column; justify-content:center; padding:0 40px; white-space:nowrap; }
    .n { font-size:46px; line-height:50px; } .s { font-size:26px; line-height:30px; margin-top:2px; opacity:.85; }
    .big { color:var(--accent); margin-right:14px; font-size:70px; }
    .stats { display:flex; align-items:center; gap:30px; padding:0 40px 0 10px; font-size:26px; }
    .stats b { display:block; font-size:44px; line-height:46px; }
    .logo { width:112px; background:var(--lt-logo-bg); display:flex; align-items:center; justify-content:center; padding:10px; box-sizing:border-box; }
    .logo img { max-width:100%; max-height:100%; object-fit:contain; }
    .photo { width:146px; background:#ccc; object-fit:cover; }
    .fade.on .bar { animation:bar 400ms linear both; }
    .fade.on .logo, .fade.on .photo { animation:f 200ms linear 200ms both; }
    .fade.on .n { animation:f 200ms linear 240ms both; } .fade.on .s { animation:f 200ms linear 360ms both; }
    @keyframes bar { 0% { transform:scale(0,.04); } 40% { transform:scale(1,.04); } 100% { transform:scale(1,1); } }
    @keyframes f { from { opacity:0; } to { opacity:1; } }
  `; }
  build() { this.stage.innerHTML = `<div class="fade"><div class="pl"></div></div>`; }
  render() {
    const d = this.data;
    this.stage.querySelector(".pl").innerHTML = `<div class="in">${d.photo ? `<img class="photo" src="${esc(d.photo)}" onerror="this.remove()">` : ""}<div class="bar">` +
      `<div class="col"><div class="n"><span class="big">${esc(d.nr)}</span>${esc(d.first)} ${esc(d.last)}</div><div class="s">${esc(d.teamName)} \u00B7 ${esc(d.position)}</div></div>` +
      `<div class="stats"><span><b>${esc(d.age)}</b>${esc(d.labelAge)}</span><span><b>${esc(d.games)}</b>${esc(d.labelGames)}</span><span><b>${esc(d.goals)}</b>${esc(d.labelGoals)}</span></div></div>` +
      (d.logo ? `<div class="logo"><img src="${esc(d.logo)}" onerror="this.parentNode.style.display='none'"></div>` : "") + `</div>`;
  }
}
