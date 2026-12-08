// Kamerafahrten für den Rundflug hinter der Startseite.
// Pro Raum eine ruhige Fahrt entlang der langen Achse, leicht zur Wand mit den Bildern gedreht.
// Räume mit Kunstwerken kommen zuerst dran, die Eingangshalle zuletzt.

/**
 * @param {any[]} rooms         platzierte Räume (museum.rooms)
 * @param {string[]} withArt    ids der Räume, in denen etwas hängt
 */
export function attractShots(rooms, withArt) {
  const art = new Set(withArt);
  const ordered = [...rooms].sort((a, b) => rank(a) - rank(b));
  function rank(r) {
    if (r.type === 'flur') return 9;           // Durchgänge sind zu eng für schöne Bilder
    return (art.has(r.id) ? 0 : 4) + (r.type === 'eingang' ? 2 : 0) + (r.w * r.d < 50 ? 1 : 0);
  }
  const pick = ordered.filter((r) => r.type !== 'flur').slice(0, 6);
  return (pick.length ? pick : ordered).map((r, i) => shot(r, i));
}

// Blickrichtung: yaw = 0 schaut nach Norden (-z), yaw = -π/2 nach Osten (+x)
function shot(r, i) {
  const side = i % 2 ? 1 : -1;                    // abwechselnd zur einen oder anderen Wand
  const y = Math.min(2.1, 1.5 + r.h * 0.06);
  const lift = r.ceiling === 'kuppel' ? 0.16 : 0.06; // in der Kuppel etwas mehr nach oben
  if (r.octagon) {
    // Langsamer Schwenk aus der Raummitte heraus
    const rad = r.w * 0.16;
    return {
      from: { x: r.x - rad * side, z: r.z + rad, y, yaw: side * 0.9, pitch: lift },
      to: { x: r.x + rad * side * 0.4, z: r.z - rad * 0.3, y: y + 0.2, yaw: side * 0.9 - side * 1.3, pitch: lift + 0.06 },
    };
  }
  const alongX = r.w >= r.d;
  const len = (alongX ? r.w : r.d), wid = (alongX ? r.d : r.w);
  const run = Math.min(5.5, len * 0.32);
  const off = wid * 0.14 * side;
  if (alongX) {
    // Fahrt von West nach Ost, Blick nach Osten, zur Seitenwand gedreht
    const z = r.z + off;
    const turn = 0.5 * side; // side -1: Blick nach Norden-Osten
    return {
      from: { x: r.x - run, z, y, yaw: -Math.PI / 2 - turn, pitch: lift },
      to: { x: r.x + run * 0.7, z, y, yaw: -Math.PI / 2 - turn * 0.35, pitch: lift * 0.6 },
    };
  }
  const x = r.x + off;
  const turn = 0.5 * side;
  return {
    from: { x, z: r.z + run, y, yaw: turn, pitch: lift },
    to: { x, z: r.z - run * 0.7, y, yaw: turn * 0.35, pitch: lift * 0.6 },
  };
}
