"""Erzeugt data/match.xlsx (Vorlage mit neutralen Beispieldaten).

Blätter: Design, Spiel, Spieler, Staff, Bauchbinden, Ergebnisse, Social (+ Hinweise).
Blau = Eingabe, Gelb hinterlegt = Pflichtfelder, die pro Spiel zu prüfen sind.
"""
import os
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

OUT = os.path.join(os.path.dirname(__file__), "..", "data", "match.xlsx")
os.makedirs(os.path.dirname(OUT), exist_ok=True)

FONT = "Arial"
f_head = Font(name=FONT, bold=True, color="FFFFFF", size=10)
f_in = Font(name=FONT, color="0000FF", size=10)      # Eingabe = blau
f_txt = Font(name=FONT, color="000000", size=10)
f_note = Font(name=FONT, italic=True, color="666666", size=9)
fill_head = PatternFill("solid", fgColor="1F2A44")
fill_key = PatternFill("solid", fgColor="FFF2A8")    # pro Spiel prüfen
thin = Side(style="thin", color="D0D4DC")
border = Border(left=thin, right=thin, top=thin, bottom=thin)

wb = Workbook()


def sheet(name, headers, rows, widths, key_rows=(), first=False):
    ws = wb.active if first else wb.create_sheet()
    ws.title = name
    ws.append(headers)
    for c in ws[1]:
        c.font, c.fill, c.border = f_head, fill_head, border
        c.alignment = Alignment(vertical="center")
    for r in rows:
        ws.append(r)
    for row in ws.iter_rows(min_row=2, max_row=ws.max_row):
        for c in row:
            c.border = border
            c.font = f_note if (c.column_letter == get_column_letter(len(headers)) and name in ("Design", "Spiel")) else f_in
            c.alignment = Alignment(vertical="center")
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    for r in key_rows:
        ws.cell(row=r, column=2).fill = fill_key
    ws.freeze_panes = "A2"
    ws.row_dimensions[1].height = 20
    return ws


# ---------------------------------------------------------------- Design
design = [
    ("color_accent", "#F25F0C", "Akzentfarbe: Linie unter Zeit, Nachspielzeit-Feld, Trennlinien, Etiketten"),
    ("color_time_bg", "#000000", "Scorebug: Hintergrund Zeitfeld"),
    ("color_time_text", "#FFFFFF", "Scorebug: Text Zeitfeld"),
    ("color_name_bg", "#1B1B1B", "Scorebug: Hintergrund Teamkürzel-Felder"),
    ("color_name_text", "#FFFFFF", "Scorebug: Text Teamkürzel"),
    ("color_score_bg", "#FFFFFF", "Scorebug: Hintergrund Spielstand-Felder"),
    ("color_score_text", "#000000", "Scorebug: Ziffern Spielstand"),
    ("color_bar_dark", "#000000", "Karte/Wechsel/Endstand: dunkler Balken"),
    ("color_bar_grey", "#262626", "Karte/Wechsel/Endstand: zweite Zeile"),
    ("color_lt_bg", "#FFFFFF", "Bauchbinde: Balkenfarbe"),
    ("color_lt_text", "#000000", "Bauchbinde: Textfarbe"),
    ("color_lt_logo_bg", "#0A1F5C", "Bauchbinde: Hintergrund Logoblock"),
    ("color_yellow_card", "#FFD60A", "Gelbe Karte"),
    ("color_red_card", "#E63946", "Rote Karte"),
    ("color_sub_in", "#2EC4B6", "Einwechslung (Pfeil)"),
    ("color_sub_out", "#E63946", "Auswechslung (Pfeil)"),
    ("color_pitch_line", "#FFFFFF", "Aufstellung: Linien Spielfeld"),
    ("font_main", "Barlow Condensed", "Schrift (muss auf dem Rechner installiert sein)"),
    ("font_numbers", "Barlow Condensed", "Schrift für Ziffern"),
    ("anim_in_ms", 400, "Dauer Einfahrer in ms (Vielfaches von 20, Produktion 50p)"),
    ("anim_out_ms", 280, "Dauer Ausfahrer in ms (Vielfaches von 20)"),
    ("anim_stagger_ms", 60, "Versatz zwischen Elementen in ms (Vielfaches von 20)"),
    ("sub_phase_ms", 4000, "Wechsel: Dauer 'RAUS', danach 'REIN' (ms)"),
    ("scorebug_x", 96, "Scorebug links, Pixel (1920x1080)"),
    ("scorebug_y", 54, "Scorebug oben, Pixel"),
    ("lowerthird_cx", 976, "Bauchbinde: Mitte horizontal, Pixel"),
    ("lowerthird_y", 896, "Bauchbinde: Oberkante, Pixel"),
    ("hide_scorebug_on_card", "J", "J = Scorebug blendet aus, solange Karte/Wechsel stehen"),
    ("label_yellow", "GELBE KARTE", "Text Gelbe Karte"),
    ("label_red", "ROTE KARTE", "Text Rote Karte"),
    ("label_out", "SPIELER RAUS", "Text Auswechslung (raus)"),
    ("label_in", "SPIELER REIN", "Text Auswechslung (rein)"),
    ("label_final", "ENDSTAND", "Text Endstand"),
    ("label_half", "HALBZEIT", "Text Halbzeit"),
    ("label_referee", "Schiedsrichter", "Titel Schiedsrichter-Aufstellung"),
    ("label_commentator", "Kommentator", "Funktionszeile Kommentator"),
    ("label_expert", "Experte", "Funktionszeile Experte"),
    ("label_reporter", "Reporter", "Funktionszeile Reporter"),
    ("label_bench", "Ersatzbank", "Titel Ersatzbank"),
    ("logo_competition", "logos/wettbewerb.png", "Wettbewerbs-Logo (Scorebug links, optional; Pfad relativ zu data/)"),
    ("logo_lowerthird", "logos/wettbewerb.png", "Standard-Logo im Logoblock der Bauchbinde"),
    ("logo_brand", "", "Eigenes Branding/Senderlogo (optional, derzeit unbenutzt)"),
    ("slomo_text", "SLOW MOTION", "Text im Slomo-Trenner"),
    ("slomo_logo", "", "Slomo-Trenner: eigenes Logo (optional)"),
    ("slomo_duration_ms", 1200, "Gesamtdauer Slomo-Trenner (Vielfaches von 20)"),
]
sheet("Design", ["Schlüssel", "Wert", "Hinweis"], design, [24, 34, 60], first=True)

