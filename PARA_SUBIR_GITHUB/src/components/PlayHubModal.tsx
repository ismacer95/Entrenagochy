import React, { useEffect } from 'react';
import {
  ArrowRight,
  CircleDot,
  Coins,
  Gamepad2,
  Shield,
  Smile,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { SpriteSet } from '../game/types';

export type PlayHubModeId =
  | 'play_builder'
  | 'quiz'
  | 'futsal_match'
  | 'head_juggle';

interface PlayHubModeDef {
  id: PlayHubModeId;
  title: string;
  description: string;
  rewardBadge: string;
  accentBg: string;
  accentBorder: string;
  iconBg: string;
}

interface PlayHubModalProps {
  fun: number;
  hunger: number;
  money: number;
  quizStreak: number;
  bestHeaders: number;
  playsCompleted: number;
  mood: keyof SpriteSet['dataUrls'];
  sprites: SpriteSet | null;
  onSelectMode: (mode: PlayHubModeId) => void;
  onClose: () => void;
}

const GAME_MODES: PlayHubModeDef[] = [
  {
    id: 'play_builder',
    title: 'Pizarra táctica',
    description:
      'Construye las jugadas 40×20 del equipo paso a paso (10€ sin fallos, 8€ con 1, 6€ con 2).',
    rewardBadge: '+Diversión · Hasta +10€',
    accentBg: 'bg-[#EEF5FC] hover:bg-[#E1EEFB]',
    accentBorder: 'border-[#2B6CB0]/30 hover:border-[#2B6CB0]',
    iconBg: 'bg-[#2B6CB0] text-white',
  },
  {
    id: 'quiz',
    title: 'Quiz táctico',
    description:
      'Responde preguntas sobre sistemas, jugadas del equipo y lectura del 40×20.',
    rewardBadge: '+€ Dinero · +XP',
    accentBg: 'bg-[#ECFDF5] hover:bg-[#DCFCE7]',
    accentBorder: 'border-[#1E9E63]/35 hover:border-[#1E9E63]',
    iconBg: 'bg-[#1E9E63] text-white',
  },
  {
    id: 'futsal_match',
    title: 'Partido Futsal 40×20',
    description:
      'Juega 5v5 gratis contra la IA o reta online apostando 20€ (doblas si ganas).',
    rewardBadge: 'IA Gratis · Online 20€',
    accentBg: 'bg-[#FFF3EE] hover:bg-[#FFE6DC]',
    accentBorder: 'border-[#E85D3F]/35 hover:border-[#E85D3F]',
    iconBg: 'bg-[#E85D3F] text-white',
  },
  {
    id: 'head_juggle',
    title: 'Toques de cabeza',
    description:
      'Toda la pista para dar toques sin que caiga el balón mientras esquivas zapatillas y conos.',
    rewardBadge: '+€ Dinero · Récord',
    accentBg: 'bg-[#FFFBEB] hover:bg-[#FEF3C7]',
    accentBorder: 'border-[#D97706]/35 hover:border-[#D97706]',
    iconBg: 'bg-[#D97706] text-white',
  },
];

function renderModeIcon(modeId: PlayHubModeId) {
  switch (modeId) {
    case 'play_builder':
      return <Gamepad2 className="h-5 w-5" />;
    case 'quiz':
      return <Sparkles className="h-5 w-5" />;
    case 'futsal_match':
      return <Shield className="h-5 w-5" />;
    case 'head_juggle':
      return <CircleDot className="h-5 w-5" />;
  }
}

export const PlayHubModal: React.FC<PlayHubModalProps> = ({
  fun,
  hunger,
  money,
  quizStreak,
  bestHeaders,
  playsCompleted,
  mood,
  sprites,
  onSelectMode,
  onClose,
}) => {
  const roundedFun = Math.round(fun);
  const lowEnergyForJuggle = hunger < 15;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const getModeMetaText = (id: PlayHubModeId): string | null => {
    if (id === 'play_builder' && playsCompleted > 0) {
      return `${playsCompleted} jugadas completadas`;
    }
    if (id === 'quiz' && quizStreak > 0) {
      return `Racha actual: ${quizStreak}`;
    }
    if (id === 'futsal_match' && money < 20) {
      return 'Modo IA gratis · Online requiere 20€ (Quiz o Pizarra)';
    }
    if (id === 'head_juggle') {
      if (lowEnergyForJuggle) return 'Necesitas ≥15% de energía para saltar';
      if (bestHeaders > 0) return `Récord: ${bestHeaders} toques`;
    }
    return null;
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1F242D]/55 p-3 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="play-hub-title"
      onClick={onClose}
    >
      <div
        className="tactile-panel flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#1F242D]/10 bg-[#1B4332] px-4 py-3.5 text-white sm:px-5 sm:py-4">
          <div className="flex items-center gap-3">
            {sprites?.dataUrls[mood] ? (
              <img
                src={sprites.dataUrls[mood]}
                alt="Entrenagochy"
                className="h-11 w-11 rounded-xl border-2 border-white/25 bg-[#F6EFE2] object-contain"
              />
            ) : (
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-white/25 bg-[#2B6CB0]">
                <Gamepad2 className="h-5 w-5 text-white" />
              </div>
            )}
            <div>
              <h2
                id="play-hub-title"
                className="font-display text-lg font-bold leading-tight sm:text-xl"
              >
                Jugar
              </h2>
              <p className="text-[11px] text-white/80">
                Elige modo de entrenamiento o minijuego
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white/20"
            aria-label="Cerrar selector de juegos"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Status Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F242D]/10 bg-[#F8F4EC] px-4 py-2.5 text-xs sm:px-5">
          <div className="flex items-center gap-1.5 font-bold text-[#1F242D]">
            <Smile className="h-4 w-4 text-[#7C3AED]" />
            <span>Diversión:</span>
            <span className="font-mono-num text-[#7C3AED]">{roundedFun}%</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono-num flex items-center gap-1 font-bold text-[#15803D]">
              <Coins className="h-3.5 w-3.5 text-[#D98A16]" />
              {money}€
            </span>
            {bestHeaders > 0 && (
              <span className="font-mono-num flex items-center gap-1 font-semibold text-[#92400E]">
                <Trophy className="h-3.5 w-3.5 text-[#D97706]" />
                {bestHeaders}
              </span>
            )}
          </div>
        </div>

        {/* Mode Cards */}
        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-4 sm:p-5">
          {GAME_MODES.map((mode) => {
            const disabled =
              mode.id === 'head_juggle' && lowEnergyForJuggle;
            const metaText = getModeMetaText(mode.id);
            return (
              <button
                key={mode.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelectMode(mode.id)}
                className={`tactile-btn group flex w-full items-center gap-3 rounded-2xl border-2 p-3.5 text-left transition-all ${
                  disabled
                    ? 'cursor-not-allowed border-[#1F242D]/10 bg-[#F4F0E8] opacity-60'
                    : `${mode.accentBg} ${mode.accentBorder} shadow-[0_2px_0_rgba(31,36,45,0.12)]`
                }`}
              >
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#1F242D] shadow-[0_2px_0_#1F242D] ${mode.iconBg}`}
                >
                  {renderModeIcon(mode.id)}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-display text-sm font-bold text-[#1F242D] sm:text-base">
                      {mode.title}
                    </span>
                    <span className="rounded-md bg-white/90 px-2 py-0.5 text-[10px] font-extrabold text-[#1F242D] ring-1 ring-[#1F242D]/10">
                      {mode.rewardBadge}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-snug text-[#475060]">
                    {mode.description}
                  </p>
                  {metaText && (
                    <p
                      className={`mt-1 text-[11px] font-semibold ${
                        disabled ? 'text-[#DC2626]' : 'text-[#2B6CB0]'
                      }`}
                    >
                      {metaText}
                    </p>
                  )}
                </div>

                <ArrowRight className="h-4 w-4 shrink-0 text-[#475060] transition-transform group-hover:translate-x-0.5 group-hover:text-[#1F242D]" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
