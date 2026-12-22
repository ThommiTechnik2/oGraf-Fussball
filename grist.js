// Grist als Spielerquelle für die Fussball-Grafiken.
// Ersetzt die Excel-Spieler, wenn Dokument-ID und API-Schlüssel gesetzt sind (sonst bleibt alles wie bisher).
//
// Einstellungen (Umgebungsvariablen haben Vorrang vor der Konfigurationsdatei):
//   GRIST_DOC       Dokument-ID (der lange Code in der Grist-Adresse)
//   GRIST_KEY       API-Schlüssel (Grist: Profileinstellungen)
//   GRIST_URL       Adresse des Grist-Servers   (Standard: http://localhost:8484)
//   GRIST_TABLE     Tabellen-ID, nicht der Seitenname (Standard: automatisch "Spieler", "Table1" oder die einzige Tabelle)
//   GRIST_POLL_SEC  optional: alle n Sekunden neu laden (Standard: 0 = nur bei /api/reload)
//   GRIST_CONFIG    optional: Pfad zu einer Konfigurationsdatei
//
// Konfigurationsdatei (JSON, Felder doc, url, table, pollSec, optional key), gesucht in dieser Reihenfolge:
//   $GRIST_CONFIG, ~/.fussball-grist.json (empfohlen: liegt ausserhalb von OneDrive/Git), ~/.ballsport-grist.json (alter Name), ./grist.local.json
//
// Der API-Schlüssel steht nicht in dieser projekteigenen Datei: Ohne GRIST_KEY/Feld "key"
// wird automatisch ~/.grist_api_key gelesen (eine Datei, die nur den Schlüssel enthält und
// für alle oGraf-Projekte denselben Grist-Account bedient).
//
// Die Spalten werden über ihre BESCHRIFTUNG gefunden, nicht über die interne ID,
// weil Grist aus "Start-Elf" die ID "Start_Elf" und aus "Kapitän" "Kapit_n" macht.

const fs = require("fs");
const os = require("os");
const path = require("path");

function readLocalConfig() {
  const files = [process.env.GRIST_CONFIG, path.join(os.homedir(), ".fussball-grist.json"), path.join(os.homedir(), ".ballsport-grist.json"), path.join(__dirname, "grist.local.json")].filter(Boolean);
  for (const file of files) {
    try { return { ...JSON.parse(fs.readFileSync(file, "utf8")), file }; }
    catch (e) { if (e.code !== "ENOENT") console.error(`Grist-Konfiguration ${file} nicht lesbar: ${e.message}`); }
  }
  return {};
}
function readSharedKey() {
  try { return fs.readFileSync(path.join(os.homedir(), ".grist_api_key"), "utf8").trim(); }
  catch (e) { if (e.code !== "ENOENT") console.error(`Gemeinsame Grist-Schlüsseldatei nicht lesbar: ${e.message}`); return ""; }
}
const L = readLocalConfig();

const URL_ = String(process.env.GRIST_URL || L.url || "http://localhost:8484").replace(/\/+$/, "");
const DOC = process.env.GRIST_DOC || L.doc || "";
const TABLE_CONFIGURED = process.env.GRIST_TABLE || L.table || "";
let tableId = TABLE_CONFIGURED; // wird beim ersten Laden aufgelöst
let TABLE_RESOLVED = false;
const KEY = process.env.GRIST_KEY || L.key || readSharedKey();
const POLL_SEC = Number(process.env.GRIST_POLL_SEC || L.pollSec || 0);

const enabled = Boolean(DOC && KEY);

async function api(path, body, method) {
  const res = await fetch(`${URL_}/api/docs/${DOC}${path}`, {
    method: method || (body === undefined ? "GET" : "POST"),
    headers: { Authorization: `Bearer ${KEY}`, ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`Grist antwortet ${res.status} ${res.statusText} (${path})`);
  return res.json();
}

const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9äöüß]/g, "");
const yes = (v) => v === true || /^(J|JA|X|1|Y|YES|TRUE|WAHR|✓)$/i.test(String(v === null || v === undefined ? "" : v).trim());
const teamCode = (v) => (/^(A|G)/i.test(String(v === null || v === undefined ? "" : v).trim()) ? "A" : "H"); // wie bei Excel
const text = (v) => (v === null || v === undefined ? "" : String(v));

