import { PlayPlayerPos } from './teamPlays';

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Rotates horizontal Pizarra Táctica coordinates (0..100, 0..100) into a vertical
 * futsal whiteboard where our team ALWAYS attacks UPWARD (↑):
 * - 'full' & 'goal' (originally attacking Right +x): 90° CCW -> vx = y, vy = 100 - x
 *   (left wing stays on the LEFT, right wing stays on the RIGHT, goal is at TOP).
 * - 'half' (originally attacking Left -x toward Zona 2): 90° CW -> vx = 100 - y, vy = x
 *   (home goal is at BOTTOM, Zona 2 midfield is at TOP, left/right wings stay accurate).
 */
export function rotateToVertical(
  xPct: number,
  yPct: number,
  courtView: 'full' | 'half' | 'goal'
): { vx: number; vy: number } {
  if (courtView === 'half') {
    return {
      vx: clamp(100 - yPct, 0, 100),
      vy: clamp(xPct, 0, 100),
    };
  }
  return {
    vx: clamp(yPct, 0, 100),
    vy: clamp(100 - xPct, 0, 100),
  };
}

export function mapVerticalCoord(
  xPct: number,
  yPct: number,
  w: number,
  h: number,
  courtView: 'full' | 'half' | 'goal'
): { x: number; y: number } {
  const { vx, vy } = rotateToVertical(xPct, yPct, courtView);
  const padX = w * 0.06;
  const padY = h * 0.03;
  return {
    x: padX + (vx / 100) * (w - padX * 2),
    y: padY + (vy / 100) * (h - padY * 2),
  };
}

export function unmapVerticalCoord(
  px: number,
  py: number,
  w: number,
  h: number,
  courtView: 'full' | 'half' | 'goal'
): { x: number; y: number } {
  const padX = w * 0.06;
  const padY = h * 0.03;
  const spanX = Math.max(1, w - padX * 2);
  const spanY = Math.max(1, h - padY * 2);
  const vx = clamp(((px - padX) / spanX) * 100, 0, 100);
  const vy = clamp(((py - padY) / spanY) * 100, 0, 100);

  if (courtView === 'half') {
    return {
      x: vy,
      y: clamp(100 - vx, 0, 100),
    };
  }
  return {
    x: clamp(100 - vy, 0, 100),
    y: vx,
  };
}

export function getAttackingGoalRect(
  w: number,
  h: number,
  courtView: 'full' | 'half' | 'goal'
): { x: number; y: number; w: number; h: number; cx: number; cy: number; lineY: number } | null {
  if (courtView === 'half') return null;
  const leftLine = w * 0.06;
  const rightLine = w * 0.94;
  const pitchW = rightLine - leftLine;
  const midX = (leftLine + rightLine) / 2;

  if (courtView === 'full') {
    const lineY = h * 0.055;
    const goalW = pitchW * 0.2;
    const goalD = h * 0.036;
    return {
      x: midX - goalW / 2,
      y: lineY - goalD,
      w: goalW,
      h: goalD,
      cx: midX,
      cy: lineY - goalD * 0.35,
      lineY,
    };
  }

  const lineY = h * 0.14;
  const goalW = pitchW * 0.22;
  const goalD = h * 0.07;
  return {
    x: midX - goalW / 2,
    y: lineY - goalD,
    w: goalW,
    h: goalD,
    cx: midX,
    cy: lineY - goalD * 0.35,
    lineY,
  };
}

function drawDirectionHint(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  text: string
) {
  ctx.save();
  ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.fillText(text, cx, cy);
  ctx.restore();
}

