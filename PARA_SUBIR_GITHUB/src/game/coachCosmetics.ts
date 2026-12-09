import { BALL_SKINS } from './constants';
import { BallSkinId, FaceAccessoryId, HeadAccessoryId } from './types';

function drawSparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  alpha: number
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = Math.max(1, r * 0.12);
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.14, -r * 0.14, r, 0);
  ctx.quadraticCurveTo(r * 0.14, r * 0.14, 0, r);
  ctx.quadraticCurveTo(-r * 0.14, r * 0.14, -r, 0);
  ctx.quadraticCurveTo(-r * 0.14, -r * 0.14, 0, -r);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws styled futsal ball with 3D shading and custom skin palette.
 */
export function drawStyledFutsalBall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  skinId: BallSkinId = 'ball_classic'
) {
  const skin = BALL_SKINS[skinId] ?? BALL_SKINS.ball_classic;
  ctx.save();
  ctx.translate(x, y);

  // Base sphere
  ctx.fillStyle = skin.base;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Clip panels inside circle
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();

  // Classic futsal pentagon patches
  ctx.fillStyle = skin.panels;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
    const px = Math.cos(a) * r * 0.36;
    const py = Math.sin(a) * r * 0.36;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Subtle seam lines
  ctx.strokeStyle = skin.stroke;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = Math.max(1, r * 0.08);
  for (let i = 0; i < 5; i++) {
    const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34);
    ctx.lineTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  for (let i = 0; i < 5; i++) {
    const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(
      Math.cos(a) * r * 0.88,
      Math.sin(a) * r * 0.88,
      r * 0.26,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  // Glossy top-left highlight & bottom-right shadow
  const shine = ctx.createRadialGradient(
    -r * 0.34,
    -r * 0.34,
    r * 0.08,
    0,
    0,
    r * 1.1
  );
  shine.addColorStop(0, skin.highlight);
  shine.addColorStop(0.55, 'rgba(255,255,255,0)');
  shine.addColorStop(1, 'rgba(15,23,42,0.22)');
  ctx.fillStyle = shine;
  ctx.fillRect(-r, -r, r * 2, r * 2);

  ctx.restore();

  // Crisp outer rim
  ctx.strokeStyle = skin.stroke;
  ctx.lineWidth = Math.max(1.8, r * 0.12);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws rear-layer cosmetics (such as long hair flowing behind the head).
 * Assumes canvas origin (0, 0) is the center of the coach sprite.
 */
export function drawHeadBackCosmetic(
  ctx: CanvasRenderingContext2D,
  drawW: number,
  drawH: number,
  headId: HeadAccessoryId,
  time: number
) {
  if (headId !== 'head_pelo_largo') return;

  const sway = Math.sin(time * 2.8) * drawW * 0.02;
  ctx.save();

  const hairGrad = ctx.createLinearGradient(0, -drawH * 0.5, 0, drawH * 0.56);
  hairGrad.addColorStop(0, '#5B3522');
  hairGrad.addColorStop(0.55, '#432517');
  hairGrad.addColorStop(1, '#2D180E');

  ctx.fillStyle = hairGrad;
  ctx.strokeStyle = '#1F110A';
  ctx.lineWidth = Math.max(2, drawH * 0.015);

  // Full flowing long hair silhouette behind head & shoulders
  ctx.beginPath();
  ctx.moveTo(0, -drawH * 0.52);
  ctx.bezierCurveTo(
    -drawW * 0.54,
    -drawH * 0.48,
    -drawW * 0.62,
    -drawH * 0.02,
    -drawW * 0.54 + sway,
    drawH * 0.46
  );
  ctx.quadraticCurveTo(
    -drawW * 0.36 + sway,
    drawH * 0.58,
    -drawW * 0.2,
    drawH * 0.44
  );
  ctx.lineTo(drawW * 0.2, drawH * 0.44);
  ctx.quadraticCurveTo(
    drawW * 0.36 + sway,
    drawH * 0.58,
    drawW * 0.54 + sway,
    drawH * 0.46
  );
  ctx.bezierCurveTo(
    drawW * 0.62,
    -drawH * 0.02,
    drawW * 0.54,
    -drawH * 0.48,
    0,
    -drawH * 0.52
  );
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws front-layer head & face accessories in the coach sprite's local space.
 * Assumes canvas origin (0, 0) is the center of the coach sprite.
 */
export function drawCoachFrontCosmetics(
  ctx: CanvasRenderingContext2D,
  drawW: number,
  drawH: number,
  headId: HeadAccessoryId,
  faceId: FaceAccessoryId,
  time: number
) {
  const s = drawH;

  // ==========================
  // 1. FACE ACCESSORIES
  // ==========================
  if (faceId === 'face_barba') {
    ctx.save();
    const beardGrad = ctx.createLinearGradient(0, s * 0.14, 0, s * 0.5);
    beardGrad.addColorStop(0, '#5A3621');
    beardGrad.addColorStop(1, '#2D1A10');
    ctx.fillStyle = beardGrad;
    ctx.strokeStyle = '#1C1009';
    ctx.lineWidth = Math.max(1.8, s * 0.014);

    // Lower jaw & chin beard
    ctx.beginPath();
    ctx.moveTo(-drawW * 0.34, s * 0.1);
    ctx.quadraticCurveTo(-drawW * 0.38, s * 0.35, -drawW * 0.2, s * 0.46);
    ctx.quadraticCurveTo(0, s * 0.54, drawW * 0.2, s * 0.46);
    ctx.quadraticCurveTo(drawW * 0.38, s * 0.35, drawW * 0.34, s * 0.1);
    ctx.quadraticCurveTo(drawW * 0.25, s * 0.24, drawW * 0.12, s * 0.29);
    ctx.quadraticCurveTo(0, s * 0.31, -drawW * 0.12, s * 0.29);
    ctx.quadraticCurveTo(-drawW * 0.25, s * 0.24, -drawW * 0.34, s * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle beard texture strokes
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = Math.max(1.2, s * 0.009);
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * drawW * 0.075, s * 0.33);
      ctx.lineTo(i * drawW * 0.065, s * 0.44);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (faceId === 'face_bigote') {
    ctx.save();
    ctx.translate(0, s * 0.145);
    ctx.fillStyle = '#3B2314';
    ctx.strokeStyle = '#1B0E07';
    ctx.lineWidth = Math.max(1.8, s * 0.013);
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.025);
    ctx.bezierCurveTo(
      -drawW * 0.11,
      -s * 0.07,
      -drawW * 0.24,
      -s * 0.02,
      -drawW * 0.25,
      s * 0.055
    );
    ctx.quadraticCurveTo(-drawW * 0.12, s * 0.065, 0, s * 0.02);
    ctx.quadraticCurveTo(drawW * 0.12, s * 0.065, drawW * 0.25, s * 0.055);
    ctx.bezierCurveTo(
      drawW * 0.24,
      -s * 0.02,
      drawW * 0.11,
      -s * 0.07,
      0,
      -s * 0.025
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Soft highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = Math.max(1.2, s * 0.008);
    ctx.beginPath();
    ctx.moveTo(-drawW * 0.15, -s * 0.01);
    ctx.quadraticCurveTo(-drawW * 0.07, -s * 0.03, -drawW * 0.02, -s * 0.005);
    ctx.moveTo(drawW * 0.02, -s * 0.005);
    ctx.quadraticCurveTo(drawW * 0.07, -s * 0.03, drawW * 0.15, -s * 0.01);
    ctx.stroke();
    ctx.restore();
  }

  if (faceId === 'face_bigote_manillar') {
    ctx.save();
    ctx.translate(0, s * 0.145);
    ctx.fillStyle = '#1F1612';
    ctx.strokeStyle = '#090706';
    ctx.lineWidth = Math.max(1.6, s * 0.012);

    // Left curl
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.02);
    ctx.bezierCurveTo(
      -drawW * 0.1,
      -s * 0.065,
      -drawW * 0.24,
      s * 0.04,
      -drawW * 0.34,
      -s * 0.03
    );
    ctx.quadraticCurveTo(
      -drawW * 0.37,
      -s * 0.08,
      -drawW * 0.31,
      -s * 0.085
    );
    ctx.quadraticCurveTo(
      -drawW * 0.29,
      -s * 0.04,
      -drawW * 0.24,
      -s * 0.025
    );
    ctx.bezierCurveTo(
      -drawW * 0.17,
      s * 0.055,
      -drawW * 0.06,
      s * 0.055,
      0,
      s * 0.018
    );
    // Right curl
    ctx.bezierCurveTo(
      drawW * 0.06,
      s * 0.055,
      drawW * 0.17,
      s * 0.055,
      drawW * 0.24,
      -s * 0.025
    );
    ctx.quadraticCurveTo(
      drawW * 0.29,
      -s * 0.04,
      drawW * 0.31,
      -s * 0.085
    );
    ctx.quadraticCurveTo(
      drawW * 0.37,
      -s * 0.08,
      drawW * 0.34,
      -s * 0.03
    );
    ctx.bezierCurveTo(
      drawW * 0.24,
      s * 0.04,
      drawW * 0.1,
      -s * 0.065,
      0,
      -s * 0.02
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (faceId === 'face_gafas') {
    ctx.save();
    ctx.translate(0, -s * 0.045);
    const lensW = drawW * 0.26;
    const lensH = s * 0.135;
    const gap = drawW * 0.045;

    // Frame arms
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = Math.max(2.6, s * 0.02);
    ctx.beginPath();
    ctx.moveTo(-gap - lensW, -lensH * 0.18);
    ctx.lineTo(-drawW * 0.4, -lensH * 0.3);
    ctx.moveTo(gap + lensW, -lensH * 0.18);
    ctx.lineTo(drawW * 0.4, -lensH * 0.3);
    ctx.stroke();

    // Bridge
    ctx.beginPath();
    ctx.moveTo(-gap, -lensH * 0.15);
    ctx.quadraticCurveTo(0, -lensH * 0.38, gap, -lensH * 0.15);
    ctx.stroke();

    // Lenses
    const drawLens = (lx: number) => {
      const grad = ctx.createLinearGradient(lx, -lensH / 2, lx + lensW, lensH / 2);
      grad.addColorStop(0, '#0F172A');
      grad.addColorStop(0.55, '#1E293B');
      grad.addColorStop(1, '#020617');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = Math.max(2.2, s * 0.017);
      ctx.beginPath();
      ctx.roundRect(lx, -lensH / 2, lensW, lensH, [
        s * 0.025,
        s * 0.025,
        s * 0.06,
        s * 0.06,
      ]);
      ctx.fill();
      ctx.stroke();

      // Cool diagonal glint
      ctx.fillStyle = 'rgba(56, 189, 248, 0.38)';
      ctx.beginPath();
      ctx.moveTo(lx + lensW * 0.18, -lensH * 0.38);
      ctx.lineTo(lx + lensW * 0.42, -lensH * 0.38);
      ctx.lineTo(lx + lensW * 0.24, lensH * 0.35);
      ctx.lineTo(lx + lensW * 0.08, lensH * 0.35);
      ctx.closePath();
      ctx.fill();
    };

    drawLens(-gap - lensW);
    drawLens(gap);
    ctx.restore();
  }

  // ==========================
  // 2. HEAD ACCESSORIES
  // ==========================
  if (headId === 'head_calva') {
    ctx.save();
    // Smooth polished dome cover across the crown
    const domeGrad = ctx.createRadialGradient(
      -drawW * 0.08,
      -s * 0.34,
      s * 0.02,
      0,
      -s * 0.28,
      drawW * 0.36
    );
    domeGrad.addColorStop(0, '#FFF8EE');
    domeGrad.addColorStop(0.28, '#FAD4B5');
    domeGrad.addColorStop(0.75, '#EAB28B');
    domeGrad.addColorStop(1, 'rgba(234, 178, 139, 0)');

    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.31, drawW * 0.33, s * 0.15, 0, Math.PI, Math.PI * 2);
    ctx.ellipse(0, -s * 0.31, drawW * 0.33, s * 0.06, 0, 0, Math.PI);
    ctx.fill();

    // Specular shine oval
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.ellipse(-drawW * 0.1, -s * 0.35, drawW * 0.1, s * 0.032, -0.22, 0, Math.PI * 2);
    ctx.fill();

    // Animated comic sparkles!
    const pulse1 = 0.55 + Math.sin(time * 5.2) * 0.45;
    const pulse2 = 0.55 + Math.cos(time * 4.1 + 1.1) * 0.45;
    drawSparkle(ctx, -drawW * 0.14, -s * 0.4, s * 0.075, pulse1);
    drawSparkle(ctx, drawW * 0.12, -s * 0.42, s * 0.055, pulse2);
    ctx.restore();
  }

  if (headId === 'head_pelo_largo') {
    ctx.save();
    const sway = Math.sin(time * 2.8) * drawW * 0.016;
    const hairGrad = ctx.createLinearGradient(0, -s * 0.5, 0, -s * 0.12);
    hairGrad.addColorStop(0, '#6B3F28');
    hairGrad.addColorStop(1, '#3E2215');

    ctx.fillStyle = hairGrad;
    ctx.strokeStyle = '#1F110A';
    ctx.lineWidth = Math.max(1.8, s * 0.014);

    // Sweeping front bangs across forehead + side framing locks
    ctx.beginPath();
    ctx.moveTo(-drawW * 0.42, -s * 0.14);
    ctx.quadraticCurveTo(-drawW * 0.42, -s * 0.47, 0, -s * 0.51);
    ctx.quadraticCurveTo(drawW * 0.42, -s * 0.47, drawW * 0.42, -s * 0.14);
    ctx.quadraticCurveTo(drawW * 0.3, -s * 0.26, drawW * 0.16, -s * 0.25);
    ctx.quadraticCurveTo(drawW * 0.05, -s * 0.34, -drawW * 0.04, -s * 0.22);
    ctx.quadraticCurveTo(-drawW * 0.18, -s * 0.31, -drawW * 0.3, -s * 0.21);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Front side locks draping over cheeks
    ctx.beginPath();
    ctx.moveTo(-drawW * 0.41, -s * 0.18);
    ctx.quadraticCurveTo(-drawW * 0.46 + sway, s * 0.06, -drawW * 0.38 + sway, s * 0.28);
    ctx.quadraticCurveTo(-drawW * 0.32 + sway, s * 0.1, -drawW * 0.33, -s * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(drawW * 0.41, -s * 0.18);
    ctx.quadraticCurveTo(drawW * 0.46 + sway, s * 0.06, drawW * 0.38 + sway, s * 0.28);
    ctx.quadraticCurveTo(drawW * 0.32 + sway, s * 0.1, drawW * 0.33, -s * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (headId === 'head_gorra') {
    ctx.save();
    ctx.translate(0, -s * 0.36);

    // Cap dome (team purple)
    ctx.fillStyle = '#573E8C';
    ctx.strokeStyle = '#1E1B4B';
    ctx.lineWidth = Math.max(2, s * 0.015);
    ctx.beginPath();
    ctx.arc(0, s * 0.04, drawW * 0.36, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Front white panel
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.03, drawW * 0.16, s * 0.12, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();

    // Small gold "M" coach emblem
    ctx.fillStyle = '#D97706';
    ctx.font = `900 ${Math.round(s * 0.095)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('M', 0, -s * 0.065);

    // Top button
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, -drawW * 0.32 + s * 0.04, s * 0.026, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Curved visor sweeping slightly right
    ctx.fillStyle = '#3B256B';
    ctx.beginPath();
    ctx.moveTo(-drawW * 0.34, s * 0.035);
    ctx.quadraticCurveTo(drawW * 0.05, -s * 0.02, drawW * 0.5, s * 0.06);
    ctx.quadraticCurveTo(drawW * 0.18, s * 0.14, -drawW * 0.34, s * 0.065);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (headId === 'head_boina') {
    ctx.save();
    ctx.translate(-drawW * 0.02, -s * 0.39);
    ctx.rotate(-0.11);

    // Beret body
    const beretGrad = ctx.createLinearGradient(0, -s * 0.14, 0, s * 0.08);
    beretGrad.addColorStop(0, '#2B4C7E');
    beretGrad.addColorStop(1, '#172A47');
    ctx.fillStyle = beretGrad;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = Math.max(2, s * 0.015);
    ctx.beginPath();
    ctx.moveTo(-drawW * 0.42, s * 0.04);
    ctx.bezierCurveTo(
      -drawW * 0.46,
      -s * 0.15,
      drawW * 0.38,
      -s * 0.18,
      drawW * 0.42,
      s * 0.02
    );
    ctx.quadraticCurveTo(0, s * 0.1, -drawW * 0.42, s * 0.04);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Little stem on top
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = Math.max(2.5, s * 0.02);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.11);
    ctx.lineTo(drawW * 0.03, -s * 0.17);
    ctx.stroke();

    // Crimson ribbon band
    ctx.fillStyle = '#E85D3F';
    ctx.beginPath();
    ctx.roundRect(-drawW * 0.32, s * 0.02, drawW * 0.64, s * 0.045, s * 0.02);
    ctx.fill();
    ctx.restore();
  }

  if (headId === 'head_vaquero') {
    ctx.save();
    ctx.translate(0, -s * 0.41);

    // Wide curved brim
    ctx.fillStyle = '#92400E';
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = Math.max(2, s * 0.015);
    ctx.beginPath();
    ctx.moveTo(-drawW * 0.56, -s * 0.01);
    ctx.quadraticCurveTo(-drawW * 0.25, s * 0.11, 0, s * 0.09);
    ctx.quadraticCurveTo(drawW * 0.25, s * 0.11, drawW * 0.56, -s * 0.01);
    ctx.quadraticCurveTo(drawW * 0.34, s * 0.02, 0, s * 0.01);
    ctx.quadraticCurveTo(-drawW * 0.34, s * 0.02, -drawW * 0.56, -s * 0.01);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pinched crown
    const crownGrad = ctx.createLinearGradient(0, -s * 0.24, 0, s * 0.04);
    crownGrad.addColorStop(0, '#B45309');
    crownGrad.addColorStop(1, '#78350F');
    ctx.fillStyle = crownGrad;
    ctx.beginPath();
    ctx.moveTo(-drawW * 0.3, s * 0.03);
    ctx.lineTo(-drawW * 0.22, -s * 0.21);
    ctx.quadraticCurveTo(-drawW * 0.08, -s * 0.24, 0, -s * 0.17);
    ctx.quadraticCurveTo(drawW * 0.08, -s * 0.24, drawW * 0.22, -s * 0.21);
    ctx.lineTo(drawW * 0.3, s * 0.03);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Dark leather band + gold sheriff star
    ctx.fillStyle = '#451A03';
    ctx.fillRect(-drawW * 0.28, -s * 0.03, drawW * 0.56, s * 0.055);
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, -s * 0.004, s * 0.034, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (headId === 'head_sombrero') {
    ctx.save();
    ctx.translate(0, -s * 0.41);

    // Tall cylinder body
    const topGrad = ctx.createLinearGradient(-drawW * 0.25, 0, drawW * 0.25, 0);
    topGrad.addColorStop(0, '#27272A');
    topGrad.addColorStop(0.35, '#3F3F46');
    topGrad.addColorStop(1, '#18181B');
    ctx.fillStyle = topGrad;
    ctx.strokeStyle = '#09090B';
    ctx.lineWidth = Math.max(2, s * 0.015);
    ctx.beginPath();
    ctx.moveTo(-drawW * 0.26, s * 0.04);
    ctx.lineTo(-drawW * 0.29, -s * 0.29);
    ctx.quadraticCurveTo(0, -s * 0.32, drawW * 0.29, -s * 0.29);
    ctx.lineTo(drawW * 0.26, s * 0.04);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Golden satin ribbon
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(-drawW * 0.265, -s * 0.04, drawW * 0.53, s * 0.065);

    // Wide brim
    ctx.fillStyle = '#18181B';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.045, drawW * 0.45, s * 0.058, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (headId === 'head_corona') {
    ctx.save();
    ctx.translate(0, -s * 0.45);
    const cw = drawW * 0.52;
    const ch = s * 0.22;

    const goldGrad = ctx.createLinearGradient(0, -ch / 2, 0, ch / 2);
    goldGrad.addColorStop(0, '#FEF08A');
    goldGrad.addColorStop(0.55, '#FACC15');
    goldGrad.addColorStop(1, '#CA8A04');

    ctx.fillStyle = goldGrad;
    ctx.strokeStyle = '#854D0E';
    ctx.lineWidth = Math.max(2, s * 0.015);
    ctx.beginPath();
    ctx.moveTo(-cw * 0.48, ch * 0.45);
    ctx.lineTo(-cw * 0.56, -ch * 0.35);
    ctx.lineTo(-cw * 0.24, ch * 0.02);
    ctx.lineTo(0, -ch * 0.62);
    ctx.lineTo(cw * 0.24, ch * 0.02);
    ctx.lineTo(cw * 0.56, -ch * 0.35);
    ctx.lineTo(cw * 0.48, ch * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crimson base band & jewels
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.roundRect(-cw * 0.46, ch * 0.22, cw * 0.92, ch * 0.22, ch * 0.08);
    ctx.fill();

    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(0, ch * 0.05, s * 0.028, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(-cw * 0.27, ch * 0.16, s * 0.02, 0, Math.PI * 2);
    ctx.arc(cw * 0.27, ch * 0.16, s * 0.02, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