# ---------------------------------------------------------------- Spiel
spiel = [
    ("competition", "Beispiel-Liga", "Wettbewerb"),
    ("matchday", "Spieltag 12", "Spieltag/Runde"),
    ("venue", "Beispiel-Stadion", "Spielort"),
    ("home_name", "FC Beispiel", "Heimteam, Langname"),
    ("home_short", "FCB", "Heimteam, Kürzel (3 Buchstaben)"),
    ("home_stripe", "#000000", "Scorebug: Streifen links vom Spielstand (passend zum Trikot)"),
    ("home_shirt", "#C1121F", "Aufstellung: Trikotfarbe Feldspieler"),
    ("home_shirt_text", "#FFFFFF", "Aufstellung: Nummer auf Trikot"),
    ("home_gk_shirt", "#FFD60A", "Aufstellung: Trikotfarbe Torwart"),
    ("home_logo", "logos/home.png", "Heimteam-Logo (optional)"),
    ("away_name", "SV Muster", "Gastteam, Langname"),
    ("away_short", "SVM", "Gastteam, Kürzel"),
    ("away_stripe", "#F25F0C", "Scorebug: Streifen rechts vom Spielstand (passend zum Trikot)"),
    ("away_shirt", "#1D4ED8", "Aufstellung: Trikotfarbe Feldspieler"),
    ("away_shirt_text", "#FFFFFF", "Aufstellung: Nummer auf Trikot"),
    ("away_gk_shirt", "#2EC4B6", "Aufstellung: Trikotfarbe Torwart"),
    ("away_logo", "logos/away.png", "Gastteam-Logo (optional)"),
    ("home_formation", "4-3-3", "Aufstellung: System Heim, z. B. 4-2-3-1 (leer = Spalte Reihe im Blatt Spieler)"),
    ("away_formation", "4-3-3", "Aufstellung: System Gast, z. B. 3-5-2 (leer = Spalte Reihe)"),
    ("half_length_min", 45, "Länge einer Halbzeit in Minuten"),
    ("second_half_start_min", 45, "Die Uhr startet in der 2. Halbzeit bei dieser Minute"),
    ("referee", "Max Beispiel", "Schiedsrichter"),
    ("referee_assistant_1", "Erika Muster", "Assistent 1"),
    ("referee_assistant_2", "Jan Probe", "Assistent 2"),
    ("referee_fourth", "Lea Test", "Vierter Offizieller"),
    ("referee_var", "Tom Demo", "Video-Assistent (leer lassen, wenn keiner)"),
    ("commentator_1", "Kommentator Eins", "Kommentator"),
    ("commentator_2", "Experte Zwei", "Co-Kommentator/Experte (leer lassen, wenn keiner)"),
    ("reporter", "Reporter Drei", "Reporter am Spielfeldrand"),
]
sheet("Spiel", ["Schlüssel", "Wert", "Hinweis"], spiel, [24, 34, 60], key_rows=range(2, len(spiel) + 2))

