// Fussball-Grafiken: Server für OBS-Browserquelle + Bitfocus Companion (Stream Deck + / XL)
// Start: node server.js   (Port 3000, per PORT überschreibbar)
const path = require("path");
const http = require("http");
const express = require("express");
const { WebSocketServer } = require("ws");
const ExcelJS = require("exceljs");
const chokidar = require("chokidar");
const grist = require("./grist"); // optional: alle Daten aus Grist (GRIST_DOC, GRIST_KEY)

const PORT = process.env.PORT || 3000;
const XLSX_PATH = process.env.XLSX || path.join(__dirname, "data", "match.xlsx");

// ------------------------------------------------------------------ Excel
const kader = require("./kader");
let data = { design: {}, match: {}, players: [], staff: [], presets: [], results: [], social: [] };

const yes = (v) => /^(J|JA|X|1|Y|YES|TRUE|WAHR|✓)$/i.test(String(v).trim());
const teamCode = (v) => (/^(A|G)/i.test(String(v).trim()) ? "A" : "H"); // A, Away, Gast = Gast; alles andere = Heim
const cellText = (c) => {
  const v = c && c.value;
  if (v === null || v === undefined) return "";
  if (typeof v === "object") return v.text || v.result || (v.richText ? v.richText.map((r) => r.text).join("") : "");
  return v;
};

function keyValue(ws) {
  const out = {};
  if (!ws) return out;
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const k = String(cellText(row.getCell(1))).trim();
    if (k) out[k] = cellText(row.getCell(2));
  });
  return out;
}

function table(ws) {
  const rows = [];
  if (!ws) return rows;
  const heads = [];
  ws.getRow(1).eachCell((c, i) => (heads[i] = String(cellText(c)).trim()));
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const o = {};
    heads.forEach((h, i) => h && (o[h] = cellText(row.getCell(i))));
    if (Object.values(o).some((v) => v !== "")) rows.push(o);
  });
  return rows;
}

// Rohzeilen (Spaltenüberschrift -> Wert) -> fertige Datenstruktur. Quelle egal: Excel oder Grist.
function buildData(r) {
  const players = (r.Spieler || []).map((p) => ({
    team: teamCode(p.Team),
    nr: Number(p.Nr),
    last: String(p.Nachname),
    first: String(p.Vorname),
    pos: String(p.Position),
    line: Number(p.Reihe) || 0,
    starter: yes(p.Startelf),
    captain: yes(p["Kapitän"]),
    photo: String(p.Foto || ""),
    age: p.Alter,
    games: p.Spiele,
    goals: p.Tore,
  }));
  const staff = (r.Staff || []).map((s) => ({
    team: teamCode(s.Team),
    role: String(s.Rolle),
    name: String(s.Name),
    photo: String(s.Foto || ""),
    info: String(s.Info || ""),
  }));
  // Bauchbinden-Presets: ID | Logo | Name1 | Funktion1 | ... | Name4 | Funktion4
  const presets = (r.Bauchbinden || []).filter((x) => String(x.ID).trim()).map((x) => ({
    id: String(x.ID).trim(),
    logo: String(x.Logo || ""),
    cols: [1, 2, 3, 4].map((i) => ({ name: String(x["Name" + i] || ""), sub: String(x["Funktion" + i] || "") })).filter((c) => c.name),
  }));
  // Ergebnisse: ID | Titel | Logo | Heim | Tore_H | Tore_A | Gast  (gleiche ID = eine Tabelle, Zeilen in Reihenfolge)
  const results = [];
  for (const x of (r.Ergebnisse || []).filter((x) => String(x.ID).trim())) {
    const id = String(x.ID).trim();
    let t = results.find((q) => q.id === id);
    if (!t) results.push((t = { id, title: String(x.Titel || ""), logo: String(x.Logo || ""), rows: [] }));
    if (x.Titel && !t.title) t.title = String(x.Titel);
    t.rows.push({ home: String(x.Heim || ""), h: x.Tore_H, a: x.Tore_A, away: String(x.Gast || "") });
  }
  // Social: ID | Zeile1 | Icon1 | Zeile2 | Icon2
  const social = (r.Social || []).filter((x) => String(x.ID).trim()).map((x) => ({
    id: String(x.ID).trim(), t1: String(x.Zeile1 || ""), i1: String(x.Icon1 || ""), t2: String(x.Zeile2 || ""), i2: String(x.Icon2 || ""),
  }));
  return { design: r.design || {}, match: r.match || {}, players, staff, presets, results, social };
}

