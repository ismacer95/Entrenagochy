import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Coins,
  Crown,
  Glasses,
  Palette,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import {
  drawCoachFrontCosmetics,
  drawHeadBackCosmetic,
  drawStyledFutsalBall,
} from '../game/coachCosmetics';
import { getCharacterById, SHOP_ITEMS } from '../game/constants';
import { loadCharacterSprites } from '../game/spriteExtractor';
import {
  BallSkinId,
  CharacterId,
  FaceAccessoryId,
  HeadAccessoryId,
  MoodState,
  ShopCategory,
  ShopItem,
  SpriteSet,
} from '../game/types';

interface ShopModalProps {
  money: number;
  mood: MoodState;
  sprites: SpriteSet | null;
  ownedItems: string[];
  equippedCharacter: CharacterId;
  equippedHead: HeadAccessoryId;
  equippedFace: FaceAccessoryId;
  equippedBall: BallSkinId;
  onBuyOrEquip: (item: ShopItem) => void;
  onOpenQuiz: () => void;
  onClose: () => void;
}

const CATEGORIES: Array<{
  id: ShopCategory;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'character', label: 'Personajes', icon: Users },
  { id: 'head', label: 'Cabeza', icon: Crown },
  { id: 'face', label: 'Cara', icon: Glasses },
  { id: 'ball', label: 'Balón', icon: Palette },
];

const MiniBallCanvas: React.FC<{ skinId: BallSkinId }> = ({ skinId }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 36;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    drawStyledFutsalBall(ctx, size / 2, size / 2, 14, skinId);
  }, [skinId]);

  return (
    <canvas
      ref={ref}
      className="h-9 w-9 shrink-0"
      aria-hidden="true"
    />
  );
};

const MiniCharacterAvatar: React.FC<{
  characterId: CharacterId;
  swatchPrimary: string;
  swatchSecondary: string;
}> = ({ characterId, swatchPrimary, swatchSecondary }) => {
  const [thumb, setThumb] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    loadCharacterSprites(characterId).then((set) => {
      if (mounted) {
        setThumb(set.dataUrls.contento);
      }
    });
    return () => {
      mounted = false;
    };
  }, [characterId]);

  return (
    <div
      className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-[#1F242D]/20 bg-[#FAF5EC]"
      style={
        !thumb
          ? {
              background: `linear-gradient(135deg, ${swatchPrimary} 55%, ${swatchSecondary} 100%)`,
            }
          : undefined
      }
      aria-hidden="true"
    >
      {thumb && (
        <img
          src={thumb}
          alt=""
          className="h-10 w-10 object-contain"
        />
      )}
    </div>
  );
};

