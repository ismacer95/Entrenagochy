import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Check,
  Copy,
  ExternalLink,
  Sparkles,
  X,
} from 'lucide-react';
import { getEvolutionStage } from '../game/constants';
import {
  buildCloudflareMigrationUrl,
  buildMigrationToken,
} from '../game/migration';
import { SavedGameBundle } from '../game/persistence';

interface MigrationModalProps {
  username: string;
  bundle: SavedGameBundle;
  onClose: () => void;
}

export const MigrationModal: React.FC<MigrationModalProps> = ({
  username,
  bundle,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const token = useMemo(
    () => buildMigrationToken(username, bundle),
    [username, bundle]
  );
  const migrationUrl = useMemo(
    () => buildCloudflareMigrationUrl(username, bundle),
    [username, bundle]
  );

  const stage = getEvolutionStage(bundle.pet.level);
  const hasProgress =
    bundle.pet.level > 1 ||
    bundle.pet.totalXp > 0 ||
    bundle.pet.money !== 15 ||
    bundle.pet.ownedItems.length > 3 ||
    bundle.pet.playsCompleted > 0 ||
    bundle.pet.questionsRight > 0;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback selection handled via textarea if needed
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/60 p-3 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="migration-export-title"
      onClick={onClose}
    >
      <div
        className="tactile-panel flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#1F242D]/10 bg-[#F8F4EC] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#1F242D] bg-[#1E9E63] text-white shadow-[0_2px_0_#1F242D]">
              <ArrowRightLeft className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="migration-export-title"
                className="font-display text-lg font-bold text-[#1F242D]"
              >
                Pasar partida a Cloudflare
              </h2>
              <p className="text-[11px] text-[#5B6474]">
                Llévate tu nivel, dinero, compras y mazo sin perder nada
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#1F242D]/15 bg-white text-[#1F242D] hover:bg-[#EFE7DA]"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5">
          <div className="rounded-2xl border border-[#1F242D]/15 bg-[#EEF5FC] p-3.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#1F242D]">
                {username ? `Jugadora: ${username}` : 'Partida sin nombre'}
              </span>
              <span className="font-mono-num rounded-md bg-[#1F242D] px-2 py-0.5 text-[11px] font-bold text-[#FACC15]">
                Nivel {bundle.pet.level}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-[#334155]">
              <span>{stage.name}</span>
              <span className="font-mono-num">{bundle.pet.money} €</span>
              <span className="font-mono-num">
                {bundle.pet.ownedItems.length} desbloqueados
              </span>
            </div>
            {!hasProgress && (
              <p className="mt-2 text-[11px] text-[#92400E]">
                Esta partida está en el inicio (Nivel 1). Si tenías otra más avanzada en otro navegador, ábrelo desde allí.
              </p>
            )}
          </div>

          <a
            href={migrationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="tactile-btn flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-[#1F242D] bg-[#1E9E63] px-4 py-2.5 text-center font-display text-sm font-bold text-white shadow-[0_3px_0_#1F242D] hover:bg-[#178854]"
          >
            <ExternalLink className="h-4 w-4 shrink-0" />
            Abrir Cloudflare con mi partida
          </a>

          <div className="rounded-2xl border border-[#1F242D]/12 bg-[#F8F4EC] p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#1F242D]">
              <Sparkles className="h-3.5 w-3.5 text-[#573E8C]" />
              ¿Ya tienes la app de Cloudflare instalada?
            </div>
            <p className="mt-1 text-[11px] leading-snug text-[#5B6474]">
              Copia este código, abre la nueva web/app de Cloudflare y pulsa{' '}
              <strong className="text-[#1F242D]">
                Menú → Importar partida de Netlify
              </strong>
              .
            </p>

            <textarea
              readOnly
              value={token}
              rows={3}
              onFocus={(e) => e.currentTarget.select()}
              className="mt-2.5 w-full resize-none rounded-xl border border-[#1F242D]/15 bg-white p-2.5 font-mono text-[11px] text-[#334155] outline-none"
              aria-label="Código de migración de partida"
            />

            <button
              type="button"
              onClick={handleCopyCode}
              className="tactile-btn mt-2.5 inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#1F242D] bg-white px-3.5 py-2 text-xs font-bold text-[#1F242D] shadow-[0_2px_0_#1F242D] hover:bg-[#EFE7DA]"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-[#1E9E63]" />
                  ¡Código copiado!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-[#573E8C]" />
                  Copiar código de migración
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
