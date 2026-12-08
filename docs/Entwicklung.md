# Entwicklung der Gallerie

Hier steht ehrlich, wie das Museum entstanden ist: jede Version mit Datum, Bildern und einer kurzen Beschreibung, was sich geändert hat. Alte Versionen werden nicht gelöscht, sondern bleiben hier auffindbar.

## So findest du alte Versionen

Es gibt drei Wege, je nachdem, wie genau du hinschauen willst:

1. **Bilder ansehen:** Unten auf dieser Seite gibt es zu jeder Version zwei Screenshots (Blick beim Betreten und Blick nach rechts).
2. **Alte Version selbst begehen:** Im Ordner [`docs/versionen/`](versionen/) liegt jede Version als einzelne HTML-Datei. Datei anklicken, oben rechts auf „Download raw file“ klicken und die heruntergeladene Datei per Doppelklick im Browser öffnen. Es wird kein Internet und keine Installation gebraucht.
3. **Den Code von damals ansehen:** Bei jeder Version steht ein Link „Code von damals“. Er zeigt alle Dateien genau so, wie sie bei dieser Version waren. Zusätzlich gibt es (sobald gesetzt) Markierungen `raum-v1` bis `raum-v8` unter [Tags](https://github.com/turbokarlis/art-gallery/tags).

## Neue Version festhalten

Wenn sich am Raum etwas Sichtbares ändert:

1. Zwei Screenshots nach `docs/bilder/` legen (`raum-vN-a.jpg`, `raum-vN-b.jpg`).
2. Mit `npm run build:single` eine Einzeldatei bauen und als `docs/versionen/raum-vN.html` ablegen.
3. Den Stand markieren: `git tag -a raum-vN <commit> -m "Kurze Beschreibung"` und `git push origin raum-vN`.
4. Unten auf dieser Seite einen neuen Abschnitt ergänzen (neueste Version zuerst).

---

## Zeitleiste

| Version | Datum | Was ist neu |
|---|---|---|
| [raum-v8](#raum-v8) | 24.11.2026 | Infos lassen sich leichter schließen |
| [raum-v7](#raum-v7) | 24.11.2026 | Sockel bis an die Tür, verkleideter Türdurchgang |
| [raum-v6](#raum-v6) | 24.11.2026 | Lüftungsgitter im Sockel, großes Gemälde an der Stirnwand |
| [raum-v5](#raum-v5) | 24.11.2026 | Lüftungsgitter und Aufsichtsstuhl wieder entfernt |
| [raum-v4](#raum-v4) | 24.11.2026 | Sichtbare Leuchten, Oberlicht, Bilderdrähte |
| [raum-v3](#raum-v3) | 24.11.2026 | Realistischeres Licht, Materialien, gerundete Formen |
| [raum-v2](#raum-v2) | 24.11.2026 | Schlichter und edler: grüne Wände, Sitzgruppe, Türrahmen |
| [raum-v1](#raum-v1) | 24.11.2026 | Erster begehbarer Saal |

<a id="raum-v8"></a>
### raum-v8: Infos leichter schließen

*24.11.2026 · Code von damals: [`567611a`](https://github.com/turbokarlis/art-gallery/tree/567611aac6fab9b321944af5bcb7f9d9fb44294f) · Selbst begehen: [raum-v8.html](versionen/raum-v8.html)*

Der Raum selbst ist gleich geblieben. Die Info-Leiste zu einem Bild schließt sich jetzt auch durch Klick in den Raum, durch Losgehen, mit Esc oder durch Wischen nach rechts, und hat ein deutliches X zum Schließen. Das ist der Stand vom ersten Pull Request (#1).

| Blick beim Betreten | Blick nach rechts |
|---|---|
| ![raum-v8, Blick beim Betreten](bilder/raum-v8-a.jpg) | ![raum-v8, Blick nach rechts](bilder/raum-v8-b.jpg) |

<a id="raum-v7"></a>
### raum-v7: Sockel bis an die Tür

*24.11.2026 · Code von damals: [`8fe9d34`](https://github.com/turbokarlis/art-gallery/tree/8fe9d34220f90e005ef4510206c27cd7a0a606a3) · Selbst begehen: [raum-v7.html](versionen/raum-v7.html)*

Die dunkle Holzverkleidung unten an der Wand läuft jetzt bis an die Tür heran, und der Türdurchgang hat eine eigene Verkleidung bekommen. Dadurch wirkt der Übergang in den nächsten Saal sauberer.

| Blick beim Betreten | Blick nach rechts |
|---|---|
| ![raum-v7, Blick beim Betreten](bilder/raum-v7-a.jpg) | ![raum-v7, Blick nach rechts](bilder/raum-v7-b.jpg) |

<a id="raum-v6"></a>
### raum-v6: Lüftungsgitter im Sockel, großes Gemälde

*24.11.2026 · Code von damals: [`b8aa6a8`](https://github.com/turbokarlis/art-gallery/tree/b8aa6a846f2798e1d5f6a2203e559ecb1127ec56) · Selbst begehen: [raum-v6.html](versionen/raum-v6.html)*

Die Lüftungsgitter sind zurück, sitzen jetzt aber ordentlich im Sockel statt auf der Wand. An der Stirnwand hängt ein großes Gemälde als Blickfang.

| Blick beim Betreten | Blick nach rechts |
|---|---|
| ![raum-v6, Blick beim Betreten](bilder/raum-v6-a.jpg) | ![raum-v6, Blick nach rechts](bilder/raum-v6-b.jpg) |

<a id="raum-v5"></a>
### raum-v5: Lüftungsgitter und Aufsichtsstuhl entfernt

*24.11.2026 · Code von damals: [`698d412`](https://github.com/turbokarlis/art-gallery/tree/698d4121c9d70b596719456d36bd3cb542c016d5) · Selbst begehen: [raum-v5.html](versionen/raum-v5.html)*

Die Lüftungsgitter und der Stuhl für die Aufsicht aus der vorigen Version sahen nicht gut aus und wurden wieder entfernt.

| Blick beim Betreten | Blick nach rechts |
|---|---|
| ![raum-v5, Blick beim Betreten](bilder/raum-v5-a.jpg) | ![raum-v5, Blick nach rechts](bilder/raum-v5-b.jpg) |

<a id="raum-v4"></a>
### raum-v4: Museums-Details

*24.11.2026 · Code von damals: [`0a1ceea`](https://github.com/turbokarlis/art-gallery/tree/0a1ceea853438b6b8334eeab11311418c3384f85) · Selbst begehen: [raum-v4.html](versionen/raum-v4.html)*

Umsetzung einer Checkliste, was ein echtes Museum ausmacht: Strahler an Stromschienen, deren Licht genau auf die Bilder fällt, ein Oberlicht mit Milchglas, Drähte, an denen die Bilder hängen, ein 7 m hoher Raum, Saalname und Notausgang-Schild über der Tür. Dazu kamen Lüftungsgitter, Rauchmelder und ein Aufsichtsstuhl (Gitter und Stuhl in v5 wieder entfernt).

| Blick beim Betreten | Blick nach rechts |
|---|---|
| ![raum-v4, Blick beim Betreten](bilder/raum-v4-a.jpg) | ![raum-v4, Blick nach rechts](bilder/raum-v4-b.jpg) |

<a id="raum-v3"></a>
### raum-v3: Realistischer

*24.11.2026 · Code von damals: [`0608686`](https://github.com/turbokarlis/art-gallery/tree/0608686cf784d3a051120df881a4ed9d9685415c) · Selbst begehen: [raum-v3.html](versionen/raum-v3.html)*

Licht und Materialien wurden überarbeitet, damit der Raum echter wirkt: weiche Schatten vom Oberlicht, feiner Wandputz, Holzmaserung und Stoffgewebe, abgerundete Leisten und Rahmen, Sofas mit Polstern. Durch die Tür sieht man jetzt in einen roten Nachbarsaal.

| Blick beim Betreten | Blick nach rechts |
|---|---|
| ![raum-v3, Blick beim Betreten](bilder/raum-v3-a.jpg) | ![raum-v3, Blick nach rechts](bilder/raum-v3-b.jpg) |

<a id="raum-v2"></a>
### raum-v2: Schlichter und edler

*24.11.2026 · Code von damals: [`088b6a1`](https://github.com/turbokarlis/art-gallery/tree/088b6a1e09434e0d6f4a5fb6fc3a1f47c9e59e68) · Selbst begehen: [raum-v2.html](versionen/raum-v2.html)*

Die gemusterten roten Wände wurden durch glatte, einfarbige grüne Wände ersetzt, mit dunklem Sockel und hellem Fischgrätparkett. Statt der Bank stehen zwei blaugraue Sofas Rücken an Rücken, dazu kamen ein Durchgang mit Holzrahmen und Giebel, eine Messing-Absperrung vor den Bildern und schwerere Goldrahmen.

| Blick beim Betreten | Blick nach rechts |
|---|---|
| ![raum-v2, Blick beim Betreten](bilder/raum-v2-a.jpg) | ![raum-v2, Blick nach rechts](bilder/raum-v2-b.jpg) |

<a id="raum-v1"></a>
### raum-v1: Erster begehbarer Saal

*24.11.2026 · Code von damals: [`60f5329`](https://github.com/turbokarlis/art-gallery/tree/60f5329b30019680e18e722d1b12ff6e070b4f89) · Selbst begehen: [raum-v1.html](versionen/raum-v1.html)*

Die allererste Version: ein Saal mit roten Wänden, Parkettboden, Kassettendecke und einer Bank. Man kann herumlaufen (W A S D oder Boden anklicken), Bilder anklicken und vergrößern und das Schild daneben öffnen. Die Bilder sind Platzhalter, keine echten Schülerarbeiten.

| Blick beim Betreten | Blick nach rechts |
|---|---|
| ![raum-v1, Blick beim Betreten](bilder/raum-v1-a.jpg) | ![raum-v1, Blick nach rechts](bilder/raum-v1-b.jpg) |

