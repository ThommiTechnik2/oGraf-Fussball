// Einmaliger Umzug: Excel (data/match.xlsx) -> Grist.
// Legt die Tabellen Design, Spiel, Staff, Bauchbinden, Ergebnisse, Social (und Positionen als Nachschlageliste) an
// und füllt sie mit dem Inhalt der Excel-Datei. Die vorhandene Tabelle "Spieler" bleibt unberührt.
// Bereits vorhandene Tabellen werden NICHT überschrieben (zum Neuimport: Tabelle in Grist löschen).
//
//   node tools/grist-import.js            Import
//   node tools/grist-import.js --probe    nur anzeigen, was passieren würde
const path = require("path");
const ExcelJS = require("exceljs");
const grist = require("../grist");

const XLSX_PATH = process.env.XLSX || path.join(__dirname, "..", "data", "match.xlsx");
const DRY = process.argv.includes("--probe");

// Excel-Blatt -> Grist-Tabelle; Spalten: [Grist-ID, Beschriftung (= Excel-Überschrift), Typ]
const PLAN = [
  { sheet: "Design", id: "Design", cols: [["Schluessel", "Schlüssel", "Text"], ["Wert", "Wert", "Any"], ["Hinweis", "Hinweis", "Text"]] },
  { sheet: "Spiel", id: "Spiel", cols: [["Schluessel", "Schlüssel", "Text"], ["Wert", "Wert", "Any"], ["Hinweis", "Hinweis", "Text"]] },
  { sheet: "Staff", id: "Staff", cols: [["Team", "Team", "Text"], ["Rolle", "Rolle", "Text"], ["Name", "Name", "Text"], ["Foto", "Foto", "Text"], ["Info", "Info", "Text"]] },
  { sheet: "Bauchbinden", id: "Bauchbinden", cols: [["Kennung", "ID", "Text"], ["Logo", "Logo", "Text"],
    ...[1, 2, 3, 4].flatMap((i) => [[`Name${i}`, `Name${i}`, "Text"], [`Funktion${i}`, `Funktion${i}`, "Text"]])] },
  { sheet: "Ergebnisse", id: "Ergebnisse", cols: [["Kennung", "ID", "Text"], ["Titel", "Titel", "Text"], ["Logo", "Logo", "Text"], ["Heim", "Heim", "Text"], ["Tore_H", "Tore_H", "Any"], ["Tore_A", "Tore_A", "Any"], ["Gast", "Gast", "Text"]] },
  { sheet: "Social", id: "Social", cols: [["Kennung", "ID", "Text"], ["Zeile1", "Zeile1", "Text"], ["Icon1", "Icon1", "Text"], ["Zeile2", "Zeile2", "Text"], ["Icon2", "Icon2", "Text"]] },
  { id: "Automatik", cols: [["Minute", "Minute", "Numeric"], ["Aktion", "Aktion", "Text"], ["Aus_nach_s", "Aus_nach_s", "Numeric"], ["Aus_Aktion", "Aus_Aktion", "Text"], ["Aktiv", "Aktiv", "Bool"], ["Hinweis", "Hinweis", "Text"]],
    seed: [
      { Minute: 20, Aktion: "results/spieltag/on", Aus_nach_s: 10, Aus_Aktion: "", Aktiv: false, Hinweis: "Beispiel: Spielübersicht bei Minute 20 für 10 s. Aktiv anhaken, ID aus Tabelle Ergebnisse" },
      { Minute: 30, Aktion: "social/web/on", Aus_nach_s: 8, Aus_Aktion: "", Aktiv: false, Hinweis: "Beispiel: Social-Balken bei Minute 30 für 8 s" },
    ] },
  { sheet: "Positionen", id: "Positionen", cols: [["Kuerzel", "Kürzel", "Text"], ["Position", "Position", "Text"], ["Erklaerung", "Erklärung", "Text"]] },
];

const cellValue = (c) => {
  const v = c && c.value;
  if (v === null || v === undefined) return null;
  if (typeof v === "object") return v.text || v.result || (v.richText ? v.richText.map((r) => r.text).join("") : null);
  return v;
};

(async () => {
  if (!grist.enabled) { console.error("Grist ist nicht eingerichtet (Dokument-ID/API-Schlüssel fehlen) – siehe GRIST.md"); process.exit(1); }
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(XLSX_PATH);
  const have = (await grist.tableIds()).map((t) => t.toLowerCase());
  console.log(`Grist: ${grist.config.URL}  Dokument ${grist.config.DOC}${DRY ? "   (nur Probelauf)" : ""}\n`);

  for (const p of PLAN) {
    const ws = p.sheet ? wb.getWorksheet(p.sheet) : null;
    if (p.seed) {
      if (have.includes(p.id.toLowerCase())) { console.log(`- ${p.id}: gibt es in Grist schon, nicht angefasst`); continue; }
      console.log(`- ${p.id}: neue Tabelle mit ${p.seed.length} Beispielregeln (alle noch inaktiv)`);
      if (DRY) continue;
      await grist.createTable(p.id, p.cols.map(([id, label, type]) => ({ id, fields: { label, type } })));
      await grist.addRecords(p.id, p.seed);
      continue;
    }
    if (!ws) { console.log(`- ${p.sheet}: Blatt fehlt in Excel, übersprungen`); continue; }
    if (have.includes(p.id.toLowerCase())) { console.log(`- ${p.id}: gibt es in Grist schon, nicht angefasst`); continue; }
    // Überschriftenzeile -> Spaltennummer
    const pos = {};
    ws.getRow(1).eachCell((c, i) => (pos[String(cellValue(c) || "").trim()] = i));
    const missing = p.cols.filter(([, label]) => !(label in pos) && label !== "Kürzel" && label !== "Erklärung").map(([, l]) => l);
    const records = [];
    ws.eachRow((row, n) => {
      if (n === 1) return;
      const f = {};
      let any = false;
      for (const [id, label, type] of p.cols) {
        let v = label in pos ? cellValue(row.getCell(pos[label])) : null;
        if (v !== null && v !== "") any = true;
        if (type === "Text") v = v === null ? "" : String(v);
        else if (v === null) v = "";
        f[id] = v;
      }
      if (any) records.push(f);
    });
    console.log(`- ${p.id}: ${records.length} Zeilen${missing.length ? `  (Spalten in Excel nicht gefunden: ${missing.join(", ")})` : ""}`);
    if (DRY) continue;
    await grist.createTable(p.id, p.cols.map(([id, label, type]) => ({ id, fields: { label, type } })));
    await grist.addRecords(p.id, records);
  }
  console.log(DRY ? "\nProbelauf fertig, es wurde nichts geändert." : "\nFertig. Server neu laden: http://localhost:3000/api/reload");
})().catch((e) => { console.error("Import fehlgeschlagen:", e.message); process.exit(1); });