function drawGoalNetVertical(
  ctx: CanvasRenderingContext2D,
  cx: number,
  lineY: number,
  goalW: number,
  goalD: number,
  direction: 'up' | 'down'
) {
  const x0 = cx - goalW / 2;
  const y0 = direction === 'up' ? lineY - goalD : lineY;

  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.6;
  ctx.fillRect(x0, y0, goalW, goalD);
  ctx.strokeRect(x0, y0, goalW, goalD);

  // Net mesh lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 1;
  for (let nx = x0 + 9; nx < x0 + goalW; nx += 9) {
    ctx.beginPath();
    ctx.moveTo(nx, y0);
    ctx.lineTo(nx, y0 + goalD);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawVerticalCourt(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  courtView: 'full' | 'half' | 'goal'
) {
  // Deep indoor 40x20 blue futsal floor
  ctx.fillStyle = '#14588A';
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal parquet/court bands
  ctx.fillStyle = 'rgba(255, 255, 255, 0.038)';
  const bands = 8;
  const bh = h / bands;
  for (let i = 0; i < bands; i += 2) {
    ctx.fillRect(0, i * bh, w, bh);
  }

  const leftLine = w * 0.06;
  const rightLine = w * 0.94;
  const pitchW = rightLine - leftLine;
  const midX = (leftLine + rightLine) / 2;

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.lineWidth = 2.2;

  if (courtView === 'full') {
    const topLine = h * 0.055;
    const bottomLine = h * 0.945;
    const pitchH = bottomLine - topLine;
    const midY = (topLine + bottomLine) / 2;

    // Outer boundary
    ctx.strokeRect(leftLine, topLine, pitchW, pitchH);

    // Center line & circle
    ctx.beginPath();
    ctx.moveTo(leftLine, midY);
    ctx.lineTo(rightLine, midY);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(midX, midY, pitchW * 0.17, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(midX, midY, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // 6m Penalty D-arcs (top attacking goal & bottom defending goal)
    const arcR = pitchW * 0.24;
    ctx.beginPath();
    ctx.arc(midX, topLine, arcR, 0, Math.PI);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(midX, bottomLine, arcR, Math.PI, Math.PI * 2);
    ctx.stroke();

    // 6m & 10m spots
    const drawSpot = (y: number) => {
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath();
      ctx.arc(midX, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    };
    drawSpot(topLine + pitchH * 0.15);
    drawSpot(topLine + pitchH * 0.25);
    drawSpot(bottomLine - pitchH * 0.15);
    drawSpot(bottomLine - pitchH * 0.25);

    // Goals (top & bottom)
    const goalW = pitchW * 0.2;
    const goalD = h * 0.036;
    drawGoalNetVertical(ctx, midX, topLine, goalW, goalD, 'up');
    drawGoalNetVertical(ctx, midX, bottomLine, goalW, goalD, 'down');

    drawDirectionHint(ctx, midX, topLine + arcR + 15, '↑ Ataque');
  } else if (courtView === 'half') {
    const topLine = h * 0.04;
    const bottomLine = h * 0.93;
    const pitchH = bottomLine - topLine;

    // Outer half-court (top = midfield/Zona 2, bottom = home goal line)
    ctx.strokeRect(leftLine, topLine, pitchW, pitchH);

    // Half center circle at TOP edge (Zona 2 midfield)
    ctx.beginPath();
    ctx.arc(midX, topLine, pitchW * 0.19, 0, Math.PI);
    ctx.stroke();

    // Home goal 6m penalty D-arc at BOTTOM
    const arcR = pitchW * 0.27;
    ctx.beginPath();
    ctx.arc(midX, bottomLine, arcR, Math.PI, Math.PI * 2);
    ctx.stroke();

    // 6m & 10m spots
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.beginPath();
    ctx.arc(midX, bottomLine - pitchH * 0.26, 2.8, 0, Math.PI * 2);
    ctx.arc(midX, bottomLine - pitchH * 0.44, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Home goal at bottom
    const goalW = pitchW * 0.2;
    const goalD = h * 0.042;
    drawGoalNetVertical(ctx, midX, bottomLine, goalW, goalD, 'down');

    drawDirectionHint(ctx, midX, topLine + 16, '↑ Salida a Zona 2');
  } else {
    // 'goal' view (corner kick attacking TOP goal around vy = 12%)
    const topLine = h * 0.14;
    const bottomLine = h * 0.965;
    const pitchH = bottomLine - topLine;

    // Court boundary
    ctx.strokeRect(leftLine, topLine, pitchW, pitchH);

    // Top-left & top-right corner arcs
    ctx.beginPath();
    ctx.arc(leftLine, topLine, 14, 0, Math.PI / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rightLine, topLine, 14, Math.PI / 2, Math.PI);
    ctx.stroke();

    // Attacking 6m D-arc proportioned to keep realistic futsal wing corridors
    const arcR = pitchW * 0.29;
    ctx.beginPath();
    ctx.arc(midX, topLine, arcR, 0, Math.PI);
    ctx.stroke();

    // 6m & 10m marks
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.beginPath();
    ctx.arc(midX, topLine + pitchH * 0.25, 2.8, 0, Math.PI * 2);
    ctx.arc(midX, topLine + pitchH * 0.44, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Attacking goal net at top
    const goalW = pitchW * 0.22;
    const goalD = h * 0.07;
    drawGoalNetVertical(ctx, midX, topLine, goalW, goalD, 'up');

    drawDirectionHint(ctx, midX, bottomLine - 16, '↑ Estrategia ofensiva');
  }
}

export function isOffCourtDummy(p: PlayPlayerPos): boolean {
  return p.x === 0 && p.y === 0;
}

export function drawPlayerToken(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  jersey: number,
  color: string,
  isGK: boolean,
  isHighlighted: boolean,
  showQuestionMark: boolean,
  pulsePhase: number,
  baseRadius: number,
  options?: {
    highlightColor?: string;
    highlightFill?: string;
    isError?: boolean;
  }
) {
  const radius = isHighlighted ? baseRadius + 1.5 : baseRadius;
  const ringColor = options?.isError
    ? '#EF4444'
    : options?.highlightColor || '#FACC15';
  const fillGlow = options?.isError
    ? 'rgba(239, 68, 68, 0.28)'
    : options?.highlightFill || 'rgba(250, 204, 21, 0.22)';

  // Focus halo for selected / highlighted / target player
  if (isHighlighted || options?.isError) {
    const pulse = 1 + Math.sin(pulsePhase * 5) * 0.08;
    ctx.save();
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(x, y, (radius + 5) * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = fillGlow;
    ctx.beginPath();
    ctx.arc(x, y, (radius + 5) * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Contact shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
  ctx.beginPath();
  ctx.ellipse(
    x,
    y + radius * 0.88,
    radius * 0.84,
    radius * 0.32,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // Circle fill
  ctx.fillStyle = isGK ? '#1F2937' : color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();

  // Crisp outer rim
  ctx.strokeStyle = options?.isError
    ? '#FCA5A5'
    : isHighlighted
      ? options?.highlightColor || '#FDE047'
      : '#FFFFFF';
  ctx.lineWidth = isHighlighted || options?.isError ? 2.4 : 1.6;
  ctx.stroke();

  // Jersey number
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 ${Math.max(9, Math.round(radius * 1.02))}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(jersey), x, y + 0.5);

  // "?" decision badge when paused before the player's move
  if (showQuestionMark && isHighlighted) {
    ctx.save();
    const qx = x + radius + 4.5;
    const qy = y - radius - 3;
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#1F242D';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(qx, qy, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1F242D';
    ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', qx, qy + 0.5);
    ctx.restore();
  }
}

export function drawFutsalBall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number
) {
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.95, r, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawArrowLine(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  options: {
    color: string;
    dashed?: boolean;
    lineWidth?: number;
    headSize?: number;
    alpha?: number;
  }
) {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const len = Math.hypot(dx, dy);
  if (len < 4) return;

  const angle = Math.atan2(dy, dx);
  const headSize = options.headSize ?? 11;
  const lineWidth = options.lineWidth ?? 3;

  ctx.save();
  if (options.alpha !== undefined) ctx.globalAlpha = options.alpha;
  ctx.strokeStyle = options.color;
  ctx.fillStyle = options.color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (options.dashed) {
    ctx.setLineDash([8, 6]);
  }

  // Stop shaft slightly before arrowhead tip
  const shaftEndX = toX - Math.cos(angle) * (headSize * 0.65);
  const shaftEndY = toY - Math.sin(angle) * (headSize * 0.65);

  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(shaftEndX, shaftEndY);
  ctx.stroke();

  // Solid arrowhead
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(
    toX - headSize * Math.cos(angle - Math.PI / 6),
    toY - headSize * Math.sin(angle - Math.PI / 6)
  );
  ctx.lineTo(
    toX - headSize * Math.cos(angle + Math.PI / 6),
    toY - headSize * Math.sin(angle + Math.PI / 6)
  );
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