// Excel einlesen (Fallback bzw. Quelle, solange Tabellen noch nicht in Grist sind)
let excelRows = {};
async function readExcel() {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(XLSX_PATH);
  excelRows = {
    design: keyValue(wb.getWorksheet("Design")),
    match: keyValue(wb.getWorksheet("Spiel")),
    Spieler: table(wb.getWorksheet("Spieler")),
    Staff: table(wb.getWorksheet("Staff")),
    Bauchbinden: table(wb.getWorksheet("Bauchbinden")),
    Ergebnisse: table(wb.getWorksheet("Ergebnisse")),
    Social: table(wb.getWorksheet("Social")),
  };
}

// Daten zusammensetzen: was in Grist vorhanden ist, hat Vorrang; der Rest kommt aus Excel
async function rebuild() {
  const rows = { ...excelRows };
  const from = {};
  let players = null;
  if (grist.enabled) {
    try {
      const g = await grist.loadRows();
      Object.assign(rows, g);
      for (const k of Object.keys(g)) from[k] = "Grist";
    } catch (e) {
      console.error("Grist nicht erreichbar, Excel-Daten bleiben aktiv:", e.message);
    }
    try {
      players = await grist.loadPlayers();
      from.Spieler = "Grist";
    } catch (e) {
      console.error("Grist-Spieler nicht lesbar, Excel-Spieler bleiben aktiv:", e.message);
    }
  }
  data = buildData(rows);
  if (players) data.players = players;
  const kaderInfo = kader.applyKader(data, rows);
  if (kaderInfo.length) console.log("Kader: " + kaderInfo.join(" | "));
  const src = (k) => from[k] || "Excel";
  console.log(`Daten geladen: ${data.players.length} Spieler (${src("Spieler")}), ${data.staff.length} Staff (${src("Staff")}), ` +
    `Design/Spiel (${src("design")}/${src("match")}), Bauchbinden (${src("Bauchbinden")}), Ergebnisse (${src("Ergebnisse")}), Social (${src("Social")})`);
}

async function loadExcel() {
  try { await readExcel(); }
  catch (e) {
    if (!grist.enabled) throw e;
    console.error("Excel nicht lesbar, es zählt nur Grist:", e.message);
    excelRows = {};
  }
  await rebuild();
}

// ------------------------------------------------------------------ Zustand
const state = {
  score: { H: 0, A: 0 },
  clock: { running: false, baseMs: 0, startedAt: null, half: 1 }, // baseMs = gespielte Zeit bei Start
  stoppage: { minutes: 0, visible: false },
  select: { team: "H", index: 0 }, // gewählter Spieler (Dial)
  show: { scorebug: false, lineupH: false, lineupA: false, referees: false, lowerthird: null, player: null, card: null, sub: null, fulltime: null, results: null, social: null, slomo: 0 },
  events: [], // Karten/Wechsel (für Companion-Anzeige und Verlauf)
};

const nowMs = () => Date.now();
function clockMs() {
  const c = state.clock;
  return c.baseMs + (c.running ? nowMs() - c.startedAt : 0);
}
function clockSnapshot() {
  const c = state.clock;
  return { running: c.running, ms: clockMs(), half: c.half, serverTime: nowMs() };
}
const roster = (team) => data.players.filter((p) => p.team === team);
function selectable() {
  const list = roster(state.select.team);
  return list.length ? list : [];
}
function selected() {
  const l = selectable();
  if (!l.length) return null;
  state.select.index = ((state.select.index % l.length) + l.length) % l.length;
  return l[state.select.index];
}
const fmt = (p) => (p ? `${p.nr} ${p.last}` : "-");

function publicState() {
  const sel = selected();
  return {
    score: state.score,
    clock: clockSnapshot(),
    stoppage: state.stoppage,
    select: { team: state.select.team, index: state.select.index, label: fmt(sel), player: sel },
    show: state.show,
    pendingOut: typeof pendingOut !== "undefined" && pendingOut ? fmt(pendingOut.p) : null,
    events: state.events, // alle: der Endstand braucht jedes Tor
    data,
  };
}

