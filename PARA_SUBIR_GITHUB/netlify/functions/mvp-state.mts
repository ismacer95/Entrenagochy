import {
  computeMvpSummary,
  getCurrentIsoWeekInfo,
  jsonResponse,
  loadWeekRecord,
  normalizeVoterKey,
} from './mvp-shared.mts';

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const url = new URL(req.url);
    const voterParam = url.searchParams.get('voter') || '';
    const voterKey = voterParam ? normalizeVoterKey(voterParam) : '';

    const { weekId, weekLabel, isMonday } = getCurrentIsoWeekInfo();
    const record = await loadWeekRecord(weekId, weekLabel);
    const summary = computeMvpSummary(record);
    const myBallot = voterKey ? record.ballots[voterKey] ?? null : null;

    return jsonResponse({
      ok: true,
      isMonday,
      summary,
      hasVoted: Boolean(myBallot),
      myBallot,
    });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: 'No se pudo cargar el estado de la votación MVP.',
        detail: err instanceof Error ? err.message : String(err),
      },
      500
    );
  }
}
