import React, { useCallback, useEffect, useRef } from 'react';
import { soundEngine } from '../game/audio';
import {
  drawCoachFrontCosmetics,
  drawHeadBackCosmetic,
  drawStyledFutsalBall,
} from '../game/coachCosmetics';
import {
  getEvolutionStage,
  MOOD_META,
  RANDOM_COACH_PHRASES,
} from '../game/constants';
import {
  BallSkinId,
  CanvasCommand,
  FaceAccessoryId,
  FoodItem,
  GamePhase,
  HeadAccessoryId,
  MoodState,
  PrankVisualType,
  SpriteSet,
} from '../game/types';

function getCoachSpriteSize(w: number, h: number, juggling = false): number {
  if (juggling) {
    return Math.min(184, Math.max(114, Math.min(w * 0.3, h * 0.21)));
  }
  return Math.min(264, Math.max(178, Math.min(w * 0.46, h * 0.33)));
}

export interface JuggleHudState {
  active: boolean;
  score: number;
  level: number;
}

interface GymCanvasProps {
  sprites: SpriteSet | null;
  mood: MoodState;
  hunger: number;
  anger: number;
  level: number;
  bestHeaders: number;
  equippedHead: HeadAccessoryId;
  equippedFace: FaceAccessoryId;
  equippedBall: BallSkinId;
  phase: GamePhase;
  command: CanvasCommand | null;
  suspended?: boolean;
  triggerJuggleSeq?: number;
  exitJuggleSeq?: number;
  onJuggleStateChange?: (state: JuggleHudState) => void;
  onHeadJuggleFinished: (
    headers: number,
    meta?: { reason: 'drop' | 'hazard' | 'exit'; hazardKind?: 'cone' | 'shoe' }
  ) => {
    earnedMoney: number;
    xpEarned: number;
    isNewRecord: boolean;
    fatigueCost: number;
    funGain: number;
  };
  onFoodConsumed?: (food: FoodItem) => void;
}

interface FlyingFood {
  food: FoodItem;
  startX: number;
  startY: number;
  x: number;
  y: number;
  t: number;
  duration: number;
  rot: number;
}

interface FlyingPrank {
  visual: PrankVisualType;
  startX: number;
  startY: number;
  x: number;
  y: number;
  t: number;
  duration: number;
  rot: number;
  shout: string;
  sublabel?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  shape: 'circle' | 'star' | 'heart' | 'steam';
}

interface FloatingLabel {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface JuggleHazard {
  kind: 'cone' | 'shoe';
  x: number;
  baseX: number;
  y: number;
  vy: number;
  rot: number;
  vRot: number;
  scale: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  hitR: number;
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number
) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
}

function drawHeart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
) {
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.35);
  ctx.bezierCurveTo(
    x - size,
    y - size * 0.35,
    x - size * 0.5,
    y - size * 1.05,
    x,
    y - size * 0.4
  );
  ctx.bezierCurveTo(
    x + size * 0.5,
    y - size * 1.05,
    x + size,
    y - size * 0.35,
    x,
    y + size * 0.35
  );
  ctx.closePath();
}