# ---------------------------------------------------------------- Spieler
H = ["Team", "Nr", "Nachname", "Vorname", "Position", "Reihe", "Startelf", "Kapitän", "Foto", "Alter", "Spiele", "Tore"]


def team(t, names, pos, start_n=1):
    rows = []
    for i, (nr, _alt, vor, p, reihe) in enumerate(names):
        nach = ("Heim" if t == "H" else "Gast") + f"{nr:02d}"
        rows.append([t, nr, nach, vor, p, reihe, "J" if i < 11 else "N", "J" if i == 8 else "N",
                     f"photos/{t.lower()}_{nr}.png", 20 + (nr * 7) % 15, 10 + (nr * 3) % 20, (nr * 5) % 9])
    return rows


home = [(1, "Torwart", "Anton", "TW", 1), (2, "Verteidiger", "Bruno", "RV", 2), (4, "Verteidiger", "Cem", "IV", 2),
        (5, "Verteidiger", "Dario", "IV", 2), (3, "Verteidiger", "Emil", "LV", 2), (6, "Mittelfeld", "Felix", "DM", 3),
        (8, "Mittelfeld", "Gero", "ZM", 3), (10, "Mittelfeld", "Hugo", "OM", 4), (7, "Mittelfeld", "Ivo", "RA", 4),
        (11, "Mittelfeld", "Jonas", "LA", 4), (9, "Stürmer", "Kai", "ST", 5),
        (12, "Ersatz", "Lars", "TW", 0), (14, "Ersatz", "Mats", "IV", 0), (15, "Ersatz", "Noel", "ZM", 0),
        (17, "Ersatz", "Otto", "FL", 0), (19, "Ersatz", "Paul", "ST", 0)]
away = [(1, "Hüter", "Quinn", "TW", 1), (2, "Wand", "Rene", "RV", 2), (3, "Fels", "Sami", "IV", 2),
        (4, "Block", "Tim", "IV", 2), (5, "Rand", "Udo", "LV", 2), (6, "Basis", "Veit", "DM", 3),
        (7, "Lauf", "Willi", "RA", 4), (8, "Pass", "Xaver", "ZM", 3), (10, "Zehn", "Yannik", "OM", 4),
        (11, "Flink", "Zeno", "LA", 4), (9, "Spitz", "Aron", "ST", 5),
        (13, "Reserve", "Ben", "TW", 0), (14, "Reserve", "Cato", "IV", 0), (15, "Reserve", "Dion", "ZM", 0),
        (16, "Reserve", "Elias", "FL", 0), (18, "Reserve", "Finn", "ST", 0)]
spieler_rows = team("H", home, None) + team("A", away, None)
ws = sheet("Spieler", H, spieler_rows, [7, 6, 16, 14, 10, 8, 10, 10, 22, 7, 8, 7])
for r in ws.iter_rows(min_row=2, max_row=ws.max_row):
    r[0].fill = fill_key

