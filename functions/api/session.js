import { configError, json, readSession } from '../_lib/auth.js';

// Sagt der Verwaltungsseite, ob die Lehrerin angemeldet ist.
export async function onRequestGet({ request, env }) {
  const session = await readSession(request, env);
  return json({ admin: !!session, expires: session ? session.exp : null, ready: !configError(env) });
}
