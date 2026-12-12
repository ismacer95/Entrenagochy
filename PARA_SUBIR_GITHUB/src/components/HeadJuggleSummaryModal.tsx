import React, { useEffect } from 'react';
import {
  ArrowLeft,
  CircleDot,
  Coins,
  RotateCcw,
  Smile,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';

export interface HeadJuggleSummaryData {
  score: number;
  bestHeaders: number;
  isNewRecord: boolean;
  earnedMoney: number;
  xpEarned: number;
  fatigueCost: number;
  funGain: number;
  reason: 'drop' | 'hazard';
  hazardKind?: 'cone' | 'shoe';
}

interface HeadJuggleSummaryModalProps {
  summary: HeadJuggleSummaryData;
  currentHunger: number;
  onRestart: () => void;
  onBack: () => void;
}

export const HeadJuggleSummaryModal: React.FC<HeadJuggleSummaryModalProps> = ({
  summary,
  currentHunger,
  onRestart,
  onBack,
}) => {
  const canRestart = currentHunger >= 15;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack]);

  const title = summary.isNewRecord
    ? '¡Nuevo récord en toques!'
    : summary.reason === 'hazard'
      ? summary.hazardKind === 'shoe'
        ? '¡Zapatillazo en pista!'
        : '¡Choque con el cono!'
      : summary.score > 0
        ? '¡El balón tocó el suelo!'
        : '¡Se cayó a la primera!';

  const subtitle = summary.isNewRecord
    ? 'Superaste tu mejor marca personal de toques de cabeza.'
    : summary.reason === 'hazard'
      ? 'Esquiva las zapatillas y conos para seguir sumando.'
      : 'Mantén el balón en el aire todo lo que puedas.';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1F242D]/55 p-3 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="juggle-summary-title"
      onClick={onBack}
    >
      <div
        className="tactile-panel w-full max-w-sm overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`flex items-center gap-3 border-b border-[#1F242D]/10 px-5 py-4 text-white ${
            summary.isNewRecord ? 'bg-[#573E8C]' : 'bg-[#103B5E]'
          }`}
        >
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#1F242D] shadow-[0_2px_0_#1F242D] ${
              summary.isNewRecord
                ? 'bg-[#FACC15] text-[#1F242D]'
                : 'bg-[#E85D3F] text-white'
            }`}
          >
            {summary.isNewRecord ? (
              <Trophy className="h-5 w-5" />
            ) : (
              <CircleDot className="h-5 w-5" />
            )}
          </div>
          <div className="min-w-0">
            <h2
              id="juggle-summary-title"
              className="font-display truncate text-lg font-bold leading-tight"
            >
              {title}
            </h2>
            <p className="mt-0.5 text-xs text-white/80">{subtitle}</p>
          </div>
        </div>

        {/* Score & Rewards */}
        <div className="space-y-4 p-5">
          <div className="flex items-center justify-between rounded-2xl border-2 border-[#1F242D]/12 bg-[#F8F4EC] px-4 py-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wide text-[#5B6474]">
                Resultado
              </div>
              <div className="font-mono-num text-3xl font-extrabold leading-tight text-[#1F242D]">
                {summary.score}{' '}
                <span className="font-display text-sm font-bold text-[#5B6474]">
                  {summary.score === 1 ? 'toque' : 'toques'}
                </span>
              </div>
            </div>

            <div className="text-right">
              <div className="text-[11px] font-bold uppercase tracking-wide text-[#5B6474]">
                Tu récord
              </div>
              <div className="font-mono-num inline-flex items-center gap-1 text-xl font-extrabold text-[#573E8C]">
                <Trophy className="h-4 w-4 text-[#D97706]" />
                {summary.bestHeaders}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="flex items-center gap-2 rounded-xl border border-[#1F242D]/10 bg-[#ECFDF5] px-3 py-2 font-bold text-[#15803D]">
              <Coins className="h-4 w-4 shrink-0 text-[#D98A16]" />
              <span className="font-mono-num">+{summary.earnedMoney} €</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-[#1F242D]/10 bg-[#EFF6FF] px-3 py-2 font-bold text-[#1D4ED8]">
              <Sparkles className="h-4 w-4 shrink-0 text-[#2B6CB0]" />
              <span className="font-mono-num">+{summary.xpEarned} XP</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-[#1F242D]/10 bg-[#F5F3FF] px-3 py-2 font-bold text-[#6D28D9]">
              <Smile className="h-4 w-4 shrink-0 text-[#7C3AED]" />
              <span className="font-mono-num">+{summary.funGain}% Div.</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-[#1F242D]/10 bg-[#FEF2F2] px-3 py-2 font-bold text-[#B91C1C]">
              <Zap className="h-4 w-4 shrink-0 text-[#E85D3F]" />
              <span className="font-mono-num">-{summary.fatigueCost}% Energ.</span>
            </div>
          </div>

          {!canRestart && (
            <p className="rounded-xl border border-[#DC2626]/20 bg-[#FEF2F2] px-3 py-2 text-center text-[11px] font-semibold text-[#991B1B]">
              Energía baja ({Math.round(currentHunger)}%). Dale de comer antes de
              volver a hacer toques.
            </p>
          )}

          {/* Actions: Volver & Reiniciar */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onBack}
              className="tactile-btn inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border-2 border-[#1F242D]/20 bg-[#F8F4EC] px-4 py-2.5 font-display text-sm font-bold text-[#1F242D] hover:bg-[#EFE7DA]"
            >
              <ArrowLeft className="h-4 w-4" />
              Volver
            </button>
            <button
              type="button"
              disabled={!canRestart}
              onClick={onRestart}
              className="tactile-btn inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border-2 border-[#1F242D] bg-[#E85D3F] px-4 py-2.5 font-display text-sm font-bold text-white shadow-[0_3px_0_#1F242D] hover:bg-[#D94E30] disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" />
              Reiniciar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