// ------------------------------------------------------------------ WebSocket + HTTP
const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: "/ws" });

function broadcast(type = "state", extra = {}) {
  const msg = JSON.stringify({ type, state: publicState(), ...extra });
  wss.clients.forEach((c) => c.readyState === 1 && c.send(msg));
}
wss.on("connection", (ws) => ws.send(JSON.stringify({ type: "state", state: publicState() })));

app.use(express.static(path.join(__dirname, "public")));
app.use("/media", express.static(path.join(__dirname, "data")));
app.use("/ograf", express.static(path.join(__dirname, "ograf")));

// Optional: Werte als Custom Variables nach Bitfocus Companion schreiben (z. B. für den Touchstrip).
// Aktivieren mit COMPANION_URL=http://127.0.0.1:8000 – die Variablen müssen in Companion angelegt sein.
const COMPANION_URL = process.env.COMPANION_URL || "";
const lastPushed = {};
let companionWarned = false;
function pushCompanion() {
  if (!COMPANION_URL) return;
  const vars = {
    gfx_select: fmt(selected()),
    gfx_team: state.select.team === "H" ? data.match.home_short || "H" : data.match.away_short || "A",
    gfx_stoppage: `+${state.stoppage.minutes}`,
    gfx_score_h: String(state.score.H),
    gfx_score_a: String(state.score.A),
    gfx_sub_out: pendingOut ? fmt(pendingOut.p) : "-",
  };
  for (const [name, value] of Object.entries(vars)) {
    if (lastPushed[name] === value) continue;
    lastPushed[name] = value;
    fetch(`${COMPANION_URL}/api/custom-variable/${name}/value?value=${encodeURIComponent(value)}`, { method: "POST" }).catch((e) => {
      delete lastPushed[name];
      if (!companionWarned) { companionWarned = true; console.warn("Companion nicht erreichbar:", e.message); }
    });
  }
}

const ok = (res, extra = {}) => {
  broadcast();
  pushCompanion();
  res.json({ ok: true, ...extra, select: fmt(selected()) });
};
const bad = (res, msg) => res.status(400).json({ ok: false, error: msg });
const teamOf = (v) => (String(v).toUpperCase().startsWith("A") ? "A" : "H");

// Zustand lesen (auch für Companion: Variablen)
app.get("/api/state", (req, res) => res.json(publicState()));
app.get("/api/select/label", (req, res) => res.type("text").send(fmt(selected())));
app.get("/api/stoppage/label", (req, res) => res.type("text").send(`+${state.stoppage.minutes}`));

// Spielstand
app.get("/api/score/:team/:delta", (req, res) => {
  const t = teamOf(req.params.team);
  const d = Number(req.params.delta);
  if (!Number.isFinite(d)) return bad(res, "delta ungültig");
  state.score[t] = Math.max(0, state.score[t] + d);
  ok(res, { score: state.score });
});
app.get("/api/score/reset", (req, res) => { state.score = { H: 0, A: 0 }; state.events = state.events.filter((e) => e.type !== "goal"); ok(res); });

// Tor mit Torschütze (gewählter Spieler, wenn aus dem Team) – oder ohne Schütze
app.get("/api/goal/:team{/:mode}", (req, res) => {
  const t = teamOf(req.params.team);
  if (req.params.mode === "undo") {
    state.score[t] = Math.max(0, state.score[t] - 1);
    const i = state.events.map((e) => e.type === "goal" && e.team === t).lastIndexOf(true);
    if (i >= 0) state.events.splice(i, 1);
    return ok(res, { score: state.score });
  }
  const p = state.select.team === t ? selected() : null;
  state.score[t] += 1;
  state.events.push({ type: "goal", team: t, nr: p ? p.nr : null, name: p ? p.last : "", minute: clockLabel(), own: req.params.mode === "own" });
  ok(res, { score: state.score });
});

