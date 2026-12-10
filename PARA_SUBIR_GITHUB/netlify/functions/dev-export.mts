import { buildDevExportPayload, verifyDevPassword } from './dev-shared.mts';
import { jsonResponse } from './mvp-shared.mts';

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  let body: { password?: string };
  try {
    body = (await req.json()) as { password?: string };
  } catch {
    return jsonResponse({ ok: false, error: 'JSON inválido.' }, 400);
  }

  if (!verifyDevPassword(body?.password || '')) {
    return jsonResponse(
      { ok: false, error: 'Contraseña de desarrollador incorrecta.' },
      401
    );
  }

  try {
    const exportData = await buildDevExportPayload();
    return jsonResponse({
      ok: true,
      exportData,
    });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: 'No se pudieron recopilar los logs en Netlify.',
        detail: err instanceof Error ? err.message : String(err),
      },
      500
    );
  }
}
