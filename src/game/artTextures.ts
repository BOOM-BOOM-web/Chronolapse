import type { Era } from './types';

export const PIXEL_W = 640;
export const PIXEL_H = 360;

export interface EraArtAssets {
  stonePattern: CanvasPattern | null;
  backdropCanvas: HTMLCanvasElement; // Full 640x360 crisp pixel-art vaulted backdrop
  marbleTileCanvas: HTMLCanvasElement;
  presentTileCanvas: HTMLCanvasElement;
  futureTileCanvas: HTMLCanvasElement;
  chandeliers: Record<Era, HTMLCanvasElement>;
}

/** Deterministic PRNG for repeatable pixel noise & stone grain */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 4x4 Bayer ordered dithering threshold matrix (0..15) */
const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function bayerPass(x: number, y: number, ratio: number): boolean {
  const thresh = (BAYER4[y & 3][x & 3] + 0.5) / 16;
  return ratio > thresh;
}

/** Fill a multi-stop vertical sky gradient using authentic 4x4 Bayer dithering */
function fillDitheredVerticalBand(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  stops: string[]
): void {
  const segs = stops.length - 1;
  for (let y = 0; y < h; y++) {
    const t = (y / Math.max(1, h - 1)) * segs;
    const idx = Math.min(segs - 1, Math.floor(t));
    const local = t - idx;
    const c0 = stops[idx];
    const c1 = stops[idx + 1];
    // Fast solid fill when ratio is clean
    if (local <= 0.04) {
      g.fillStyle = c0;
      g.fillRect(0, y, w, 1);
      continue;
    }
    if (local >= 0.96) {
      g.fillStyle = c1;
      g.fillRect(0, y, w, 1);
      continue;
    }
    g.fillStyle = c0;
    g.fillRect(0, y, w, 1);
    g.fillStyle = c1;
    for (let x = 0; x < w; x++) {
      if (bayerPass(x, y, local)) {
        g.fillRect(x, y, 1, 1);
      }
    }
  }
}

function buildPastMarbleTile(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  const rng = mulberry32(101);

  // Warm ivory Carrara marble base
  g.fillStyle = '#e5d4b1';
  g.fillRect(0, 0, 64, 64);

  // Ashlar courses (16px tall x 32px wide)
  for (let row = 0; row < 4; row++) {
    const ry = row * 16;
    const off = row % 2 === 0 ? 0 : 16;
    for (let x = off - 32; x < 64; x += 32) {
      const alt = ((row + Math.abs(x / 16)) | 0) % 2 === 0;
      g.fillStyle = alt ? '#efe3c8' : '#e0cca3';
      g.fillRect(x + 1, ry + 1, 30, 14);
      // Top pearl highlight bevel
      g.fillStyle = '#faf2df';
      g.fillRect(x + 1, ry + 1, 30, 2);
      // Bottom shade bevel
      g.fillStyle = '#c4ab7d';
      g.fillRect(x + 1, ry + 13, 30, 2);
      // Diagonal pixel marble vein
      const vx = x + 4 + Math.floor(rng() * 14);
      g.fillStyle = '#cbb384';
      for (let s = 0; s < 5; s++) {
        g.fillRect(vx + s * 2, ry + 3 + s * 2, 2, 1);
      }
      // Subtle gilded diamond inlay on alternating marble slabs
      if (alt) {
        const dx = x + 16;
        const dy = ry + 8;
        g.fillStyle = '#d9a441';
        g.fillRect(dx, dy - 2, 1, 5);
        g.fillRect(dx - 2, dy, 5, 1);
        g.fillRect(dx - 1, dy - 1, 3, 3);
        g.fillStyle = '#f6d179';
        g.fillRect(dx, dy, 1, 1);
      }
    }
  }

  // Sepia mortar grid lines
  g.fillStyle = '#9c7c48';
  for (let ry = 0; ry < 64; ry += 16) {
    g.fillRect(0, ry, 64, 1);
    const off = (ry / 16) % 2 === 0 ? 0 : 16;
    for (let x = off; x < 64; x += 32) {
      g.fillRect(x, ry, 1, 16);
    }
  }
  return c;
}

