# Spieler aus Grist statt Excel

Optional: Ist Grist konfiguriert, ersetzt es **nur die Spieler** aus dem Blatt „Spieler". Design, Spiel, Staff, Bauchbinden, Ergebnisse und Social kommen weiter aus `data/match.xlsx`. Ist Grist nicht erreichbar, bleiben die Excel-Spieler aktiv (Meldung im Terminal).

## Einrichten (einmalig)

Dokument-ID kommt in eine Datei **in deinem Benutzerordner**, nicht in den Projektordner (der wird von OneDrive und Git mitgenommen):

```
cp grist.example.json ~/.fussball-grist.json
chmod 600 ~/.fussball-grist.json
open -e ~/.fussball-grist.json      # Dokument-ID eintragen, speichern
```

Inhalt der Datei (JSON):

| Feld | Bedeutung | Standard |
|---|---|---|
| `doc` | Dokument-ID (langer Code in der Grist-Adresse nach `/doc/` bzw. `/o/docs/`) | – (ohne: Grist aus) |
| `url` | Adresse des Grist-Servers | `http://localhost:8484` |
| `table` | Tabellen-ID (nicht der Seitenname); ohne Angabe wird sie automatisch gefunden | automatisch |
| `pollSec` | alle n Sekunden neu laden (0 = nur bei Bedarf) | `0` |
| `key` | API-Schlüssel (nur falls abweichend vom gemeinsamen Schlüssel, siehe unten) | – |

**API-Schlüssel:** Steht nicht in dieser Datei, sondern in `~/.grist_api_key` (eine Datei, die nur den Schlüssel enthält) – einmal pro Rechner, gilt für alle oGraf-Projekte, die denselben Grist-Account nutzen:

```
echo "DEIN-API-SCHLÜSSEL" > ~/.grist_api_key
chmod 600 ~/.grist_api_key
```

Gleichnamige Umgebungsvariablen (`GRIST_DOC`, `GRIST_KEY`, `GRIST_URL`, `GRIST_TABLE`, `GRIST_POLL_SEC`) haben Vorrang vor den Dateien, z. B. für einen Test:

```
GRIST_KEY=anderer-schlüssel npm start
```

Gesucht wird die Konfigurationsdatei in dieser Reihenfolge: `$GRIST_CONFIG`, `~/.fussball-grist.json`, `~/.ballsport-grist.json` (alter Name, funktioniert weiter), `./grist.local.json` (Letztere steht in `.gitignore`, wird aber von OneDrive trotzdem synchronisiert). Der Schlüssel: `GRIST_KEY`, Feld `key` in der Konfigurationsdatei, sonst `~/.grist_api_key`. Ohne Dokument-ID und Schlüssel bleibt Grist aus.

## Start

```
npm start
```

## Neu laden

`http://localhost:3000/api/reload` lädt Excel **und** Grist neu (auch als Taste in Companion). Empfehlung für die Sendung: vor Sendebeginn einmal neu laden, danach ändert sich während der Sendung nichts mehr an der Aufstellung. Mit `GRIST_POLL_SEC` ginge es automatisch, aber dann kann ein Eintrag in Grist mitten in der Sendung in der Grafik landen.

## Prüfen

```
node tools/grist-check.js
```

Meldet Anzahl je Team, Startelf (11?), genau ein Torwart, **unbekannte Positionen** (die Grafik würde sie sonst still ins zentrale Mittelfeld setzen) und fehlende Reihe.

## Spalten in Grist

Gefunden werden die Spalten über ihre **Beschriftung** (Groß-/Kleinschreibung und Bindestriche egal): Team, Nummer (oder Nr), Nachname, Vorname, Position, Reihe, Start-Elf (oder Startelf), Kapitän, Foto, Alter, Spiele, Tore. Zeilen ohne Nach- und Vornamen werden ausgelassen. Team: `H` = Heim, `A`/`G` = Gast. Start-Elf und Kapitän dürfen Häkchen (Ja/Nein-Spalte) oder Text (`J`, `X`, `1`) sein. Die Reihenfolge der Zeilen in Grist bestimmt die Reihenfolge von links nach rechts innerhalb einer Reihe.

## Rückgängig

Die Originaldatei liegt als `server.js.vor-grist`. Ohne `GRIST_DOC`/`GRIST_KEY` verhält sich der Server wie vorher.

## Alles in Grist (Umzug von Excel)

Ab jetzt kann Grist die **gesamte** Datenquelle sein: Design, Spiel, Spieler, Staff, Bauchbinden, Ergebnisse, Social.

1. Server stoppen ist nicht nötig. Einmalig im Projektordner: `node tools/grist-import.js --probe` (zeigt nur, was passiert), dann `node tools/grist-import.js`.
   Es entstehen die Tabellen `Design`, `Spiel`, `Staff`, `Bauchbinden`, `Ergebnisse`, `Social` (und `Positionen` als Nachschlageliste). Die Tabelle `Spieler` wird nicht angefasst, vorhandene Tabellen werden nie überschrieben (zum Neuimport die Tabelle in Grist löschen).
