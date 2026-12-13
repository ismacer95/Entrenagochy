import React, { useEffect, useRef } from 'react';
import {
  ArrowRightLeft,
  Bell,
  Gauge,
  Play,
  RotateCcw,
  TrendingUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SimSpeed } from '../game/types';

interface PauseModalProps {
  simSpeed: SimSpeed;
  muted: boolean;
  level: number;
  stageName: string;
  unreadCount: number;
  onResume: () => void;
  onToggleMute: () => void;
  onChangeSimSpeed: (speed: SimSpeed) => void;
  onOpenEvolution: () => void;
  onOpenAlerts: () => void;
  onOpenMigration: () => void;
  onOpenDevTools: () => void;
  onRestart: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  simSpeed,
  muted,
  level,
  stageName,
  unreadCount,
  onResume,
  onToggleMute,
  onChangeSimSpeed,
  onOpenEvolution,
  onOpenAlerts,
  onOpenMigration,
  onOpenDevTools,
  onRestart,
}) => {
  const secretTapCountRef = useRef(0);
  const secretTapTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        onOpenDevTools();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (secretTapTimerRef.current !== null) {
        window.clearTimeout(secretTapTimerRef.current);
      }
    };
  }, [onOpenDevTools]);

  const handleSecretTitleTap = () => {
    secretTapCountRef.current += 1;
    if (secretTapTimerRef.current !== null) {
      window.clearTimeout(secretTapTimerRef.current);
    }
    if (secretTapCountRef.current >= 5) {
      secretTapCountRef.current = 0;
      onOpenDevTools();
      return;
    }
    secretTapTimerRef.current = window.setTimeout(() => {
      secretTapCountRef.current = 0;
    }, 2500);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1F242D]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
      onClick={onResume}
    >
      <div
        className="tactile-panel w-full max-w-sm rounded-2xl p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h2
          id="pause-title"
          onClick={handleSecretTitleTap}
          className="font-display select-none text-center text-2xl font-bold text-[#1F242D]"
        >
          Menú
        </h2>
        <p className="mt-1 text-center text-xs text-[#5B6474]">
          Partida en pausa mientras ajustas opciones.
        </p>

        {/* Sound & Speed quick controls */}
        <div className="mt-4 space-y-2.5">
          <div className="flex items-center justify-between rounded-xl border border-[#1F242D]/10 bg-[#F8F4EC] px-3.5 py-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1F242D]">
              {muted ? (
                <VolumeX className="h-4 w-4 text-[#64748B]" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#2B6CB0]" />
              )}
              Volumen
            </div>
            <button
              type="button"
              onClick={onToggleMute}
              className={`whitespace-nowrap rounded-lg border px-3 py-1 text-xs font-bold transition-colors ${
                muted
                  ? 'border-[#1F242D]/15 bg-white text-[#64748B] hover:text-[#1F242D]'
                  : 'border-[#1F242D] bg-[#2B6CB0] text-white'
              }`}
            >
              {muted ? 'Silenciado' : 'Activado'}
            </button>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#1F242D]/10 bg-[#F8F4EC] px-3.5 py-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1F242D]">
              <Gauge className="h-4 w-4 text-[#1E9E63]" />
              Ritmo
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-[#1F242D]/15 bg-white p-0.5">
              <button
                type="button"
                onClick={() => onChangeSimSpeed(1)}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold ${
                  simSpeed === 1
                    ? 'bg-[#1F242D] text-white'
                    : 'text-[#475060] hover:text-[#1F242D]'
                }`}
              >
                1× Normal
              </button>
              <button
                type="button"
                onClick={() => onChangeSimSpeed(3)}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold ${
                  simSpeed === 3
                    ? 'bg-[#E85D3F] text-white'
                    : 'text-[#475060] hover:text-[#1F242D]'
                }`}
              >
                3× Rápido
              </button>
            </div>
          </div>
        </div>

        {/* Navigation & Game Actions */}
        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={onOpenEvolution}
            className="tactile-btn flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-[#1F242D]/20 bg-[#EEF5FC] px-3.5 py-2 text-left text-sm font-semibold text-[#1F242D] hover:bg-[#DFECFA]"
          >
            <span className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#2B6CB0]" />
              Evolución
            </span>
            <span className="font-mono-num truncate text-xs font-bold text-[#2B6CB0]">
              Niv. {level} · {stageName}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenAlerts}
            className="tactile-btn flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-[#1F242D]/20 bg-[#F8F4EC] px-3.5 py-2 text-left text-sm font-semibold text-[#1F242D] hover:bg-[#EFE7DA]"
          >
            <span className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#E85D3F]" />
              Notificaciones
            </span>
            {unreadCount > 0 && (
              <span className="font-mono-num rounded-md bg-[#E85D3F] px-2 py-0.5 text-[11px] font-bold text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenMigration}
            className="tactile-btn flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-[#1F242D]/20 bg-[#F5F0FF] px-3.5 py-2 text-left text-sm font-semibold text-[#493279] hover:bg-[#EAE0FF]"
          >
            <span className="flex items-center gap-2">
              <ArrowRightLeft className="h-4 w-4 text-[#573E8C]" />
              Importar partida de Netlify
            </span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="tactile-btn inline-flex min-h-[42px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#1F242D]/15 bg-white px-4 py-2 text-xs font-semibold text-[#5B6474] hover:bg-[#FEE2E2] hover:text-[#991B1B]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reiniciar partida
          </button>

          <button
            type="button"
            onClick={onResume}
            className="tactile-btn mt-1 inline-flex min-h-[46px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border-2 border-[#1F242D] bg-[#E85D3F] px-5 py-2.5 font-display text-sm font-bold text-white shadow-[0_3px_0_#1F242D] hover:bg-[#D94E30]"
          >
            <Play className="h-4 w-4 fill-current" />
            Volver a la pista
          </button>
        </div>
      </div>
    </div>
  );
};