function buildPresentStoneTile(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  const rng = mulberry32(202);

  g.fillStyle = '#151b23';
  g.fillRect(0, 0, 64, 64);

  const tones = ['#283342', '#2f3c4e', '#242e3b', '#344254'];
  for (let row = 0; row < 4; row++) {
    const ry = row * 16;
    const off = row % 2 === 0 ? 0 : 16;
    for (let x = off - 32; x < 64; x += 32) {
      const base = tones[Math.floor(rng() * tones.length)];
      g.fillStyle = base;
      g.fillRect(x + 1, ry + 1, 30, 14);
      // Top bevel highlight
      g.fillStyle = '#47576e';
      g.fillRect(x + 1, ry + 1, 30, 2);
      // Bottom recessed shadow
      g.fillStyle = '#1a222c';
      g.fillRect(x + 1, ry + 13, 30, 2);
      // Iron clamp rivets
      if (rng() > 0.55) {
        g.fillStyle = '#5c4338';
        g.fillRect(x + 3, ry + 3, 2, 2);
      }
      // Pitted grit specks
      for (let i = 0; i < 4; i++) {
        g.fillStyle = rng() > 0.5 ? '#1c2430' : '#3d4d63';
        g.fillRect(x + 3 + Math.floor(rng() * 24), ry + 4 + Math.floor(rng() * 8), 2, 1);
      }
    }
  }

  // Cracked fractures across bricks
  g.fillStyle = '#0f141b';
  for (const [cx, cy] of [[12, 6], [42, 22], [28, 44]]) {
    g.fillRect(cx, cy, 2, 4);
    g.fillRect(cx + 1, cy + 4, 2, 4);
    g.fillRect(cx + 3, cy + 7, 2, 3);
  }
  return c;
}

function buildFutureOvergrownTile(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  const rng = mulberry32(303);

  g.fillStyle = '#11241b';
  g.fillRect(0, 0, 64, 64);

  const tones = ['#1e3f31', '#244a3a', '#193529', '#285240'];
  for (let row = 0; row < 4; row++) {
    const ry = row * 16;
    const off = row % 2 === 0 ? 0 : 16;
    for (let x = off - 32; x < 64; x += 32) {
      g.fillStyle = tones[Math.floor(rng() * tones.length)];
      g.fillRect(x + 1, ry + 1, 30, 14);
      g.fillStyle = '#366e55';
      g.fillRect(x + 1, ry + 1, 30, 2);
      // Moss pixel tufts
      if (rng() > 0.35) {
        const mx = x + 4 + Math.floor(rng() * 14);
        g.fillStyle = '#3da36e';
        g.fillRect(mx, ry + 2, 8, 4);
        g.fillStyle = '#5ed18f';
        g.fillRect(mx + 1, ry + 2, 5, 2);
      }
    }
  }

  // Hanging vertical moss root fibers
  g.fillStyle = '#2d7550';
  for (const rx of [9, 37, 54]) {
    for (let y = 0; y < 64; y += 2) {
      g.fillRect(rx + Math.round(Math.sin(y * 0.14)), y, 2, 2);
    }
  }
  // Tiny bioluminescent emerald/amber spores
  g.fillStyle = '#8ef5c4';
  g.fillRect(18, 22, 2, 2);
  g.fillRect(48, 46, 1, 1);
  g.fillStyle = '#ffe599';
  g.fillRect(30, 10, 2, 2);
  g.fillRect(8, 52, 1, 1);
  return c;
}

