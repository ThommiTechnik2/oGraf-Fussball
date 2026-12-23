# Sportgrafiken (OBS-Browserquelle, Excel, Stream Deck) – Stand v2, Fußball

Ein kleiner Node.js-Server liest `data/match.xlsx`, hält den Zustand (Spielstand, Uhr, Nachspielzeit, Spielerauswahl, aktive Grafiken) und liefert eine transparente Grafikseite für eine OBS-Browserquelle. Bedient wird über HTTP-Befehle, z. B. von Bitfocus Companion (Stream Deck + und XL).

## Start

```
npm install
npm start            # http://localhost:3000/
```

Optional Companion-Anbindung (schreibt Werte in Custom Variables, z. B. für den Touchstrip):

```
COMPANION_URL=http://127.0.0.1:8000 npm start
```

Die Custom Variables müssen in Companion angelegt sein: `gfx_select`, `gfx_team`, `gfx_stoppage`, `gfx_score_h`, `gfx_score_a`, `gfx_sub_out`.

## OBS

Browserquelle, URL `http://localhost:3000/`, Breite 1920, Höhe 1080, **benutzerdefinierte Bildrate 50 (Produktion 50p, alle Animationszeiten sind Vielfache von 20 ms)**, kein eigenes CSS nötig (Hintergrund ist transparent). "Aktiv/Inaktiv schalten" und "Aktualisieren, wenn Szene aktiv wird" nach Bedarf. Schrift `Barlow Condensed` im Rechner installieren, sonst greift ein Ersatz (Arial Narrow).

## Steuerseite

`http://localhost:3000/control.html` (im Browser, auch Tablet): alle Grafiken, Spielstand mit Torschütze, Uhr, Nachspielzeit, Spielerauswahl, Karten, Wechsel, Bauchbinden-Presets, Ergebnisse, Social, Live-Vorschau. Aktive Grafiken sind orange. Companion/Stream Deck laufen parallel weiter.

## Excel (`data/match.xlsx`)

| Blatt | Inhalt | Ändert sich |
|---|---|---|
| Design | Farben, Schriften, Timing, Positionen, Logo-Pfade | pro Kunde |
| Spiel | Teams, Kürzel, Farben, Schiedsrichter, Kommentator, Reporter | pro Spiel |
| Spieler | eine Zeile pro Spieler (Team H/A, Nr, Name, Position, Startelf, Kapitän, Foto, Stats) | pro Spiel |
| Staff | Trainer und weitere Personen | pro Spiel |
| Bauchbinden | Presets mit 1–4 Namen/Funktionen + optional Logo | pro Sendung |

Speichern genügt, der Server lädt neu. Die erfundenen Beispieldaten (FC Beispiel / SV Muster) einfach überschreiben. Fotos in `data/photos/`, Logos in `data/logos/`, Dateiname in die Tabelle. Neu erzeugen: `npm run template`.

## Befehle (HTTP GET, für Companion "Generic HTTP" oder per Browser)

Basis: `http://localhost:3000/api/`

| Befehl | Wirkung |
|---|---|
| `show/scorebug/toggle` (oder `/on`, `/off`) | Scorebug |
| `show/lineup-h/toggle`, `show/lineup-a/toggle` | Aufstellung Heim/Gast |
| `show/referees/toggle` | Schiedsrichter-Aufstellung |
| `score/H/1`, `score/A/-1`, `score/reset` | Spielstand +/- (ohne Torschütze) |
| `goal/H`, `goal/A`, `goal/H/undo`, `goal/H/own` | Tor mit Schütze (gewählter Spieler, Minute aus der Uhr) |
| `clock/start`, `clock/pause`, `clock/set/45/0`, `clock/adjust/-5`, `clock/half/1`, `clock/half/2` | Uhr |
| `stoppage/adjust/1`, `stoppage/adjust/-1`, `stoppage/set/4`, `stoppage/toggle` | Nachspielzeit |
| `select/step/1`, `select/step/-1` | Spieler weiter/zurück (Dial drehen) |
| `select/toggle-team`, `select/team/H`, `select/nr/H/9` | Team wechseln, Spieler direkt wählen |
| `select/index/H/0` | Spieler nach Position in der Liste wählen (ab 0), geht auch ohne Rückennummer |
| `player/toggle` | Spielervorstellung (gewählter Spieler) |
| `lowerthird/komm`, `komm2` (Komm + Experte), `experte`, `reporter`, `spieler`, `preset/<ID>` | Bauchbinden, 1–4 Spalten, Breite dynamisch (erneut senden = ausblenden); `lowerthird-off` |
| `fulltime/final`, `fulltime/half`, `fulltime/off` | Endstand/Halbzeit mit Torschützen |
| `card/yellow`, `card/red`, `card/yellow/off` | Karte für gewählten Spieler |
| `sub/out`, dann anderen Spieler wählen, dann `sub/confirm`; `sub/cancel`, `sub/hide` | Wechsel: erst RAUS, nach `sub_phase_ms` REIN; weiteres out/confirm bei stehender Grafik = mehrere Wechsel |
| `results/<ID>`, `results/off` | Ergebnis-Tabelle (Blatt "Ergebnisse") |
| `social/<ID>`, `social/off` | Social-Balken (Blatt "Social") |
| `slomo` | Slomo-Trenner abspielen |
| `hide-all` | alles ausblenden |
| `reload` | Excel manuell neu laden |
| `state` | kompletter Zustand als JSON |