export const ShopModal: React.FC<ShopModalProps> = ({
  money,
  mood,
  sprites,
  ownedItems,
  equippedCharacter,
  equippedHead,
  equippedFace,
  equippedBall,
  onBuyOrEquip,
  onOpenQuiz,
  onClose,
}) => {
  const [category, setCategory] = useState<ShopCategory>('character');
  const [previewCharacter, setPreviewCharacter] =
    useState<CharacterId>(equippedCharacter);
  const [previewSprites, setPreviewSprites] = useState<SpriteSet | null>(sprites);
  const [previewHead, setPreviewHead] = useState<HeadAccessoryId>(equippedHead);
  const [previewFace, setPreviewFace] = useState<FaceAccessoryId>(equippedFace);
  const [previewBall, setPreviewBall] = useState<BallSkinId>(equippedBall);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setPreviewCharacter(equippedCharacter);
  }, [equippedCharacter]);
  useEffect(() => {
    setPreviewHead(equippedHead);
  }, [equippedHead]);
  useEffect(() => {
    setPreviewFace(equippedFace);
  }, [equippedFace]);
  useEffect(() => {
    setPreviewBall(equippedBall);
  }, [equippedBall]);

  useEffect(() => {
    let mounted = true;
    loadCharacterSprites(previewCharacter).then((set) => {
      if (mounted) {
        setPreviewSprites(set);
      }
    });
    return () => {
      mounted = false;
    };
  }, [previewCharacter]);

  const itemsInCategory = useMemo(
    () => SHOP_ITEMS.filter((item) => item.category === category),
    [category]
  );

  // Animate live preview of currently previewed character + accessories + ball
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();
    const charMeta = getCharacterById(previewCharacter);

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 220;
      const h = canvas.clientHeight || 160;
      if (
        canvas.width !== Math.round(w * dpr) ||
        canvas.height !== Math.round(h * dpr)
      ) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Mini futsal court backdrop
      ctx.fillStyle = '#E8E3D8';
      ctx.fillRect(0, 0, w, h * 0.52);
      ctx.fillStyle = '#1E6FA8';
      ctx.fillRect(0, h * 0.52, w, h * 0.48);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(0, h * 0.52, w, 2);

      // Center court arc
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.52, 34, 0, Math.PI);
      ctx.stroke();

      // Character shadow
      const cx = w * 0.44;
      const groundY = h * 0.87;
      ctx.fillStyle = 'rgba(12, 34, 56, 0.3)';
      ctx.beginPath();
      ctx.ellipse(cx, groundY, 40, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Character sprite with cosmetics
      const activeMood: MoodState = mood === 'muerto' ? 'contento' : mood;
      const activeSet = previewSprites ?? sprites;
      const sprite =
        activeSet?.canvases[activeMood] ?? activeSet?.canvases.contento;
      const drawH = Math.min(h * 0.66, 118);
      const bob = Math.sin(t * 3.1) * 3.5;

      if (sprite) {
        const aspect = sprite.width / sprite.height;
        const drawW = drawH * aspect;
        ctx.save();
        ctx.translate(cx, groundY - drawH * 0.48 + bob);
        ctx.rotate(Math.sin(t * 1.8) * 0.03);
        drawHeadBackCosmetic(ctx, drawW, drawH, previewHead, t);
        ctx.drawImage(sprite, -drawW / 2, -drawH / 2, drawW, drawH);
        drawCoachFrontCosmetics(ctx, drawW, drawH, previewHead, previewFace, t);
        ctx.restore();
      }

      // Styled futsal ball beside the character
      const ballX = w * 0.78;
      const ballY = groundY - 14 + Math.sin(t * 3.6 + 1) * 2;
      ctx.fillStyle = 'rgba(12, 34, 56, 0.28)';
      ctx.beginPath();
      ctx.ellipse(ballX, groundY + 1, 17, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      drawStyledFutsalBall(ctx, ballX, ballY, 18, previewBall);

      // Character name pill at top-left of preview
      ctx.save();
      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      const label = charMeta.dorsal
        ? `#${charMeta.dorsal} ${charMeta.name}`
        : charMeta.name;
      const padX = 8;
      const textW = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(31, 36, 45, 0.82)';
      ctx.beginPath();
      ctx.roundRect(8, 8, textW + padX * 2, 20, 6);
      ctx.fill();
      ctx.fillStyle = charMeta.isCaptain ? '#FDE047' : '#FFFFFF';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 8 + padX, 18);
      ctx.restore();

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [
    previewSprites,
    sprites,
    mood,
    previewCharacter,
    previewHead,
    previewFace,
    previewBall,
  ]);

  const isItemEquipped = (item: ShopItem): boolean => {
    if (item.category === 'character') return equippedCharacter === item.id;
    if (item.category === 'head') return equippedHead === item.id;
    if (item.category === 'face') return equippedFace === item.id;
    return equippedBall === item.id;
  };

  const isItemPreviewed = (item: ShopItem): boolean => {
    if (item.category === 'character') return previewCharacter === item.id;
    if (item.category === 'head') return previewHead === item.id;
    if (item.category === 'face') return previewFace === item.id;
    return previewBall === item.id;
  };

  const handlePreview = (item: ShopItem) => {
    if (item.category === 'character')
      setPreviewCharacter(item.id as CharacterId);
    else if (item.category === 'head')
      setPreviewHead(item.id as HeadAccessoryId);
    else if (item.category === 'face')
      setPreviewFace(item.id as FaceAccessoryId);
    else setPreviewBall(item.id as BallSkinId);
  };

  const buyableItems = useMemo(
    () => SHOP_ITEMS.filter((i) => i.price > 0),
    []
  );
  const ownedCount = useMemo(
    () => buyableItems.filter((i) => ownedItems.includes(i.id)).length,
    [buyableItems, ownedItems]
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1F242D]/55 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shop-modal-title"
      onClick={onClose}
    >
      <div
        className="tactile-panel flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#1F242D]/10 bg-[#573E8C] px-4 py-3 text-white sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <ShoppingBag className="h-5 w-5 text-[#FDE047]" />
            </div>
            <div className="min-w-0">
              <h2
                id="shop-modal-title"
                className="font-display truncate text-base font-bold sm:text-xl"
              >
                Tienda del Equipo
              </h2>
              <div className="flex items-center gap-2 text-xs text-white/85">
                <span className="font-mono-num font-bold text-[#FDE047]">
                  Saldo: {money} €
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">
                  {ownedCount}/{buyableItems.length} desbloqueados
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white/20"
            aria-label="Cerrar tienda"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Live Preview Stage + Category Tabs */}
        <div className="border-b border-[#1F242D]/10 bg-[#FAF6EE] px-4 py-3 sm:px-5">
          <div className="flex flex-col items-center gap-3 sm:flex-row">
            <div className="relative h-[138px] w-full overflow-hidden rounded-2xl border-2 border-[#1F242D]/15 bg-[#E8E3D8] shadow-inner sm:h-[152px] sm:w-[235px] sm:shrink-0">
              <canvas
                ref={previewCanvasRef}
                className="block h-full w-full"
                aria-label="Vista previa personalizada de Entrenagochy"
              />
            </div>

            <div className="flex w-full flex-1 flex-col gap-2">
              <p className="text-xs leading-snug text-[#475060]">
                Elige gratis a <strong>Isma</strong> o <strong>Miguel</strong>,
                desbloquea a las jugadoras de la plantilla (50 €–500 €, capitanas en la cima)
                y combínalas con sombreros, gafas o balones.
              </p>

              {/* Category Tabs (4 columns) */}
              <div
                role="tablist"
                aria-label="Categorías de la tienda"
                className="grid grid-cols-4 gap-1.5"
              >
                {CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        soundEngine.playUiClick();
                        setCategory(cat.id);
                      }}
                      className={`tactile-btn flex min-h-[40px] flex-col items-center justify-center gap-0.5 rounded-xl border-2 px-1 py-1.5 text-[11px] font-bold transition-colors sm:flex-row sm:gap-1.5 sm:px-2 sm:text-xs ${
                        active
                          ? 'border-[#1F242D] bg-[#573E8C] text-white shadow-[0_2px_0_#1F242D]'
                          : 'border-[#1F242D]/15 bg-white text-[#1F242D] hover:bg-[#F3EEF9]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{cat.label}</span>
                    </button>
                  );
                })}
              </div>

              {money < 50 && (
                <button
                  type="button"
                  onClick={onOpenQuiz}
                  className="inline-flex items-center justify-center gap-1.5 self-start rounded-lg border border-[#14532D]/25 bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-bold text-[#14532D] hover:bg-[#DCFCE7]"
                >
                  <Coins className="h-3.5 w-3.5 text-[#15803D]" />
                  ¿Necesitas más €? Gana dinero en el Quiz táctico
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Item Grid */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {itemsInCategory.map((item) => {
              const owned = ownedItems.includes(item.id) || item.price === 0;
              const equipped = isItemEquipped(item);
              const previewed = isItemPreviewed(item);
              const canAfford = money >= item.price;

              return (
                <div
                  key={item.id}
                  onMouseEnter={() => handlePreview(item)}
                  onClick={() => handlePreview(item)}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl border-2 p-2.5 transition-colors sm:gap-3 sm:p-3 ${
                    equipped
                      ? 'border-[#1E9E63] bg-[#ECFDF5]'
                      : previewed
                        ? 'border-[#573E8C] bg-[#F6F2FC]'
                        : item.badge === 'CAPITANA'
                          ? 'border-[#D97706]/40 bg-[#FFFDF5] hover:border-[#D97706]'
                          : 'border-[#1F242D]/12 bg-[#FFFDF9] hover:border-[#1F242D]/30'
                  }`}
                >
                  {/* Visual Swatch */}
                  {item.category === 'character' ? (
                    <MiniCharacterAvatar
                      characterId={item.id as CharacterId}
                      swatchPrimary={item.swatchPrimary}
                      swatchSecondary={item.swatchSecondary}
                    />
                  ) : item.category === 'ball' ? (
                    <MiniBallCanvas skinId={item.id as BallSkinId} />
                  ) : (
                    <div
                      className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-[#1F242D]/20"
                      style={{
                        background: `linear-gradient(135deg, ${item.swatchPrimary} 55%, ${item.swatchSecondary} 100%)`,
                      }}
                      aria-hidden="true"
                    >
                      {item.id === 'head_calva' && (
                        <span className="h-3 w-3 rounded-full bg-white/90 blur-[1px]" />
                      )}
                      {item.id === 'head_none' || item.id === 'face_none' ? (
                        <span className="h-0.5 w-5 rotate-45 rounded bg-[#475060]" />
                      ) : null}
                    </div>
                  )}

                  {/* Details */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-bold text-[#1F242D]">
                        {item.name}
                      </span>
                      {item.badge === 'CAPITANA' && (
                        <span className="shrink-0 rounded-md border border-[#B45309]/40 bg-[#FEF08A] px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide text-[#92400E]">
                          ★ CAPITANA
                        </span>
                      )}
                      {item.badge === 'STAFF' && (
                        <span className="shrink-0 rounded-md border border-[#573E8C]/30 bg-[#EDE9FE] px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide text-[#573E8C]">
                          STAFF
                        </span>
                      )}
                    </div>
                    <div className="truncate text-[11px] text-[#5B6474]">
                      {item.shortDesc}
                    </div>
                  </div>

                  {/* Action Button */}
                  <button
                    type="button"
                    disabled={equipped}
                    onClick={(e) => {
                      e.stopPropagation();
                      handlePreview(item);
                      onBuyOrEquip(item);
                    }}
                    className={`tactile-btn inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border-2 px-2.5 py-1 text-xs font-bold transition-colors ${
                      equipped
                        ? 'cursor-default border-[#1E9E63] bg-[#1E9E63] text-white'
                        : owned
                          ? 'border-[#1F242D] bg-white text-[#1F242D] hover:bg-[#F5EFE6]'
                          : canAfford
                            ? 'border-[#1F242D] bg-[#E85D3F] text-white shadow-[0_2px_0_#1F242D] hover:bg-[#D94E30]'
                            : 'border-[#DC2626]/25 bg-[#FEF2F2] text-[#B91C1C]'
                    }`}
                  >
                    {equipped ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Puesto
                      </>
                    ) : owned ? (
                      'Jugar'
                    ) : (
                      <span className="font-mono-num">{item.price} €</span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
