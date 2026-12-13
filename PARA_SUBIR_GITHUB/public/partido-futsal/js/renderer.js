export const WORLD_W = 500;
export const WORLD_H = 900;
export const MARGIN_X = 26;
export const MARGIN_Y = 38;
export const POST_L = 175;
export const POST_R = 325;
export const PLAYER_RAD = 20;
export const BALL_RAD = 10;

export const BALL_SKINS = {
  ball_classic: { label: 'Clásico', base: '#FFFFFF', panels: '#1F242D', stroke: '#1F242D', highlight: 'rgba(255,255,255,0.65)' },
  ball_morado:  { label: 'Morado',  base: '#7C54BA', panels: '#F8FAFC', stroke: '#2E1065', highlight: 'rgba(255,255,255,0.45)' },
  ball_neon:    { label: 'Neón',    base: '#BEF264', panels: '#14532D', stroke: '#14532D', highlight: 'rgba(255,255,255,0.55)' },
  ball_rojo:    { label: 'Rojo',    base: '#EF4444', panels: '#FFF5F5', stroke: '#7F1D1D', highlight: 'rgba(255,255,255,0.42)' },
  ball_azul:    { label: 'Azul',    base: '#38BDF8', panels: '#0F172A', stroke: '#0C4A6E', highlight: 'rgba(255,255,255,0.48)' },
  ball_rosa:    { label: 'Rosa',    base: '#F472B6', panels: '#500724', stroke: '#831843', highlight: 'rgba(255,255,255,0.45)' },
  ball_dorado:  { label: 'Oro',     base: '#FACC15', panels: '#78350F', stroke: '#713F12', highlight: 'rgba(255,255,255,0.6)' }
};

