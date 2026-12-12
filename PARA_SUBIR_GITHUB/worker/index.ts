import { handleDevExport, handleDevTelemetry } from './dev';
import { Env, jsonResponse } from './env';
import { handleMatchSignal, handlePlayersList } from './match';
import { MatchRoomDO } from './matchRoom';
import { handleMvpState, handleMvpVote } from './mvp';

export { MatchRoomDO };
import {
  handlePushConfig,
  handlePushHeartbeat,
  handlePushSubscribe,
  handlePushTest,
  handlePushUnsubscribe,
  runScheduledReminders,
} from './push';
import { handlePlayerSave } from './save';

function extractRouteName(pathname: string): string | null {
  const prefixes = ['/.netlify/functions/', '/api/'];
  for (const prefix of prefixes) {
    if (pathname.startsWith(prefix)) {
      return pathname.slice(prefix.length).replace(/\/+$/, '');
    }
  }
  return null;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const route = extractRouteName(url.pathname);

    if (route !== null) {
      switch (route) {
        case 'push-config':
          return handlePushConfig(env);
        case 'push-subscribe':
          return handlePushSubscribe(request, env);
        case 'push-unsubscribe':
          return handlePushUnsubscribe(request, env.DB);
        case 'push-heartbeat':
          return handlePushHeartbeat(request, env.DB);
        case 'push-test':
          return handlePushTest(request, env);
        case 'mvp-state':
          return handleMvpState(request, env.DB);
        case 'mvp-vote':
          return handleMvpVote(request, env.DB);
        case 'dev-telemetry':
          return handleDevTelemetry(request, env.DB);
        case 'dev-export':
          return handleDevExport(request, env);
        case 'player-save':
          return handlePlayerSave(request, env.DB);
        case 'players-list':
          return handlePlayersList(env.DB);
        case 'match-signal':
          return handleMatchSignal(request, env.DB);
        case 'match-ws': {
          const code = String(url.searchParams.get('code') || '')
            .trim()
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '')
            .slice(0, 8);
          if (!code) {
            return jsonResponse({ ok: false, error: 'Falta código de sala.' }, 400);
          }
          const id = env.MATCH_ROOMS.idFromName(code);
          const stub = env.MATCH_ROOMS.get(id);
          return stub.fetch(request);
        }
        default:
          return jsonResponse({ error: 'Endpoint not found' }, 404);
      }
    }

    // Serve static files from dist/ (with SPA fallback)
    return env.ASSETS.fetch(request);
  },

  async scheduled(
    _controller: ScheduledController,
    env: Env,
    ctx: ExecutionContext
  ): Promise<void> {
    ctx.waitUntil(runScheduledReminders(env));
  },
} satisfies ExportedHandler<Env>;
