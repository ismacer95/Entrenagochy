import React from 'react';
import { Award, Check, Lock, Sparkles, X } from 'lucide-react';
import {
  EVOLUTION_STAGES,
  getEvolutionStage,
  getNextEvolutionStage,
  getXpForNextLevel,
} from '../game/constants';
import { PetState } from '../game/types';

interface EvolutionModalProps {
  pet: PetState;
  portraitUrl?: string;
  onClose: () => void;
}

export const EvolutionModal: React.FC<EvolutionModalProps> = ({
  pet,
  portraitUrl,
  onClose,
}) => {
  const currentStage = getEvolutionStage(pet.level);
  const nextStage = getNextEvolutionStage(pet.level);
  const xpNeeded = getXpForNextLevel(pet.level);
  const xpPct = Math.min(100, Math.round((pet.xp / xpNeeded) * 100));
  const levelsToNext = Math.max(1, nextStage.minLevel - pet.level);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1F242D]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="evo-modal-title"
      onClick={onClose}
    >
      <div
        className="tactile-panel flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#1F242D]/10 px-6 py-4">
          <div>
            <h2
              id="evo-modal-title"
              className="font-display text-xl font-bold text-[#1F242D]"
            >
              Carrera de Entrenador · Evolución constante
            </h2>
            <p className="text-xs text-[#5B6474]">
              Acierta preguntas de futsal y mantén bien alimentado al míster para ascender sin límite.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#1F242D]/15 bg-[#F8F4EC] text-[#1F242D] hover:bg-[#EFE7DA]"
            aria-label="Cerrar evolución"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5">
          <div className="flex flex-col gap-4 rounded-xl border border-[#1F242D]/10 bg-[#F8F4EC] p-4 sm:flex-row sm:items-center">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border border-[#1F242D]/10 bg-[#FFFDF9]">
              {portraitUrl ? (
                <img
                  src={portraitUrl}
                  alt="Entrenagochy actual"
                  referrerPolicy="no-referrer"
                  className="h-16 w-16 object-contain"
                />
              ) : (
                <Award className="h-8 w-8 text-[#E85D3F]" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-[#1F242D]">
                  {currentStage.name}
                </h3>
                <span className="font-mono-num text-sm font-bold text-[#2B6CB0]">
                  Nivel {pet.level} · Categoría {currentStage.tier}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#5B6474]">
                {currentStage.accessoryDesc} · Pabellón: {currentStage.roomUnlock}
              </p>

              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between text-xs text-[#475060]">
                  <span>Progreso al nivel {pet.level + 1}</span>
                  <span className="font-mono-num font-semibold">
                    {Math.floor(pet.xp)} / {xpNeeded} XP ({xpPct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#1F242D]/10">
                  <div
                    className="h-full rounded-full bg-[#2B6CB0] transition-[width] duration-200"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
                <p className="mt-1.5 text-xs text-[#5B6474]">
                  Próximo ascenso:{' '}
                  <strong className="text-[#1F242D]">{nextStage.name}</strong> en{' '}
                  <span className="font-mono-num font-semibold text-[#1F242D]">
                    {levelsToNext}
                  </span>{' '}
                  {levelsToNext === 1 ? 'nivel' : 'niveles'} (Nivel {nextStage.minLevel}).
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-5 gap-2 border-y border-[#1F242D]/10 py-3.5 text-center">
            <div>
              <div className="font-mono-num text-base font-bold text-[#15803D]">
                {pet.questionsRight}
              </div>
              <div className="text-[11px] text-[#5B6474]">Aciertos</div>
            </div>
            <div>
              <div className="font-mono-num text-base font-bold text-[#EC4899]">
                {pet.playsCompleted}
              </div>
              <div className="text-[11px] text-[#5B6474]">Jugadas</div>
            </div>
            <div>
              <div className="font-mono-num text-base font-bold text-[#2B6CB0]">
                {pet.bestHeaders}
              </div>
              <div className="text-[11px] text-[#5B6474]">Toques</div>
            </div>
            <div>
              <div className="font-mono-num text-base font-bold text-[#DC2626]">
                {pet.pranksPulled}
              </div>
              <div className="text-[11px] text-[#5B6474]">Putadas</div>
            </div>
            <div>
              <div className="font-mono-num text-base font-bold text-[#1F242D]">
                {pet.mealsFed}
              </div>
              <div className="text-[11px] text-[#5B6474]">Comidas</div>
            </div>
          </div>

          <div className="mt-5">
            <h4 className="text-sm font-semibold text-[#1F242D]">
              Categorías de fútbol sala y mejoras del pabellón
            </h4>

            <div className="mt-3 divide-y divide-[#1F242D]/10">
              {EVOLUTION_STAGES.map((stage) => {
                const unlocked = pet.level >= stage.minLevel;
                const isCurrent = currentStage.tier === stage.tier;
                return (
                  <div
                    key={stage.tier}
                    className={`flex items-start justify-between gap-4 py-3 ${
                      unlocked ? 'opacity-100' : 'opacity-60'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-bold"
                        style={{
                          backgroundColor: unlocked ? stage.accentColor : '#F1EDE6',
                          borderColor: unlocked ? stage.accentColor : 'rgba(31,36,45,0.15)',
                          color: unlocked ? '#FFFFFF' : '#64748B',
                        }}
                      >
                        {unlocked ? (
                          <Check className="h-4 w-4" />
                        ) : (
                          <Lock className="h-3.5 w-3.5" />
                        )}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#1F242D]">
                          <span>{stage.name}</span>
                          {isCurrent && (
                            <span className="text-xs font-semibold text-[#E85D3F]">
                              · Categoría actual
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#5B6474]">
                          {stage.accessoryDesc} · Desbloquea: {stage.roomUnlock}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono-num shrink-0 text-xs font-semibold text-[#475060]">
                      Niv. {stage.minLevel}+
                    </span>
                  </div>
                );
              })}

              <div className="flex items-start justify-between gap-4 py-3">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#D98A16] text-white">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-[#1F242D]">
                      Ascensión 40×20 I, II, III… (Evolución infinita)
                    </div>
                    <p className="text-xs text-[#5B6474]">
                      A partir del nivel 20, cada 3 niveles añade una nueva estrella de campeón en órbita, cambia el aura y mejora la resistencia al hambre para siempre.
                    </p>
                  </div>
                </div>
                <span className="font-mono-num shrink-0 text-xs font-semibold text-[#B45309]">
                  Niv. 20+
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
