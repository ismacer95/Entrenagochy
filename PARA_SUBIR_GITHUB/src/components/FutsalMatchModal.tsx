import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Award, Trophy, X } from 'lucide-react';
import {
  fetchKnownPlayerNames,
  getKnownLocalPlayerNames,
} from '../game/devTelemetry';
import { BallSkinId } from '../game/types';

export interface FutsalMatchResultPayload {
  mode: 'ai' | 'online' | string;
  result: 'win' | 'draw' | 'loss';
  myScore: number;
  oppScore: number;
  myName: string;
  oppName: string;
}

export interface FutsalMatchRewardFeedback {
  funGain: number;
  xpEarned: number;
  earnedMoney: number;
}

interface FutsalMatchModalProps {
  teamName: string;
  ballSkin: BallSkinId;
  money: number;
  extraPlayerNames?: string[];
  initialRoomCode?: string | null;
  onOnlineMatchStarted: () => { ok: boolean; money: number };
  onMatchFinished: (
    payload: FutsalMatchResultPayload
  ) => FutsalMatchRewardFeedback;
  onClose: () => void;
}

const LOCAL_TEAM_COLOR = '#573E8C'; // Local siempre morado

const RESULT_BADGE: Record<
  FutsalMatchResultPayload['result'],
  { label: string; className: string }
> = {
  win: { label: 'Victoria', className: 'bg-[#1E9E63] text-white' },
  draw: { label: 'Empate', className: 'bg-[#FACC15] text-[#1F242D]' },
  loss: { label: 'Derrota', className: 'bg-[#E85D3F] text-white' },
};

