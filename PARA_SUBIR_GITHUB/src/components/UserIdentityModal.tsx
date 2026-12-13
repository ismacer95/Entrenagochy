import React, { useState } from 'react';
import { ArrowRightLeft, Check, UserRound, X } from 'lucide-react';

interface UserIdentityModalProps {
  initialName: string;
  allowCancel: boolean;
  onSave: (name: string) => void;
  onCancel?: () => void;
  onOpenMigration?: () => void;
}

export const UserIdentityModal: React.FC<UserIdentityModalProps> = ({
  initialName,
  allowCancel,
  onSave,
  onCancel,
  onOpenMigration,
}) => {
  const [value, setValue] = useState(initialName);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (trimmed.length < 2) {
      setError('Escribe al menos 2 letras para identificarte.');
      return;
    }
    onSave(trimmed.slice(0, 28));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="identity-modal-title"
      onClick={allowCancel && onCancel ? onCancel : undefined}
    >
      <div
        className="tactile-panel w-full max-w-sm overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#1F242D]/10 bg-[#F8F4EC] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#1F242D] bg-[#573E8C] text-white shadow-[0_2px_0_#1F242D]">
              <UserRound className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="identity-modal-title"
                className="font-display text-lg font-bold text-[#1F242D]"
              >
                {allowCancel ? 'Cambiar nombre' : '¡Identifícate!'}
              </h2>
              <p className="text-xs text-[#5B6474]">
                Guarda tu progreso, dinero y voto MVP en la nube
              </p>
            </div>
          </div>

          {allowCancel && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#1F242D]/15 bg-white text-[#1F242D] hover:bg-[#EFE7DA]"
              aria-label="Cerrar"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div>
            <label
              htmlFor="entrenagochy-username-input"
              className="block text-xs font-bold text-[#1F242D]"
            >
              ¿Quién eres?
            </label>
            <input
              id="entrenagochy-username-input"
              type="text"
              autoFocus
              maxLength={28}
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Ej. Nuria, Sara C, Albiuss, Isma..."
              className="mt-1.5 w-full rounded-xl border-2 border-[#1F242D]/20 bg-white px-3.5 py-2.5 text-sm font-semibold text-[#1F242D] outline-none transition-colors placeholder:font-normal placeholder:text-[#94A3B8] focus:border-[#573E8C]"
            />
            {error && (
              <p className="mt-1.5 text-xs font-semibold text-[#DC2626]">
                {error}
              </p>
            )}
            <p className="mt-1.5 text-[11px] leading-snug text-[#5B6474]">
              Usa siempre el mismo nombre: tu nivel, dinero, compras y voto MVP se guardan en la nube para no perderlos aunque actualicemos el juego o cambies de móvil.
            </p>
          </div>

          <button
            type="submit"
            className="tactile-btn flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-2 border-[#1F242D] bg-[#E85D3F] px-4 py-2.5 font-display text-sm font-bold text-white shadow-[0_3px_0_#1F242D] hover:bg-[#D94E30]"
          >
            <Check className="h-4 w-4" />
            {allowCancel ? 'Guardar nombre' : 'Entrar a la pista'}
          </button>

          {!allowCancel && onOpenMigration && (
            <button
              type="button"
              onClick={onOpenMigration}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#1F242D]/15 bg-[#F5F0FF] px-3 py-2 text-xs font-bold text-[#573E8C] hover:bg-[#EAE0FF]"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              ¿Ya jugabas en Netlify? Importar mi partida
            </button>
          )}
        </form>
      </div>
    </div>
  );
};
