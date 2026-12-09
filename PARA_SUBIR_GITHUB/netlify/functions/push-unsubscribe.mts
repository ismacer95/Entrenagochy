import { getPushStore, jsonResponse, subscriptionKey } from './push-shared.mts';

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const body = (await req.json()) as { endpoint?: string };
    if (!body?.endpoint) {
      return jsonResponse({ error: 'Falta endpoint' }, 400);
    }
    const id = subscriptionKey(body.endpoint);
    await getPushStore().delete(id);
    return jsonResponse({ ok: true });
  } catch {
    return jsonResponse({ error: 'JSON inválido' }, 400);
  }
}