export const FutsalMatchModal: React.FC<FutsalMatchModalProps> = ({
  teamName,
  ballSkin,
  money,
  extraPlayerNames = [],
  initialRoomCode = null,
  onOnlineMatchStarted,
  onMatchFinished,
  onClose,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const modalBoxRef = useRef<HTMLDivElement | null>(null);
  const latestMoneyRef = useRef<number>(money);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [lastRewardText, setLastRewardText] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<
    FutsalMatchResultPayload['result'] | null
  >(null);
  const [playersList, setPlayersList] = useState<string[]>(() =>
    getKnownLocalPlayerNames(teamName, extraPlayerNames)
  );

  latestMoneyRef.current = money;

  const iframeSrc = useMemo(() => {
    const initialPlayers = getKnownLocalPlayerNames(teamName, extraPlayerNames);
    const qs = new URLSearchParams({
      name: teamName.slice(0, 14) || 'Isma',
      color: LOCAL_TEAM_COLOR,
      ball: ballSkin || 'ball_classic',
      players: initialPlayers.join(','),
      money: String(Math.max(0, Math.floor(money))),
    });
    if (initialRoomCode) {
      qs.set('room', initialRoomCode);
    }
    return `/partido-futsal/index.html?${qs.toString()}`;
    // Keep iframe URL fixed for the lifetime of this open modal
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncProfileToIframe = (players = playersList, walletMoney = latestMoneyRef.current) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      {
        type: 'ENTRENAGOCHY_INIT_PROFILE',
        name: teamName.slice(0, 14) || 'Isma',
        color: LOCAL_TEAM_COLOR,
        ballSkin: ballSkin || 'ball_classic',
        players,
        money: Math.max(0, Math.floor(walletMoney)),
      },
      window.location.origin
    );
  };

  useEffect(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      {
        type: 'ENTRENAGOCHY_WAGER_SYNC',
        money: Math.max(0, Math.floor(money)),
      },
      window.location.origin
    );
  }, [money]);

  useEffect(() => {
    let active = true;
    fetchKnownPlayerNames(teamName, extraPlayerNames).then((names) => {
      if (!active) return;
      setPlayersList(names);
      syncProfileToIframe(names);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      if (!document.fullscreenElement && !doc.webkitFullscreenElement) {
        setIsFullscreen(false);
      }
    };

    const toggleFullscreen = async () => {
      const el = modalBoxRef.current as
        | (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void })
        | null;
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
        webkitExitFullscreen?: () => Promise<void> | void;
      };
      const fsActive = Boolean(document.fullscreenElement || doc.webkitFullscreenElement);

      if (fsActive) {
        try {
          if (document.exitFullscreen) await document.exitFullscreen();
          else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
        } catch {
          // ignore
        }
        setIsFullscreen(false);
      } else {
        setIsFullscreen(true);
        try {
          if (el?.requestFullscreen) await el.requestFullscreen();
          else if (el?.webkitRequestFullscreen) el.webkitRequestFullscreen();
        } catch {
          // iOS/WebView fallback: expanded 100dvh layout with hidden header
        }
      }
    };

    const onMessage = (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin) return;
      const data = ev.data as
        | ({ type?: string } & Partial<FutsalMatchResultPayload>)
        | null;
      if (!data) return;

      if (data.type === 'ENTRENAGOCHY_TOGGLE_FULLSCREEN') {
        void toggleFullscreen();
        return;
      }

      if (data.type === 'ENTRENAGOCHY_MATCH_STARTED') {
        if (data.mode === 'online') {
          const res = onOnlineMatchStarted();
          latestMoneyRef.current = res.money;
          iframeRef.current?.contentWindow?.postMessage(
            {
              type: 'ENTRENAGOCHY_WAGER_SYNC',
              ok: res.ok,
              money: Math.max(0, Math.floor(res.money)),
            },
            window.location.origin
          );
        }
        return;
      }

      if (data.type !== 'ENTRENAGOCHY_MATCH_RESULT') return;

      const normalizedResult: FutsalMatchResultPayload['result'] =
        data.result === 'win' || data.result === 'loss' ? data.result : 'draw';

      const reward = onMatchFinished({
        mode: String(data.mode || 'ai'),
        result: normalizedResult,
        myScore: Number(data.myScore) || 0,
        oppScore: Number(data.oppScore) || 0,
        myName: String(data.myName || teamName || 'Isma'),
        oppName: String(data.oppName || 'Rival'),
      });

      setLastResult(normalizedResult);
      const moneyLabel =
        reward.earnedMoney > 0 ? `+${reward.earnedMoney}€` : '0€';
      setLastRewardText(
        reward.funGain > 0
          ? `+${reward.funGain}% Div · ${moneyLabel} · +${reward.xpEarned} XP`
          : `${moneyLabel} · +${reward.xpEarned} XP`
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('message', onMessage);
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, [onMatchFinished, onOnlineMatchStarted, onClose, teamName]);

  const badge = lastResult ? RESULT_BADGE[lastResult] : null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1F242D]/70 p-0 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="futsal-match-modal-title"
      onClick={onClose}
    >
      <div
        ref={modalBoxRef}
        className={`tactile-panel flex w-full flex-col overflow-hidden ${
          isFullscreen
            ? 'h-[100dvh] max-w-none rounded-none border-0'
            : 'h-[100dvh] max-w-2xl rounded-none sm:h-[92dvh] sm:rounded-2xl'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        {!isFullscreen && (
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#1F242D]/15 bg-[#103B5E] px-3.5 py-2.5 text-white sm:px-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/25 bg-[#573E8C]">
                <Trophy className="h-4 w-4 text-white" />
              </div>
              <div className="min-w-0">
                <h2
                  id="futsal-match-modal-title"
                  className="font-display truncate text-sm font-bold sm:text-base"
                >
                  Partido Futsal
                </h2>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <span className="font-mono-num inline-flex items-center rounded-lg border border-white/20 bg-white/10 px-2 py-1 text-[11px] font-bold text-white/95">
                {Math.max(0, Math.floor(money))}€ · Online 20€
              </span>

              {badge && lastRewardText && (
                <span
                  className={`font-mono-num hidden items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold sm:inline-flex ${badge.className}`}
                >
                  <Award className="h-3.5 w-3.5" />
                  {badge.label}: {lastRewardText}
                </span>
              )}

              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-2.5 text-xs font-bold text-white hover:bg-white/20"
                aria-label="Cerrar Partido Futsal"
              >
                <span className="hidden sm:inline">Salir</span>
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Embedded Futsal 40x20 Match */}
        <iframe
          ref={iframeRef}
          src={iframeSrc}
          title="Partido Futsal 40×20"
          allowFullScreen
          allow="fullscreen"
          onLoad={() => syncProfileToIframe(playersList)}
          className="h-full w-full flex-1 border-0 bg-[#103B5E]"
        />
      </div>
    </div>
  );
};
