// Prüft die Spielerdaten aus Grist, bevor sie in die Grafik gehen.
// Aufruf (aus dem Projektordner):
//   node tools/grist-check.js      (Einstellungen aus ~/.fussball-grist.json oder GRIST_DOC/GRIST_KEY)
// Meldet: Anzahl je Team, Startelf je Team, Torwart, unbekannte Positionen, fehlende Reihe/Formations-Summe.

const path = require("path");
const grist = require(path.join(__dirname, "..", "grist.js"));

// gleiche Kürzel wie in ograf/look-1/lineup.mjs (POS + ALIAS)
const KNOWN = new Set(("TW LV LIV IV RIV RV LWB RWB LAV RAV LIB ZDM LDM RDM ZM LZM RZM LM RM ZOM LOM ROM LA RA HS LS RS ST F9 " +
  "GK LB RB CB LCB RCB SV SW CDM DM 6 CM 8 AM CAM OM 10 LW RW LF RF MS CF 9 SP").split(" "));

(async () => {
  if (!grist.enabled) { console.error("Dokument-ID und Schlüssel fehlen: GRIST_DOC und GRIST_KEY setzen oder ~/.fussball-grist.json anlegen (Vorlage: grist.example.json)."); process.exit(2); }
  const players = await grist.loadPlayers();
  console.log(`Grist: ${grist.config.URL}  Dokument ${grist.config.DOC}  Tabelle ${grist.config.TABLE}`);
  console.log(`Konfiguration: ${grist.config.source}`);
  console.log(`${players.length} Spieler gelesen\n`);
  let problems = 0;
  const warn = (m) => { problems++; console.log("  ⚠ " + m); };
  for (const team of ["H", "A"]) {
    const all = players.filter((p) => p.team === team);
    const st = all.filter((p) => p.starter);
    console.log(`Team ${team}: ${all.length} Spieler, ${st.length} in der Startelf`);
    if (st.length && st.length !== 11) warn(`Startelf hat ${st.length} statt 11 Spieler`);
    const gks = st.filter((p) => /^(TW|GK)$/i.test(p.pos.trim()));
    if (st.length && gks.length !== 1) warn(`Startelf hat ${gks.length} Torhüter (erwartet 1)`);
    for (const p of st) {
      const k = p.pos.toUpperCase().replace(/[.\s]/g, "");
      if (!k) warn(`${p.nr} ${p.last}: keine Position`);
      else if (!KNOWN.has(k)) warn(`${p.nr} ${p.last}: unbekannte Position "${p.pos}" (die Grafik setzt ihn ins zentrale Mittelfeld)`);
      if (!p.line) warn(`${p.nr} ${p.last}: keine Reihe (nur nötig, wenn die Formation nicht aufgeht)`);
    }
  }
  console.log(problems ? `\n${problems} Hinweis(e) oben.` : "\nAlles in Ordnung.");
})().catch((e) => { console.error("Fehler:", e.message); process.exit(1); });
