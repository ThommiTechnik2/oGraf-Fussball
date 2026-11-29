// football-data.org -> Grist: Tabelle und Spieltags-Ergebnisse (nur der Rahmen; Aufstellung und Live-Spielstand kommen weiterhin vor Ort).
//
//   node tools/fd-sync.js                  aktueller Spieltag der Liga
//   node tools/fd-sync.js --spieltag=12    bestimmter Spieltag
//   node tools/fd-sync.js --watch=300      dauerhaft, alle 300 s
//   node tools/fd-sync.js --kader          Vereine + Kader (Spieler, Positionen, Trainer, Wappen) aller Klubs der Liga; nur ab und zu nötig
//
// Einstellungen (Umgebungsvariable oder ~/.fussball-grist.json):
//   FD_KEY / "footballDataKey"              API-Token von football-data.org   (nie in den Projektordner, nie in den Chat)
//   FD_COMP / "footballDataCompetition"     Wettbewerb, Standard BL1 (Bundesliga); weitere: PL, PD, SA, FL1, CL ...
//
// Schreibt nach Grist:
//   Tabelle     Kopie der Tabelle (von Hand nicht ändern, wird überschrieben)
//   Vereine     (--kader) Verein, Name, TLA, Trainer, Wappen. Von Hand ergänzbar (Spalten bleiben erhalten).
//   Kader       (--kader) Spieler je Verein. Von Hand gepflegt und nie überschrieben: Nr, Startelf, Kapitän, Foto.
//               Spieler, die nicht mehr im Kader stehen, werden gelöscht; Zeilen ohne FD_ID (von Hand angelegt) bleiben.
//   Ergebnisse  Zeilen mit der ID "fd-spieltag" (Titel "Ergebnisse Spieltag N"). Andere Zeilen/IDs in "Ergebnisse" bleiben unberührt.
//               In der Grafik z. B. über Automatik: results/fd-spieltag/on
const grist = require("../grist");
const { splitName, posInfo } = require("../kader");

const KEY = grist.config.FD_KEY;
const COMP = grist.config.FD_COMP;
const API = process.env.FD_API || "https://api.football-data.org/v4";
const arg = (n) => (process.argv.find((a) => a.startsWith(`--${n}`)) || "").split("=")[1];
const WATCH = process.argv.some((a) => a.startsWith("--watch"));
const EVERY = Number(arg("watch")) || 300;
const RESULT_ID = "fd-spieltag";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function fd(path) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(API + path, { headers: { "X-Auth-Token": KEY }, signal: AbortSignal.timeout(15000) });
    const left = res.headers.get("x-requests-available-minute");
    const reset = Number(res.headers.get("x-requestcounter-reset")) || 60;
    if (res.status === 429) { console.log(`Abruflimit erreicht, warte ${reset} s`); await sleep(reset * 1000); continue; }
    if (res.status === 403) throw new Error("football-data.org: kein Zugriff (Token falsch oder Wettbewerb nicht im Tarif)");
    if (!res.ok) throw new Error(`football-data.org antwortet ${res.status} (${path})`);
    if (left !== null && Number(left) <= 1) await sleep(reset * 1000); // Limit nicht ausreizen
    return res.json();
  }
  throw new Error("football-data.org: Abruflimit, bitte später wieder versuchen");
}

async function ensureTable(id, cols) {
  const have = (await grist.tableIds()).map((t) => t.toLowerCase());
  const toCol = ([cid, label, type]) => ({ id: cid, fields: { label, type } });
  if (!have.includes(id.toLowerCase())) await grist.createTable(id, cols.map(toCol));
}

async function sync() {
  const comp = await fd(`/competitions/${COMP}`);
  const day = Number(arg("spieltag")) || (comp.currentSeason && comp.currentSeason.currentMatchday) || (comp.season && comp.season.currentMatchday);
  const [st, ms] = await Promise.all([fd(`/competitions/${COMP}/standings`), fd(`/competitions/${COMP}/matches?matchday=${day}`)]);

  // Tabelle
  const total = (st.standings || []).find((s) => s.type === "TOTAL") || (st.standings || [])[0];
  const table = ((total && total.table) || []).map((r) => ({
    Verein: r.team.shortName || r.team.name, Platz: r.position, Spiele: r.playedGames, S: r.won, U: r.draw, N: r.lost,
    Tore: r.goalsFor, Gegentore: r.goalsAgainst, Diff: r.goalDifference, Punkte: r.points,
  }));
  await ensureTable("Tabelle", [["Verein", "Verein", "Text"], ["Platz", "Platz", "Numeric"], ["Spiele", "Spiele", "Numeric"], ["S", "S", "Numeric"], ["U", "U", "Numeric"], ["N", "N", "Numeric"], ["Tore", "Tore", "Numeric"], ["Gegentore", "Gegentore", "Numeric"], ["Diff", "Diff", "Numeric"], ["Punkte", "Punkte", "Numeric"]]);
  await grist.upsert("Tabelle", "Verein", table);

  // Ergebnisse: eigene Zeilen (ID fd-spieltag) ersetzen, alles andere lassen
  await ensureTable("Ergebnisse", [["Kennung", "ID", "Text"], ["Titel", "Titel", "Text"], ["Logo", "Logo", "Text"], ["Heim", "Heim", "Text"], ["Tore_H", "Tore_H", "Any"], ["Tore_A", "Tore_A", "Any"], ["Gast", "Gast", "Text"]]);
  const cols = await grist.columnsOf("Ergebnisse");
  const idCol = (cols.find((c) => String((c.fields && c.fields.label) || "").toLowerCase() === "id") || {}).id;
  if (!idCol) throw new Error('Tabelle "Ergebnisse" hat keine Spalte mit der Beschriftung ID');
  const old = (await grist.allRecords("Ergebnisse")).filter((r) => String(r.fields[idCol] || "").trim().toLowerCase() === RESULT_ID);
  await grist.deleteRows("Ergebnisse", old.map((r) => r.id));
  const games = (ms.matches || []).slice().sort((a, b) => String(a.utcDate).localeCompare(String(b.utcDate)));
  const rows = games.map((m, i) => {
    const done = m.status === "FINISHED" || m.status === "IN_PLAY" || m.status === "PAUSED";
    const ft = (m.score && m.score.fullTime) || {};
    return {
      [idCol]: RESULT_ID, Titel: i === 0 ? `Ergebnisse Spieltag ${day}` : "", Logo: "",
      Heim: m.homeTeam.shortName || m.homeTeam.name, Tore_H: done && ft.home !== null && ft.home !== undefined ? ft.home : "",
      Tore_A: done && ft.away !== null && ft.away !== undefined ? ft.away : "", Gast: m.awayTeam.shortName || m.awayTeam.name,
    };
  });
  await grist.addRecords("Ergebnisse", rows);
  console.log(`${new Date().toLocaleTimeString("de-CH")}  ${comp.name}: Tabelle (${table.length} Vereine), Spieltag ${day} (${rows.length} Spiele)`);
}

