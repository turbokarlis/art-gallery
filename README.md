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

## Entwicklung

Wie das Museum entstanden ist, mit Bildern aller früheren Raum-Versionen: [docs/Entwicklung.md](docs/Entwicklung.md)
