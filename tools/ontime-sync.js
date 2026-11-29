// Ontime -> Grist: spiegelt den aktuellen Rundown in die Grist-Tabelle "Rundown".
// Ontime bleibt der Ort, wo der Ablauf geplant und gefahren wird; Grist bekommt eine Kopie
// (für Grafiken, Auswertung, Verknüpfung mit Bauchbinden/Ergebnissen/Social).
//
//   node tools/ontime-sync.js            einmal abgleichen
//   node tools/ontime-sync.js --watch    dauerhaft, alle 5 s (nur wenn sich der Rundown geändert hat)
//   node tools/ontime-sync.js --watch=10 alle 10 s
//
// Adresse von Ontime: Umgebungsvariable ONTIME_URL oder "ontimeUrl" in ~/.fussball-grist.json (Standard http://localhost:4001).
//
// Grist-Tabelle "Rundown" (wird beim ersten Lauf angelegt):
//   von Ontime gefüllt (nicht von Hand ändern):  EventId, Pos, Typ, Cue, Titel, Start, Ende, Dauer, Notiz, Aktiv + eine Spalte je Custom Field
//   von Hand in Grist pflegbar (bleiben beim Abgleich unberührt):  Bauchbinde, Ergebnis, Social  (dort die IDs aus den jeweiligen Tabellen eintragen)
// Events, die in Ontime gelöscht wurden, bleiben in Grist stehen, mit Aktiv = nein (damit die Verknüpfungen nicht verloren gehen).
const grist = require("../grist");

const TABLE = "Rundown";
const BASE = grist.config.ONTIME;
const watchArg = process.argv.find((a) => a.startsWith("--watch"));
const WATCH = Boolean(watchArg);
const EVERY = Number((watchArg || "").split("=")[1]) || 5;

const pad = (n) => String(n).padStart(2, "0");
const hms = (ms) => {
  if (typeof ms !== "number" || !Number.isFinite(ms)) return "";
  const s = Math.floor(ms / 1000) % 86400;
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
};
const dur = (ms) => {
  if (typeof ms !== "number" || !Number.isFinite(ms)) return "";
  const s = Math.floor(ms / 1000);
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
};
const colId = (label) => "C_" + String(label).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]/g, "_");

async function getJson(path) {
  const res = await fetch(BASE + path, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`Ontime antwortet ${res.status} (${path})`);
  return res.json();
}

// Rundown in verschiedenen Formen verstehen: neu (entries + flatOrder), älter (Liste), oder als Teil der Projektdatei
function normalize(body) {
  if (!body) return null;
  if (Array.isArray(body)) return { title: "", revision: undefined, entries: body };
  if (body.entries && !Array.isArray(body.entries)) {
    const order = body.flatOrder || body.order || Object.keys(body.entries);
    return { title: body.title || "", revision: body.revision, entries: order.map((id) => body.entries[id]).filter(Boolean) };
  }
  if (Array.isArray(body.entries)) return { title: body.title || "", revision: body.revision, entries: body.entries };
  if (body.rundown) return normalize(body.rundown);
  if (body.rundowns && typeof body.rundowns === "object") {
    const ids = Object.keys(body.rundowns);
    const cur = (body.project && body.project.currentRundown) || body.currentRundown || ids[0];
    return normalize(body.rundowns[cur] || body.rundowns[ids[0]]);
  }
  return null;
}

// Rundown holen: mehrere mögliche Adressen probieren, die erste brauchbare gewinnt
async function readRundown() {
  const tries = ["/data/rundown/current", "/data/rundowns/current", "/data/rundown", "/data/db"];
  const errors = [];
  for (const p of tries) {
    try {
      const rd = normalize(await getJson(p));
      if (rd) return rd;
      errors.push(`${p}: unbekanntes Format`);
    } catch (e) { errors.push(e.message); }
  }
  throw new Error(`Rundown nicht lesbar unter ${BASE} – ${errors.join("; ")}. Läuft Ontime dort, und stimmt der Port (ONTIME_URL)?`);
}

