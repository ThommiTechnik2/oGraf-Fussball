// Einmaliges Nachrüsten: Vereine + Kader aus Grist ins Spielblatt (server.js, grist.js, public/index.html).
// Aufruf im Projektordner:  node tools/add-kader.js     (Kopien: *.vor-kader; mehrfaches Ausführen ist unschädlich)
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const EDITS = {
  "grist.js": [['Automatik: "Automatik"', 'Automatik: "Automatik", Vereine: "Vereine", Kader: "Kader"']],
  "server.js": [
    ['\nlet data = {', '\nconst kader = require("./kader");\nlet data = {'],
    ['  if (players) data.players = players;\n', '  if (players) data.players = players;\n  const kaderInfo = kader.applyKader(data, rows);\n  if (kaderInfo.length) console.log("Kader: " + kaderInfo.join(" | "));\n'],
  ],
  "public/index.html": [['const media = (p) => (p ? "/media/" + encodeURI(p) : "");', 'const media = (p) => (p ? (/^https?:\\/\\//i.test(p) ? p : "/media/" + encodeURI(p)) : "");']],
};
let problems = 0;
for (const [file, edits] of Object.entries(EDITS)) {
  const p = path.join(ROOT, file); let s;
  try { s = fs.readFileSync(p, "utf8"); } catch (e) { console.error(`- ${file}: nicht lesbar (${e.code || e.message})`); problems++; continue; }
  if (edits.every(([, to]) => s.includes(to))) { console.log(`- ${file}: schon angepasst`); continue; }
  const bad = edits.filter(([from, to]) => !s.includes(from) && !s.includes(to));
  if (bad.length) { console.error(`- ${file}: Stelle nicht gefunden: ${bad[0][0].slice(0, 50)}...`); problems++; continue; }
  let out = s;
  for (const [from, to] of edits) if (out.includes(from) && !out.includes(to)) out = out.replace(from, () => to);
  fs.writeFileSync(p + ".vor-kader", s); fs.writeFileSync(p, out);
  console.log(`- ${file}: angepasst (Kopie: ${file}.vor-kader)`);
}
if (!fs.existsSync(path.join(ROOT, "kader.js"))) { console.error("- kader.js fehlt im Projektordner (aus dem Zip kopieren)"); problems++; }
console.log(problems ? "\nMit Problemen beendet." : "\nFertig. Jetzt: node tools/fd-sync.js --kader   und Server neu starten.");
process.exit(problems ? 1 : 0);