function drawGoalNet(ctx, lineY, direction) {
  const goalW = POST_R - POST_L;
  const goalD = 24;
  const x0 = POST_L;
  const y0 = direction === 'up' ? lineY - goalD : lineY;

  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 3;
  ctx.fillRect(x0, y0, goalW, goalD);
  ctx.strokeRect(x0, y0, goalW, goalD);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 1;
  for (let nx = x0 + 10; nx < x0 + goalW; nx += 10) {
    ctx.beginPath();
    ctx.moveTo(nx, y0);
    ctx.lineTo(nx, y0 + goalD);
    ctx.stroke();
  }
  for (let ny = y0 + 8; ny < y0 + goalD; ny += 8) {
    ctx.beginPath();
    ctx.moveTo(x0, ny);
    ctx.lineTo(x0 + goalW, ny);
    ctx.stroke();
  }

  // Goalposts
  const posts = [
    { x: POST_L, y: lineY },
    { x: POST_R, y: lineY }
  ];
  for (const post of posts) {
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#1F242D';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(post.x, post.y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawCourt(ctx) {
  // Deep indoor 40x20 blue futsal floor
  ctx.fillStyle = '#14588A';
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Subtle horizontal parquet bands
  ctx.fillStyle = 'rgba(255, 255, 255, 0.038)';
  const bands = 10;
  const bh = WORLD_H / bands;
  for (let i = 0; i < bands; i += 2) {
    ctx.fillRect(0, i * bh, WORLD_W, bh);
  }

  const leftLine = MARGIN_X;
  const rightLine = WORLD_W - MARGIN_X;
  const topLine = MARGIN_Y;
  const bottomLine = WORLD_H - MARGIN_Y;
  const pitchW = rightLine - leftLine;
  const pitchH = bottomLine - topLine;
  const midX = WORLD_W / 2;
  const midY = WORLD_H / 2;

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.lineWidth = 2.6;

  // Outer pitch rectangle
  ctx.strokeRect(leftLine, topLine, pitchW, pitchH);

  // Halfway line & center circle
  ctx.beginPath();
  ctx.moveTo(leftLine, midY);
  ctx.lineTo(rightLine, midY);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(midX, midY, 74, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(midX, midY, 4, 0, Math.PI * 2);
  ctx.fill();

  // 6m Penalty D-arcs
  const arcR = 110;
  ctx.beginPath();
  ctx.arc(midX, topLine, arcR, 0, Math.PI);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(midX, bottomLine, arcR, Math.PI, Math.PI * 2);
  ctx.stroke();

  // Corner arcs
  const cr = 16;
  ctx.beginPath(); ctx.arc(leftLine, topLine, cr, 0, Math.PI / 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(rightLine, topLine, cr, Math.PI / 2, Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.arc(leftLine, bottomLine, cr, -Math.PI / 2, 0); ctx.stroke();
  ctx.beginPath(); ctx.arc(rightLine, bottomLine, cr, Math.PI, Math.PI * 1.5); ctx.stroke();

  // 6m & 10m spots
  const spots = [
    topLine + 115,
    topLine + 195,
    bottomLine - 115,
    bottomLine - 195
  ];
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  for (const sy of spots) {
    ctx.beginPath();
    ctx.arc(midX, sy, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle attack label
  ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
  ctx.fillText('↑ TU ATAQUE', midX, topLine + arcR + 18);

  // Goals
  drawGoalNet(ctx, topLine, 'up');
  drawGoalNet(ctx, bottomLine, 'down');
  ctx.restore();
}

export function drawArrowLine(ctx, fromX, fromY, toX, toY, options = {}) {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const len = Math.hypot(dx, dy);
  if (len < 6) return;

  const angle = Math.atan2(dy, dx);
  const headSize = options.headSize ?? 12;
  const lineWidth = options.lineWidth ?? 3.5;

  ctx.save();
  if (options.alpha !== undefined) ctx.globalAlpha = options.alpha;
  ctx.strokeStyle = options.color || '#FACC15';
  ctx.fillStyle = options.color || '#FACC15';
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (options.dashed) ctx.setLineDash([8, 6]);

  const shaftEndX = toX - Math.cos(angle) * (headSize * 0.65);
  const shaftEndY = toY - Math.sin(angle) * (headSize * 0.65);

  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(shaftEndX, shaftEndY);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(toX - headSize * Math.cos(angle - Math.PI / 6), toY - headSize * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(toX - headSize * Math.cos(angle + Math.PI / 6), toY - headSize * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawPlayerToken(ctx, p, px, py, { isOwner, isSelected, isMyTeam, pulsePhase }) {
  const radius = isSelected || isOwner ? PLAYER_RAD + 1 : PLAYER_RAD;
  const isGK = p.role === 'GK';

  // Target waypoint marker if moving
  if (isMyTeam && p.target) {
    // caller draws transformed waypoint if needed
  }

  // Highlight halo for owner or selected
  if (isOwner || isSelected) {
    const pulse = 1 + Math.sin(pulsePhase * 5) * 0.08;
    const ringColor = isOwner ? '#FACC15' : '#FFFFFF';
    const fillGlow = isOwner ? 'rgba(250, 204, 21, 0.25)' : 'rgba(255, 255, 255, 0.16)';

    ctx.save();
    ctx.strokeStyle = ringColor;
    ctx.fillStyle = fillGlow;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(px, py, (radius + 6) * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Immune cooldown subtle ring
  if (p.immune > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(px, py, radius + 3.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Contact shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
  ctx.beginPath();
  ctx.ellipse(px, py + radius * 0.86, radius * 0.85, radius * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body circle
  ctx.fillStyle = isGK ? '#1F2937' : p.color;
  ctx.beginPath();
  ctx.arc(px, py, radius, 0, Math.PI * 2);
  ctx.fill();

  // GK colored sash/accent ring so you still know which team she belongs to
  if (isGK) {
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(px, py, radius - 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Crisp outer rim
  ctx.strokeStyle = isOwner ? '#FDE047' : isSelected ? '#FFFFFF' : '#1F242D';
  ctx.lineWidth = isOwner || isSelected ? 2.8 : 2;
  ctx.beginPath();
  ctx.arc(px, py, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Jersey number
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 15px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.jersey ?? p.id), px, py + 0.5);

  if (isSelected) {
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#1F242D';
    ctx.lineWidth = 3;
    ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeText('TÚ', px, py - radius - 9);
    ctx.fillText('TÚ', px, py - radius - 9);
    ctx.restore();
  }
}

export function drawStyledFutsalBall(ctx, x, y, r, skinId = 'ball_classic', isOut = false) {
  const skin = BALL_SKINS[skinId] ?? BALL_SKINS.ball_classic;
  ctx.save();

  // Contact shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.95, r, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isOut) {
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, r + 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.translate(x, y);

  ctx.fillStyle = skin.base;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = skin.panels;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
    const px = Math.cos(a) * r * 0.38;
    const py = Math.sin(a) * r * 0.38;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < 5; i++) {
    const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
  }

  const shine = ctx.createRadialGradient(-r * 0.34, -r * 0.34, r * 0.08, 0, 0, r * 1.1);
  shine.addColorStop(0, skin.highlight);
  shine.addColorStop(0.55, 'rgba(255,255,255,0)');
  shine.addColorStop(1, 'rgba(15,23,42,0.22)');
  ctx.fillStyle = shine;
  ctx.fillRect(-r, -r, r * 2, r * 2);

  ctx.restore();

  ctx.strokeStyle = skin.stroke;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}