## Stream Deck XL

Fertige Companion-Konfiguration mit 7 Seiten in `companion/`, siehe [Anleitung](companion/LIESMICH.md).

## Vorschlag Belegung Stream Deck +

- Dial 1: `select/step/±1` (Drehen), Druck `select/toggle-team`
- Dial 2: `stoppage/adjust/±1`, Druck `stoppage/toggle`
- Dial 3: `clock/adjust/±1`, Druck `clock/adjust/±60`
- Dial 4: `select/step/±1` für "Spieler rein" nach `sub/out`
- Touchstrip: Variable `$(custom:gfx_select)`
- Tasten: Gelb, Rot, `sub/out`, `sub/confirm`, `player/toggle`

## Stand v2 und offene Punkte

- Look nach Referenzanalyse (Maße, Aufbau, Timing), ohne Logos/Marken Dritter. Eigene Logos über Excel (`logos/…`).
- Scorebug: Streifenfarben pro Spiel (`home_stripe`, `away_stripe`), Akzentfarbe im Design. Nachspielzeit: Uhr friert bei Halbzeitende ein, zweite Zeile zählt `m:ss` hoch plus `+N`.
- Bauchbinden: mittig, Breite folgt dem Inhalt, 1–4 Spalten.
- Aufstellung: Formation auf Perspektiv-Spielfeld (Spalte "Reihe", Reihenfolge im Blatt = links→rechts), Trikotfarben und Torwart-Farbe pro Team.
- Spielervorstellung und Schiedsrichter-Aufstellung: ohne Referenzaufnahme, im Stil der Bauchbinde/Aufstellung abgeleitet.
- Slomo-Trenner: neutrales Platzhalter-Band mit Alpha; Referenz fehlt noch. Eigenes Logo über `slomo_logo`.
- Ergebnis-Tabelle und Social-Balken sind gebaut (Blätter "Ergebnisse", "Social"). Noch offen: Ausfahr-Animation der Karte im Detail.
- Schrift: Barlow Condensed installieren oder in Design `font_main` anpassen.

## 📄 Nutzung & Lizenz / Usage & License

**Deutsch:**

Alle Rechte vorbehalten (All Rights Reserved).

Du bist herzlich eingeladen, Dir den Code anzusehen, Dich inspirieren zu lassen oder mir Feedback zu geben! Falls Du das Projekt oder Teile davon für eigene Zwecke nutzen, kopieren oder weiterentwickeln möchtest, schreib mir bitte vorher kurz – ich gebe den Code nach Absprache gerne frei.

**English:**

All Rights Reserved.

You are very welcome to look through the code, draw inspiration from it, or share your thoughts! However, if you would like to use, copy, or build upon this project (or parts of it) for your own purposes, please reach out and ask me first – I am happy to share it upon request.

## 🤝 Feedback & Beiträge / Feedback & Contributions

**Deutsch:**

Ich freue mich sehr über konstruktive Kritik, Verbesserungsvorschläge oder Hinweise auf Fehler:

- **Bugs & Ideen:** Erstelle gerne einfach ein [Issue](https://github.com/ThommiTechnik2/oGraf-Fussball/issues) direkt hier auf GitHub.
- **Nutzungsanfragen:** Erstelle bitte ebenfalls ein [Issue](https://github.com/ThommiTechnik2/oGraf-Fussball/issues).

**English:**

I greatly appreciate constructive criticism, suggestions for improvement, or bug reports:

- **Bugs & Ideas:** Feel free to open an [Issue](https://github.com/ThommiTechnik2/oGraf-Fussball/issues) directly here on GitHub.
- **Usage Requests:** Please open an [Issue](https://github.com/ThommiTechnik2/oGraf-Fussball/issues) as well.
