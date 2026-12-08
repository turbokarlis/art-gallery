// Erzeugt die beiden Geheimnisse für die Anmeldung der Lehrerin.
// Aufruf: npm run passwort
// Das Passwort selbst wird nirgends gespeichert, nur sein Fingerabdruck.
import { createInterface } from 'node:readline';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;
const { hashPassword } = await import('../functions/_lib/auth.js');

const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: !!process.stdin.isTTY });
let muted = false;
// Eingabe nicht anzeigen
rl._writeToOutput = (s) => { if (!muted) process.stdout.write(s); };
const lines = rl[Symbol.asyncIterator]();

async function ask(question) {
  process.stdout.write(question);
  muted = true;
  const { value = '' } = await lines.next();
  muted = false;
  process.stdout.write('\n');
  return value;
}

const pw = await ask('Neues Passwort für die Lehrerin: ');
if (pw.length < 12) {
  console.error('Bitte mindestens 12 Zeichen nehmen (z. B. vier zufällige Wörter).');
  process.exit(1);
}
const again = await ask('Nochmal eingeben: ');
if (pw !== again) {
  console.error('Die beiden Eingaben sind verschieden. Bitte nochmal starten.');
  process.exit(1);
}

rl.close();
const hash = await hashPassword(pw);
const secret = Buffer.from(webcrypto.getRandomValues(new Uint8Array(32))).toString('base64url');

console.log(`
In Cloudflare unter  Workers & Pages → art-gallery → Einstellungen → Variablen und Geheimnisse
diese zwei Einträge als Typ „Geheimnis“ (Secret) anlegen:

  ADMIN_PASSWORD_HASH = ${hash}
  SESSION_SECRET      = ${secret}

Danach die Seite neu bereitstellen (Bereitstellungen → Erneut bereitstellen).
Für lokales Testen dieselben zwei Zeilen (ohne Leerzeichen um das =) in die Datei .dev.vars schreiben.
Diese Datei wird nicht hochgeladen.
`);