// Uhr
app.get("/api/clock/start", (req, res) => {
  if (!state.clock.running) { state.clock.running = true; state.clock.startedAt = nowMs(); }
  ok(res);
});
app.get("/api/clock/pause", (req, res) => {
  if (state.clock.running) { state.clock.baseMs = clockMs(); state.clock.running = false; state.clock.startedAt = null; }
  ok(res);
});
app.get("/api/clock/set/:min{/:sec}", (req, res) => {
  const m = Number(req.params.min), s = Number(req.params.sec || 0);
  if (!Number.isFinite(m) || !Number.isFinite(s)) return bad(res, "Zeit ungültig");
  const wasRunning = state.clock.running;
  state.clock.baseMs = Math.max(0, (m * 60 + s) * 1000);
  state.clock.startedAt = wasRunning ? nowMs() : null;
  ok(res);
});
app.get("/api/clock/adjust/:seconds", (req, res) => {
  const d = Number(req.params.seconds);
  if (!Number.isFinite(d)) return bad(res, "Sekunden ungültig");
  const wasRunning = state.clock.running;
  const cur = clockMs();
  state.clock.baseMs = Math.max(0, cur + d * 1000);
  state.clock.startedAt = wasRunning ? nowMs() : null;
  ok(res);
});
app.get("/api/clock/half/:n", (req, res) => {
  const n = Number(req.params.n) === 2 ? 2 : 1;
  const startMin = n === 2 ? Number(data.match.second_half_start_min || 45) : 0;
  state.clock = { running: false, baseMs: startMin * 60 * 1000, startedAt: null, half: n };
  state.stoppage = { minutes: 0, visible: false };
  ok(res);
});

// Nachspielzeit
app.get("/api/stoppage/adjust/:delta", (req, res) => {
  const d = Number(req.params.delta);
  if (!Number.isFinite(d)) return bad(res, "delta ungültig");
  state.stoppage.minutes = Math.max(0, Math.min(15, state.stoppage.minutes + d));
  ok(res, { stoppage: state.stoppage });
});
app.get("/api/stoppage/set/:min", (req, res) => {
  const m = Number(req.params.min);
  if (!Number.isFinite(m)) return bad(res, "Minuten ungültig");
  state.stoppage.minutes = Math.max(0, Math.min(15, m));
  ok(res, { stoppage: state.stoppage });
});
app.get("/api/stoppage/toggle", (req, res) => { state.stoppage.visible = !state.stoppage.visible; ok(res); });
app.get("/api/stoppage/show", (req, res) => { state.stoppage.visible = true; ok(res); });
app.get("/api/stoppage/hide", (req, res) => { state.stoppage.visible = false; ok(res); });

// Spielerauswahl (Dials Stream Deck +)
app.get("/api/select/team/:team", (req, res) => { state.select = { team: teamOf(req.params.team), index: 0 }; ok(res); });
app.get("/api/select/toggle-team", (req, res) => { state.select = { team: state.select.team === "H" ? "A" : "H", index: 0 }; ok(res); });
app.get("/api/select/step/:delta", (req, res) => {
  const d = Number(req.params.delta);
  if (!Number.isFinite(d)) return bad(res, "delta ungültig");
  state.select.index += d;
  selected();
  ok(res);
});
app.get("/api/select/nr/:team/:nr", (req, res) => {
  const t = teamOf(req.params.team);
  const idx = roster(t).findIndex((p) => p.nr === Number(req.params.nr));
  if (idx < 0) return bad(res, "Spieler nicht gefunden");
  state.select = { team: t, index: idx };
  ok(res);
});
// Position in der Spielerliste statt Nummer (Stream Deck XL): geht auch, wenn im Kader Nummern fehlen
app.get("/api/select/index/:team/:index", (req, res) => {
  const t = teamOf(req.params.team);
  const idx = Number(req.params.index);
  if (!Number.isInteger(idx) || idx < 0 || idx >= roster(t).length) return bad(res, "Spieler nicht gefunden");
  state.select = { team: t, index: idx };
  ok(res);
});

// Grafiken ein/aus
const TOGGLES = { scorebug: "scorebug", "lineup-h": "lineupH", "lineup-a": "lineupA", referees: "referees" };
app.get("/api/show/:name{/:mode}", (req, res) => {
  const key = TOGGLES[req.params.name];
  if (!key) return bad(res, "unbekannte Grafik");
  const mode = req.params.mode || "toggle";
  state.show[key] = mode === "toggle" ? !state.show[key] : mode === "on";
  ok(res);
});

