// Beispielwerke (Platzhalter), bis die Lehrerin echte Werke hochlädt.
// Später kommen diese Daten aus der Kunstwerk-Sammlung (Datenbank).
import abendlicht from './samples/abendlicht.jpg';
import dreiFelder from './samples/drei-felder.jpg';
import umlaufbahn from './samples/umlaufbahn.jpg';
import regen from './samples/regen.jpg';
import fliesen from './samples/fliesen.jpg';
import teich from './samples/teich.jpg';
import wind from './samples/wind.jpg';
import markt from './samples/markt.jpg';
import sommerfest from './samples/sommerfest.jpg';

/**
 * Ein Kunstwerk.
 * @typedef {Object} Artwork
 * @property {string} id
 * @property {string} title      Titel
 * @property {string} initials   Initialen von Vor- und Nachname, z. B. "L. M."
 * @property {string} year       Jahr, in dem das Werk entstanden ist
 * @property {string} [medium]   Technik
 * @property {string} [size]     Originalgröße
 * @property {string} [klasse]   Klasse
 * @property {string} [description]
 * @property {string} image      Bild-URL
 * @property {boolean} [example] true = Platzhalter
 */

/** @type {Artwork[]} */
export const ARTWORKS = [
  { id: 'abendlicht', title: 'Abendlicht über dem Hafen', initials: 'L. M.', year: '2025', medium: 'Digitale Malerei', size: '70 × 50 cm', klasse: '6B', image: abendlicht, example: true,
    description: 'Der Blick von der Fähre auf dem Heimweg. Die Hügel sollten so verblassen, wie sie es tun, wenn die Sonne dahinter untergeht.' },
  { id: 'drei-felder', title: 'Drei stille Felder', initials: 'J. K.', year: '2026', medium: 'Acryl auf Leinwand', size: '60 × 80 cm', klasse: '7A', image: dreiFelder, example: true,
    description: 'Drei Farbflächen, die man langsam ansehen soll. Am besten nah herangehen und sie das ganze Blickfeld füllen lassen.' },
  { id: 'umlaufbahn', title: 'Studie zur Umlaufbahn Nr. 4', initials: 'S. P.', year: '2025', medium: 'Tusche und Gouache', size: '50 × 50 cm', klasse: '5C', image: umlaufbahn, example: true,
    description: 'Teil einer Serie über Dinge, die sich im Kreis drehen: Planeten, Schallplatten, der Kreisverkehr vor der Schule.' },
  { id: 'regen', title: 'Regen am Busfenster', initials: 'A. H.', year: '2026', medium: 'Aquarell', size: '42 × 56 cm', klasse: '4A', image: regen, example: true,
    description: 'Straßenlaternen durch ein nasses Fenster an einem Novemberabend.' },
  { id: 'fliesen', title: 'Küchenfliesen', initials: 'M. R.', year: '2025', medium: 'Collage', size: '60 × 60 cm', klasse: '5C', image: fliesen, example: true,
    description: 'Ausgeschnittenes Papier, angeordnet wie die Fliesen in der Küche meiner Großmutter.' },
  { id: 'teich', title: 'Was der Teich sich merkt', initials: 'E. W.', year: '2026', medium: 'Monotypie', size: '65 × 50 cm', klasse: '7A', image: teich, example: true,
    description: 'Farbschichten übereinander gedruckt, wie Blätter, die sich im Wasser absetzen.' },
  { id: 'wind', title: 'Windtagebuch', initials: 'N. B.', year: '2025', medium: 'Fineliner auf Papier', size: '59 × 42 cm', klasse: '6B', image: wind, example: true,
    description: 'Jede Linie folgt der Richtung, in die der Wind an einem Oktobertag geweht hat.' },
  { id: 'markt', title: 'Markt am Samstag', initials: 'T. G.', year: '2026', medium: 'Acryl auf Karton', size: '40 × 40 cm', klasse: '4A', image: markt, example: true,
    description: 'Die Farben der Obststände, vereinfacht zu Flächen.' },
  { id: 'sommerfest', title: 'Sommerfest im Hof', initials: 'K. S.', year: '2026', medium: 'Acryl auf Leinwand (Gemeinschaftsarbeit)', size: '200 × 140 cm', klasse: '7A', image: sommerfest, example: true,
    description: 'Ein großes Gemeinschaftsbild der ganzen Klasse. Jede und jeder hat einen Streifen der Landschaft gemalt.' },
];