2. `http://localhost:3000/api/reload` aufrufen (oder Server neu starten). Im Terminal steht dann pro Bereich "Grist" oder "Excel".
3. Ab jetzt in Grist pflegen. Die Excel-Datei bleibt nur Fallback: fehlt eine Tabelle in Grist oder ist Grist nicht erreichbar, gilt für diesen Bereich die Excel-Datei.

Hinweise: Die Spaltenbeschriftungen (Schlüssel, Wert, ID, Name1 …) nicht umbenennen, sie werden darüber gefunden. In Design/Spiel ist die Spalte "Wert" vom Typ "Any", damit Zahlen Zahlen bleiben. Mit `GRIST_POLL_SEC` (z. B. 5) holt der Server Änderungen automatisch, sonst per `/api/reload` (z. B. Companion-Taste).

## Ontime -> Grist (Rundown-Kopie)

Ontime bleibt der Ort, an dem der Ablauf geplant und gefahren wird. Grist bekommt eine laufend aktualisierte Kopie in der Tabelle `Rundown`.

- Einmal abgleichen: `node tools/ontime-sync.js`
- Dauerhaft: `node tools/ontime-sync.js --watch` (alle 5 s, nur wenn sich der Rundown geändert hat; `--watch=10` für 10 s)
- Adresse von Ontime: Standard `http://localhost:4001`. Anderer Port: Umgebungsvariable `ONTIME_URL` oder `"ontimeUrl"` in `~/.fussball-grist.json`.

Spalten: `EventId, Pos, Typ, Cue, Titel, Start, Ende, Dauer, Notiz, Aktiv, Rundown` sowie eine Spalte je Custom Field (neue Custom Fields kommen automatisch dazu). Diese Spalten nicht von Hand ändern, sie werden überschrieben.
Von Hand pflegbar und beim Abgleich unberührt: `Bauchbinde`, `Ergebnis`, `Social` (die IDs aus den Tabellen `Bauchbinden`, `Ergebnisse`, `Social` eintragen).
In Ontime gelöschte Events bleiben in Grist mit `Aktiv` = nein stehen, damit die Verknüpfungen nicht verloren gehen.

## Automatik nach Spielminute

Grafiken können automatisch bei einer bestimmten Spielminute erscheinen, z. B. die Spielübersicht 20 Minuten nach Anpfiff. Gezählt wird die laufende Spieluhr, nicht die Uhrzeit: Kommt der Anpfiff später, verschiebt sich alles mit. Steht die Uhr, passiert nichts.

Tabelle `Automatik` in Grist (wird von `node tools/grist-import.js` angelegt, mit zwei inaktiven Beispielen; hast Du den Import schon gemacht, lässt er die anderen Tabellen in Ruhe und legt nur diese an):

| Spalte | Bedeutung |
|---|---|
| Minute | Spielminute der Uhr, in der 2. Halbzeit zählt es weiter (50 = 50. Minute) |
| Aktion | Pfad hinter `/api/`, z. B. `results/spieltag/on`, `social/web/on`, `lowerthird/preset/duo/on`, `fulltime/half` |
| Aus_nach_s | nach so vielen Sekunden wieder ausblenden (0 = bleibt stehen) |
| Aus_Aktion | nur nötig, wenn das Ausblenden nicht aus der Aktion folgt (bei `.../on` wird automatisch `.../off`, bei `fulltime/...` wird `fulltime/off`) |
| Aktiv | Haken setzen, sonst wird die Regel ignoriert |

Änderungen gelten nach `/api/reload` oder automatisch mit `GRIST_POLL_SEC`. Wird die Uhr per Hand gestellt, lösen übersprungene Minuten nichts aus.

## football-data.org -> Grist (Tabelle und Spieltags-Ergebnisse)

Nur der Rahmen kommt von dort (Tabelle, Ergebnisse des Spieltags). Aufstellung und Live-Spielstand bleiben bei Dir vor Ort.

Einrichtung: In `~/.fussball-grist.json` zusätzlich `"footballDataKey": "DEIN-TOKEN"` eintragen (optional `"footballDataCompetition": "BL1"`; Bundesliga ist BL1). Den Token nie in den Projektordner und nie in den Chat.

- Einmal: `node tools/fd-sync.js` (aktueller Spieltag) oder `node tools/fd-sync.js --spieltag=12`
- Dauerhaft: `node tools/fd-sync.js --watch=300` (alle 5 Minuten; der Gratis-Tarif erlaubt 10 Anfragen pro Minute, ein Durchlauf braucht 3)

Es entstehen die Tabelle `Tabelle` (wird bei jedem Lauf überschrieben) und Zeilen mit der ID `fd-spieltag` in `Ergebnisse`. Diese Zeilen werden bei jedem Lauf ersetzt, alle anderen IDs in `Ergebnisse` bleiben unberührt. Noch nicht gespielte Spiele haben leere Tore. Einblenden z. B. mit `results/fd-spieltag/on`, auch per Automatik. Der Gratis-Tarif liefert Ergebnisse verzögert.