// Bauchbinden: 1-4 Spalten, Breite dynamisch (Client). komm, komm2 (beide), experte, reporter, spieler, preset/<ID>
function ltItem(kind, id) {
  const m = data.match;
  const lbl = (k, def) => data.design[k] || def;
  if (kind === "komm") return { key: kind, cols: [{ name: m.commentator_1, sub: lbl("label_commentator", "Kommentator") }] };
  if (kind === "komm2") return { key: kind, cols: [{ name: m.commentator_1, sub: lbl("label_commentator", "Kommentator") }, { name: m.commentator_2, sub: lbl("label_expert", "Experte") }].filter((c) => c.name) };
  if (kind === "experte") return { key: kind, cols: [{ name: m.commentator_2, sub: lbl("label_expert", "Experte") }] };
  if (kind === "reporter") return { key: kind, cols: [{ name: m.reporter, sub: lbl("label_reporter", "Reporter") }] };
  if (kind === "spieler") {
    const p = selected();
    if (!p) return null;
    return { key: kind + p.team + p.nr, team: state.select.team, cols: [{ name: `${p.first} ${p.last}`.trim(), sub: `${p.nr} · ${p.pos}` }] };
  }
  if (kind === "preset") {
    const pr = data.presets.find((x) => x.id.toLowerCase() === String(id).toLowerCase());
    return pr ? { key: "preset" + pr.id, cols: pr.cols, logo: pr.logo } : null;
  }
  return null;
}
function lowerthird(req, res, kind, id, mode) {
  const item = ltItem(kind, id);
  if (!item || !item.cols.length || !item.cols[0].name) return bad(res, "Bauchbinde nicht verfügbar (Daten fehlen?)");
  const active = state.show.lowerthird && state.show.lowerthird.key === item.key;
  state.show.lowerthird = mode === "off" || (mode !== "on" && active) ? null : item;
  ok(res);
}
app.get("/api/lowerthird/preset/:id{/:mode}", (req, res) => lowerthird(req, res, "preset", req.params.id, req.params.mode));
app.get("/api/lowerthird/:kind{/:mode}", (req, res) => lowerthird(req, res, req.params.kind, null, req.params.mode));
app.get("/api/lowerthird-off", (req, res) => { state.show.lowerthird = null; ok(res); });

// Spielervorstellung (gewählter Spieler, großes Insert)
app.get("/api/player{/:mode}", (req, res) => {
  const mode = req.params.mode || "toggle";
  const p = selected();
  if (mode === "off" || (mode === "toggle" && state.show.player)) state.show.player = null;
  else if (p) state.show.player = { ...p, teamName: state.select.team === "H" ? data.match.home_name : data.match.away_name };
  else return bad(res, "kein Spieler gewählt");
  ok(res);
});

// Karten und Wechsel – wirken auf den gewählten Spieler (Dial) bzw. explizit per nr
// Ende der aktuellen Halbzeit in ms (Uhr friert dort im Scorebug ein, Rest = Nachspielzeit)
function halfEndMs() {
  const len = Number(data.match.half_length_min || 45);
  const start2 = Number(data.match.second_half_start_min || len);
  return (state.clock.half === 2 ? start2 + len : len) * 60000;
}
const clockLabel = () => {
  const ms = clockMs(), end = halfEndMs();
  if (ms >= end) return `${end / 60000}'+${Math.floor((ms - end) / 60000) + 1}`;
  return `${Math.floor(ms / 60000) + 1}'`;
};
app.get("/api/card/:color{/:mode}", (req, res) => {
  const color = req.params.color === "red" ? "red" : "yellow";
  if (req.params.mode === "off") { state.show.card = null; return ok(res); }
  const p = selected();
  if (!p) return bad(res, "kein Spieler gewählt");
  const ev = { type: "card", color, team: state.select.team, nr: p.nr, name: p.last, minute: clockLabel() };
  state.events.push(ev);
  state.show.card = ev;
  ok(res, { event: ev });
});

