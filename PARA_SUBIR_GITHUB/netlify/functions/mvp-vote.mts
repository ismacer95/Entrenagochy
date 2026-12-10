import { recordTelemetryEvent } from './dev-shared.mts';
import {
  computeMvpSummary,
  getCurrentIsoWeekInfo,
  jsonResponse,
  loadWeekRecord,
  MVP_QUESTIONS,
  MvpQuestionId,
  normalizeVoterKey,
  saveWeekRecord,
  VALID_PLAYER_IDS,
} from './mvp-shared.mts';

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  let body: {
    voterName?: string;
    deviceId?: string;
    answers?: Partial<Record<MvpQuestionId, string>>;
  };
  try {
    body = (await req.json()) as {
      voterName?: string;
      deviceId?: string;
      answers?: Partial<Record<MvpQuestionId, string>>;
    };
  } catch {
    return jsonResponse({ ok: false, error: 'JSON inválido.' }, 400);
  }

  const rawName = (body.voterName || '').trim().slice(0, 28);
  const voterKey = normalizeVoterKey(rawName);
  if (rawName.length < 2 || !voterKey) {
    return jsonResponse(
      { ok: false, error: 'Introduce un nombre de usuario válido (mínimo 2 letras).' },
      400
    );
  }

  const rawAnswers = body.answers || {};
  const cleanAnswers = {} as Record<MvpQuestionId, string>;
  for (const q of MVP_QUESTIONS) {
    const val = rawAnswers[q.id];
    if (!val || !VALID_PLAYER_IDS.has(val)) {
      return jsonResponse(
        { ok: false, error: `Falta elegir una jugadora válida en "${q.prompt}".` },
        400
      );
    }
    cleanAnswers[q.id] = val;
  }

  try {
    const { weekId, weekLabel, isMonday } = getCurrentIsoWeekInfo();
    const record = await loadWeekRecord(weekId, weekLabel);

    const now = Date.now();
    const myBallot = {
      voterKey,
      voterName: rawName,
      submittedAt: now,
      answers: cleanAnswers,
    };

    record.ballots[voterKey] = myBallot;
    record.updatedAt = now;
    await saveWeekRecord(record);

    await recordTelemetryEvent({
      deviceId: body.deviceId || 'mvp-web',
      username: rawName,
      eventType: 'mvp_vote',
      detail: {
        weekId,
        weekLabel,
        answers: cleanAnswers,
      },
      userAgent: req.headers.get('user-agent') || '',
    }).catch(() => {});

    const summary = computeMvpSummary(record);
    return jsonResponse({
      ok: true,
      isMonday,
      summary,
      hasVoted: true,
      myBallot,
    });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: 'No se pudo guardar tu votación en Netlify.',
        detail: err instanceof Error ? err.message : String(err),
      },
      500
    );
  }
}
