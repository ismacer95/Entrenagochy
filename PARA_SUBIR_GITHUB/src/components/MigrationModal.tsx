import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Check,
  Copy,
  Download,
  Sparkles,
  X,
} from 'lucide-react';
import { getEvolutionStage } from '../game/constants';
import {
  buildBackupMigrationToken,
  MigrationPayloadV1,
  parseMigrationToken,
} from '../game/migration';
import { hasMeaningfulProgress, SavedGameBundle } from '../game/persistence';

interface MigrationModalProps {
  username: string;
  currentBundle: SavedGameBundle;
  initialPendingImport?: MigrationPayloadV1 | null;
  initialError?: string | null;
  onImportConfirm: (payload: MigrationPayloadV1) => void;
  onClose: () => void;
}

export const MigrationModal: React.FC<MigrationModalProps> = ({
  username,
  currentBundle,
  initialPendingImport = null,
  initialError = null,
  onImportConfirm,
  onClose,
}) => {
  const [rawCode, setRawCode] = useState('');
  const [error, setError] = useState<string | null>(initialError);
  const [pendingConfirm, setPendingConfirm] =
    useState<MigrationPayloadV1 | null>(initialPendingImport);
  const [copiedBackup, setCopiedBackup] = useState(false);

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

  const currentHasProgress = useMemo(
    () => hasMeaningfulProgress(currentBundle.pet),
    [currentBundle.pet]
  );

  const livePreview = useMemo(() => {
    if (!rawCode.trim()) return null;
    const res = parseMigrationToken(rawCode);
    return res.ok ? res.data : null;
  }, [rawCode]);

  const backupToken = useMemo(
    () =>
      currentHasProgress
        ? buildBackupMigrationToken(username, currentBundle)
        : '',
    [currentHasProgress, username, currentBundle]
  );

  const handleParseAndImport = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = parseMigrationToken(rawCode);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    if (currentHasProgress) {
      setPendingConfirm(res.data);
      return;
    }
    onImportConfirm(res.data);
  };

  const handleCopyBackup = async () => {
    if (!backupToken) return;
    try {
      await navigator.clipboard.writeText(backupToken);
      setCopiedBackup(true);
      window.setTimeout(() => setCopiedBackup(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const currentStage = getEvolutionStage(currentBundle.pet.level);
  const incomingStage = pendingConfirm
    ? getEvolutionStage(pendingConfirm.save.pet.level)
    : livePreview
      ? getEvolutionStage(livePreview.save.pet.level)
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/60 p-3 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="migration-import-title"
      onClick={onClose}
    >
      <div
        className="tactile-panel flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#1F242D]/10 bg-[#F8F4EC] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#1F242D] bg-[#573E8C] text-white shadow-[0_2px_0_#1F242D]">
              <ArrowRightLeft className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="migration-import-title"
                className="font-display text-lg font-bold text-[#1F242D]"
              >
                Importar partida de Netlify
              </h2>
              <p className="text-[11px] text-[#5B6474]">
                Recupera tu nivel, dinero, tienda y mazo en Cloudflare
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
          {pendingConfirm ? (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 rounded-xl border border-[#F59E0B] bg-[#FFFBEB] p-3 text-xs text-[#78350F]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
                <span>
                  Ya tienes una partida iniciada aquí en Cloudflare. Elige si
                  quieres reemplazarla por la que traes de Netlify.
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="rounded-xl border border-[#1F242D]/15 bg-[#F8F4EC] p-3 text-xs">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-[#5B6474]">
                    Actual en Cloudflare
                  </div>
                  <div className="mt-1 font-bold text-[#1F242D]">
                    {username || 'Sin nombre'}
                  </div>
                  <div className="mt-0.5 font-semibold text-[#334155]">
                    Nivel {currentBundle.pet.level} · {currentStage.name}
                  </div>
                  <div className="font-mono-num text-[#573E8C]">
                    {currentBundle.pet.money} € ·{' '}
                    {currentBundle.pet.ownedItems.length} ítems
                  </div>
                </div>

                <div className="rounded-xl border-2 border-[#1E9E63] bg-[#E9F7F0] p-3 text-xs">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-[#14532D]">
                    Entrante de Netlify
                  </div>
                  <div className="mt-1 font-bold text-[#1F242D]">
                    {pendingConfirm.username || username || 'Sin nombre'}
                  </div>
                  <div className="mt-0.5 font-semibold text-[#14532D]">
                    Nivel {pendingConfirm.save.pet.level} ·{' '}
                    {incomingStage?.name}
                  </div>
                  <div className="font-mono-num font-bold text-[#14532D]">
                    {pendingConfirm.save.pet.money} € ·{' '}
                    {pendingConfirm.save.pet.ownedItems.length} ítems
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => onImportConfirm(pendingConfirm)}
                  className="tactile-btn flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-2 border-[#1F242D] bg-[#1E9E63] px-4 py-2 font-display text-sm font-bold text-white shadow-[0_3px_0_#1F242D] hover:bg-[#178854]"
                >
                  <Check className="h-4 w-4" />
                  Sí, cargar la partida de Netlify
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="tactile-btn flex min-h-[40px] w-full items-center justify-center rounded-xl border border-[#1F242D]/20 bg-white px-4 py-2 text-xs font-semibold text-[#475060] hover:bg-[#F8F4EC]"
                >
                  Conservar mi partida actual
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleParseAndImport} className="space-y-4">
              <div className="rounded-xl border border-[#1F242D]/12 bg-[#EEF5FC] p-3 text-xs text-[#334155]">
                En la web anterior de Netlify, entra en{' '}
                <strong className="text-[#1F242D]">
                  Menú → Pasar partida a Cloudflare
                </strong>{' '}
                y pulsa <em>Abrir Cloudflare con mi partida</em> o pega aquí el
                código <code className="font-mono font-bold">EG1:...</code>.
              </div>

              <div>
                <label
                  htmlFor="migration-code-input"
                  className="block text-xs font-bold text-[#1F242D]"
                >
                  Código o enlace de migración
                </label>
                <textarea
                  id="migration-code-input"
                  rows={4}
                  value={rawCode}
                  onChange={(e) => {
                    setRawCode(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Pega aquí el código EG1:... o el enlace completo"
                  className="mt-1.5 w-full resize-none rounded-xl border-2 border-[#1F242D]/20 bg-white p-3 font-mono text-xs text-[#1F242D] outline-none transition-colors placeholder:font-sans placeholder:text-[#94A3B8] focus:border-[#573E8C]"
                />

                {error && (
                  <p className="mt-1.5 text-xs font-semibold text-[#DC2626]">
                    {error}
                  </p>
                )}

                {livePreview && incomingStage && (
                  <div className="mt-2 flex items-center justify-between rounded-xl border border-[#1E9E63]/40 bg-[#E9F7F0] px-3 py-2 text-xs text-[#14532D]">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <Sparkles className="h-3.5 w-3.5 text-[#1E9E63]" />
                      {livePreview.username || 'Partida lista'} · Nivel{' '}
                      {livePreview.save.pet.level} ({incomingStage.name})
                    </span>
                    <span className="font-mono-num font-bold">
                      {livePreview.save.pet.money} €
                    </span>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={!rawCode.trim()}
                className="tactile-btn flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border-2 border-[#1F242D] bg-[#573E8C] px-4 py-2.5 font-display text-sm font-bold text-white shadow-[0_3px_0_#1F242D] hover:bg-[#493279] disabled:cursor-not-allowed disabled:opacity-55"
              >
                <Download className="h-4 w-4" />
                Cargar partida ahora
              </button>

              {currentHasProgress && (
                <div className="border-t border-[#1F242D]/10 pt-3">
                  <button
                    type="button"
                    onClick={handleCopyBackup}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#1F242D]/15 bg-[#F8F4EC] px-3 py-2 text-[11px] font-semibold text-[#475060] hover:bg-[#EFE7DA]"
                  >
                    {copiedBackup ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#1E9E63]" />
                        ¡Copia de seguridad de tu partida actual copiada!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-[#573E8C]" />
                        Copiar código de respaldo de mi partida actual
                      </>
                    )}
                  </button>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