// Wechsel: sub/out (gewählter Spieler geht raus) -> anderen Spieler wählen -> sub/confirm (kommt rein).
// Mehrere Wechsel gleichzeitig: weiteres out/confirm, solange die Grafik steht. Client zeigt erst RAUS, dann REIN.
let pendingOut = null;
app.get("/api/sub/out", (req, res) => {
  const p = selected();
  if (!p) return bad(res, "kein Spieler gewählt");
  pendingOut = { team: state.select.team, p };
  ok(res, { pendingOut: fmt(p) });
});
app.get("/api/sub/confirm", (req, res) => {
  const pin = selected();
  if (!pendingOut) return bad(res, "zuerst Spieler 'raus' wählen (/api/sub/out)");
  if (!pin || state.select.team !== pendingOut.team) return bad(res, "Spieler 'rein' muss aus demselben Team sein");
  const pair = { out: { nr: pendingOut.p.nr, name: pendingOut.p.last }, in: { nr: pin.nr, name: pin.last } };
  const cur = state.show.sub;
  const minute = clockLabel();
  state.events.push({ type: "sub", team: pendingOut.team, minute, ...pair });
  if (cur && cur.team === pendingOut.team) state.show.sub = { ...cur, pairs: [...cur.pairs, pair], run: cur.run + 1 };
  else state.show.sub = { team: pendingOut.team, minute, pairs: [pair], run: (cur ? cur.run : 0) + 1 };
  pendingOut = null;
  ok(res, { sub: state.show.sub });
});
app.get("/api/sub/cancel", (req, res) => { pendingOut = null; ok(res); });
app.get("/api/sub/hide", (req, res) => { state.show.sub = null; ok(res); });

// Endstand / Halbzeit mit Torschützen: fulltime/final | fulltime/half | fulltime/off
app.get("/api/fulltime{/:mode}", (req, res) => {
  const mode = req.params.mode || "final";
  if (mode === "off" || (state.show.fulltime && state.show.fulltime.kind === mode)) state.show.fulltime = null;
  else state.show.fulltime = { kind: mode === "half" ? "half" : "final" };
  ok(res);
});

// Ergebnis-Tabelle und Social-Balken: results/<ID>{/on|off}, social/<ID>{/on|off}; erneut senden = ausblenden
function simpleToggle(key, list, label) {
  app.get(`/api/${key}/:id{/:mode}`, (req, res) => {
    const item = list().find((x) => x.id.toLowerCase() === req.params.id.toLowerCase());
    const cur = state.show[key];
    if (req.params.id === "off" || req.params.mode === "off" || (cur && item && cur.id === item.id && req.params.mode !== "on")) state.show[key] = null;
    else if (item) state.show[key] = item;
    else return bad(res, `${label} nicht gefunden`);
    ok(res);
  });
}
simpleToggle("results", () => data.results, "Ergebnis-Tabelle");
simpleToggle("social", () => data.social, "Social-Balken");

// Slomo-Trenner: Zähler wird erhöht, die Grafikseite spielt die Animation ab
app.get("/api/slomo", (req, res) => { state.show.slomo += 1; ok(res); });

// Alles ausblenden (Panik-Taste)
app.get("/api/hide-all", (req, res) => {
  Object.assign(state.show, { scorebug: false, lineupH: false, lineupA: false, referees: false, lowerthird: null, player: null, card: null, sub: null, fulltime: null, results: null, social: null });
  state.stoppage.visible = false;
  ok(res);
});

// Excel neu laden
app.get("/api/reload", async (req, res) => {
  try { await loadExcel(); ok(res); } catch (e) { bad(res, e.message); }
});

// ------------------------------------------------------------------ Start
(async () => {
  try { await loadExcel(); } catch (e) { console.error("Excel konnte nicht gelesen werden:", e.message); }
  let t = null;
  chokidar.watch(XLSX_PATH, { ignoreInitial: true, awaitWriteFinish: { stabilityThreshold: 500 } }).on("all", () => {
    clearTimeout(t);
    t = setTimeout(async () => {
      try { await loadExcel(); broadcast(); pushCompanion(); } catch (e) { console.error("Reload fehlgeschlagen:", e.message); }
    }, 200);
  });
  if (grist.enabled && grist.POLL_SEC > 0) {
    setInterval(async () => {
      try { await rebuild(); broadcast(); pushCompanion(); }
      catch (e) { console.error("Grist-Abfrage fehlgeschlagen:", e.message); }
    }, grist.POLL_SEC * 1000);
  }
  setInterval(() => { if (state.clock.running) broadcast("tick"); }, 1000);
  server.listen(PORT, () => console.log(`Grafiken: http://localhost:${PORT}/  (OBS-Browserquelle 1920x1080)`));
})();
