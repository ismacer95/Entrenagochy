import { getCharacterById } from './constants';
import { CharacterDef, CharacterId, MoodState, SpriteSet } from './types';

const MOOD_ORDER: MoodState[] = [
  'contento',
  'neutro',
  'enfadado',
  'muy_enfadado',
  'muerto',
];

// Horizontal spans for the 5 heads across 16:9 sprite sheets
const HEAD_SPANS: Array<[number, number]> = [
  [0.008, 0.204],
  [0.206, 0.401],
  [0.404, 0.598],
  [0.6, 0.795],
  [0.797, 0.992],
];

function isRoseBackdropOrShadow(
  r: number,
  g: number,
  b: number,
  sampleBg?: [number, number, number]
): boolean {
  if (sampleBg) {
    const dr = Math.abs(r - sampleBg[0]);
    const dg = Math.abs(g - sampleBg[1]);
    const db = Math.abs(b - sampleBg[2]);
    if (dr <= 22 && dg <= 22 && db <= 22) {
      return true;
    }
  }
  const rg = r - g;
  const gb = g - b;
  return (
    r >= 132 &&
    g >= 102 &&
    b >= 108 &&
    rg >= 14 &&
    rg <= 60 &&
    gb >= -20 &&
    gb <= 6
  );
}

function extractSingleHead(
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number
): HTMLCanvasElement {
  const workW = 340;
  const workH = Math.round((sh / sw) * workW);
  const workCanvas = document.createElement('canvas');
  workCanvas.width = workW;
  workCanvas.height = workH;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return workCanvas;

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, workW, workH);
  const imgData = ctx.getImageData(0, 0, workW, workH);
  const data = imgData.data;

  // Sample corner pixel as reference backdrop color
  const cIdx = (2 * workW + 2) * 4;
  const sampleBg: [number, number, number] = [
    data[cIdx],
    data[cIdx + 1],
    data[cIdx + 2],
  ];

  const visited = new Uint8Array(workW * workH);
  const isBg = new Uint8Array(workW * workH);
  const queue = new Int32Array(workW * workH);
  let head = 0;
  let tail = 0;

  const tryEnqueue = (x: number, y: number) => {
    if (x < 0 || x >= workW || y < 0 || y >= workH) return;
    const idx = y * workW + x;
    if (visited[idx]) return;
    const p = idx * 4;
    if (isRoseBackdropOrShadow(data[p], data[p + 1], data[p + 2], sampleBg)) {
      visited[idx] = 1;
      isBg[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < workW; x++) {
    tryEnqueue(x, 0);
    tryEnqueue(x, 1);
    tryEnqueue(x, workH - 1);
    tryEnqueue(x, workH - 2);
  }
  for (let y = 0; y < workH; y++) {
    tryEnqueue(0, y);
    tryEnqueue(1, y);
    tryEnqueue(workW - 1, y);
    tryEnqueue(workW - 2, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % workW;
    const y = (idx - x) / workW;
    tryEnqueue(x - 1, y);
    tryEnqueue(x + 1, y);
    tryEnqueue(x, y - 1);
    tryEnqueue(x, y + 1);
    tryEnqueue(x - 1, y - 1);
    tryEnqueue(x + 1, y - 1);
    tryEnqueue(x - 1, y + 1);
    tryEnqueue(x + 1, y + 1);
  }

  // Erode JPEG anti-aliased pink border pixels touching background
  for (let pass = 0; pass < 2; pass++) {
    const erodeList: number[] = [];
    for (let y = 1; y < workH - 1; y++) {
      for (let x = 1; x < workW - 1; x++) {
        const idx = y * workW + x;
        if (isBg[idx]) continue;

        let bgNeighbors = 0;
        if (isBg[idx - 1]) bgNeighbors++;
        if (isBg[idx + 1]) bgNeighbors++;
        if (isBg[idx - workW]) bgNeighbors++;
        if (isBg[idx + workW]) bgNeighbors++;
        if (bgNeighbors === 0) continue;

        const p = idx * 4;
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const rg = r - g;
        const gb = g - b;

        const isBlendedPinkEdge =
          (gb <= 10 && rg >= 10 && rg <= 90 && g >= 92) ||
          (bgNeighbors >= 3 && gb <= 14 && g >= 100);

        if (isBlendedPinkEdge) {
          erodeList.push(idx);
        }
      }
    }
    for (const idx of erodeList) {
      isBg[idx] = 1;
    }
  }

  for (let i = 0; i < isBg.length; i++) {
    if (isBg[i]) {
      data[i * 4 + 3] = 0;
    }
  }

  for (let y = 1; y < workH - 1; y++) {
    for (let x = 1; x < workW - 1; x++) {
      const idx = y * workW + x;
      if (isBg[idx]) continue;

      let bgNeighbors = 0;
      if (isBg[idx - 1]) bgNeighbors++;
      if (isBg[idx + 1]) bgNeighbors++;
      if (isBg[idx - workW]) bgNeighbors++;
      if (isBg[idx + workW]) bgNeighbors++;
      if (bgNeighbors === 0) continue;

      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];

      if (b > g - 6 && r - g < 95) {
        data[p] = Math.round(r * 0.72);
        data[p + 1] = Math.round(g * 0.72);
        data[p + 2] = Math.round(Math.min(g, b) * 0.65);
      }
      data[p + 3] = bgNeighbors >= 2 ? 150 : 215;
    }
  }

  ctx.putImageData(imgData, 0, 0);

  let minX = workW;
  let minY = workH;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < workH; y++) {
    for (let x = 0; x < workW; x++) {
      if (data[(y * workW + x) * 4 + 3] > 40) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    return workCanvas;
  }

  const tightW = maxX - minX + 1;
  const tightH = maxY - minY + 1;

  const out = document.createElement('canvas');
  out.width = 320;
  out.height = 340;
  const outCtx = out.getContext('2d');
  if (outCtx) {
    const pad = 12;
    const scale = Math.min(
      (out.width - pad * 2) / tightW,
      (out.height - pad * 2) / tightH
    );
    const drawW = tightW * scale;
    const drawH = tightH * scale;
    const dx = (out.width - drawW) / 2;
    const dy = (out.height - drawH) / 2;
    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = 'high';
    outCtx.drawImage(
      workCanvas,
      minX,
      minY,
      tightW,
      tightH,
      dx,
      dy,
      drawW,
      drawH
    );
  }

  return out;
}

function createCharacterFallbackSprite(
  charDef: CharacterDef,
  mood: MoodState
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 340;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const fb = charDef.fallback;
  const skin =
    mood === 'muy_enfadado'
      ? '#EB3B3B'
      : mood === 'muerto'
        ? '#CAC9B8'
        : fb.skinColor;
  const hair = mood === 'muerto' ? '#7D7A70' : fb.hairColor;
  const stroke =
    mood === 'muy_enfadado'
      ? '#7A1616'
      : mood === 'muerto'
        ? '#57564E'
        : '#3A281C';

  ctx.save();
  ctx.translate(160, 174);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 1. Back Hair Layer (for long / wavy / bob / ponytail / bun hairstyles)
  ctx.fillStyle = hair;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 5.5;

  if (fb.hairStyle === 'top_bun') {
    ctx.beginPath();
    ctx.ellipse(0, -118, 36, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (fb.hairStyle === 'ponytail') {
    ctx.beginPath();
    ctx.ellipse(68, -72, 26, 46, 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (
    fb.hairStyle === 'long_straight' ||
    fb.hairStyle === 'long_side_bangs' ||
    fb.hairStyle === 'headband_long'
  ) {
    ctx.beginPath();
    ctx.moveTo(-116, -42);
    ctx.bezierCurveTo(-124, -128, 124, -128, 116, -42);
    ctx.lineTo(122, 112);
    ctx.quadraticCurveTo(96, 130, 74, 114);
    ctx.lineTo(66, 40);
    ctx.lineTo(-66, 40);
    ctx.lineTo(-74, 114);
    ctx.quadraticCurveTo(-96, 130, -122, 112);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (fb.hairStyle === 'long_wavy' || fb.hairStyle === 'wavy_bob') {
    const bottomY = fb.hairStyle === 'wavy_bob' ? 92 : 122;
    ctx.beginPath();
    ctx.moveTo(-118, -42);
    ctx.bezierCurveTo(-128, -130, 128, -130, 118, -42);
    ctx.bezierCurveTo(134, 8, 118, 52, 126, bottomY);
    ctx.quadraticCurveTo(98, bottomY + 14, 74, bottomY - 4);
    ctx.lineTo(64, 36);
    ctx.lineTo(-64, 36);
    ctx.lineTo(-74, bottomY - 4);
    ctx.quadraticCurveTo(-98, bottomY + 14, -126, bottomY);
    ctx.bezierCurveTo(-118, 52, -134, 8, -118, -42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (fb.hairStyle === 'asym_bob') {
    ctx.beginPath();
    ctx.moveTo(-114, -40);
    ctx.bezierCurveTo(-122, -126, 122, -126, 116, -38);
    ctx.lineTo(118, 108);
    ctx.quadraticCurveTo(94, 118, 78, 96);
    ctx.lineTo(64, 36);
    ctx.lineTo(-68, 36);
    ctx.lineTo(-86, 74);
    ctx.quadraticCurveTo(-106, 80, -114, 58);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 2. Ears & Hoops
  for (const side of [-1, 1]) {
    ctx.fillStyle = skin;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(side * 102, 4, 15, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (fb.hoops) {
      ctx.strokeStyle = mood === 'muerto' ? '#9A9687' : '#EAB308';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(side * 104, 28, 9, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 3. Head Base Shape
  ctx.fillStyle = skin;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(-98, -42);
  ctx.bezierCurveTo(-98, -114, 98, -114, 98, -42);
  ctx.bezierCurveTo(98, 58, 50, 118, 0, 118);
  ctx.bezierCurveTo(-50, 118, -98, 58, -98, -42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 4. Top / Front Hair Layer
  ctx.fillStyle = hair;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 5.5;

  if (fb.hairStyle === 'curly_short') {
    ctx.beginPath();
    ctx.moveTo(-102, -32);
    ctx.bezierCurveTo(-116, -98, -66, -132, -24, -124);
    ctx.bezierCurveTo(0, -138, 42, -136, 68, -118);
    ctx.bezierCurveTo(108, -106, 112, -62, 102, -32);
    ctx.quadraticCurveTo(72, -74, 28, -68);
    ctx.quadraticCurveTo(0, -82, -26, -66);
    ctx.quadraticCurveTo(-72, -76, -102, -32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (fb.hairStyle === 'long_side_bangs' || fb.hairStyle === 'asym_bob') {
    ctx.beginPath();
    ctx.moveTo(-104, -26);
    ctx.bezierCurveTo(-114, -126, 114, -126, 104, -24);
    ctx.quadraticCurveTo(64, -46, -24, -74);
    ctx.quadraticCurveTo(-74, -56, -104, -26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (fb.hairStyle === 'short_fringe') {
    ctx.beginPath();
    ctx.moveTo(-104, -28);
    ctx.bezierCurveTo(-114, -128, 114, -128, 104, -28);
    ctx.lineTo(82, -56);
    ctx.lineTo(48, -46);
    ctx.lineTo(16, -58);
    ctx.lineTo(-18, -46);
    ctx.lineTo(-54, -58);
    ctx.lineTo(-84, -46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-102, -30);
    ctx.bezierCurveTo(-112, -126, 112, -126, 102, -30);
    ctx.quadraticCurveTo(54, -78, 0, -70);
    ctx.quadraticCurveTo(-54, -78, -102, -30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (fb.hairStyle === 'headband_long') {
      ctx.strokeStyle = mood === 'muerto' ? '#52524C' : '#1F242D';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, -18, 97, Math.PI * 1.13, Math.PI * 1.87);
      ctx.stroke();
    }
  }

  // 5. Eyes & Eyebrows
  const browColor =
    mood === 'muerto'
      ? '#5C5A52'
      : fb.hairColor === '#EAD7A7'
        ? '#4B3621'
        : hair;

  if (mood === 'muerto') {
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 7;
    for (const ex of [-40, 40]) {
      ctx.beginPath();
      ctx.moveTo(ex - 15, -20);
      ctx.lineTo(ex + 15, 10);
      ctx.moveTo(ex + 15, -20);
      ctx.lineTo(ex - 15, 10);
      ctx.stroke();

      // Tiny spiral under-eye bags
      ctx.save();
      ctx.strokeStyle = '#6E6D63';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(ex + (ex < 0 ? -6 : 6), 22, 6, 0, Math.PI * 2.5);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    for (const side of [-1, 1]) {
      const ex = side * 40;
      ctx.beginPath();
      ctx.arc(ex, -6, 21, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(ex, -5, 10.5, 0, Math.PI * 2);
      ctx.fillStyle = fb.eyeColor;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(ex, -5, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#111827';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(ex - 4, -9, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();

      // Eyebrows
      ctx.strokeStyle = browColor;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      if (mood === 'enfadado' || mood === 'muy_enfadado') {
        ctx.moveTo(ex - side * 18, -22);
        ctx.lineTo(ex + side * 18, -34);
      } else if (mood === 'contento') {
        ctx.arc(ex, -22, 20, Math.PI * 1.18, Math.PI * 1.82);
      } else {
        ctx.moveTo(ex - 17, -33);
        ctx.lineTo(ex + 17, -33);
      }
      ctx.stroke();
    }
  }

  // Round fine-wire glasses (Nerea / Andrea)
  if (fb.glasses) {
    ctx.strokeStyle = mood === 'muerto' ? '#68675F' : '#8A7968';
    ctx.lineWidth = 3.2;
    for (const ex of [-40, 40]) {
      ctx.beginPath();
      ctx.arc(ex, -5, 27, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-13, -6);
    ctx.lineTo(13, -6);
    ctx.moveTo(-96, -8);
    ctx.lineTo(-67, -6);
    ctx.moveTo(67, -6);
    ctx.lineTo(96, -8);
    ctx.stroke();
  }

  // 6. Iconic L-shaped Cartoon Nose & Optional Septum
  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(3, -2);
  ctx.lineTo(-7, 24);
  ctx.lineTo(11, 27);
  ctx.stroke();

  if (fb.septum) {
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(2, 31, 5.5, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }

  // 7. Mouth & Optional Lip Piercing
  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = 5.5;
  if (mood === 'contento') {
    ctx.beginPath();
    ctx.arc(0, 44, 34, 0.1, Math.PI - 0.1);
    ctx.closePath();
    ctx.fillStyle = '#991B1B';
    ctx.fill();
    ctx.stroke();

    // Teeth bar
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.rect(-26, 46, 52, 10);
    ctx.fill();
  } else if (mood === 'neutro') {
    ctx.beginPath();
    ctx.arc(0, 44, 18, 0.2, Math.PI - 0.2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, 78, 28, Math.PI + 0.35, -0.35);
    ctx.stroke();
  }

  if (fb.lipPiercing) {
    ctx.fillStyle = '#CBD5E1';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(-20, 68, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
  return c;
}

const spriteCache = new Map<CharacterId, Promise<SpriteSet>>();

function buildFallbackSpriteSet(charDef: CharacterDef): SpriteSet {
  const canvases = {} as Record<MoodState, HTMLCanvasElement>;
  const dataUrls = {} as Record<MoodState, string>;
  MOOD_ORDER.forEach((mood) => {
    const c = createCharacterFallbackSprite(charDef, mood);
    canvases[mood] = c;
    dataUrls[mood] = c.toDataURL('image/png');
  });
  return { canvases, dataUrls, loadedFromSheet: false };
}

export function loadCharacterSprites(
  characterId: CharacterId = 'char_mister'
): Promise<SpriteSet> {
  const charDef = getCharacterById(characterId);
  const cached = spriteCache.get(charDef.id);
  if (cached) return cached;

  const promise = new Promise<SpriteSet>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        if (w < 100 || h < 60) {
          resolve(buildFallbackSpriteSet(charDef));
          return;
        }

        const sy = Math.floor(h * (charDef.hasBottomLabels ? 0.22 : 0.06));
        const sh = Math.floor(h * (charDef.hasBottomLabels ? 0.495 : 0.88));

        const canvases = {} as Record<MoodState, HTMLCanvasElement>;
        const dataUrls = {} as Record<MoodState, string>;

        MOOD_ORDER.forEach((mood, idx) => {
          const [x0, x1] = HEAD_SPANS[idx];
          const sx = Math.floor(x0 * w);
          const sw = Math.max(10, Math.floor((x1 - x0) * w));
          const canvas = extractSingleHead(img, sx, sy, sw, sh);
          canvases[mood] = canvas;
          dataUrls[mood] = canvas.toDataURL('image/png');
        });

        resolve({ canvases, dataUrls, loadedFromSheet: true });
      } catch {
        resolve(buildFallbackSpriteSet(charDef));
      }
    };

    img.onerror = () => {
      resolve(buildFallbackSpriteSet(charDef));
    };

    img.src = charDef.spriteSheetPath;
  });

  spriteCache.set(charDef.id, promise);
  return promise;
}

export async function loadEntrenagochySprites(): Promise<SpriteSet> {
  return loadCharacterSprites('char_mister');
}