// gesuchte Felder -> mögliche Beschriftungen (normalisiert)
const FIELDS = {
  team: ["team"],
  nr: ["nummer", "nr"],
  last: ["nachname"],
  first: ["vorname"],
  pos: ["position"],
  line: ["reihe"],
  starter: ["startelf"],
  captain: ["kapitän", "kapitan", "captain"],
  photo: ["foto"],
  age: ["alter"],
  games: ["spiele"],
  goals: ["tore"],
};

// Tabellen-ID finden: eingestellte ID (Groß-/Kleinschreibung egal), sonst "Spieler", "Table1" oder die einzige Tabelle
async function resolveTable() {
  const tables = ((await api("/tables")).tables || []).map((t) => t.id);
  const wanted = TABLE_CONFIGURED ? [TABLE_CONFIGURED] : ["Spieler", "Table1"];
  for (const w of wanted) {
    const hit = tables.find((id) => id.toLowerCase() === w.toLowerCase());
    if (hit) return hit;
  }
  if (!TABLE_CONFIGURED && tables.length === 1) return tables[0];
  throw new Error(`Grist-Tabelle nicht gefunden. Vorhanden: ${tables.join(", ") || "(keine)"} – passende ID in GRIST_TABLE eintragen`);
}

async function loadPlayers() {
  if (!tableId || !TABLE_RESOLVED) { tableId = await resolveTable(); TABLE_RESOLVED = true; }
  const TABLE = tableId;
  const cols = (await api(`/tables/${encodeURIComponent(TABLE)}/columns`)).columns || [];
  const idFor = {};
  for (const [key, labels] of Object.entries(FIELDS)) {
    const hit = cols.find((c) => labels.includes(norm(c.fields && c.fields.label)) || labels.includes(norm(c.id)));
    idFor[key] = hit ? hit.id : null;
  }
  const missing = ["team", "nr", "last", "pos"].filter((k) => !idFor[k]);
  if (missing.length) throw new Error(`Grist-Tabelle "${TABLE}": Spalte(n) nicht gefunden: ${missing.join(", ")}`);

  let body;
  try { body = await api(`/tables/${encodeURIComponent(TABLE)}/records?sort=manualSort`); }
  catch { body = await api(`/tables/${encodeURIComponent(TABLE)}/records`); }

  const get = (f, k) => (idFor[k] ? f[idFor[k]] : undefined);
  return (body.records || [])
    .map((r) => r.fields || {})
    .filter((f) => text(get(f, "last")).trim() || text(get(f, "first")).trim()) // leere Zeilen auslassen
    .map((f) => ({
      team: teamCode(get(f, "team")),
      nr: Number(get(f, "nr")),
      last: text(get(f, "last")),
      first: text(get(f, "first")),
      pos: text(get(f, "pos")),
      line: Number(get(f, "line")) || 0,
      starter: yes(get(f, "starter")),
      captain: yes(get(f, "captain")),
      photo: text(get(f, "photo")),
      age: get(f, "age") ?? "",
      games: get(f, "games") ?? "",
      goals: get(f, "goals") ?? "",
    }));
}

// ---- Alle übrigen Tabellen (Design, Spiel, Staff, Bauchbinden, Ergebnisse, Social) ----
// Erwartete Tabellen-IDs; fehlt eine, bleibt für sie Excel aktiv.
const TABLES = { design: "Design", match: "Spiel", Staff: "Staff", Bauchbinden: "Bauchbinden", Ergebnisse: "Ergebnisse", Social: "Social", Automatik: "Automatik", Vereine: "Vereine", Kader: "Kader" };
const KEY_VALUE = new Set(["design", "match"]);
const cell = (v) => (v === null || v === undefined ? "" : v);