function drawMiniFutsalBall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#1F242D';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Classic futsal pentagon patches
  ctx.fillStyle = '#1F242D';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPrankObject(
  ctx: CanvasRenderingContext2D,
  visual: PrankVisualType,
  x: number,
  y: number,
  rot: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  if (visual === 'cone') {
    ctx.fillStyle = '#F97316';
    ctx.strokeStyle = '#9A3412';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(14, 14);
    ctx.lineTo(-14, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-7, -2, 14, 5);
    ctx.fillStyle = '#EA580C';
    ctx.fillRect(-17, 13, 34, 5);
  } else if (visual === 'ball') {
    ctx.scale(1.25, 0.78); // slightly squished/deflated comedic ball
    drawMiniFutsalBall(ctx, 0, 0, 14);
  } else if (visual === 'bib') {
    // Crumpled neon yellow training bib (peto)
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#A16207';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-12, -14);
    ctx.lineTo(-5, -14);
    ctx.quadraticCurveTo(0, -6, 5, -14);
    ctx.lineTo(12, -14);
    ctx.lineTo(15, 14);
    ctx.lineTo(-15, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (visual === 'whistle') {
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-4, 2, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(3, -7, 15, 8);
    ctx.strokeRect(3, -7, 15, 8);
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.arc(-4, 2, 4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Eraser / chalk cloud
    ctx.fillStyle = '#3B82F6';
    ctx.strokeStyle = '#1E3A8A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-15, -9, 30, 18, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(-13, 3, 26, 6);
  }

  ctx.restore();
}

function drawFallingShoe(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rot: number,
  scale = 1
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  // Gum rubber futsal sole
  ctx.fillStyle = '#D97706';
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-20, 5, 40, 8, 4);
  ctx.fill();
  ctx.stroke();

  // Shoe upper (club purple & coral)
  ctx.fillStyle = '#573E8C';
  ctx.strokeStyle = '#1F242D';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-18, 6);
  ctx.lineTo(-16, -12);
  ctx.lineTo(-4, -12);
  ctx.lineTo(3, -3);
  ctx.quadraticCurveTo(18, -2, 19, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Coral heel & toe bumper
  ctx.fillStyle = '#E85D3F';
  ctx.beginPath();
  ctx.roundRect(-17, -4, 7, 9, 2);
  ctx.fill();

  // White laces
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(5, -4);
  ctx.moveTo(4, -2);
  ctx.lineTo(9, 0);
  ctx.stroke();

  ctx.restore();
}

function drawCanvasFood(
  ctx: CanvasRenderingContext2D,
  food: FoodItem,
  x: number,
  y: number,
  rot: number,
  scale = 1
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  switch (food.id) {
    case 'manzana': {
      ctx.fillStyle = '#DC3B3B';
      ctx.strokeStyle = '#8E1C1C';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(-5, 2, 11, 0, Math.PI * 2);
      ctx.arc(5, 2, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3B9E52';
      ctx.beginPath();
      ctx.ellipse(6, -12, 7, 3.5, -0.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'aguacate': {
      ctx.fillStyle = '#D4A359';
      ctx.strokeStyle = '#875D25';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-14, -14, 28, 28, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7BB642';
      ctx.beginPath();
      ctx.roundRect(-10, -10, 20, 20, 5);
      ctx.fill();
      ctx.fillStyle = '#7D4F2A';
      ctx.beginPath();
      ctx.arc(0, 2, 5.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'cocacola': {
      ctx.fillStyle = '#D91E2A';
      ctx.strokeStyle = '#7F1017';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-10, -15, 20, 30, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(-9, -17, 18, 3.5);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-7.5, 2);
      ctx.quadraticCurveTo(0, -4, 7.5, 1);
      ctx.stroke();
      break;
    }
    case 'pollo': {
      ctx.fillStyle = '#FFFDF9';
      ctx.strokeStyle = '#3B4252';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#D97B29';
      ctx.beginPath();
      ctx.ellipse(-3, -4, 10, 6, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#46A058';
      ctx.beginPath();
      ctx.arc(8, -3, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'hamburguesa': {
      // Top sesame bun
      ctx.fillStyle = '#E09132';
      ctx.strokeStyle = '#7C4310';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, -2, 14, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Sesame seeds
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(-5, -11, 2.5, 1.5);
      ctx.fillRect(1, -13, 2.5, 1.5);
      ctx.fillRect(5, -9, 2.5, 1.5);
      // Lettuce + melted cheese + patty
      ctx.fillStyle = '#3B9E52';
      ctx.fillRect(-15, -2, 30, 3.5);
      ctx.fillStyle = '#6B3419';
      ctx.beginPath();
      ctx.roundRect(-14, 1.5, 28, 6, 2.5);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(-10, 1.5);
      ctx.lineTo(10, 1.5);
      ctx.lineTo(3, 7);
      ctx.lineTo(-4, 4);
      ctx.closePath();
      ctx.fill();
      // Bottom bun
      ctx.fillStyle = '#D9822B';
      ctx.strokeStyle = '#7C4310';
      ctx.beginPath();
      ctx.roundRect(-13, 7.5, 26, 5.5, 3);
      ctx.fill();
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

/**
 * Inside joke on the start screen: an 8-liter water garrafa wearing the team's purple futsal jersey!
 */
function drawGarrafa8LMorada(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  time: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Subtle cheerful sway on the court
  const sway = Math.sin(time * 2.2) * 0.03;
  const bob = Math.sin(time * 2.8) * 1.5;

  // Ground contact shadow
  ctx.fillStyle = 'rgba(12, 34, 56, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, bob);
  ctx.rotate(sway);

  // 1. Translucent 8L plastic water jug body (bottom base to shoulder)
  ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
  ctx.strokeStyle = '#0369A1';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-21, -76, 42, 76, [12, 12, 8, 8]);
  ctx.fill();
  ctx.stroke();

  // Sloshing water inside lower & upper translucent jug
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-19, -74, 38, 72, [10, 10, 6, 6]);
  ctx.clip();
  const waterWave = Math.sin(time * 3.4) * 2.2;
  const waterGrad = ctx.createLinearGradient(0, -64, 0, 0);
  waterGrad.addColorStop(0, 'rgba(56, 189, 248, 0.58)');
  waterGrad.addColorStop(1, 'rgba(14, 165, 233, 0.78)');
  ctx.fillStyle = waterGrad;
  ctx.beginPath();
  ctx.moveTo(-22, -62 + waterWave);
  ctx.quadraticCurveTo(0, -66 - waterWave, 22, -62 + waterWave);
  ctx.lineTo(22, 4);
  ctx.lineTo(-22, 4);
  ctx.closePath();
  ctx.fill();

  // Classic molded horizontal jug ribs visible at base
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-18, -12);
  ctx.lineTo(18, -12);
  ctx.moveTo(-18, -6);
  ctx.lineTo(18, -6);
  ctx.stroke();
  ctx.restore();

  // 2. Side carry handle on the upper right of the 8L jug
  ctx.strokeStyle = '#0369A1';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(19, -66);
  ctx.quadraticCurveTo(32, -62, 31, -46);
  ctx.quadraticCurveTo(30, -34, 20, -34);
  ctx.stroke();
  ctx.strokeStyle = '#BAE6FD';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 3. Neck & Blue Screw Cap on top
  ctx.fillStyle = '#E0F2FE';
  ctx.strokeStyle = '#0369A1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-8, -86, 16, 11, 3);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0284C7';
  ctx.strokeStyle = '#0C4A6E';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-9.5, -94, 19, 9, 3);
  ctx.fill();
  ctx.stroke();

  // 4. Purple Futsal Jersey (#573E8C) dressed over the torso of the 8L garrafa!
  ctx.save();
  ctx.fillStyle = '#573E8C';
  ctx.strokeStyle = '#2E1A54';
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  // Collar left -> left shoulder -> left sleeve -> armpit -> hem -> right armpit -> right sleeve -> right shoulder
  ctx.moveTo(-11, -60);
  ctx.lineTo(-22, -57);
  ctx.lineTo(-33, -44);
  ctx.lineTo(-26, -36);
  ctx.lineTo(-21, -41);
  ctx.lineTo(-22, -16);
  ctx.quadraticCurveTo(0, -13, 22, -16);
  ctx.lineTo(21, -41);
  ctx.lineTo(26, -36);
  ctx.lineTo(33, -44);
  ctx.lineTo(22, -57);
  ctx.lineTo(11, -60);
  ctx.quadraticCurveTo(0, -52, -11, -60);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // White athletic V-neck collar & sleeve cuffs
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-10, -59);
  ctx.lineTo(0, -52);
  ctx.lineTo(10, -59);
  ctx.stroke();

  // Sleeve trim stripes
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-31.5, -43);
  ctx.lineTo(-25.5, -37.5);
  ctx.moveTo(31.5, -43);
  ctx.lineTo(25.5, -37.5);
  ctx.stroke();

  // Subtle vertical jersey sheen + "8L" jersey number on chest!
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fillRect(-14, -54, 7, 36);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 17px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('8L', 0, -35);

  ctx.fillStyle = '#FDE047';
  ctx.font = '700 6.5px "JetBrains Mono", monospace';
  ctx.fillText('AGUA', 0, -22);
  ctx.restore();

  // Glossy specular shine on upper transparent plastic shoulder
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.beginPath();
  ctx.ellipse(-11, -68, 3.5, 6, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export const GymCanvas: React.FC<GymCanvasProps> = ({
  sprites,
  mood,
  hunger,
  anger,
  level,
  bestHeaders,
  equippedHead,
  equippedFace,
  equippedBall,
  phase,
  command,
  suspended = false,
  triggerJuggleSeq = 0,
  exitJuggleSeq = 0,
  onJuggleStateChange,
  onHeadJuggleFinished,
  onFoodConsumed,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({
    sprites,
    mood,
    hunger,
    anger,
    level,
    bestHeaders,
    equippedHead,
    equippedFace,
    equippedBall,
    phase,
    suspended,
    onJuggleStateChange,
    onHeadJuggleFinished,
    onFoodConsumed,
  });
  propsRef.current = {
    sprites,
    mood,
    hunger,
    anger,
    level,
    bestHeaders,
    equippedHead,
    equippedFace,
    equippedBall,
    phase,
    suspended,
    onJuggleStateChange,
    onHeadJuggleFinished,
    onFoodConsumed,
  };

  const simRef = useRef({
    time: 0,
    petOffsetX: 0,
    targetOffsetX: 0,
    nextWanderAt: 2.8,
    jumpY: 0,
    jumpVy: 0,
    squashX: 1,
    squashY: 1,
    hitstopTimer: 0,
    shakeTimer: 0,
    shakeAmp: 0,
    evolveFlash: 0,
    speechText: '',
    speechTimer: 0,
    speechUrgent: false,
    nextRandomSpeechAt: 6.5,
    lastRandomPhraseIdx: -1,
    steamTimer: 0,
    lastCommandId: 0,
    lastTriggerJuggleSeq: 0,
    lastExitJuggleSeq: 0,
    petCenterScreen: { x: 0, y: 0, r: 90 },
    idleBallScreen: { x: 0, y: 0, r: 22 },
    // Live main-court head-juggling mini-game state
    juggleActive: false,
    juggleScore: 0,
    juggleLastTier: 0,
    jugglePetX: 0,
    jugglePetVx: 0,
    jugglePointerX: null as number | null,
    juggleKeys: { left: false, right: false },
    juggleJumpBuffer: 0,
    juggleBallX: 0,
    juggleBallY: 0,
    juggleBallVx: 0,
    juggleBallVy: 0,
    juggleBallRot: 0,
    juggleBallSpin: 0,
    juggleBallSquash: 1,
    juggleHitCd: 0,
    juggleHazards: [] as JuggleHazard[],
    juggleSpawnTimer: 1.0,
    foods: [] as FlyingFood[],
    pranks: [] as FlyingPrank[],
    particles: [] as Particle[],
    labels: [] as FloatingLabel[],
  });

  const finishHeadJuggleRound = useCallback(
    (reason: 'drop' | 'hazard' | 'exit', hazardKind?: 'cone' | 'shoe') => {
      const sim = simRef.current;
      if (!sim.juggleActive) return;

      const finalScore = sim.juggleScore;
      sim.juggleActive = false;
      sim.juggleScore = 0;
      sim.juggleLastTier = 0;
      sim.juggleHazards = [];
      sim.juggleKeys.left = false;
      sim.juggleKeys.right = false;
      propsRef.current.onJuggleStateChange?.({ active: false, score: 0, level: 1 });

      const canvas = canvasRef.current;
      const w = canvas ? canvas.clientWidth : window.innerWidth;
      const stageW = Math.min(480, w * 0.64);
      const roamSpanSync = Math.max(40, stageW * 0.34);
      const relSync = (sim.jugglePetX - w * 0.5) / roamSpanSync;
      sim.petOffsetX = Math.max(-0.85, Math.min(0.85, relSync));
      sim.targetOffsetX = sim.petOffsetX;
      sim.nextWanderAt = sim.time + 2.4;

      if (reason === 'hazard') {
        soundEngine.playWrongBuzzer();
        sim.shakeTimer = 0.4;
        sim.shakeAmp = 8;
        sim.squashX = 1.25;
        sim.squashY = 0.78;
      } else {
        soundEngine.playBallDrop();
      }

      if (reason === 'exit' && finalScore === 0) {
        return;
      }

      const res = propsRef.current.onHeadJuggleFinished(finalScore, {
        reason,
        hazardKind,
      });
      if (reason === 'hazard') {
        const hitLabel =
          hazardKind === 'shoe'
            ? '¡Zapatillazo!'
            : '¡Me comí el cono!';
        sim.speechText =
          finalScore > 0
            ? `${hitLabel} ${finalScore} toques (+${res.earnedMoney}€)`
            : `${hitLabel} ¡Esquiva lo que cae!`;
        sim.speechTimer = 3.2;
        sim.speechUrgent = true;
      } else if (finalScore > 0) {
        sim.speechText = res.isNewRecord
          ? `¡Récord: ${finalScore} toques! (-${res.fatigueCost}% energía)`
          : `¡${finalScore} toques! +${res.earnedMoney}€ (-${res.fatigueCost}% energía)`;
        sim.speechTimer = 3.2;
        sim.speechUrgent = false;
      } else {
        sim.speechText = '¡Vaya, se cayó a la primera! Prueba otra vez.';
        sim.speechTimer = 2.4;
        sim.speechUrgent = false;
      }
    },
    []
  );

  // Keyboard controls while actively juggling on the main court
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const sim = simRef.current;
      if (!sim.juggleActive || propsRef.current.suspended) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        finishHeadJuggleRound('exit');
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        sim.juggleKeys.left = true;
        sim.jugglePointerX = null;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        sim.juggleKeys.right = true;
        sim.jugglePointerX = null;
      } else if (
        e.key === ' ' ||
        e.key === 'ArrowUp' ||
        e.key === 'w' ||
        e.key === 'W'
      ) {
        e.preventDefault();
        sim.juggleJumpBuffer = 0.14;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const sim = simRef.current;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        sim.juggleKeys.left = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        sim.juggleKeys.right = false;
      }
    };
    const clearKeys = () => {
      simRef.current.juggleKeys.left = false;
      simRef.current.juggleKeys.right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
    };
  }, [finishHeadJuggleRound]);

  const beginHeadJuggle = useCallback(() => {
    const sim = simRef.current;
    const { hunger: currentHunger, phase: currentPhase } = propsRef.current;
    if (currentPhase !== 'PLAYING') return;

    if (currentHunger < 15) {
      soundEngine.playWrongBuzzer();
      sim.shakeTimer = 0.25;
      sim.shakeAmp = 4;
      sim.speechText = '¡Sin fuelle! Dame de comer antes de hacer toques.';
      sim.speechTimer = 3.0;
      sim.speechUrgent = true;
      return;
    }

    const canvas = canvasRef.current;
    const w = canvas ? canvas.clientWidth : window.innerWidth;
    const h = canvas ? canvas.clientHeight : window.innerHeight;
    const fullPetSize = getCoachSpriteSize(w, h, true);
    const fullGroundY = h - Math.max(38, Math.round(h * 0.08));

    soundEngine.playHeaderBoop(1, false);
    sim.juggleActive = true;
    sim.juggleScore = 0;
    sim.juggleLastTier = 0;
    sim.juggleHazards = [];
    sim.juggleSpawnTimer = 1.0;
    sim.jugglePetX = Math.max(fullPetSize * 0.5, Math.min(w - fullPetSize * 0.5, sim.petCenterScreen.x));
    sim.jugglePetVx = 0;
    sim.jugglePointerX = sim.jugglePetX;
    sim.juggleJumpBuffer = 0;
    sim.juggleBallX = sim.jugglePetX + (Math.random() - 0.5) * 32;
    sim.juggleBallY = Math.max(110, fullGroundY - fullPetSize * 2.1);
    sim.juggleBallVx = (Math.random() - 0.5) * 85;
    sim.juggleBallVy = -260;
    sim.juggleBallRot = 0;
    sim.juggleBallSpin = 1.6;
    sim.juggleBallSquash = 1;
    sim.juggleHitCd = 0.1;
    sim.speechTimer = 0;
    propsRef.current.onJuggleStateChange?.({ active: true, score: 0, level: 1 });
  }, []);

  useEffect(() => {
    if (!exitJuggleSeq || exitJuggleSeq === simRef.current.lastExitJuggleSeq) {
      return;
    }
    simRef.current.lastExitJuggleSeq = exitJuggleSeq;
    finishHeadJuggleRound('exit');
  }, [exitJuggleSeq, finishHeadJuggleRound]);

  useEffect(() => {
    if (
      !triggerJuggleSeq ||
      triggerJuggleSeq === simRef.current.lastTriggerJuggleSeq ||
      suspended ||
      phase !== 'PLAYING'
    ) {
      return;
    }
    simRef.current.lastTriggerJuggleSeq = triggerJuggleSeq;
    beginHeadJuggle();
  }, [triggerJuggleSeq, suspended, phase, beginHeadJuggle]);

  useEffect(() => {
    if (!command || command.id === simRef.current.lastCommandId) return;
    const sim = simRef.current;
    sim.lastCommandId = command.id;

    const canvas = canvasRef.current;
    const w = canvas ? canvas.clientWidth : window.innerWidth;
    const h = canvas ? canvas.clientHeight : window.innerHeight;
    const { x, y } = sim.petCenterScreen;

    if (command.type === 'FEED' && command.food) {
      sim.foods.push({
        food: command.food,
        startX: w * (0.35 + Math.random() * 0.3),
        startY: h - 76,
        x: w * 0.5,
        y: h - 76,
        t: 0,
        duration: 0.44,
        rot: 0,
      });
    } else if (command.type === 'PRANK') {
      const fromLeft = Math.random() > 0.5;
      sim.pranks.push({
        visual: command.prankVisual || 'cone',
        startX: fromLeft ? w * 0.12 : w * 0.88,
        startY: h - 90,
        x: fromLeft ? w * 0.12 : w * 0.88,
        y: h - 90,
        t: 0,
        duration: 0.34,
        rot: 0,
        shout: command.label || '¡¡A DAR VUELTAS A LA PISTA!!',
        sublabel: command.sublabel,
      });
    } else if (
      command.type === 'QUIZ_CORRECT' ||
      command.type === 'HEADER_REWARD' ||
      command.type === 'PLAY_REWARD'
    ) {
      sim.jumpVy = -350;
      sim.squashX = 0.86;
      sim.squashY = 1.16;
      sim.speechText = command.label || '¡Gran lectura táctica!';
      sim.speechTimer = 2.8;
      sim.speechUrgent = false;

      for (let i = 0; i < 16; i++) {
        const ang = (Math.PI * 2 * i) / 16;
        const spd = 90 + Math.random() * 120;
        sim.particles.push({
          x,
          y: y - 16,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 45,
          size: 6 + Math.random() * 4,
          color: i % 2 === 0 ? '#1E9E63' : '#FACC15',
          alpha: 1,
          life: 0,
          maxLife: 0.95,
          shape: 'star',
        });
      }
      if (command.sublabel) {
        sim.labels.push({
          x,
          y: y + 86,
          vy: 14,
          text: command.sublabel,
          color: '#15803D',
          life: 0,
          maxLife: 1.8,
        });
      }
    } else if (command.type === 'QUIZ_WRONG') {
      sim.shakeTimer = 0.38;
      sim.shakeAmp = 8;
      sim.jumpVy = -260;
      sim.squashX = 1.2;
      sim.squashY = 0.82;
      sim.speechText = command.label || '¡¡ESO NO SE ENTRENA ASÍ!!';
      sim.speechTimer = 3.8;
      sim.speechUrgent = true;

      for (let i = 0; i < 14; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 130;
        sim.particles.push({
          x,
          y: y - 20,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 40,
          size: 5 + Math.random() * 5,
          color: i % 2 === 0 ? '#DC2626' : '#F97316',
          alpha: 1,
          life: 0,
          maxLife: 0.75,
          shape: 'circle',
        });
      }
      sim.labels.push({
        x,
        y: y - 102,
        vy: -48,
        text: '¡El míster se enfada!',
        color: '#DC2626',
        life: 0,
        maxLife: 1.5,
      });
    } else if (command.type === 'PET') {
      sim.jumpVy = -340;
      sim.squashX = 1.18;
      sim.squashY = 0.84;
      sim.speechText = command.label || '¡Vamos equipo!';
      sim.speechTimer = 2.4;
      sim.speechUrgent = false;

      for (let i = 0; i < 10; i++) {
        const ang = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
        const spd = 70 + Math.random() * 110;
        sim.particles.push({
          x: x + (Math.random() - 0.5) * 60,
          y: y - 35,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 7 + Math.random() * 5,
          color: i % 2 === 0 ? '#E85D3F' : '#F59E0B',
          alpha: 1,
          life: 0,
          maxLife: 0.9 + Math.random() * 0.35,
          shape: i % 3 === 0 ? 'star' : 'heart',
        });
      }
      sim.labels.push({
        x,
        y: y - 95,
        vy: -48,
        text: '+6 XP · ¡Ánimo míster!',
        color: '#1E9E63',
        life: 0,
        maxLife: 1.25,
      });
    } else if (command.type === 'LEVEL_UP' || command.type === 'EVOLVE') {
      const isEvo = command.type === 'EVOLVE';
      sim.evolveFlash = isEvo ? 1.4 : 0.75;
      sim.jumpVy = isEvo ? -480 : -360;
      sim.squashX = 0.82;
      sim.squashY = 1.22;
      sim.shakeTimer = isEvo ? 0.35 : 0.18;
      sim.shakeAmp = isEvo ? 7 : 3.5;
      sim.speechText =
        command.label || (isEvo ? '¡NUEVO ASCENSO DE CATEGORÍA!' : '¡Subí de nivel!');
      sim.speechTimer = 3.6;
      sim.speechUrgent = false;

      const count = isEvo ? 36 : 18;
      const colors = ['#F59E0B', '#E85D3F', '#1E9E63', '#2B6CB0', '#FDE047'];
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.25;
        const spd = (isEvo ? 140 : 95) + Math.random() * 160;
        sim.particles.push({
          x,
          y: y - 10,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 60,
          size: 6 + Math.random() * 6,
          color: colors[i % colors.length],
          alpha: 1,
          life: 0,
          maxLife: 1.0 + Math.random() * 0.55,
          shape: i % 2 === 0 ? 'star' : 'circle',
        });
      }
      sim.labels.push({
        x,
        y: y - 115,
        vy: -55,
        text: isEvo ? '¡EVOLUCIÓN!' : '¡NIVEL +1!',
        color: '#C97A10',
        life: 0,
        maxLife: 1.8,
      });
    } else if (command.type === 'HUNGER_PING') {
      sim.shakeTimer = 0.28;
      sim.shakeAmp = 5;
      sim.speechText = command.label || '¡Oye, tengo hambre!';
      sim.speechTimer = 3.5;
      sim.speechUrgent = true;
    }
  }, [command]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    let lastCssW = 0;
    let lastCssH = 0;
    let lastDpr = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const maxDpr = window.innerWidth < 768 ? 1.5 : 2;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      if (
        Math.abs(w - lastCssW) < 2 &&
        Math.abs(h - lastCssH) < 2 &&
        dpr === lastDpr &&
        canvas.width > 0
      ) {
        return;
      }
      lastCssW = w;
      lastCssH = h;
      lastDpr = dpr;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    window.addEventListener('resize', resize);

    const drawFutsalCourt = (
      w: number,
      h: number,
      time: number,
      mood: MoodState,
      tier: number,
      juggleMode: boolean
    ) => {
      // During head juggling, expand the court floor across almost the entire viewport!
      const floorY = juggleMode ? Math.round(h * 0.24) : Math.round(h * 0.48);

      // 1. Pavilion Back Wall
      const wallGrad = ctx.createLinearGradient(0, 0, 0, floorY);
      if (mood === 'muy_enfadado') {
        wallGrad.addColorStop(0, '#F5E7E4');
        wallGrad.addColorStop(1, '#EAD4CE');
      } else if (mood === 'muerto') {
        wallGrad.addColorStop(0, '#E4E5E7');
        wallGrad.addColorStop(1, '#D5D7DB');
      } else {
        wallGrad.addColorStop(0, '#F5F2EB');
        wallGrad.addColorStop(1, '#E8E2D5');
      }
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, w, floorY);

      // Pavilion architectural wall bands & lower protective boarding
      const boardY = Math.round(floorY - Math.min(72, h * 0.1));
      ctx.fillStyle = '#1E3A5F';
      ctx.fillRect(0, boardY, w, floorY - boardY);
      ctx.fillStyle = '#E85D3F';
      ctx.fillRect(0, boardY - 4, w, 5);

      // Subtle vertical acoustic panels above the boarding
      ctx.strokeStyle = 'rgba(31, 36, 45, 0.06)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 72) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, boardY - 4);
        ctx.stroke();
      }

      // 2. Left Wall — Pantalla de Sesiones de Vídeo (Interactive animated cinema screen!)
      const isCompactWall = w <= 540;
      const vidW = isCompactWall ? Math.min(118, w * 0.28) : Math.min(206, w * 0.22);
      const vidH = isCompactWall ? Math.min(72, h * 0.1) : Math.min(118, h * 0.16);
      const vidX = isCompactWall ? 12 : Math.max(20, w * 0.05);
      const vidY = Math.max(isCompactWall ? 82 : 94, boardY - vidH - 14);

      if (vidY + vidH <= floorY) {
        ctx.save();
        // Overhead projector roller bar
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.roundRect(vidX - 5, vidY - 7, vidW + 10, 8, 4);
        ctx.fill();

        // Dark cinema monitor bezel
        ctx.fillStyle = '#0F172A';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = isCompactWall ? 2.5 : 4;
        ctx.beginPath();
        ctx.roundRect(vidX, vidY, vidW, vidH, 8);
        ctx.fill();
        ctx.stroke();

        // Glowing futsal video playback canvas inside screen
        const sx = vidX + 5;
        const sy = vidY + (isCompactWall ? 13 : 18);
        const sw = vidW - 10;
        const sh = vidH - (isCompactWall ? 24 : 33);

        ctx.fillStyle = '#14588A';
        ctx.fillRect(sx, sy, sw, sh);

        // Mini futsal court lines on the video screen
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 1;
        ctx.strokeRect(sx + 4, sy + 3, sw - 8, sh - 6);
        ctx.beginPath();
        ctx.moveTo(sx + sw / 2, sy + 3);
        ctx.lineTo(sx + sw / 2, sy + sh - 3);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sx + sw / 2, sy + sh / 2, Math.min(9, sh * 0.24), 0, Math.PI * 2);
        ctx.stroke();

        // Animated mini team play (purple home vs red away + moving ball)
        const loopT = (time * 0.45) % 1;
        const ease = 0.5 - 0.5 * Math.cos(loopT * Math.PI * 2);
        const p1x = sx + sw * (0.24 + ease * 0.16);
        const p1y = sy + sh * (0.28 + ease * 0.18);
        const p2x = sx + sw * (0.68 + ease * 0.12);
        const p2y = sy + sh * (0.62 - ease * 0.24);
        const p3x = sx + sw * (0.48 + ease * 0.2);
        const p3y = sy + sh * 0.74;

        // Tactical yellow dashed pass line
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 2]);
        ctx.beginPath();
        ctx.moveTo(p1x, p1y);
        ctx.lineTo(p2x, p2y);
        ctx.stroke();
        ctx.setLineDash([]);

        const dotR = isCompactWall ? 2.4 : 3.4;
        const homeDots: Array<[number, number]> = [
          [p1x, p1y],
          [p2x, p2y],
          [p3x, p3y],
        ];
        homeDots.forEach(([dx, dy]) => {
          ctx.fillStyle = '#7C5CC4';
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(dx, dy, dotR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });

        // Away defenders
        const awayDots: Array<[number, number]> = [
          [sx + sw * (0.52 + ease * 0.08), sy + sh * 0.42],
          [sx + sw * (0.76 - ease * 0.06), sy + sh * 0.52],
        ];
        awayDots.forEach(([dx, dy]) => {
          ctx.fillStyle = '#DC2626';
          ctx.beginPath();
          ctx.arc(dx, dy, dotR, 0, Math.PI * 2);
          ctx.fill();
        });

        // Moving white video ball
        const bx = p1x + (p2x - p1x) * ease;
        const by = p1y + (p2y - p1y) * ease;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(bx, by, isCompactWall ? 1.8 : 2.3, 0, Math.PI * 2);
        ctx.fill();

        // Top video header bar: REC/PLAY dot + "SESIÓN VÍDEO"
        const recPulse = Math.floor(time * 2) % 2 === 0;
        ctx.fillStyle = recPulse ? '#EF4444' : '#991B1B';
        ctx.beginPath();
        ctx.arc(vidX + 10, vidY + (isCompactWall ? 7 : 10), 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#F8FAFC';
        ctx.font = `700 ${isCompactWall ? 7.5 : 9.5}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          isCompactWall ? 'VÍDEO' : 'SESIÓN VÍDEO',
          vidX + 16,
          vidY + (isCompactWall ? 7.5 : 10)
        );

        if (!isCompactWall) {
          const secs = Math.floor(time) % 60;
          ctx.fillStyle = '#FDE047';
          ctx.textAlign = 'right';
          ctx.fillText(
            `01:${secs.toString().padStart(2, '0')}`,
            vidX + vidW - 8,
            vidY + 10
          );
        }

        // Bottom video player scrubber timeline
        const barX = vidX + 8;
        const barY = vidY + vidH - (isCompactWall ? 6 : 8);
        const barW = vidW - 16;
        ctx.fillStyle = 'rgba(255,255,255,0.24)';
        ctx.fillRect(barX, barY - 1.5, barW, 3);
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(barX, barY - 1.5, barW * loopT, 3);
        ctx.beginPath();
        ctx.arc(barX + barW * loopT, barY, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      const boardTopY = vidY;

      // 3. Right Wall — Digital Pavilion Scoreboard Clock
      if (w > 540) {
        const sbW = Math.min(156, w * 0.16);
        const sbH = 60;
        const sbX = w - sbW - Math.max(22, w * 0.055);
        const sbY = Math.max(96, boardTopY + 8);

        ctx.save();
        ctx.fillStyle = '#18202C';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(sbX, sbY, sbW, sbH, 8);
        ctx.fill();
        ctx.stroke();

        const nowD = new Date();
        const hh = nowD.getHours().toString().padStart(2, '0');
        const mm = nowD.getMinutes().toString().padStart(2, '0');
        ctx.fillStyle = '#F59E0B';
        ctx.font = '700 20px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${hh}:${mm}`, sbX + sbW / 2, sbY + 29);

        ctx.fillStyle = '#94A3B8';
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.fillText('PISTA 40×20', sbX + sbW / 2, sbY + 48);
        ctx.restore();
      }

      // 4. Evolution Wall Unlocks
      // Tier 6+: Futsal Champion Pennant centered high
      if (tier >= 6) {
        const bx = w * 0.5;
        const by = Math.max(58, floorY - Math.min(185, h * 0.28));
        ctx.save();
        ctx.fillStyle = '#C83E2B';
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(bx - 56, by);
        ctx.lineTo(bx + 56, by);
        ctx.lineTo(bx + 46, by + 36);
        ctx.lineTo(bx, by + 48);
        ctx.lineTo(bx - 46, by + 36);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FDE047';
        drawStar(ctx, bx, by + 22, 5, 11, 5);
        ctx.fill();
        ctx.restore();
      }

      // Tier 5+: Trophy shelf under scoreboard
      if (tier >= 5 && w > 640) {
        const sx = w - Math.max(102, w * 0.13);
        const sy = boardY - 14;
        ctx.save();
        ctx.fillStyle = '#9C6D41';
        ctx.fillRect(sx - 46, sy, 92, 6);
        for (let i = -1; i <= 1; i++) {
          const tx = sx + i * 26;
          ctx.fillStyle = '#D98A16';
          ctx.fillRect(tx - 5.5, sy - 5.5, 11, 5.5);
          ctx.beginPath();
          ctx.arc(tx, sy - 14, 7, 0, Math.PI);
          ctx.fill();
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(tx - 7, sy - 20, 14, 7);
        }
        ctx.restore();
      }

      // 5. Iconic Futsal Goalpost (Portería 3×2m) centered along back touchline!
      const goalW = Math.min(270, w * 0.35);
      const goalH = Math.min(116, h * 0.16);
      const goalX = (w - goalW) / 2;
      const goalY = floorY - goalH + 6;

      ctx.save();
      // Net backdrop
      ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.beginPath();
      ctx.moveTo(goalX + 8, goalY + 8);
      ctx.lineTo(goalX + goalW - 8, goalY + 8);
      ctx.lineTo(goalX + goalW - 18, floorY);
      ctx.lineTo(goalX + 18, floorY);
      ctx.closePath();
      ctx.fill();

      // Diagonal net mesh lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.2;
      for (let nx = goalX + 16; nx < goalX + goalW - 12; nx += 18) {
        ctx.beginPath();
        ctx.moveTo(nx, goalY + 8);
        ctx.lineTo(nx + (nx < w / 2 ? 8 : -8), floorY);
        ctx.stroke();
      }
      for (let ny = goalY + 22; ny < floorY; ny += 18) {
        ctx.beginPath();
        ctx.moveTo(goalX + 12, ny);
        ctx.lineTo(goalX + goalW - 12, ny);
        ctx.stroke();
      }

      // Red & White striped Futsal Goalposts
      const stripeCount = 8;
      const postThick = 9;
      for (let i = 0; i < stripeCount; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#DC2626' : '#FFFFFF';
        ctx.fillRect(
          goalX,
          goalY + (goalH / stripeCount) * i,
          postThick,
          goalH / stripeCount + 0.5
        );
      }
      for (let i = 0; i < stripeCount; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#DC2626' : '#FFFFFF';
        ctx.fillRect(
          goalX + goalW - postThick,
          goalY + (goalH / stripeCount) * i,
          postThick,
          goalH / stripeCount + 0.5
        );
      }
      const barStripes = 12;
      for (let i = 0; i < barStripes; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#DC2626';
        ctx.fillRect(
          goalX + (goalW / barStripes) * i,
          goalY,
          goalW / barStripes + 0.5,
          postThick
        );
      }
      ctx.restore();

      // 6. Indoor Royal-Blue 40×20 Futsal Court Floor
      const apronGrad = ctx.createLinearGradient(0, floorY, 0, h);
      apronGrad.addColorStop(0, '#164E7A');
      apronGrad.addColorStop(1, '#103B5E');
      ctx.fillStyle = apronGrad;
      ctx.fillRect(0, floorY, w, h - floorY);

      // Perspective inner blue playing court
      const courtTopInset = Math.max(24, w * 0.08);
      const courtGrad = ctx.createLinearGradient(0, floorY, 0, h);
      courtGrad.addColorStop(0, '#2378B5');
      courtGrad.addColorStop(1, '#1B6196');
      ctx.fillStyle = courtGrad;
      ctx.beginPath();
      ctx.moveTo(courtTopInset, floorY + 6);
      ctx.lineTo(w - courtTopInset, floorY + 6);
      ctx.lineTo(w - 6, h);
      ctx.lineTo(6, h);
      ctx.closePath();
      ctx.fill();

      // Crisp White Futsal Court Lines (Goal line, 6m penalty arc, 10m double-penalty spot)
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = 3.5;

      ctx.beginPath();
      ctx.moveTo(courtTopInset, floorY + 6);
      ctx.lineTo(w - courtTopInset, floorY + 6);
      ctx.lineTo(w - 6, h);
      ctx.moveTo(courtTopInset, floorY + 6);
      ctx.lineTo(6, h);
      ctx.stroke();

      // 6m Futsal Penalty Area semi-ellipse in perspective
      const areaRx = Math.min(265, w * 0.36);
      const areaRy = Math.min(126, (h - floorY) * 0.34);
      ctx.beginPath();
      ctx.ellipse(w / 2, floorY + 6, areaRx, areaRy, 0, 0, Math.PI);
      ctx.stroke();

      // 6m Penalty spot & 10m Double-Penalty spot
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(w / 2, floorY + areaRy * 0.62, 6, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(w / 2, floorY + areaRy * 1.28, 5.5, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Halfway line hint near lower court
      const midY = floorY + (h - floorY) * 0.62;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(16, midY);
      ctx.lineTo(w - 16, midY);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(w / 2, midY, Math.min(115, w * 0.16), 28, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 7. Floor Futsal Evolution Props
      // Tier 2+: Training cones along right touchline
      if (tier >= 2 && w > 540) {
        const baseX = Math.min(w - 58, w / 2 + areaRx + 38);
        for (let i = 0; i < 3; i++) {
          const cx = baseX + i * 16;
          const cy = floorY + 28 + i * 24;
          ctx.save();
          ctx.fillStyle = i % 2 === 0 ? '#F97316' : '#FACC15';
          ctx.strokeStyle = '#7C2D12';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(cx, cy - 16);
          ctx.lineTo(cx + 9, cy + 4);
          ctx.lineTo(cx - 9, cy + 4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // Compute resting position for the single interactive head-juggling futsal ball
      const idleBallX = Math.max(48, w * 0.22);
      const idleBallY = floorY + Math.min(78, (h - floorY) * 0.23);
      simRef.current.idleBallScreen = { x: idleBallX, y: idleBallY, r: 22 };

      // Compute Rule-of-Thirds ground anchor:
      // Eyes in sprite sit at ~petCenterY - 0.06 * petSize.
      // Placing groundY so eyes fall squarely on the upper third (~36% of viewport height)
      // keeps Entrenagochy high, prominent, and 100% clear of bottom controls!
      const targetEyeY = h * 0.36;
      const estimatedPetSize = getCoachSpriteSize(w, h, juggleMode);
      const groundY = juggleMode
        ? h - Math.max(38, Math.round(h * 0.08))
        : Math.max(floorY + 34, Math.round(targetEyeY + estimatedPetSize * 0.54));

      return {
        floorY,
        stageCenterX: w / 2,
        stageWidth: Math.min(480, w * 0.64),
        groundY,
      };
    };

    const drawDeceasedHalo = (
      x: number,
      y: number,
      size: number,
      time: number
    ) => {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(
        x,
        y - size * 0.56 + Math.sin(time * 3) * 4,
        size * 0.26,
        size * 0.08,
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
      ctx.restore();
    };

    const drawSpeechBubble = (
      x: number,
      y: number,
      text: string,
      urgent: boolean
    ) => {
      ctx.save();
      ctx.font = '700 13.5px "Plus Jakarta Sans", sans-serif';
      const padX = 14;
      const textW = ctx.measureText(text).width;
      const bw = Math.min(340, textW + padX * 2);
      const bh = 36;
      const bx = Math.max(14, Math.min(canvas.clientWidth - bw - 14, x - bw / 2));
      const by = Math.max(84, y - bh);

      ctx.fillStyle = urgent ? '#FEF2F2' : '#FFFDF9';
      ctx.strokeStyle = urgent ? '#DC2626' : 'rgba(31,36,45,0.28)';
      ctx.lineWidth = urgent ? 2.4 : 1.8;

      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 12);
      ctx.fill();
      ctx.stroke();

      const tailX = Math.max(bx + 18, Math.min(bx + bw - 18, x));
      ctx.beginPath();
      ctx.moveTo(tailX - 7, by + bh - 1);
      ctx.lineTo(tailX, by + bh + 9);
      ctx.lineTo(tailX + 7, by + bh - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(tailX - 6, by + bh - 3, 12, 4);

      ctx.fillStyle = urgent ? '#991B1B' : '#1F242D';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, bx + bw / 2, by + bh / 2 + 0.5, bw - 16);
      ctx.restore();
    };

    const tick = (now: number) => {
      const {
        sprites,
        mood,
        hunger,
        anger,
        level,
        bestHeaders,
        equippedHead,
        equippedFace,
        equippedBall,
        phase,
        suspended,
        onHeadJuggleFinished,
        onFoodConsumed,
      } = propsRef.current;

      // Cancel any active juggle cleanly if modal opens or game is not playing
      const sim = simRef.current;
      if ((suspended || phase !== 'PLAYING' || mood === 'muerto') && sim.juggleActive) {
        sim.juggleActive = false;
        sim.juggleScore = 0;
        sim.juggleLastTier = 0;
        sim.juggleHazards = [];
        sim.juggleKeys.left = false;
        sim.juggleKeys.right = false;
        propsRef.current.onJuggleStateChange?.({ active: false, score: 0, level: 1 });
      }

      // Skip all background GPU/CPU work while full-screen Quiz/Vídeo modal covers the court or tab is hidden
      if (suspended || document.hidden) {
        lastTime = now;
        rafId = requestAnimationFrame(tick);
        return;
      }

      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const stage = getEvolutionStage(level);
      const juggleMode = sim.juggleActive && phase === 'PLAYING' && mood !== 'muerto';
      const petSizeEst = getCoachSpriteSize(w, h, juggleMode);
      const floorYEst = juggleMode ? Math.round(h * 0.24) : Math.round(h * 0.48);
      const groundYEst = juggleMode
        ? h - Math.max(38, Math.round(h * 0.08))
        : Math.max(
            floorYEst + 34,
            Math.round(h * 0.36 + petSizeEst * 0.54)
          );

      const isPaused = phase === 'PAUSED';
      if (!isPaused) {
        if (sim.hitstopTimer > 0) {
          sim.hitstopTimer = Math.max(0, sim.hitstopTimer - dt);
        } else {
          sim.time += dt;

          if (sim.juggleActive && phase === 'PLAYING' && mood !== 'muerto') {
            // Player-controlled horizontal movement for live head juggling on the main court
            const maxSpd = Math.max(420, w * 0.62);
            if (sim.juggleKeys.left && !sim.juggleKeys.right) {
              sim.jugglePetVx = -maxSpd;
            } else if (sim.juggleKeys.right && !sim.juggleKeys.left) {
              sim.jugglePetVx = maxSpd;
            } else if (sim.jugglePointerX !== null) {
              const diff = sim.jugglePointerX - sim.jugglePetX;
              sim.jugglePetVx = Math.max(
                -maxSpd * 1.5,
                Math.min(maxSpd * 1.5, diff * 15)
              );
            } else {
              sim.jugglePetVx *= Math.pow(0.001, dt);
            }

            const marginX = petSizeEst * 0.42;
            sim.jugglePetX = Math.max(
              marginX,
              Math.min(w - marginX, sim.jugglePetX + sim.jugglePetVx * dt)
            );

            // Buffered power-header jump
            if (sim.juggleJumpBuffer > 0) {
              sim.juggleJumpBuffer = Math.max(0, sim.juggleJumpBuffer - dt);
              if (sim.jumpY >= 0) {
                sim.jumpVy = -410;
                sim.juggleJumpBuffer = 0;
                sim.squashX = 0.88;
                sim.squashY = 1.15;
              }
            }

            if (sim.jumpY < 0 || sim.jumpVy !== 0) {
              sim.jumpVy += 1500 * dt;
              sim.jumpY += sim.jumpVy * dt;
              if (sim.jumpY >= 0) {
                sim.jumpY = 0;
                sim.jumpVy = 0;
                sim.squashX = 1.14;
                sim.squashY = 0.88;
              }
            }

            sim.juggleBallSquash += (1 - sim.juggleBallSquash) * Math.min(1, dt * 14);
            sim.juggleHitCd = Math.max(0, sim.juggleHitCd - dt);

            const ballR = Math.min(23, Math.max(17, petSizeEst * 0.14));
            const difficultyTier = Math.min(7, Math.floor(sim.juggleScore / 5));
            const gravity = 760 + difficultyTier * 54;

            sim.juggleBallVy += gravity * dt;
            sim.juggleBallX += sim.juggleBallVx * dt;
            sim.juggleBallY += sim.juggleBallVy * dt;
            sim.juggleBallRot += sim.juggleBallSpin * dt;

            // Side wall bounce across the full court width
            if (sim.juggleBallX - ballR < 12) {
              sim.juggleBallX = 12 + ballR;
              sim.juggleBallVx = Math.abs(sim.juggleBallVx) * 0.86;
              sim.juggleBallSpin = Math.abs(sim.juggleBallSpin);
            } else if (sim.juggleBallX + ballR > w - 12) {
              sim.juggleBallX = w - 12 - ballR;
              sim.juggleBallVx = -Math.abs(sim.juggleBallVx) * 0.86;
              sim.juggleBallSpin = -Math.abs(sim.juggleBallSpin);
            }

            // Top ceiling gentle bounce
            const topBound = 72;
            if (sim.juggleBallY - ballR < topBound) {
              sim.juggleBallY = topBound + ballR;
              sim.juggleBallVy = Math.abs(sim.juggleBallVy) * 0.58;
            }

            // Forehead collision with Entrenagochy
            const headCenterY = groundYEst - petSizeEst * 0.5 + sim.jumpY;
            const headHitR = petSizeEst * 0.44;
            const dx = sim.juggleBallX - sim.jugglePetX;
            const dy = sim.juggleBallY - (headCenterY - 6);
            const dist = Math.hypot(dx, dy);
            const hitDist = headHitR + ballR - 2;

            if (dist <= hitDist && sim.juggleBallVy > -40 && sim.juggleHitCd <= 0) {
              const isPower = sim.jumpVy < -55;
              sim.juggleHitCd = 0.14;
              sim.juggleScore += 1;

              const newTier = Math.min(7, Math.floor(sim.juggleScore / 5));
              propsRef.current.onJuggleStateChange?.({
                active: true,
                score: sim.juggleScore,
                level: newTier + 1,
              });
              if (newTier > sim.juggleLastTier) {
                sim.juggleLastTier = newTier;
                sim.labels.push({
                  x: w / 2,
                  y: Math.max(120, h * 0.28),
                  vy: -28,
                  text: `¡NIVEL ${newTier + 1}! ¡Más rápido!`,
                  color: '#FDE047',
                  life: 0,
                  maxLife: 1.4,
                });
              }

              const nx = dist > 0.01 ? dx / dist : 0;
              const ny = dist > 0.01 ? dy / dist : -1;
              sim.juggleBallX = sim.jugglePetX + nx * (hitDist + 2);
              sim.juggleBallY = headCenterY - 6 + ny * (hitDist + 2);

              const offsetNorm = Math.max(-1, Math.min(1, dx / headHitR));
              const basePopVy = -(
                Math.min(760, Math.max(545, h * 0.78)) +
                Math.min(130, newTier * 18)
              );
              sim.juggleBallVy = isPower ? basePopVy * 1.08 : basePopVy;
              sim.juggleBallVx = offsetNorm * (285 + newTier * 14) + sim.jugglePetVx * 0.22;
              sim.juggleBallSpin = (sim.juggleBallVx / 48) * (isPower ? 1.35 : 1);

              sim.juggleBallSquash = 0.76;
              sim.squashX = 1.22;
              sim.squashY = 0.8;
              sim.hitstopTimer = isPower ? 0.032 : 0.016;
              sim.shakeTimer = isPower ? 0.16 : 0.08;
              sim.shakeAmp = isPower ? 4.5 : 2.2;

              soundEngine.playHeaderBoop(sim.juggleScore, isPower);

              const sparkCount = isPower ? 12 : 7;
              for (let i = 0; i < sparkCount; i++) {
                const ang = -Math.PI * 0.1 - Math.random() * Math.PI * 0.8;
                const spd = 70 + Math.random() * 130;
                sim.particles.push({
                  x: sim.juggleBallX,
                  y: sim.juggleBallY + ballR * 0.4,
                  vx: Math.cos(ang) * spd,
                  vy: Math.sin(ang) * spd,
                  size: 4 + Math.random() * 3.5,
                  color: isPower
                    ? i % 2 === 0
                      ? '#FACC15'
                      : '#E85D3F'
                    : '#FFFFFF',
                  alpha: 1,
                  life: 0,
                  maxLife: 0.48 + Math.random() * 0.2,
                  shape: isPower && i % 2 === 0 ? 'star' : 'circle',
                });
              }

              sim.labels.push({
                x: sim.juggleBallX,
                y: sim.juggleBallY - 26,
                vy: -54,
                text:
                  sim.juggleScore % 10 === 0
                    ? `¡${sim.juggleScore} TOQUES!`
                    : isPower
                      ? '¡Cabezazo! +1'
                      : '+1',
                color: isPower ? '#D97706' : '#1E9E63',
                life: 0,
                maxLife: 0.85,
              });
            }

            // Falling shoes & cones to dodge (starts after score >= 2, scales with difficultyTier)
            if (sim.juggleScore >= 2) {
              sim.juggleSpawnTimer -= dt;
              if (sim.juggleSpawnTimer <= 0) {
                const spawnInterval = Math.max(0.54, 1.85 - difficultyTier * 0.21);
                sim.juggleSpawnTimer = spawnInterval * (0.85 + Math.random() * 0.3);

                const spawnHazard = (forcedX?: number) => {
                  const kind: 'cone' | 'shoe' = Math.random() < 0.5 ? 'shoe' : 'cone';
                  const pad = 34;
                  const spawnX =
                    forcedX !== undefined
                      ? Math.max(pad, Math.min(w - pad, forcedX))
                      : pad + Math.random() * Math.max(40, w - pad * 2);
                  const fallSpd = 185 + difficultyTier * 42 + Math.random() * 48;
                  sim.juggleHazards.push({
                    kind,
                    x: spawnX,
                    baseX: spawnX,
                    y: -28,
                    vy: fallSpd,
                    rot: (Math.random() - 0.5) * 0.6,
                    vRot: kind === 'shoe' ? (Math.random() > 0.5 ? 2.8 : -2.8) : (Math.random() - 0.5) * 1.4,
                    scale: Math.min(1.12, Math.max(0.86, w / 460)),
                    swayAmp: kind === 'shoe' && difficultyTier >= 1 ? 18 + difficultyTier * 4 : 0,
                    swayFreq: 2.6 + Math.random() * 1.2,
                    swayPhase: Math.random() * Math.PI * 2,
                    hitR: kind === 'shoe' ? 14 : 13,
                  });
                };

                spawnHazard();
                // From tier 2+, occasionally drop a second spaced obstacle leaving a wide safe lane
                if (difficultyTier >= 2 && Math.random() < Math.min(0.55, 0.2 + difficultyTier * 0.06)) {
                  const lastH = sim.juggleHazards[sim.juggleHazards.length - 1];
                  const offset = (lastH.baseX < w * 0.5 ? 1 : -1) * Math.max(120, w * 0.34);
                  spawnHazard(lastH.baseX + offset);
                }
              }
            }

            // Update falling hazards & check coach collision
            let hitHazardKind: 'cone' | 'shoe' | null = null;
            const coachBodyR = petSizeEst * 0.32;
            const coachBodyY = groundYEst - petSizeEst * 0.46 + sim.jumpY;

            for (let i = sim.juggleHazards.length - 1; i >= 0; i--) {
              const hz = sim.juggleHazards[i];
              hz.y += hz.vy * dt;
              hz.rot += hz.vRot * dt;
              if (hz.swayAmp > 0) {
                hz.x = Math.max(
                  26,
                  Math.min(
                    w - 26,
                    hz.baseX + Math.sin(sim.time * hz.swayFreq + hz.swayPhase) * hz.swayAmp
                  )
                );
              }

              const hDist = Math.hypot(hz.x - sim.jugglePetX, hz.y - coachBodyY);
              if (hDist < coachBodyR + hz.hitR) {
                hitHazardKind = hz.kind;
                for (let k = 0; k < 14; k++) {
                  const ang = Math.random() * Math.PI * 2;
                  const spd = 80 + Math.random() * 150;
                  sim.particles.push({
                    x: hz.x,
                    y: hz.y,
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd - 40,
                    size: 5 + Math.random() * 4,
                    color: k % 2 === 0 ? '#DC2626' : '#F97316',
                    alpha: 1,
                    life: 0,
                    maxLife: 0.65,
                    shape: k % 3 === 0 ? 'star' : 'circle',
                  });
                }
                break;
              }

              if (hz.y > groundYEst + 36) {
                sim.juggleHazards.splice(i, 1);
              }
            }

            if (hitHazardKind) {
              finishHeadJuggleRound('hazard', hitHazardKind);
            } else if (sim.juggleBallY + ballR >= groundYEst + 14) {
              // Ball hits floor -> finish round & grant rewards + fatigue
              finishHeadJuggleRound('drop');
            }
          } else {
            if (mood !== 'muerto') {
              if (sim.time >= sim.nextWanderAt) {
                sim.targetOffsetX = (Math.random() - 0.5) * 0.72;
                sim.nextWanderAt =
                  sim.time +
                  (mood === 'enfadado' || mood === 'muy_enfadado' ? 1.6 : 3.2) +
                  Math.random() * 1.8;
                if (mood === 'contento' && sim.jumpY >= 0 && Math.random() < 0.55) {
                  sim.jumpVy = -250;
                  sim.squashX = 0.9;
                  sim.squashY = 1.12;
                }
              }
              const moveSpd = mood === 'muy_enfadado' ? 2.8 : 1.5;
              sim.petOffsetX +=
                (sim.targetOffsetX - sim.petOffsetX) * Math.min(1, dt * moveSpd);
            }

            if (sim.jumpY < 0 || sim.jumpVy !== 0) {
              sim.jumpVy += 1180 * dt;
              sim.jumpY += sim.jumpVy * dt;
              if (sim.jumpY >= 0) {
                sim.jumpY = 0;
                sim.jumpVy = 0;
                sim.squashX = 1.16;
                sim.squashY = 0.85;
              }
            }
          }

          sim.squashX += (1 - sim.squashX) * Math.min(1, dt * 11);
          sim.squashY += (1 - sim.squashY) * Math.min(1, dt * 11);
          sim.shakeTimer = Math.max(0, sim.shakeTimer - dt);
          sim.evolveFlash = Math.max(0, sim.evolveFlash - dt);
          sim.speechTimer = Math.max(0, sim.speechTimer - dt);

          // Random ambient coach phrases while calm on the court
          if (
            phase === 'PLAYING' &&
            !sim.juggleActive &&
            hunger >= 45 &&
            anger < 35 &&
            sim.speechTimer <= 0 &&
            sim.time >= sim.nextRandomSpeechAt &&
            RANDOM_COACH_PHRASES.length > 0
          ) {
            let rIdx = Math.floor(Math.random() * RANDOM_COACH_PHRASES.length);
            if (
              RANDOM_COACH_PHRASES.length > 1 &&
              rIdx === sim.lastRandomPhraseIdx
            ) {
              rIdx = (rIdx + 1) % RANDOM_COACH_PHRASES.length;
            }
            sim.lastRandomPhraseIdx = rIdx;
            sim.speechText = RANDOM_COACH_PHRASES[rIdx];
            sim.speechTimer = 3.8;
            sim.speechUrgent = false;
            sim.nextRandomSpeechAt = sim.time + 9 + Math.random() * 6;
          }

          // Steam puffs whenever coach is bright-red furious (from hunger OR anger!)
          if (mood === 'muy_enfadado' && phase === 'PLAYING') {
            sim.steamTimer -= dt;
            if (sim.steamTimer <= 0) {
              sim.steamTimer = 0.36;
              const { x, y } = sim.petCenterScreen;
              sim.particles.push({
                x: x + (Math.random() > 0.5 ? 58 : -58),
                y: y - 36,
                vx: (Math.random() - 0.5) * 40,
                vy: -60 - Math.random() * 40,
                size: 10 + Math.random() * 6,
                color: '#F8FAFC',
                alpha: 0.85,
                life: 0,
                maxLife: 0.72,
                shape: 'steam',
              });
            }
          }

          // Update flying food projectiles
          for (let i = sim.foods.length - 1; i >= 0; i--) {
            const f = sim.foods[i];
            f.t += dt / f.duration;
            f.rot += dt * 7;
            const targetX = sim.petCenterScreen.x;
            const targetY = sim.petCenterScreen.y + 18;
            const u = Math.min(1, f.t);
            f.x = f.startX + (targetX - f.startX) * u;
            f.y =
              f.startY +
              (targetY - f.startY) * u -
              Math.sin(u * Math.PI) * 145;

            if (f.t >= 1) {
              sim.foods.splice(i, 1);
              sim.hitstopTimer = 0.035;
              sim.squashX = 1.24;
              sim.squashY = 0.78;
              sim.jumpVy = -260;
              sim.speechText = `¡Ñam! ${f.food.name}`;
              sim.speechTimer = 2.0;
              sim.speechUrgent = false;

              for (let p = 0; p < 16; p++) {
                const ang = Math.random() * Math.PI * 2;
                const spd = 65 + Math.random() * 145;
                sim.particles.push({
                  x: targetX,
                  y: targetY,
                  vx: Math.cos(ang) * spd,
                  vy: Math.sin(ang) * spd - 45,
                  size: 4 + Math.random() * 4.5,
                  color:
                    p % 2 === 0 ? f.food.accentColor : f.food.secondaryColor,
                  alpha: 1,
                  life: 0,
                  maxLife: 0.65 + Math.random() * 0.3,
                  shape: p % 4 === 0 ? 'star' : 'circle',
                });
              }

              sim.labels.push({
                x: targetX,
                y: targetY - 96,
                vy: -46,
                text: `+${f.food.hungerGain} Energía · +${f.food.xpGain} XP`,
                color: '#16A34A',
                life: 0,
                maxLife: 1.45,
              });

              if (onFoodConsumed) {
                onFoodConsumed(f.food);
              }
            }
          }

          // Update flying prank objects!
          for (let i = sim.pranks.length - 1; i >= 0; i--) {
            const pr = sim.pranks[i];
            pr.t += dt / pr.duration;
            pr.rot += dt * 13;
            const targetX = sim.petCenterScreen.x;
            const targetY = sim.petCenterScreen.y - 6;
            const u = Math.min(1, pr.t);
            pr.x = pr.startX + (targetX - pr.startX) * u;
            pr.y =
              pr.startY +
              (targetY - pr.startY) * u -
              Math.sin(u * Math.PI) * 135;

            if (pr.t >= 1) {
              sim.pranks.splice(i, 1);
              sim.hitstopTimer = 0.045;
              sim.shakeTimer = 0.42;
              sim.shakeAmp = 9;
              sim.squashX = 1.28;
              sim.squashY = 0.74;
              sim.jumpVy = -310;
              sim.speechText = pr.shout;
              sim.speechTimer = 4.0;
              sim.speechUrgent = true;

              for (let p = 0; p < 18; p++) {
                const ang = Math.random() * Math.PI * 2;
                const spd = 80 + Math.random() * 170;
                sim.particles.push({
                  x: targetX,
                  y: targetY,
                  vx: Math.cos(ang) * spd,
                  vy: Math.sin(ang) * spd - 55,
                  size: 5 + Math.random() * 5,
                  color:
                    p % 3 === 0
                      ? '#DC2626'
                      : p % 3 === 1
                        ? '#F97316'
                        : '#FACC15',
                  alpha: 1,
                  life: 0,
                  maxLife: 0.75 + Math.random() * 0.25,
                  shape: p % 4 === 0 ? 'star' : 'circle',
                });
              }

              if (pr.sublabel) {
                sim.labels.push({
                  x: targetX,
                  y: targetY + 118,
                  vy: 10,
                  text: pr.sublabel,
                  color: '#DC2626',
                  life: 0,
                  maxLife: 2.2,
                });
              }
            }
          }

          // Update particles
          for (let i = sim.particles.length - 1; i >= 0; i--) {
            const p = sim.particles[i];
            p.life += dt;
            if (p.life >= p.maxLife) {
              sim.particles.splice(i, 1);
              continue;
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (p.shape !== 'steam') {
              p.vy += 260 * dt;
            }
            p.alpha = 1 - p.life / p.maxLife;
          }

          // Update floating labels
          for (let i = sim.labels.length - 1; i >= 0; i--) {
            const l = sim.labels[i];
            l.life += dt;
            if (l.life >= l.maxLife) {
              sim.labels.splice(i, 1);
              continue;
            }
            l.y += l.vy * dt;
          }
        }
      }

      // Render Frame
      ctx.save();
      if (sim.shakeTimer > 0) {
        const factor = sim.shakeTimer / 0.42;
        ctx.translate(
          (Math.random() - 0.5) * sim.shakeAmp * 2 * factor,
          (Math.random() - 0.5) * sim.shakeAmp * 2 * factor
        );
      }

      const { stageCenterX, stageWidth, groundY } = drawFutsalCourt(
        w,
        h,
        sim.time,
        mood,
        stage.tier,
        juggleMode
      );

      const petSize = getCoachSpriteSize(w, h, juggleMode);
      const roamSpan = Math.max(40, stageWidth * 0.34);
      const petX = juggleMode
        ? sim.jugglePetX
        : stageCenterX + sim.petOffsetX * roamSpan;

      const idleBob = sim.juggleActive
        ? 0
        : mood === 'muerto'
          ? Math.sin(sim.time * 1.6) * 5 - 12
          : mood === 'muy_enfadado'
            ? Math.sin(sim.time * 18) * 2
            : Math.sin(sim.time * 3.1) * 7;

      const angryJitterX =
        !sim.juggleActive && mood === 'muy_enfadado' && !isPaused
          ? Math.sin(sim.time * 38) * 2.8
          : 0;

      const petCenterX = petX + angryJitterX;
      const petCenterY = groundY - petSize * 0.5 + sim.jumpY + idleBob;

      sim.petCenterScreen = {
        x: petCenterX,
        y: petCenterY,
        r: petSize * 0.48,
      };

      // Always-visible team inside joke: 8L water garrafa wearing the purple team jersey (hidden during full-court juggle)
      if (!juggleMode) {
        const jugScale = Math.min(1.18, Math.max(0.8, Math.min(w / 480, h / 640)));
        const jugX =
          w > 540
            ? Math.min(w - 58 * jugScale, stageCenterX + Math.min(250, w * 0.34))
            : w - 42 * jugScale;
        const jugY = groundY + 14;
        drawGarrafa8LMorada(ctx, jugX, jugY, jugScale, sim.time);
      }

      // Evolution light pillar
      if (sim.evolveFlash > 0) {
        const alpha = Math.min(0.45, sim.evolveFlash * 0.4);
        const pillarGrad = ctx.createLinearGradient(
          petCenterX - 90,
          0,
          petCenterX + 90,
          0
        );
        pillarGrad.addColorStop(0, 'rgba(250, 204, 21, 0)');
        pillarGrad.addColorStop(0.5, `rgba(250, 204, 21, ${alpha})`);
        pillarGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = pillarGrad;
        ctx.fillRect(petCenterX - 95, 0, 190, groundY + 20);
      }

      // Ground contact shadow on futsal court
      const heightRatio = Math.max(0.45, 1 + sim.jumpY / 260);
      ctx.fillStyle = 'rgba(12, 34, 56, 0.34)';
      ctx.beginPath();
      ctx.ellipse(
        petX,
        groundY + 4,
        petSize * 0.34 * heightRatio,
        petSize * 0.085 * heightRatio,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Draw Entrenagochy sprite (smiling excitedly while juggling!)
      const activeSpriteMood: MoodState =
        sim.juggleActive && mood !== 'muerto' ? 'contento' : mood;
      const spriteCanvas = sprites?.canvases[activeSpriteMood];
      ctx.save();
      ctx.translate(petCenterX, petCenterY);
      const breath = sim.juggleActive ? 1 : 1 + Math.sin(sim.time * 3.1) * 0.02;
      const tilt = sim.juggleActive
        ? Math.max(-0.14, Math.min(0.14, sim.jugglePetVx * 0.00025))
        : mood === 'muy_enfadado'
          ? Math.sin(sim.time * 13) * 0.045
          : Math.sin(sim.time * 1.55) * 0.025;
      ctx.rotate(tilt);
      ctx.scale(sim.squashX * breath, sim.squashY / breath);

      if (spriteCanvas) {
        const aspect = spriteCanvas.width / spriteCanvas.height;
        const drawH = petSize;
        const drawW = drawH * aspect;
        if (mood !== 'muerto') {
          drawHeadBackCosmetic(ctx, drawW, drawH, equippedHead, sim.time);
        }
        ctx.drawImage(spriteCanvas, -drawW / 2, -drawH / 2, drawW, drawH);
        if (mood !== 'muerto') {
          drawCoachFrontCosmetics(
            ctx,
            drawW,
            drawH,
            equippedHead,
            equippedFace,
            sim.time
          );
        }
      }
      ctx.restore();

      if (mood === 'muerto') {
        drawDeceasedHalo(petCenterX, petCenterY, petSize, sim.time);
      }

      // Interactive Head-Juggling Futsal Ball (resting invite OR live airborne rally!)
      if (juggleMode) {
        // Render falling shoes & cones with floor shadow telegraph
        for (const hz of sim.juggleHazards) {
          const hNorm = Math.max(0.25, 1 - Math.max(0, groundY - hz.y) / Math.max(240, h * 0.7));
          ctx.fillStyle = 'rgba(220, 38, 38, 0.25)';
          ctx.beginPath();
          ctx.ellipse(hz.x, groundY + 6, 15 * hNorm, 5 * hNorm, 0, 0, Math.PI * 2);
          ctx.fill();

          if (hz.kind === 'shoe') {
            drawFallingShoe(ctx, hz.x, hz.y, hz.rot, hz.scale);
          } else {
            ctx.save();
            ctx.translate(hz.x, hz.y);
            ctx.scale(hz.scale, hz.scale);
            drawPrankObject(ctx, 'cone', 0, 0, hz.rot);
            ctx.restore();
          }
        }

        const ballR = Math.min(23, Math.max(17, petSize * 0.14));
        const hNorm = Math.max(0.24, 1 - (groundY - sim.juggleBallY) / 420);
        ctx.fillStyle = 'rgba(10, 28, 48, 0.32)';
        ctx.beginPath();
        ctx.ellipse(
          sim.juggleBallX,
          groundY + 10,
          ballR * hNorm,
          5.5 * hNorm,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();

        ctx.save();
        ctx.translate(sim.juggleBallX, sim.juggleBallY);
        ctx.scale(2 - sim.juggleBallSquash, sim.juggleBallSquash);
        ctx.rotate(sim.juggleBallRot);
        drawStyledFutsalBall(ctx, 0, 0, ballR, equippedBall);
        ctx.restore();
      } else {
        // Resting interactive futsal ball inviting the player to start head-juggling
        const { x: bx, y: by } = sim.idleBallScreen;
        const pulse = 1 + Math.sin(sim.time * 4) * 0.08;

        ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.beginPath();
        ctx.ellipse(bx, by + 15, 16, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();

        if (phase === 'PLAYING' && mood !== 'muerto') {
          ctx.save();
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(bx, by, 21 * pulse, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        drawStyledFutsalBall(ctx, bx, by, 16, equippedBall);

        if (phase === 'PLAYING' && mood !== 'muerto') {
          ctx.save();
          ctx.font = '700 10.5px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#FFFDF9';
          ctx.strokeStyle = '#103B5E';
          ctx.lineWidth = 3;
          ctx.strokeText('Toques', bx, by + 30);
          ctx.fillText('Toques', bx, by + 30);
          ctx.restore();
        }
      }

      // Flying foods & pranks
      for (const f of sim.foods) {
        drawCanvasFood(ctx, f.food, f.x, f.y, f.rot, 1.1);
      }
      for (const pr of sim.pranks) {
        drawPrankObject(ctx, pr.visual, pr.x, pr.y, pr.rot);
      }

      // Particles
      for (const p of sim.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        if (p.shape === 'star') {
          drawStar(ctx, p.x, p.y, 5, p.size, p.size * 0.45);
          ctx.fill();
        } else if (p.shape === 'heart') {
          drawHeart(ctx, p.x, p.y, p.size);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Speech bubble
      if (phase === 'PLAYING') {
        if (sim.speechTimer > 0 && sim.speechText) {
          drawSpeechBubble(
            petCenterX,
            petCenterY - petSize * 0.56,
            sim.speechText,
            sim.speechUrgent
          );
        } else if (hunger > 0 && (hunger < 45 || anger >= 35)) {
          const pulseOn = Math.floor(sim.time * 0.5) % 2 === 0;
          const moodEntry = MOOD_META[mood];
          const phrases =
            hunger >= 45 && moodEntry.angerPhrases
              ? moodEntry.angerPhrases
              : moodEntry.phrases;
          const idx = Math.floor(sim.time / 6) % phrases.length;
          if (hunger < 25 || anger >= 65 || pulseOn) {
            drawSpeechBubble(
              petCenterX,
              petCenterY - petSize * 0.56,
              phrases[idx],
              true
            );
          }
        }
      }

      // Floating feedback numbers (wraps long texts cleanly into up to 2 lines)
      const labelFontSize = canvas.clientWidth < 520 ? 12.5 : 15;
      const maxLabelWidth = Math.min(250, Math.max(170, canvas.clientWidth - 130));
      for (const l of sim.labels) {
        const alpha = 1 - l.life / l.maxLife;
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.font = `700 ${labelFontSize}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#FFFDF9';
        ctx.fillStyle = l.color;

        const words = l.text.split(' ');
        const lines: string[] = [];
        let currentLine = '';
        for (const word of words) {
          const candidate = currentLine ? `${currentLine} ${word}` : word;
          if (currentLine && ctx.measureText(candidate).width > maxLabelWidth) {
            lines.push(currentLine);
            currentLine = word;
          } else {
            currentLine = candidate;
          }
        }
        if (currentLine) lines.push(currentLine);
        const visibleLines = lines.slice(0, 2);
        const lineHeight = labelFontSize + 4;
        const clampedX = Math.max(
          16 + maxLabelWidth * 0.5,
          Math.min(canvas.clientWidth - 16 - maxLabelWidth * 0.5, l.x)
        );
        visibleLines.forEach((line, idx) => {
          const ly = l.y + idx * lineHeight;
          ctx.strokeText(line, clampedX, ly, canvas.clientWidth - 28);
          ctx.fillText(line, clampedX, ly, canvas.clientWidth - 28);
        });
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const sim = simRef.current;
    if (!sim.juggleActive || propsRef.current.phase !== 'PLAYING') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    sim.jugglePointerX = e.clientX - rect.left;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { phase, mood, hunger } = propsRef.current;
    if (phase !== 'PLAYING' || mood === 'muerto') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const sim = simRef.current;

    // If currently juggling on the main court -> move toward tap & power-header hop!
    if (sim.juggleActive) {
      sim.jugglePointerX = px;
      sim.juggleJumpBuffer = 0.14;
      return;
    }

    // Check click on the resting futsal ball OR on Entrenagochy -> start live head juggling!
    const distPet = Math.hypot(
      px - sim.petCenterScreen.x,
      py - sim.petCenterScreen.y
    );
    const distBall = Math.hypot(
      px - sim.idleBallScreen.x,
      py - sim.idleBallScreen.y
    );

    if (
      distBall <= sim.idleBallScreen.r * 1.9 ||
      distPet <= sim.petCenterScreen.r * 1.15
    ) {
      beginHeadJuggle();
      return;
    }

    // 3. Otherwise, move Entrenagochy across the court toward the tapped spot
    const stageW = Math.min(480, rect.width * 0.64);
    const roamSpan = Math.max(40, stageW * 0.34);
    const rel = (px - rect.width * 0.5) / roamSpan;
    sim.targetOffsetX = Math.max(-0.85, Math.min(0.85, rel));
    sim.nextWanderAt = sim.time + 3.5;
    sim.jumpVy = -190;
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      className="block h-full w-full cursor-pointer select-none touch-none"
      aria-label="Pista de fútbol sala interactiva de Entrenagochy con toques de cabeza"
    />
  );
};
