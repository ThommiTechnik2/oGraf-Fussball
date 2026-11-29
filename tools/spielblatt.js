// Kader der beiden Teams aus "Spiel" (home_name / away_name) in die Tabelle "Spieler" schreiben.
//   node tools/spielblatt.js            ersetzt den Inhalt von "Spieler" durch beide Kader
//   node tools/spielblatt.js --probe    zeigt nur, was passieren würde
// Behalten wird aus der bisherigen Tabelle "Spieler" (gleicher Name): Nr, Startelf, Kapitän, Foto, Spiele, Tore.
// Danach in Grist nur noch Nr, Startelf und Kapitän ergänzen.
const grist = require("../grist");
const { norm, findVerein, posInfo } = require("../kader");
const PROBE = process.argv.includes("--probe");
const lab = (c) => norm((c.fields && c.fields.label) || c.id);
const colId = (cols, ...labels) => (cols.find((c) => labels.includes(lab(c)) || labels.includes(norm(c.id))) || {}).id;

(async () => {
  if (!grist.enabled) { console.error("Grist ist nicht eingerichtet – siehe GRIST.md"); process.exit(1); }
  const ids = await grist.tableIds();
  const real = (n) => ids.find((t) => t.toLowerCase() === n.toLowerCase());
  for (const n of ["Spiel", "Vereine", "Kader", "Spieler"]) if (!real(n)) { console.error(`Tabelle "${n}" fehlt in Grist${n === "Vereine" || n === "Kader" ? " – zuerst: node tools/fd-sync.js --kader" : ""}`); process.exit(1); }

  // Spiel (Schlüssel/Wert)
  const sc = await grist.columnsOf(real("Spiel"));
  const kc = colId(sc, "schlüssel", "schluessel") || sc[0].id, vc = colId(sc, "wert") || sc[1].id;
  const match = {};
  for (const r of await grist.allRecords(real("Spiel"))) { const k = String(r.fields[kc] || "").trim(); if (k) match[k] = r.fields[vc]; }

  // Vereine und Kader
  const vc2 = await grist.columnsOf(real("Vereine")), kc2 = await grist.columnsOf(real("Kader"));
  const rec = (cols, recs) => recs.map((r) => { const o = {}; for (const c of cols) o[(c.fields && c.fields.label) || c.id] = r.fields[c.id]; return o; });
  const V = rec(vc2, await grist.allRecords(real("Vereine"))), K = rec(kc2, await grist.allRecords(real("Kader")));

  // Spieler (bisher)
  const pc = await grist.columnsOf(real("Spieler"));
  const P = { team: colId(pc, "team"), nr: colId(pc, "nummer", "nr"), last: colId(pc, "nachname"), first: colId(pc, "vorname"), pos: colId(pc, "position"), line: colId(pc, "reihe"),
    starter: colId(pc, "startelf"), captain: colId(pc, "kapitän", "kapitan", "captain"), photo: colId(pc, "foto"), age: colId(pc, "alter"), games: colId(pc, "spiele"), goals: colId(pc, "tore") };
  const missing = ["team", "nr", "last", "pos"].filter((k) => !P[k]);
  if (missing.length) { console.error(`Tabelle "Spieler": Spalte(n) fehlen: ${missing.join(", ")}`); process.exit(1); }
  const old = await grist.allRecords(real("Spieler"));
  const oldBy = new Map(old.map((r) => [norm(r.fields[P.last]) + "|" + norm(r.fields[P.first]), r.fields]));
  const has = (v) => v !== undefined && v !== null && v !== "";

  const out = [];
  for (const [side, code] of [["home", "H"], ["away", "A"]]) {
    const v = findVerein(V, match[side + "_name"], match[side + "_short"]);
    if (!v) { console.error(`${side}: "${match[side + "_name"] || ""}" nicht in Vereine gefunden (Name, Kurzname oder Kürzel)`); process.exit(1); }
    const list = K.filter((k) => norm(k.Verein) === norm(v.Verein)).sort((a, b) => (Number(a.Nr) || 999) - (Number(b.Nr) || 999) || String(a.Nachname).localeCompare(String(b.Nachname), "de"));
    console.log(`${side}: ${v.Verein} – ${list.length} Spieler`);
    for (const k of list) {
      const o = oldBy.get(norm(k.Nachname) + "|" + norm(k.Vorname)) || {};
      const pick = (field, kv) => (P[field] && has(o[P[field]]) ? o[P[field]] : kv);
      const [pos, line] = posInfo(k.Position);
      const row = { [P.team]: code, [P.nr]: pick("nr", k.Nr), [P.last]: k.Nachname, [P.first]: k.Vorname, [P.pos]: pos || k.Position };
      if (P.line) row[P.line] = Number(k.Reihe) || line;
      if (P.starter) row[P.starter] = pick("starter", k.Startelf);
      if (P.captain) row[P.captain] = pick("captain", k["Kapitän"]);
      if (P.photo) row[P.photo] = pick("photo", k.Foto);
      if (P.age) row[P.age] = k["Alter"];
      if (P.games && has(o[P.games])) row[P.games] = o[P.games];
      if (P.goals && has(o[P.goals])) row[P.goals] = o[P.goals];
      for (const key of Object.keys(row)) if (row[key] === undefined || row[key] === null) delete row[key];
      out.push(row);
    }
  }
  // Staff: Cheftrainer beider Teams (nur diese Zeilen werden ersetzt; Assistenten usw. bleiben stehen)
  let staffInfo = "";
  const staffTable = ids.find((t) => t.toLowerCase() === "staff");
  if (staffTable) {
    const sc2 = await grist.columnsOf(staffTable);
    const S = { team: colId(sc2, "team"), role: colId(sc2, "rolle"), name: colId(sc2, "name"), photo: colId(sc2, "foto"), info: colId(sc2, "info") };
    if (S.team && S.role && S.name) {
      const oldS = await grist.allRecords(staffTable);
      const isTrainer = (r) => norm(r.fields[S.role]) === "trainer" || norm(r.fields[S.role]) === "cheftrainer";
      const coachOld = new Map(oldS.filter(isTrainer).map((r) => [norm(r.fields[S.name]), r.fields]));
      const newS = [];
      for (const [side, code] of [["home", "H"], ["away", "A"]]) {
        const v = findVerein(V, match[side + "_name"], match[side + "_short"]);
        if (v && v.Trainer) {
          const o = coachOld.get(norm(v.Trainer)) || {};
          const row = { [S.team]: code, [S.role]: "Trainer", [S.name]: v.Trainer };
          if (S.photo && has(o[S.photo])) row[S.photo] = o[S.photo];
          if (S.info && has(o[S.info])) row[S.info] = o[S.info];
          newS.push(row);
        }
      }
      const kept = oldS.filter((r) => !isTrainer(r)).length;
      staffInfo = `Staff: ${newS.length} Trainer neu, ${kept} andere Zeilen (Assistenten usw.) unverändert`;
      if (!PROBE) { await grist.deleteRows(staffTable, oldS.filter(isTrainer).map((r) => r.id)); await grist.addRecords(staffTable, newS); }
    } else staffInfo = "Staff: Spalten Team/Rolle/Name fehlen, übersprungen";
  }
  if (PROBE) { console.log(`\nProbe: würde ${old.length} bisherige Zeilen ersetzen durch ${out.length}.`); if (staffInfo) console.log(staffInfo.replace("Staff:", "Staff würde:")); return; }
  await grist.deleteRows(real("Spieler"), old.map((r) => r.id));
  await grist.addRecords(real("Spieler"), out);
  if (staffInfo) console.log(staffInfo);
  console.log(`\n"Spieler" neu geschrieben: ${out.length} Zeilen (vorher ${old.length}). In Grist jetzt Nr, Startelf und Kapitän ergänzen.`);
})().catch((e) => { console.error("Fehlgeschlagen:", e.message); process.exit(1); });