POSITIONS = [
    ("TW", "Torwart", "Hütet das Tor; eigene Torwartfarbe im Trikot"),
    ("LV", "Linker Außenverteidiger", "Sichert den linken Flügel; bei Fünferkette ebenfalls LV, wenn er tief steht"),
    ("RV", "Rechter Verteidiger", "Außenverteidiger rechts"),
    ("LIV", "Linker Innenverteidiger", "Halbverteidiger links in der Dreier-/Fünferkette"),
    ("IV", "Innenverteidiger", "Zentral in der Abwehr, bei mehreren werden sie nach Blattreihenfolge verteilt"),
    ("RIV", "Rechter Innenverteidiger", "Halbverteidiger rechts"),
    ("LAV / LWB", "Linker Schienenspieler (Wingback)", "Deckt bei Dreier-/Fünferkette die ganze linke Außenbahn ab (LAV und LWB sind gleichwertig)"),
    ("RAV / RWB", "Rechter Schienenspieler (Wingback)", "wie LAV, rechts"),
    ("LIB", "Libero", "Freier Verteidiger hinter der Kette (heute selten); wird in der Abwehrreihe mittig gezeichnet"),
    ("ZDM", "Zentrales defensives Mittelfeld (Sechser)", "Spielaufbau und Absicherung vor der Abwehr"),
    ("LDM / RDM", "Linker / rechter Sechser", "Doppelsechs"),
    ("ZM", "Zentrales Mittelfeld (Achter)", "Box-to-Box zwischen Defensive und Offensive"),
    ("LZM / RZM", "Linker / rechter Achter", "Zwei Achter nebeneinander"),
    ("LM", "Linkes Mittelfeld", "Außen im Mittelfeld (Viererkette im Mittelfeld)"),
    ("RM", "Rechtes Mittelfeld", "wie LM, rechts"),
    ("ZOM", "Zentrales offensives Mittelfeld (Zehner)", "Spielmacher zwischen den Linien"),
    ("LOM / ROM", "Linker / rechter Zehner", "z. B. 4-2-2-2"),
    ("LA", "Linksaußen", "Flügelstürmer links"),
    ("RA", "Rechtsaußen", "Flügelstürmer rechts"),
    ("HS", "Hängende Spitze", "Stürmer hinter der Spitze"),
    ("ST", "Stürmer / Mittelstürmer (9er)", "Zentrale Spitze; auch MS"),
    ("F9", "Falsche 9", "Mittelstürmer, der sich ins Mittelfeld fallen lässt; steht etwas hinter den Außen/Zehnern"),
    ("LS / RS", "Linker / rechter Stürmer", "Doppelspitze (4-4-2, 3-5-2)"),
]
FORMATIONS = ["4-4-2", "4-4-2 Raute", "4-3-3", "4-2-3-1", "4-1-4-1", "4-5-1", "4-2-4", "4-2-2-2", "4-1-3-2", "4-3-2-1", "4-2-1-3",
              "4-6-0", "4-3-1-2", "4-4-1-1", "3-4-3", "3-4-2-1", "3-5-2", "3-3-4", "3-3-3-1", "5-3-2", "5-4-1", "5-2-3", "3-1-4-2"]
ws_pos = sheet("Positionen", ["Kürzel", "Position", "Erklärung"], POSITIONS, [14, 42, 80])
ws_pos.cell(row=len(POSITIONS) + 3, column=1, value="Systeme (Zahlen von hinten nach vorn, Torwart nicht mitgezählt)").font = Font(name=FONT, bold=True)
for i, f in enumerate(FORMATIONS):
    ws_pos.cell(row=len(POSITIONS) + 4 + i, column=1, value=f).font = f_txt
ws_pos.cell(row=len(POSITIONS) + 4 + len(FORMATIONS) + 1, column=1, value="Die Spieler werden anhand ihrer Position nach hinten/vorn und links/rechts sortiert und gemäß System in Linien geteilt. Passt die Zahl der Feldspieler nicht zum System, gilt die Spalte Reihe.").font = f_note

# Dropdowns
dv_pos = DataValidation(type="list", formula1='"TW,LV,RV,LIV,IV,RIV,LIB,LAV,RAV,LWB,RWB,ZDM,LDM,RDM,ZM,LZM,RZM,LM,RM,ZOM,LOM,ROM,LA,RA,HS,F9,ST,LS,RS"', allow_blank=True, showErrorMessage=False)
dv_form = DataValidation(type="list", formula1="=Positionen!$A$%d:$A$%d" % (len(POSITIONS) + 4, len(POSITIONS) + 3 + len(FORMATIONS)), allow_blank=True, showErrorMessage=False)

wb["Spieler"].add_data_validation(dv_pos); dv_pos.add("E2:E200")
ws_sp = wb["Spiel"]; ws_sp.add_data_validation(dv_form)
for row in ws_sp.iter_rows(min_row=2):
    if row[0].value in ("home_formation", "away_formation"):
        dv_form.add(row[1].coordinate)