let lastRevision = null;
async function sync() {
  const rd = await readRundown();
  if (rd.revision !== undefined && rd.revision === lastRevision) return false;

  const customKeys = [];
  for (const e of rd.entries) for (const k of Object.keys(e.custom || {})) if (!customKeys.includes(k)) customKeys.push(k);

  // Tabelle / Spalten sicherstellen
  const base = [
    ["EventId", "EventId", "Text"], ["Pos", "Pos", "Numeric"], ["Typ", "Typ", "Text"], ["Cue", "Cue", "Text"], ["Titel", "Titel", "Text"],
    ["Start", "Start", "Text"], ["Ende", "Ende", "Text"], ["Dauer", "Dauer", "Text"], ["Notiz", "Notiz", "Text"], ["Aktiv", "Aktiv", "Bool"], ["Rundown", "Rundown", "Text"],
    ["Bauchbinde", "Bauchbinde", "Text"], ["Ergebnis", "Ergebnis", "Text"], ["Social", "Social", "Text"],
  ];
  const wanted = [...base, ...customKeys.map((k) => [colId(k), k, "Text"])];
  const toCol = ([id, label, type]) => ({ id, fields: { label, type } });
  const tables = (await grist.tableIds()).map((t) => t.toLowerCase());
  if (!tables.includes(TABLE.toLowerCase())) {
    await grist.createTable(TABLE, wanted.map(toCol));
    console.log(`Grist-Tabelle "${TABLE}" angelegt`);
  } else {
    const have = (await grist.columnsOf(TABLE)).map((c) => c.id);
    const add = wanted.filter(([id]) => !have.includes(id));
    if (add.length) { await grist.addColumns(TABLE, add.map(toCol)); console.log(`Neue Spalten: ${add.map((a) => a[1]).join(", ")}`); }
  }

  const items = rd.entries.map((e, i) => {
    const f = {
      EventId: String(e.id), Pos: i + 1, Typ: String(e.type || ""), Cue: String(e.cue || ""), Titel: String(e.title || ""),
      Start: e.type === "event" ? hms(e.timeStart) : "", Ende: e.type === "event" ? hms(e.timeEnd !== undefined ? e.timeEnd : e.timeStart + e.duration) : "",
      Dauer: dur(e.duration), Notiz: String(e.note || ""), Aktiv: true, Rundown: rd.title,
    };
    for (const k of customKeys) f[colId(k)] = String((e.custom && e.custom[k]) || "");
    return f;
  });
  await grist.upsert(TABLE, "EventId", items);

  // verschwundene Events als nicht aktiv markieren
  const ids = new Set(items.map((x) => x.EventId));
  const gone = (await grist.allRecords(TABLE)).filter((r) => r.fields.EventId && !ids.has(r.fields.EventId) && r.fields.Aktiv !== false);
  if (gone.length) await grist.upsert(TABLE, "EventId", gone.map((r) => ({ EventId: r.fields.EventId, Aktiv: false })));

  lastRevision = rd.revision === undefined ? null : rd.revision;
  console.log(`${new Date().toLocaleTimeString("de-CH")}  Rundown abgeglichen: ${items.length} Einträge${gone.length ? `, ${gone.length} nicht mehr in Ontime` : ""}`);
  return true;
}

(async () => {
  if (!grist.enabled) { console.error("Grist ist nicht eingerichtet (Dokument-ID/API-Schlüssel fehlen) – siehe GRIST.md"); process.exit(1); }
  console.log(`Ontime ${BASE}  ->  Grist ${grist.config.URL} (${TABLE})${WATCH ? `, alle ${EVERY} s` : ""}`);
  if (!WATCH) { await sync(); return; }
  for (;;) {
    try { await sync(); } catch (e) { console.error("Abgleich fehlgeschlagen:", e.message); }
    await new Promise((r) => setTimeout(r, EVERY * 1000));
  }
})().catch((e) => { console.error("Abgleich fehlgeschlagen:", e.message); process.exit(1); });
