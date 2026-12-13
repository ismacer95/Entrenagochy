import React from 'react';
import { ArrowRightLeft, Play, RotateCcw } from 'lucide-react';
import { getEvolutionStage } from '../game/constants';
import { PetState } from '../game/types';

interface TitleOverlayProps {
  hasSavedProgress: boolean;
  savedPet: PetState;
  onStart: () => void;
  onNewGame: () => void;
  onOpenMigration?: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  hasSavedProgress,
  savedPet,
  onStart,
  onNewGame,
  onOpenMigration,
}) => {
  const savedStage = getEvolutionStage(savedPet.level);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-between px-4 pt-[max(1.75rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:py-9">
      {/* Top Futsal Emblem Lockup */}
      <div className="flex flex-col items-center text-center">
        <svg
          viewBox="0 0 560 116"
          className="h-20 w-auto max-w-[92vw] sm:h-24 drop-shadow-[0_4px_0_rgba(31,36,45,0.16)]"
          role="img"
          aria-label="Entrenagochy Fútbol Sala"
        >
          <rect
            x="14"
            y="14"
            width="532"
            height="86"
            rx="20"
            fill="#FFFDF9"
            stroke="#1F242D"
            strokeWidth="4"
          />
          <rect
            x="22"
            y="22"
            width="516"
            height="70"
            rx="14"
            fill="none"
            stroke="#1E6FA8"
            strokeWidth="2.5"
            strokeDasharray="8 6"
            opacity="0.55"
          />
          {/* Left Futsal Ball Emblem */}
          <g transform="translate(56, 57)">
            <circle cx="0" cy="0" r="18" fill="#FFFFFF" stroke="#1F242D" strokeWidth="3" />
            <polygon points="0,-7 7,-2 4,6 -4,6 -7,-2" fill="#1F242D" />
            <circle cx="0" cy="-16" r="3.5" fill="#1F242D" />
            <circle cx="15" cy="-5" r="3.5" fill="#1F242D" />
            <circle cx="10" cy="13" r="3.5" fill="#1F242D" />
            <circle cx="-10" cy="13" r="3.5" fill="#1F242D" />
            <circle cx="-15" cy="-5" r="3.5" fill="#1F242D" />
          </g>
          {/* Right Coach Whistle Emblem */}
          <g transform="translate(504, 57)">
            <circle cx="-4" cy="3" r="11" fill="#E85D3F" stroke="#1F242D" strokeWidth="2.5" />
            <rect x="3" y="-6" width="15" height="8" rx="2" fill="#E85D3F" stroke="#1F242D" strokeWidth="2.5" />
            <circle cx="-4" cy="3" r="3.5" fill="#FFFDF9" />
          </g>
          {/* Wordmark */}
          <text
            x="280"
            y="69"
            textAnchor="middle"
            fontFamily="'Bricolage Grotesque', sans-serif"
            fontWeight="800"
            fontSize="44"
            letterSpacing="1.5"
            fill="#1F242D"
          >
            ENTRENAGOCHY
          </text>
        </svg>

        <p className="mt-2.5 max-w-lg text-balance rounded-xl bg-[#FFFDF9]/90 px-4 py-1.5 text-sm font-semibold text-[#1F242D] shadow-sm">
          Tu entrenador de fútbol sala: responde preguntas tácticas para ganar €, aliméntalo, hazlo evolucionar y hazle alguna putada antes del entreno.
        </p>
      </div>

      {/* Bottom Start Cluster */}
      <div className="pointer-events-auto flex flex-col items-center gap-3">
        {hasSavedProgress && (
          <div className="rounded-lg bg-[#103B5E]/85 px-3 py-1 text-xs font-medium text-white">
            Partida guardada ·{' '}
            <span className="font-mono-num font-bold text-[#FDE047]">
              Nivel {savedPet.level}
            </span>{' '}
            · {savedStage.name} ·{' '}
            <span className="font-mono-num font-bold">{savedPet.money} €</span>
          </div>
        )}

        <div className="flex flex-nowrap items-center justify-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onStart}
            className="tactile-btn inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-xl border-2 border-[#1F242D] bg-[#E85D3F] px-4 py-2 font-display text-sm font-bold text-white shadow-[0_3px_0_#1F242D] hover:bg-[#D94E30] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:min-h-[48px] sm:gap-2.5 sm:px-7 sm:py-3 sm:text-base sm:shadow-[0_4px_0_#1F242D]"
          >
            <Play className="h-4 w-4 fill-current" />
            {hasSavedProgress ? 'Volver a la pista' : 'Saltar a la pista'}
          </button>

          {hasSavedProgress && (
            <button
              type="button"
              onClick={onNewGame}
              className="tactile-btn inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl border-2 border-[#1F242D] bg-[#FFFDF9] px-3.5 py-2 text-xs font-semibold text-[#1F242D] shadow-[0_3px_0_#1F242D] hover:bg-[#F7F1E7] sm:min-h-[48px] sm:gap-2 sm:px-5 sm:py-3 sm:text-sm"
            >
              <RotateCcw className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              Empezar de cero
            </button>
          )}
        </div>

        {hasSavedProgress && onOpenMigration && (
          <button
            type="button"
            onClick={onOpenMigration}
            className="tactile-btn inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border-2 border-[#1F242D] bg-[#1E9E63] px-3.5 py-1.5 text-xs font-bold text-white shadow-[0_2px_0_#1F242D] hover:bg-[#178854]"
          >
            <ArrowRightLeft className="h-3.5 w-3.5" />
            Pasar mi partida a la nueva web (Cloudflare)
          </button>
        )}

        <p className="rounded-lg bg-[#103B5E]/80 px-3 py-1 text-center text-[11px] font-medium text-white/95 sm:text-xs">
          Pulsa Jugar para elegir minijuego
          <span className="hidden sm:inline"> · J Jugar · 1–5 Comida</span>
        </p>
      </div>
    </div>
  );
};
