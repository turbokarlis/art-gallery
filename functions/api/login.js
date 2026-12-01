import { configError, createSession, json, sameOrigin, sessionCookie, SESSION_HOURS, verifyPassword } from '../_lib/auth.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: 'Anfrage nicht erlaubt' }, 403);

  const problem = configError(env);
  if (problem) {
    console.error('Anmeldung nicht eingerichtet:', problem);
    return json({ error: 'Die Anmeldung ist noch nicht eingerichtet.' }, 503);
  }

  let password = '';
  try {
    const body = await request.json();
    password = typeof body.password === 'string' ? body.password : '';
  } catch {
    return json({ error: 'Ungültige Anfrage' }, 400);
  }

  if (!password || password.length > 200 || !(await verifyPassword(password, env.ADMIN_PASSWORD_HASH))) {
    await sleep(800); // bremst Durchprobieren
    return json({ error: 'Falsches Passwort' }, 401);
  }

  const { token } = await createSession(env);
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(token, SESSION_HOURS * 3600) });
}
