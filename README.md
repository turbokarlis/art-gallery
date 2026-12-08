# Virtuelles Schülerkunst-Museum

Ein 3D-Museum im Browser für die Kunstwerke unserer Schülerinnen und Schüler. Besucher gehen mit Tastatur und Maus durch die Räume (ohne Springen), klicken ein Bild an, um es groß zu sehen, und klicken das Schild daneben für mehr Infos.

## Stand

Schritt 2 des Plans: ein begehbarer Saal mit acht Beispielbildern (Platzhalter).
Die Raumgeometrie ist vorläufig und wird später durch eigene Blender-Modelle ersetzt.

## Steuerung

| Was | Computer | Handy |
| --- | --- | --- |
| Umsehen | Maus ziehen | Wischen |
| Gehen | W A S D oder Pfeiltasten, Umschalt = schneller | Boden antippen |
| Hingehen | Boden anklicken | Boden antippen |
| Bild groß ansehen | Bild anklicken, nochmal klicken oder Esc = zurück | Bild antippen |
| Infos | Schild neben dem Bild anklicken | Schild antippen |

## Entwickeln

```bash
npm install
npm run dev            # lokaler Server mit automatischem Neuladen
npm run build          # Website für das Hosting in dist/
npm run build:single   # alles in einer HTML-Datei (dist-single/), für schnelle Vorschauen
```

Die Beispielbilder in `src/samples/` werden mit `python3 scripts/make_samples.py` erzeugt.

## Aufbau

- `src/main.js`: Startet alles, Maus/Touch/Tastatur, Betrachtungsmodus
- `src/room.js`: Der Saal (glatte Wände, Sockel, Absperrung, Gesims, Kassettendecke, Durchgang, Sofas, Hängeplätze)
- `src/artworks.js`: Bild mit Goldrahmen, Schild und Spot aufhängen
- `src/player.js`: Gehen, Kollision, weiches Hingleiten
- `src/textures.js`: Prozedurale Texturen und das Schild
- `src/data.js`: Beispielwerke (später aus der Kunstwerk-Sammlung)

## Verwaltung (Anmeldung für die Lehrerin)

Das Museum selbst ist öffentlich. Nur die Verwaltung unter `/admin/` braucht ein Passwort.
Das Passwort steht nirgends im Code: Cloudflare speichert nur einen Fingerabdruck davon als Geheimnis.
Nach dem Anmelden bleibt man 12 Stunden angemeldet (oder bis „Abmelden“).

### Einmalig einrichten (Karlis)

1. **Seite bei Cloudflare anlegen** (kostenlos): dash.cloudflare.com → Workers & Pages → Erstellen → Pages → Mit Git verbinden → `turbokarlis/gallerie` wählen.
   Build-Befehl `npm run build`, Ausgabeordner `dist`. Den Ordner `functions/` findet Cloudflare von selbst.
2. **Passwort festlegen**: im Projektordner `npm install` und dann `npm run passwort` ausführen.
   Ein langes Passwort ausdenken (mind. 12 Zeichen, z. B. vier zufällige Wörter). Das Programm zeigt zwei Zeilen an.
3. **Geheimnisse eintragen**: Cloudflare → Workers & Pages → gallerie → Einstellungen → Variablen und Geheimnisse →
   beide Zeilen (`ADMIN_PASSWORD_HASH` und `SESSION_SECRET`) als Typ **Geheimnis** für „Produktion“ anlegen.
4. **Neu bereitstellen**: Bereitstellungen → beim neuesten Eintrag „Erneut bereitstellen“.
5. Testen: `https://<deine-seite>.pages.dev/admin/` öffnen und anmelden. Diesen Link der Lehrerin als Lesezeichen geben.

**Passwort ändern oder vergessen:** Schritte 2 bis 4 wiederholen. Das alte Passwort gilt dann nicht mehr und alle laufenden Anmeldungen werden beendet.

### Lokal testen

```bash
npm run passwort        # die zwei Zeilen ohne Leerzeichen um "=" in die Datei .dev.vars schreiben
npm run dev:server      # baut die Seite und startet sie mit Anmeldung auf http://localhost:8788/admin/
```

`npm run dev` startet nur das Museum, ohne Anmeldung. `.dev.vars` wird nie hochgeladen.

### Für spätere Editor-Funktionen

Jede Schnittstelle, die etwas ändert (Bilder hochladen, Räume speichern …), kommt nach `functions/api/` und beginnt mit
`const denied = await requireAdmin(context); if (denied) return denied;` aus `functions/_lib/auth.js`.

## Entwicklung

Wie das Museum entstanden ist, mit Bildern aller früheren Raum-Versionen: [docs/Entwicklung.md](docs/Entwicklung.md)