/** Paint a crisp pixel-art stained-glass cathedral rose window */
function drawPixelRoseWindow(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  era: Era
): void {
  const r2 = r * r;
  const haloR = r + 14;
  const haloR2 = haloR * haloR;

  for (let dy = -haloR; dy <= haloR; dy++) {
    for (let dx = -haloR; dx <= haloR; dx++) {
      const d2 = dx * dx + dy * dy;
      if (d2 > haloR2) continue;
      const dist = Math.sqrt(d2);
      const px = cx + dx;
      const py = cy + dy;

      // Dithered radial glow ring outside frame
      if (dist > r) {
        const fade = 1 - (dist - r) / 14;
        if (bayerPass(px, py, fade * (era === 'present' ? 0.25 : 0.42))) {
          g.fillStyle =
            era === 'past'
              ? '#f6d179'
              : era === 'future'
                ? '#6ee7b7'
                : '#6485ad';
          g.fillRect(px, py, 1, 1);
        }
        continue;
      }

      // Outer leaded frame rim
      if (dist >= r - 2.5) {
        g.fillStyle = era === 'past' ? '#5c4119' : era === 'future' ? '#1f4d3b' : '#18202c';
        g.fillRect(px, py, 1, 1);
        continue;
      }

      const angle = Math.atan2(dy, dx) + Math.PI;
      const sector = Math.floor((angle / (Math.PI * 2)) * 12);
      const sectorPos = ((angle / (Math.PI * 2)) * 12) % 1;

      if (era === 'past') {
        // Jewel-toned leaded glass petals
        if (dist < r * 0.3) {
          g.fillStyle = dist < r * 0.16 ? '#fff9d6' : '#f6d179';
        } else if (Math.abs(dist - r * 0.65) < 1.3 || Math.abs(dist - r * 0.3) < 1.2 || sectorPos < 0.08) {
          g.fillStyle = sectorPos < 0.08 && dist > r * 0.3 ? '#4a3312' : '#d9a441';
        } else {
          const colors = ['#2b6cb0', '#d9a441', '#9b2c2c', '#38a169'];
          g.fillStyle = colors[sector % colors.length];
        }
        g.fillRect(px, py, 1, 1);
      } else if (era === 'present') {
        // Shattered moonlit glass with dark night sky cavity
        const intact = [0, 1, 3, 5, 7, 8, 10].includes(sector);
        if (intact && dist > r * 0.45 && sectorPos >= 0.09) {
          g.fillStyle = sector % 2 === 0 ? '#3a5578' : '#4a607a';
        } else if (dist > r * 0.38 && sectorPos < 0.07 && sector % 2 === 0) {
          g.fillStyle = '#1b2430';
        } else {
          g.fillStyle = '#0c131d';
        }
        g.fillRect(px, py, 1, 1);
      } else {
        // Radiant emerald botanical skylight framed by pixel leaves
        if (dist > r * 0.72 && (sector + Math.round(dist)) % 2 === 0) {
          g.fillStyle = '#184233';
        } else if (dist < r * 0.38) {
          g.fillStyle = '#dcffe8';
        } else if (dist < r * 0.68) {
          g.fillStyle = bayerPass(px, py, (dist - r * 0.38) / (r * 0.3)) ? '#5cc796' : '#dcffe8';
        } else {
          g.fillStyle = '#26694f';
        }
        g.fillRect(px, py, 1, 1);
      }
    }
  }
  void r2;
}