async function syncKader() {
  const res = await fd(`/competitions/${COMP}/teams`);
  const teams = res.teams || [];
  await ensureTable("Vereine", [["Verein", "Verein", "Text"], ["Name", "Name", "Text"], ["TLA", "TLA", "Text"], ["Trainer", "Trainer", "Text"], ["Wappen", "Wappen", "Text"], ["FD_ID", "FD_ID", "Numeric"]]);
  await ensureTable("Kader", [["FD_ID", "FD_ID", "Numeric"], ["Verein", "Verein", "Text"], ["Nr", "Nr", "Any"], ["Nachname", "Nachname", "Text"], ["Vorname", "Vorname", "Text"], ["Position", "Position", "Text"], ["Reihe", "Reihe", "Numeric"], ["Startelf", "Startelf", "Any"], ["Kapitaen", "Kapitän", "Any"], ["Foto", "Foto", "Text"], ["Alter", "Alter", "Numeric"], ["Geburtstag", "Geburtstag", "Text"], ["Nation", "Nation", "Text"]]);
  const vereine = teams.map((t) => ({ Verein: t.shortName || t.name, Name: t.name, TLA: t.tla || "", Trainer: (t.coach && t.coach.name) || "", Wappen: t.crest || "", FD_ID: t.id }));
  await grist.upsert("Vereine", "Verein", vereine);
  const today = new Date();
  const age = (d) => { if (!d) return ""; const b = new Date(d); let a = today.getFullYear() - b.getFullYear(); if (today < new Date(today.getFullYear(), b.getMonth(), b.getDate())) a--; return a; };
  const rows = [];
  for (const t of teams) for (const p of t.squad || []) {
    const n = splitName(p.name); const [pos, line] = posInfo(p.position);
    // Nr, Startelf, Kapitän, Foto nicht anfassen (von Hand gepflegt)
    rows.push({ FD_ID: p.id, Verein: t.shortName || t.name, Nachname: n.last, Vorname: n.first, Position: pos, Reihe: line, "Alter": age(p.dateOfBirth), Geburtstag: p.dateOfBirth || "", Nation: p.nationality || "" });
  }
  await grist.upsert("Kader", "FD_ID", rows);
  const cols = await grist.columnsOf("Kader");
  const idCol = (cols.find((c) => String((c.fields && c.fields.label) || "").toLowerCase() === "fd_id") || {}).id || "FD_ID";
  const keep = new Set(rows.map((r) => r.FD_ID));
  const stale = (await grist.allRecords("Kader")).filter((r) => r.fields[idCol] !== "" && r.fields[idCol] !== null && r.fields[idCol] !== undefined && !keep.has(Number(r.fields[idCol])));
  await grist.deleteRows("Kader", stale.map((r) => r.id));
  console.log(`${new Date().toLocaleTimeString("de-CH")}  ${res.competition ? res.competition.name : COMP}: ${vereine.length} Vereine, ${rows.length} Spieler${stale.length ? `, ${stale.length} nicht mehr im Kader entfernt` : ""}`);
}

(async () => {
  if (!grist.enabled) { console.error("Grist ist nicht eingerichtet – siehe GRIST.md"); process.exit(1); }
  if (!KEY) { console.error('Kein football-data.org-Token: "footballDataKey" in ~/.fussball-grist.json eintragen (oder FD_KEY setzen)'); process.exit(1); }
  console.log(`football-data.org (${COMP}) -> Grist${WATCH ? `, alle ${EVERY} s` : ""}`);
  if (process.argv.includes("--kader")) { await syncKader(); return; }
  if (!WATCH) { await sync(); return; }
  for (;;) {
    try { await sync(); } catch (e) { console.error("Abgleich fehlgeschlagen:", e.message); }
    await sleep(EVERY * 1000);
  }
})().catch((e) => { console.error("Abgleich fehlgeschlagen:", e.message); process.exit(1); });