async function readTable(id) {
  const cols = (await api(`/tables/${encodeURIComponent(id)}/columns`)).columns || [];
  let body;
  try { body = await api(`/tables/${encodeURIComponent(id)}/records?sort=manualSort`); }
  catch { body = await api(`/tables/${encodeURIComponent(id)}/records`); }
  const heads = cols.map((c) => ({ id: c.id, label: String((c.fields && c.fields.label) || c.id) }));
  return {
    heads,
    rows: (body.records || []).map((r) => {
      const o = {};
      for (const h of heads) o[h.label] = cell((r.fields || {})[h.id]);
      return o;
    }),
  };
}

// liefert nur die Tabellen, die in Grist vorhanden sind – im gleichen Rohformat wie beim Excel-Einlesen
async function loadRows() {
  const have = ((await api("/tables")).tables || []).map((t) => t.id);
  const out = {};
  for (const [key, want] of Object.entries(TABLES)) {
    const id = have.find((t) => t.toLowerCase() === want.toLowerCase());
    if (!id) continue;
    const { heads, rows } = await readTable(id);
    if (KEY_VALUE.has(key)) {
      const kl = heads.find((h) => norm(h.label) === "schlüssel" || norm(h.label) === "schluessel") || heads[0];
      const vl = heads.find((h) => norm(h.label) === "wert") || heads[1];
      const kv = {};
      for (const r of rows) {
        const k = String(r[kl.label]).trim();
        if (k) kv[k] = r[vl.label];
      }
      out[key] = kv;
    } else {
      out[key] = rows.filter((r) => Object.values(r).some((v) => v !== ""));
    }
  }
  return out;
}

// für den Import: Tabelle anlegen / Datensätze einfügen
async function createTable(id, columns) { return api("/tables", { tables: [{ id, columns }] }); }
async function addRecords(id, records) {
  for (let i = 0; i < records.length; i += 200) {
    await api(`/tables/${encodeURIComponent(id)}/records`, { records: records.slice(i, i + 200).map((fields) => ({ fields })) });
  }
}
async function addColumns(id, columns) { return api(`/tables/${encodeURIComponent(id)}/columns`, { columns }); }
async function columnsOf(id) { return (await api(`/tables/${encodeURIComponent(id)}/columns`)).columns || []; }
// Einfügen oder aktualisieren: Zeile mit gleichem Schlüsselwert wird geändert, sonst neu angelegt
async function upsert(id, key, items) {
  for (let i = 0; i < items.length; i += 100) {
    await api(`/tables/${encodeURIComponent(id)}/records`, { records: items.slice(i, i + 100).map((fields) => ({ require: { [key]: fields[key] }, fields })) }, "PUT");
  }
}
async function deleteRows(id, rowIds) { if (rowIds.length) await api(`/tables/${encodeURIComponent(id)}/data/delete`, rowIds); }
async function allRecords(id) { return (await api(`/tables/${encodeURIComponent(id)}/records`)).records || []; }
async function tableIds() { return ((await api("/tables")).tables || []).map((t) => t.id); }
async function recordCount(id) { return ((await api(`/tables/${encodeURIComponent(id)}/records`)).records || []).length; }

module.exports = { enabled, loadPlayers, loadRows, TABLES, createTable, addRecords, addColumns, columnsOf, deleteRows, upsert, allRecords, tableIds, recordCount, POLL_SEC, config: { FD_KEY: process.env.FD_KEY || L.footballDataKey || "", FD_COMP: process.env.FD_COMP || L.footballDataCompetition || "BL1", ONTIME: String(process.env.ONTIME_URL || L.ontimeUrl || "http://localhost:4001").replace(/\/+$/, ""), URL: URL_, DOC, source: L.file || "Umgebungsvariablen", get TABLE() { return tableId || "(wird gesucht)"; } } };
