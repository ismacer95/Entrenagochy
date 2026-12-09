import {
  getPushStore,
  jsonResponse,
  StoredPushRecord,
  subscriptionKey,
} from './push-shared.mts';

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  let body: { endpoint?: string; lastActiveAt?: number };
  try {
    body = (await req.json()) as { endpoint?: string; lastActiveAt?: number };
  } catch {
    return jsonResponse({ error: 'JSON inválido' }, 400);
  }

  if (!body?.endpoint) {
    return jsonResponse({ error: 'Falta endpoint' }, 400);
  }

  const id = subscriptionKey(body.endpoint);
  const store = getPushStore();
  const existing = (await store.get(id, { type: 'json' })) as StoredPushRecord | null;
  if (!existing) {
    return jsonResponse({ ok: false, missing: true }, 404);
  }

  const now = Date.now();
  const updated: StoredPushRecord = {
    ...existing,
    updatedAt: now,
    lastActiveAt:
      typeof body.lastActiveAt === 'number' && Number.isFinite(body.lastActiveAt)
        ? Math.min(now, body.lastActiveAt)
        : now,
  };

  await store.setJSON(id, updated);
  return jsonResponse({ ok: true });
}