/** Bake a cohesive 640x360 pixel-art vaulted museum backdrop per era */
function buildEraBackdropCanvas(era: Era): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = PIXEL_W;
  c.height = PIXEL_H;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;

  // 1. Dithered multi-band sky gradient
  const skyStops =
    era === 'past'
      ? ['#1d2f4f', '#355480', '#6d8cb3', '#c8b68c', '#ead5aa']
      : era === 'future'
        ? ['#0a211d', '#143a31', '#235e4c', '#3c7d61', '#5a9975']
        : ['#0c121a', '#16202d', '#1f2b3b', '#283444', '#313d4d'];
  fillDitheredVerticalBand(g, PIXEL_W, PIXEL_H, skyStops);

  // 2. Stepped pixel gothic vaulted ceiling silhouette across top
  g.fillStyle = era === 'past' ? '#172540' : era === 'future' ? '#091a16' : '#0b1017';
  for (let x = 0; x < PIXEL_W; x++) {
    const bayPos = (x % 160) / 160; // 0..1 across vault bay
    const archCurve = Math.sin(bayPos * Math.PI);
    const h = Math.round(44 + (1 - archCurve) * 32);
    g.fillRect(x, 0, 1, h);
  }
  // Rib highlight trim along vault lip
  g.fillStyle = era === 'past' ? '#4f6285' : era === 'future' ? '#1c4738' : '#1d2736';
  for (let x = 0; x < PIXEL_W; x++) {
    const bayPos = (x % 160) / 160;
    const h = Math.round(44 + (1 - Math.sin(bayPos * Math.PI)) * 32);
    g.fillRect(x, h, 1, 2);
  }

  // 3. Three grand pixel-art stained-glass rose windows
  for (const wx of [110, 320, 530]) {
    drawPixelRoseWindow(g, wx, 102, 41, era);
  }

  // 4. Subtle diagonal pixel light shafts emerging gracefully beneath the vault arches
  const shaftRgb =
    era === 'past'
      ? 'rgba(255, 236, 170, 0.085)'
      : era === 'future'
        ? 'rgba(130, 240, 185, 0.08)'
        : 'rgba(120, 155, 200, 0.045)';
  const shaftCore =
    era === 'past'
      ? 'rgba(255, 244, 198, 0.07)'
      : era === 'future'
        ? 'rgba(180, 255, 215, 0.065)'
        : 'rgba(145, 178, 220, 0.032)';
  for (const sx of [95, 305, 515]) {
    g.fillStyle = shaftRgb;
    g.beginPath();
    g.moveTo(sx - 22, 62);
    g.lineTo(sx + 28, 62);
    g.lineTo(sx + 108, PIXEL_H);
    g.lineTo(sx + 20, PIXEL_H);
    g.closePath();
    g.fill();

    g.fillStyle = shaftCore;
    g.beginPath();
    g.moveTo(sx - 8, 62);
    g.lineTo(sx + 14, 62);
    g.lineTo(sx + 78, PIXEL_H);
    g.lineTo(sx + 40, PIXEL_H);
    g.closePath();
    g.fill();
  }

  // 5. Draped pixel museum banners between rose windows
  for (const tx of [215, 425]) {
    const topY = 46;
    if (era === 'past') {
      g.fillStyle = '#3b0e14';
      g.fillRect(tx - 14, topY, 28, 76);
      g.fillStyle = '#80222b';
      g.fillRect(tx - 12, topY + 2, 24, 72);
      g.fillStyle = '#d9a441';
      g.fillRect(tx - 13, topY, 26, 2);
      g.fillRect(tx - 13, topY, 2, 74);
      g.fillRect(tx + 11, topY, 2, 74);
      // Pointed swallowtail pennant bottom
      for (let i = 0; i < 12; i++) {
        g.fillStyle = '#80222b';
        g.fillRect(tx - 12 + i, topY + 74, 24 - i * 2, i);
      }
      // Gold solar crest
      g.fillStyle = '#f6d179';
      g.fillRect(tx - 4, topY + 32, 9, 9);
      g.fillStyle = '#fff5cf';
      g.fillRect(tx - 2, topY + 34, 5, 5);
    } else if (era === 'present') {
      // Torn ragged dark grey banner
      g.fillStyle = '#252d38';
      g.fillRect(tx - 12, topY, 24, 48);
      g.fillRect(tx - 11, topY + 48, 6, 12);
      g.fillRect(tx - 2, topY + 48, 6, 20);
      g.fillRect(tx + 6, topY + 48, 5, 9);
      g.fillStyle = '#151b23';
      g.fillRect(tx - 13, topY, 26, 2);
    } else {
      // Moss-covered green tapestry with pixel leaves
      g.fillStyle = '#1b4736';
      g.fillRect(tx - 12, topY, 24, 68);
      g.fillStyle = '#47b87d';
      for (let ly = topY + 10; ly < topY + 64; ly += 12) {
        const side = ((ly / 12) | 0) % 2 === 0 ? 1 : -1;
        g.fillRect(tx + side * 6 - 3, ly, 8, 5);
        g.fillStyle = '#73e8a8';
        g.fillRect(tx + side * 6 - 2, ly, 4, 2);
        g.fillStyle = '#47b87d';
      }
    }
  }

  // 6. Distant mezzanine rail & vertical pixel spindles
  const railColor = era === 'past' ? '#a68d60' : era === 'future' ? '#255c44' : '#1b2430';
  const backFloor = era === 'past' ? '#8c744c' : era === 'future' ? '#133629' : '#111821';
  g.fillStyle = backFloor;
  g.fillRect(0, 224, PIXEL_W, PIXEL_H - 224);
  g.fillStyle = railColor;
  g.fillRect(0, 208, PIXEL_W, 4);
  g.fillRect(0, 222, PIXEL_W, 3);
  for (let bx = 6; bx < PIXEL_W; bx += 12) {
    g.fillRect(bx, 212, 3, 10);
  }

  // 7. Dithered bottom chasm mist band
  const mistColor =
    era === 'past' ? '#e5d4b1' : era === 'future' ? '#1e5c42' : '#080c12';
  g.fillStyle = mistColor;
  for (let y = 264; y < PIXEL_H; y++) {
    const ratio = ((y - 264) / (PIXEL_H - 264)) * (era === 'present' ? 0.85 : 0.42);
    for (let x = 0; x < PIXEL_W; x++) {
      if (bayerPass(x, y, ratio)) {
        g.fillRect(x, y, 1, 1);
      }
    }
  }

  return c;
}

