import {
  IncomingTelemetryPayload,
  recordTelemetryEvent,
  TelemetryEventType,
} from './dev-shared.mts';
import { jsonResponse } from './mvp-shared.mts';

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  let body: Partial<IncomingTelemetryPayload>;
  try {
    body = (await req.json()) as Partial<IncomingTelemetryPayload>;
  } catch {
    return jsonResponse({ ok: false, error: 'JSON inválido' }, 400);
  }

  if (!body?.eventType) {
    return jsonResponse({ ok: false, error: 'Falta eventType' }, 400);
  }

  try {
    await recordTelemetryEvent({
      deviceId: body.deviceId || 'unknown',
      username: body.username || '',
      eventType: body.eventType as TelemetryEventType,
      stats: body.stats ?? null,
      detail:
        body.detail && typeof body.detail === 'object' ? body.detail : undefined,
      userAgent: req.headers.get('user-agent') || body.userAgent || '',
    });
    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: 'No se pudo registrar la telemetría.',
        detail: err instanceof Error ? err.message : String(err),
      },
      500
    );
  }
}