# ---------------------------------------------------------------- Staff
staff = [
    ("H", "Trainer", "Trainer Heim", "photos/h_trainer.png", "Cheftrainer"),
    ("H", "Co-Trainer", "Assistent Heim", "", ""),
    ("A", "Trainer", "Trainer Gast", "photos/a_trainer.png", "Cheftrainer"),
    ("A", "Co-Trainer", "Assistent Gast", "", ""),
]
sheet("Staff", ["Team", "Rolle", "Name", "Foto", "Info"], staff, [7, 14, 24, 24, 30])

# ---------------------------------------------------------------- Bauchbinden
bb = [
    ["gast1", "", "Name Eins", "Funktion", "", "", "", "", "", ""],
    ["duo", "", "Name Eins", "Funktion", "Name Zwei", "Funktion", "", "", "", ""],
    ["trio", "", "Name Eins", "Funktion", "Name Zwei", "Funktion", "Name Drei", "Funktion", "", ""],
    ["quartett", "", "Name Eins", "Funktion", "Name Zwei", "Funktion", "Name Drei", "Funktion", "Name Vier", "Funktion"],
]
sheet("Bauchbinden", ["ID", "Logo", "Name1", "Funktion1", "Name2", "Funktion2", "Name3", "Funktion3", "Name4", "Funktion4"], bb, [12, 22, 20, 18, 20, 18, 20, 18, 20, 18])

# ---------------------------------------------------------------- Ergebnisse / Social
erg = [["spieltag", "Ergebnisse Spieltag 12", "", "Team A", 0, 2, "Team B"], ["spieltag", "", "", "Team C", 2, 0, "Team D"],
       ["spieltag", "", "", "Team E", 2, 1, "Team F"], ["spieltag", "", "", "Team G", 2, 3, "Team H"]]
sheet("Ergebnisse", ["ID", "Titel", "Logo", "Heim", "Tore_H", "Tore_A", "Gast"], erg, [14, 28, 20, 22, 9, 9, 22])
soc = [["web", "Beispiel auf Social", "", "@beispiel", ""], ["tipp", "Mitmachen", "", "#beispiel", ""]]
sheet("Social", ["ID", "Zeile1", "Icon1", "Zeile2", "Icon2"], soc, [14, 30, 18, 30, 18])

# ---------------------------------------------------------------- Hinweise
ws = wb.create_sheet("Hinweise")
lines = [
    "Hinweise zur Benutzung",
    "",
    "Blaue Schrift = Eingabe. Gelb hinterlegte Zellen = pro Spiel prüfen/ändern.",
    "Design: ändert sich nur, wenn das Branding wechselt (Kunde). Spiel: pro Spiel. Spieler/Staff: pro Spiel.",
    "Die Beispielzeilen mit erfundenen Teams/Namen einfach überschreiben. Keine Zeilen/Spalten verschieben,",
    "die Überschriften in Zeile 1 und die Schlüssel in Spalte A werden vom Server gelesen.",
    "Spieler: Team = H (Heim) oder A (Gast). Startelf/Kapitän = J oder N. Reihe: 1 = Torwart, 2 = Abwehr,",
    "  3 = defensives Mittelfeld, 4 = offensives Mittelfeld, 5 = Sturm, 0 = Ersatzbank.",
    "Bauchbinden: pro Zeile ein Preset (ID), 1 bis 4 Namen mit Funktion. Abruf: /api/lowerthird/preset/<ID>. Logo leer = Standard-Logo aus Design.",
    "Scorebug-Streifen: Spiel -> home_stripe / away_stripe (passend zum Trikot). Aufstellung: *_shirt, *_gk_shirt.",
    "Ergebnisse: gleiche ID = eine Tabelle (Titel in der ersten Zeile). Abruf /api/results/<ID>. Social: /api/social/<ID>, Icons optional (Dateiname in data/logos).",
    "Fotos und Logos: Dateien in data/photos bzw. data/logos ablegen, Dateiname hier eintragen.",
    "Speichern genügt: der Server lädt die Datei automatisch neu.",
]
for l in lines:
    ws.append([l])
ws["A1"].font = Font(name=FONT, bold=True, size=12)
for r in range(2, ws.max_row + 1):
    ws.cell(row=r, column=1).font = f_txt
ws.column_dimensions["A"].width = 110

wb.save(OUT)
print("geschrieben:", os.path.abspath(OUT), "Spielerzeilen:", len(spieler_rows))
