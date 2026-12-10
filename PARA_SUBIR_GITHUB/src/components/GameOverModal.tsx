import React from 'react';
import { RotateCcw } from 'lucide-react';
import { getEvolutionStage } from '../game/constants';
import { PetState } from '../game/types';

interface GameOverModalProps {
  pet: PetState;
  deadPortraitUrl?: string;
  onRestart: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  pet,
  deadPortraitUrl,
  onRestart,
}) => {
  const stage = getEvolutionStage(pet.level);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1F242D]/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
    >
      <div className="tactile-panel w-full max-w-md rounded-2xl p-6 text-center">
        <div className="mx-auto flex h-28 w-28 items-center justify-center rounded-2xl border border-[#1F242D]/10 bg-[#F4F3F1]">
          {deadPortraitUrl ? (
            <img
              src={deadPortraitUrl}
              alt="Entrenagochy sin energía"
              referrerPolicy="no-referrer"
              className="h-24 w-24 object-contain"
            />
          ) : (
            <span className="font-display text-3xl font-bold text-[#52525B]">
              X_X
            </span>
          )}
        </div>

        <h2
          id="gameover-title"
          className="mt-4 font-display text-2xl font-bold text-[#1F242D]"
        >
          El míster se quedó sin energía
        </h2>
        <p className="mt-1.5 text-sm text-[#5B6474]">
          La energía llegó al 0%. Responde preguntas tácticas para ganar €, dale de comer y construye jugadas en «Jugar» para mantener su diversión alta.
        </p>

        <div className="mt-5 grid grid-cols-3 gap-3 border-y border-[#1F242D]/10 py-3.5">
          <div>
            <div className="font-mono-num text-lg font-bold text-[#1F242D]">
              Niv. {pet.level}
            </div>
            <div className="truncate text-[11px] text-[#5B6474]">
              {stage.name}
            </div>
          </div>
          <div>
            <div className="font-mono-num text-lg font-bold text-[#15803D]">
              {pet.questionsRight}
            </div>
            <div className="text-[11px] text-[#5B6474]">Preguntas OK</div>
          </div>
          <div>
            <div className="font-mono-num text-lg font-bold text-[#DC2626]">
              {pet.pranksPulled}
            </div>
            <div className="text-[11px] text-[#5B6474]">Putadas</div>
          </div>
        </div>

        <button
          type="button"
          onClick={onRestart}
          className="tactile-btn mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border-2 border-[#1F242D] bg-[#E85D3F] px-6 py-3 font-display text-base font-bold text-white shadow-[0_4px_0_#1F242D] hover:bg-[#D94E30]"
        >
          <RotateCcw className="h-4 w-4" />
          Revivir al míster
        </button>
      </div>
    </div>
  );
};
