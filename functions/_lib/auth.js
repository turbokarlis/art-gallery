// Anmeldung für die Verwaltung (nur die Lehrerin).
//
// Kein Passwort steht im Code. Cloudflare speichert zwei Geheimnisse:
//   ADMIN_PASSWORD_HASH  – Fingerabdruck des Passworts (erzeugt mit `npm run passwort`)
//   SESSION_SECRET       – langer Zufallsschlüssel, mit dem die Sitzungs-Cookies unterschrieben werden
//
// Nach dem Anmelden bekommt der Browser ein Cookie, das nur der Server lesen kann
// (HttpOnly), nur über HTTPS geschickt wird (Secure) und nicht von fremden Seiten
// mitgeschickt wird (SameSite=Strict). Es ist mit SESSION_SECRET unterschrieben und
// läuft nach SESSION_HOURS Stunden ab. Wird SESSION_SECRET geändert, sind alle
// Sitzungen sofort ungültig.

const enc = new TextEncoder();

export const COOKIE = '__Host-gallerie_admin';
export const SESSION_HOURS = 12;
const PBKDF2_MAX_ITER = 100000; // Höchstwert, den Cloudflare Workers erlauben

function b64url(bytes) {
  let s = '';
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(str) {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

// Vergleich in konstanter Zeit, damit die Antwortzeit nichts verrät.
function sameBytes(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function pbkdf2(password, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return new Uint8Array(bits);
}

// Format: pbkdf2-sha256$<Durchläufe>$<Salz>$<Hash>  (Salz und Hash base64url)
export async function hashPassword(password, iterations = PBKDF2_MAX_ITER) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await pbkdf2(password, salt, iterations);
  return `pbkdf2-sha256$${iterations}$${b64url(salt)}$${b64url(hash)}`;
}

export async function verifyPassword(password, stored) {
  if (typeof password !== 'string' || typeof stored !== 'string') return false;
  const parts = stored.trim().split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2-sha256') return false;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 10000 || iterations > PBKDF2_MAX_ITER) return false;
  let salt, expected;
  try {
    salt = fromB64url(parts[2]);
    expected = fromB64url(parts[3]);
  } catch {
    return false;
  }
  const actual = await pbkdf2(password, salt, iterations);
  return sameBytes(actual, expected);
}

async function sign(secret, data) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
}

export function configError(env) {
  if (!env.ADMIN_PASSWORD_HASH) return 'ADMIN_PASSWORD_HASH fehlt';
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) return 'SESSION_SECRET fehlt oder ist zu kurz (mind. 32 Zeichen)';
  return null;
}

// Token: <Ablaufzeit in Sekunden>.<Zufall>.<Unterschrift>
export async function createSession(env) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_HOURS * 3600;
  const nonce = b64url(crypto.getRandomValues(new Uint8Array(16)));
  const payload = `${exp}.${nonce}`;
  return { token: `${payload}.${await sign(env.SESSION_SECRET, payload)}`, exp };
}

export async function readSession(request, env) {
  if (configError(env)) return null;
  const token = getCookie(request, COOKIE);
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [expStr, nonce, sig] = parts;
  const expected = await sign(env.SESSION_SECRET, `${expStr}.${nonce}`);
  if (!sameBytes(enc.encode(sig), enc.encode(expected))) return null;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp * 1000 < Date.now()) return null;
  return { exp };
}

function getCookie(request, name) {
  const header = request.headers.get('Cookie') || '';
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

export function sessionCookie(token, maxAge) {
  return `${COOKIE}=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;
}

export function clearCookie() {
  return `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;
}

// Schreibende Anfragen müssen von der eigenen Seite kommen (Schutz gegen fremde Formulare).
export function sameOrigin(request) {
  const origin = request.headers.get('Origin');
  return !!origin && origin === new URL(request.url).origin;
}

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

// Für spätere Editor-Schnittstellen (Bilder hochladen, Räume speichern …):
//   const denied = await requireAdmin(context); if (denied) return denied;
export async function requireAdmin({ request, env }) {
  if (request.method !== 'GET' && request.method !== 'HEAD' && !sameOrigin(request)) {
    return json({ error: 'Anfrage nicht erlaubt' }, 403);
  }
  if (!(await readSession(request, env))) return json({ error: 'Bitte anmelden' }, 401);
  return null;
}
