// Vereine + Kader (aus Grist) -> Spielblatt. Reine Funktionen, vom Server und von tools/fd-sync.js benutzt.
const norm = (s) => String(s === null || s === undefined ? "" : s).toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^a-z0-9]/g, "");
const yes = (v) => v === true || /^(J|JA|X|1|Y|YES|TRUE|WAHR|✓)$/i.test(String(v === null || v === undefined ? "" : v).trim());
const teamCode = (v) => (/^(A|G)/i.test(String(v === null || v === undefined ? "" : v).trim()) ? "A" : "H");

// "Manuel Neuer" -> Vorname/Nachname; Namenszusätze (van, de, von ...) gehören zum Nachnamen
const PARTICLES = new Set(["van", "von", "de", "den", "der", "da", "dos", "di", "del", "el", "al", "ten", "ter", "le", "la", "zu", "vom", "bin"]);
function splitName(full) {
  const w = String(full || "").trim().split(/\s+/).filter(Boolean);
  if (w.length <= 1) return { first: "", last: w[0] || "" };
  let i = w.length - 1;
  while (i > 1 && PARTICLES.has(w[i - 1].toLowerCase())) i--;
  return { first: w.slice(0, i).join(" "), last: w.slice(i).join(" ") };
}

// football-data-Position -> [Kürzel, Reihe 1-5]  (Reihe wie in der Aufstellungsgrafik: 1 TW ... 5 Sturm)
const POS = {
  "goalkeeper": ["TW", 1],
  "defence": ["AB", 2], "centre-back": ["IV", 2], "left-back": ["LV", 2], "right-back": ["RV", 2],
  "midfield": ["MF", 3], "defensive midfield": ["ZDM", 3], "central midfield": ["ZM", 3],
  "left midfield": ["LM", 4], "right midfield": ["RM", 4], "attacking midfield": ["ZOM", 4],
  "offence": ["ST", 5], "centre-forward": ["ST", 5], "left winger": ["LA", 5], "right winger": ["RA", 5], "second striker": ["HS", 5],
};
const posInfo = (p) => POS[String(p || "").trim().toLowerCase()] || [String(p || ""), 0];

// Verein zu einem eingetippten Namen finden (Kurzname, Vollname oder Kürzel; Gross/Klein und Sonderzeichen egal)
function findVerein(vereine, ...names) {
  const want = names.map(norm).filter(Boolean);
  if (!want.length) return null;
  const keys = (v) => [v.Verein, v.Name, v.TLA].map(norm).filter(Boolean);
  let hit = vereine.find((v) => keys(v).some((k) => want.includes(k)));
  if (hit) return hit;
  hit = vereine.find((v) => keys(v).some((k) => k.length >= 4 && want.some((w) => w.length >= 4 && (k.includes(w) || w.includes(k)))));
  return hit || null;
}

// data = Ergebnis von buildData; rows = Rohtabellen aus Grist (Vereine, Kader).
// Das Kürzel (home_short/away_short) wird immer aus Vereine.TLA gesetzt. Sonst setzt es nur, was fehlt: Von Hand gepflegte Werte (Spiel, Spieler, Staff) haben immer Vorrang.
function applyKader(data, rows) {
  const V = rows.Vereine || [], K = rows.Kader || [];
  const info = [];
  if (!V.length) return info;
  const m = data.match || (data.match = {});
  for (const [side, code] of [["home", "H"], ["away", "A"]]) {
    const v = findVerein(V, m[side + "_name"], m[side + "_short"]);
    if (!v) { if (m[side + "_name"]) info.push(`${side}: "${m[side + "_name"]}" nicht in Vereine gefunden`); continue; }
    if (!m[side + "_name"]) m[side + "_name"] = v.Name || v.Verein;
    // Kürzel (Scorebug, Lineup-Kennung) kommt immer aus dem Verein, auch wenn in Spiel noch ein alter Wert steht
    m[side + "_short"] = v.TLA || String(v.Verein).slice(0, 3).toUpperCase();
    if (!m[side + "_logo"] && v.Wappen) m[side + "_logo"] = v.Wappen;
    if (!data.players.some((p) => p.team === code)) {
      const list = K.filter((k) => norm(k.Verein) === norm(v.Verein) && (String(k.Nachname || "").trim() || String(k.Vorname || "").trim()))
        .map((k) => {
          const [pos, line] = posInfo(k.Position);
          return { team: code, nr: Number(k.Nr) || 0, last: String(k.Nachname || ""), first: String(k.Vorname || ""), pos: pos || String(k.Position || ""), line: Number(k.Reihe) || line,
            starter: yes(k.Startelf), captain: yes(k["Kapitän"]), photo: String(k.Foto || ""), age: k["Alter"] ?? "", games: k.Spiele ?? "", goals: k.Tore ?? "" };
        })
        .sort((a, b) => (a.nr || 999) - (b.nr || 999) || a.last.localeCompare(b.last, "de"));
      data.players.push(...list);
      info.push(`${side}: ${v.Verein} (${list.length} Spieler aus Kader)`);
    }
    if (v.Trainer && !data.staff.some((s) => s.team === code)) data.staff.push({ team: code, role: "Trainer", name: String(v.Trainer), photo: "", info: "" });
  }
  return info;
}

module.exports = { norm, splitName, posInfo, findVerein, applyKader, teamCode };