function buildPixelChandelier(era: Era): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 80;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  const cx = 24;

  if (era === 'past') {
    g.fillStyle = '#a37122';
    g.fillRect(cx - 1, 0, 2, 54);
    g.fillStyle = '#f6d179';
    g.fillRect(cx, 0, 1, 54);
    // Brass tiered arms
    g.fillStyle = '#d9a441';
    g.fillRect(cx - 18, 56, 36, 2);
    g.fillRect(cx - 12, 60, 24, 2);
    g.fillRect(cx - 5, 64, 10, 2);
    g.fillRect(cx - 18, 52, 2, 4);
    g.fillRect(cx + 16, 52, 2, 4);
    g.fillRect(cx - 9, 50, 2, 6);
    g.fillRect(cx + 7, 50, 2, 6);
    // Glowing candle flames + pixel halo
    for (const [fx, fy] of [[cx - 17, 49], [cx - 8, 47], [cx, 46], [cx + 8, 47], [cx + 17, 49]]) {
      g.fillStyle = '#ffe599';
      g.fillRect(fx - 2, fy - 2, 5, 5);
      g.fillStyle = '#ffffff';
      g.fillRect(fx, fy - 1, 1, 2);
    }
  } else if (era === 'present') {
    // Rusted crooked wrought-iron chandelier
    g.fillStyle = '#403430';
    g.fillRect(cx - 1, 0, 2, 52);
    g.fillStyle = '#52413b';
    g.fillRect(cx - 16, 54, 30, 2);
    g.fillRect(cx - 10, 58, 22, 2);
    g.fillRect(cx + 12, 56, 2, 6);
    g.fillRect(cx - 16, 50, 2, 4);
    g.fillRect(cx - 8, 49, 2, 5);
  } else {
    // Overgrown fern chandelier with glowing spores
    g.fillStyle = '#1f4d3b';
    g.fillRect(cx - 1, 0, 2, 52);
    g.fillStyle = '#3da36e';
    g.fillRect(cx - 18, 50, 36, 7);
    g.fillRect(cx - 14, 57, 28, 4);
    g.fillStyle = '#6fe0a4';
    g.fillRect(cx - 16, 49, 12, 3);
    g.fillRect(cx + 2, 50, 12, 3);
    // Dangling vine tips
    g.fillRect(cx - 13, 61, 2, 8);
    g.fillRect(cx + 9, 61, 2, 10);
    g.fillRect(cx - 1, 61, 2, 6);
    // Bioluminescent pollen lamps
    g.fillStyle = '#c8ffea';
    g.fillRect(cx - 8, 53, 2, 2);
    g.fillRect(cx + 7, 54, 2, 2);
  }
  return c;
}

export function createEraArtCache(ctx: CanvasRenderingContext2D): Record<Era, EraArtAssets> {
  const marbleTileCanvas = buildPastMarbleTile();
  const presentTileCanvas = buildPresentStoneTile();
  const futureTileCanvas = buildFutureOvergrownTile();
  const chandeliers: Record<Era, HTMLCanvasElement> = {
    past: buildPixelChandelier('past'),
    present: buildPixelChandelier('present'),
    future: buildPixelChandelier('future'),
  };

  return {
    past: {
      stonePattern: ctx.createPattern(marbleTileCanvas, 'repeat'),
      backdropCanvas: buildEraBackdropCanvas('past'),
      marbleTileCanvas,
      presentTileCanvas,
      futureTileCanvas,
      chandeliers,
    },
    present: {
      stonePattern: ctx.createPattern(presentTileCanvas, 'repeat'),
      backdropCanvas: buildEraBackdropCanvas('present'),
      marbleTileCanvas,
      presentTileCanvas,
      futureTileCanvas,
      chandeliers,
    },
    future: {
      stonePattern: ctx.createPattern(futureTileCanvas, 'repeat'),
      backdropCanvas: buildEraBackdropCanvas('future'),
      marbleTileCanvas,
      presentTileCanvas,
      futureTileCanvas,
      chandeliers,
    },
  };
}
