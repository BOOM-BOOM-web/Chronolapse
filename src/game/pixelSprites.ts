import type { Era, LensEra } from './types';

/**
 * Hand-crafted pixel-art sprite sheet for the Chronolapse Archivist (24x32 px per cell)
 * plus cohesive pixel-art interactive museum props.
 *
 * Atlas layout (6 cols x 6 rows = 144x192 px, transparent background):
 *   Row 0: idle   (4 frames) — breathing cloak, lantern sway, blink
 *   Row 1: run    (6 frames) — energetic stride, pumping arms, flaring coat
 *   Row 2: jump   (2 frames) — takeoff push, ascending knee tuck
 *   Row 3: fall   (2 frames) — flared coat drop, landing brace
 *   Row 4: climb  (2 frames) — alternating vine grip
 *   Row 5: throw  (2 frames) — windup coil, extended-arm cast with orb
 */

export const ARCHIVIST_CELL_W = 24;
export const ARCHIVIST_CELL_H = 32;
export const ARCHIVIST_ATLAS_COLS = 6;
export const ARCHIVIST_ATLAS_ROWS = 6;

export type ArchivistAnimName = 'idle' | 'run' | 'jump' | 'fall' | 'climb' | 'throw';

export interface ArchivistAnimSpec {
  name: ArchivistAnimName;
  label: string;
  row: number;
  frames: number;
  fps: number;
  loop: boolean;
}

export const ARCHIVIST_ANIMS: readonly ArchivistAnimSpec[] = [
  { name: 'idle', label: 'Idle', row: 0, frames: 4, fps: 4.5, loop: true },
  { name: 'run', label: 'Run', row: 1, frames: 6, fps: 12, loop: true },
  { name: 'jump', label: 'Jump', row: 2, frames: 2, fps: 8, loop: false },
  { name: 'fall', label: 'Fall', row: 3, frames: 2, fps: 7, loop: true },
  { name: 'climb', label: 'Climb', row: 4, frames: 2, fps: 6, loop: true },
  { name: 'throw', label: 'Throw', row: 5, frames: 2, fps: 10, loop: false },
] as const;

export const ARCHIVIST_ANIM_MAP: Record<ArchivistAnimName, ArchivistAnimSpec> = {
  idle: ARCHIVIST_ANIMS[0],
  run: ARCHIVIST_ANIMS[1],
  jump: ARCHIVIST_ANIMS[2],
  fall: ARCHIVIST_ANIMS[3],
  climb: ARCHIVIST_ANIMS[4],
  throw: ARCHIVIST_ANIMS[5],
};

interface ArchivistPalette {
  '.': string; // transparent
  'o': string; // crisp dark outline
  'c': string; // deep navy coat shadow
  'C': string; // main indigo greatcoat
  'm': string; // shoulder mantle blue
  'M': string; // mantle highlight rim
  's': string; // lens scarf shadow
  'S': string; // lens scarf bright
  't': string; // lens gold/jade coat trim
  'g': string; // brass buckle/goggle rim
  'e': string; // luminous eye / lantern core
  'b': string; // boot dark leather
  'B': string; // boot top cuff highlight
  'k': string; // gloved hand / skin cuff
  'w': string; // white-hot orb specular
}

const ARCHIVIST_PALETTES: Record<LensEra, ArchivistPalette> = {
  past: {
    '.': '',
    'o': '#090d14',
    'c': '#131d2e',
    'C': '#1e2f4a',
    'm': '#2f4569',
    'M': '#4b6894',
    's': '#b87d24',
    'S': '#f6d179',
    't': '#e5b34c',
    'g': '#c48d31',
    'e': '#fff6cf',
    'b': '#1c1514',
    'B': '#4f3a30',
    'k': '#8d6e63',
    'w': '#ffffff',
  },
  future: {
    '.': '',
    'o': '#090d14',
    'c': '#131d2e',
    'C': '#1b3145',
    'm': '#244b57',
    'M': '#3d7985',
    's': '#249469',
    'S': '#7cf7c3',
    't': '#48d69e',
    'g': '#35b082',
    'e': '#e0fff2',
    'b': '#181a1c',
    'B': '#3c4d49',
    'k': '#7c968b',
    'w': '#ffffff',
  },
};

/** Helper: fill pixel rect on a 24x32 integer pixel buffer */
function makeGrid(): string[][] {
  return Array.from({ length: ARCHIVIST_CELL_H }, () =>
    Array.from({ length: ARCHIVIST_CELL_W }, () => '.')
  );
}

function setPx(grid: string[][], x: number, y: number, ch: string): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || ix >= ARCHIVIST_CELL_W || iy < 0 || iy >= ARCHIVIST_CELL_H) return;
  grid[iy][ix] = ch;
}

function fillRect(
  grid: string[][],
  x: number,
  y: number,
  w: number,
  h: number,
  ch: string
): void {
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      setPx(grid, x + dx, y + dy, ch);
    }
  }
}

/** Add a crisp 1px dark outline around every non-transparent pixel */
function addOutline(grid: string[][], outlineChar = 'o'): string[][] {
  const out = grid.map((r) => r.slice());
  for (let y = 0; y < ARCHIVIST_CELL_H; y++) {
    for (let x = 0; x < ARCHIVIST_CELL_W; x++) {
      if (grid[y][x] !== '.') continue;
      const n =
        (y > 0 && grid[y - 1][x] !== '.') ||
        (y < ARCHIVIST_CELL_H - 1 && grid[y + 1][x] !== '.') ||
        (x > 0 && grid[y][x - 1] !== '.') ||
        (x < ARCHIVIST_CELL_W - 1 && grid[y][x + 1] !== '.');
      if (n) out[y][x] = outlineChar;
    }
  }
  return out;
}

interface PoseParams {
  bobY: number;
  leanX: number;
  blink?: boolean;
  headTilt?: number;
  cloakFlareL: number;
  cloakFlareR: number;
  cloakLift: number;
  scarfWave: number;
  scarfLift: number;
  legLX: number;
  legLY: number;
  legRX: number;
  legRY: number;
  armMode: 'lantern' | 'swingF' | 'swingB' | 'up' | 'climbA' | 'climbB' | 'windup' | 'cast';
  lanternBob?: number;
  showOrb?: boolean;
}

function paintArchivistPose(p: PoseParams): string[] {
  const g = makeGrid();
  const cx = 12 + p.leanX;
  const by = p.bobY;

  // Flowing scarf tail draped gracefully behind shoulders (2-tone lens palette)
  const sy = 12 + by + (p.headTilt ?? 0);
  const wave = Math.max(-1, Math.min(2, p.scarfWave));
  fillRect(g, cx - 5, sy, 2, 2, 's');
  setPx(g, cx - 5, sy, 'S');
  fillRect(g, cx - 7, sy + 1 + Math.max(0, wave), 2, 2, 's');
  setPx(g, cx - 6, sy + 1 + Math.max(0, wave), 'S');
  fillRect(g, cx - 9, sy + 3 + wave + Math.max(-1, p.scarfLift), 2, 2, 's');
  setPx(g, cx - 8, sy + 3 + wave + Math.max(-1, p.scarfLift), 'S');
  setPx(g, cx - 10, sy + 4 + wave + Math.max(-1, p.scarfLift), 'S');

  // Boots (back leg first, front leg second)
  const drawBoot = (x: number, y: number, shade: boolean) => {
    fillRect(g, x, y, 3, 2, shade ? 'c' : 'C');
    fillRect(g, x, y + 2, 3, 1, 'B');
    fillRect(g, x, y + 3, 4, 2, 'b');
  };
  drawBoot(cx - 4 + p.legLX, 26 + p.legLY, true);
  drawBoot(cx + 1 + p.legRX, 26 + p.legRY, false);

  // Flowing Archivist greatcoat skirt (bottom flare adjusts with stride/fall)
  const coatBottom = 26 + by - p.cloakLift;
  for (let y = 17 + by; y <= coatBottom; y++) {
    const t = Math.max(0, (y - (17 + by)) / Math.max(1, coatBottom - (17 + by)));
    const xl = Math.round(cx - 4 - t * (2 + p.cloakFlareL));
    const xr = Math.round(cx + 4 + t * (2 + p.cloakFlareR));
    for (let x = xl; x <= xr; x++) {
      const ch = x === xl ? 'c' : x <= cx - 1 ? 'c' : x === xr ? 'C' : 'C';
      setPx(g, x, y, ch);
    }
  }
  // Center vertical coat seam & bright lens trim along hem
  for (let y = 18 + by; y < coatBottom; y++) {
    setPx(g, cx + 1, y, 'c');
    setPx(g, cx + 2, y, 't');
  }
  for (let x = Math.round(cx - 6 - p.cloakFlareL); x <= Math.round(cx + 6 + p.cloakFlareR); x++) {
    if (g[Math.round(coatBottom)]?.[x] && g[Math.round(coatBottom)][x] !== '.') {
      setPx(g, x, coatBottom, 't');
    }
  }

  // Torso belt & brass clasp
  fillRect(g, cx - 4, 17 + by, 9, 2, 'c');
  fillRect(g, cx, 17 + by, 2, 2, 'g');
  setPx(g, cx + 1, 17 + by, 'e');

  // Shoulder mantle / capelet
  fillRect(g, cx - 5, 11 + by, 11, 4, 'm');
  fillRect(g, cx - 4, 10 + by, 9, 2, 'm');
  fillRect(g, cx - 3, 10 + by, 7, 1, 'M');
  fillRect(g, cx - 5, 14 + by, 11, 1, 't');
  // Scarf wrap around neck
  fillRect(g, cx - 4, 11 + by, 9, 2, 'S');
  fillRect(g, cx - 4, 12 + by, 9, 1, 's');

  // Hooded Archivist head
  const hy = 3 + by + (p.headTilt ?? 0);
  fillRect(g, cx - 4, hy + 1, 9, 6, 'C');
  fillRect(g, cx - 3, hy, 7, 2, 'm');
  fillRect(g, cx - 2, hy, 5, 1, 'M');
  // Hood back tip
  fillRect(g, cx - 5, hy + 2, 2, 4, 'c');
  setPx(g, cx - 6, hy + 3, 'c');
  // Shadowed interior hood face cavity
  fillRect(g, cx - 1, hy + 2, 5, 4, 'o');
  // Gold hood brow trim
  setPx(g, cx + 3, hy + 1, 't');
  setPx(g, cx + 4, hy + 2, 't');
  // Luminous archivist goggles / eyes
  if (!p.blink) {
    setPx(g, cx + 1, hy + 4, 'e');
    setPx(g, cx + 2, hy + 4, 'e');
    setPx(g, cx + 3, hy + 4, 'g');
  } else {
    setPx(g, cx + 1, hy + 4, 'g');
    setPx(g, cx + 2, hy + 4, 'g');
  }

  // Arms & belt/hand Chrono-Lantern
  const ly = p.lanternBob ?? 0;
  if (p.armMode === 'lantern') {
    fillRect(g, cx + 4, 13 + by, 3, 4, 'm');
    setPx(g, cx + 6, 16 + by, 'k');
    // Glowing Chrono-Lantern hung right beside front hip
    fillRect(g, cx + 6, 17 + by + ly, 3, 1, 'g');
    fillRect(g, cx + 6, 18 + by + ly, 3, 3, 'S');
    setPx(g, cx + 7, 19 + by + ly, 'e');
    fillRect(g, cx + 6, 21 + by + ly, 3, 1, 'g');
  } else if (p.armMode === 'swingF') {
    fillRect(g, cx + 4, 12 + by, 4, 3, 'm');
    setPx(g, cx + 8, 13 + by, 'k');
    fillRect(g, cx + 7, 15 + by, 3, 3, 'S');
    setPx(g, cx + 8, 16 + by, 'e');
  } else if (p.armMode === 'swingB') {
    fillRect(g, cx - 7, 13 + by, 3, 3, 'c');
    fillRect(g, cx + 3, 14 + by, 3, 3, 'm');
    setPx(g, cx + 5, 17 + by, 'S');
    setPx(g, cx + 6, 17 + by, 'e');
  } else if (p.armMode === 'up') {
    fillRect(g, cx - 6, 9 + by, 2, 4, 'c');
    fillRect(g, cx + 4, 8 + by, 2, 5, 'm');
    setPx(g, cx + 5, 7 + by, 'k');
    fillRect(g, cx + 4, 4 + by, 3, 3, 'S');
    setPx(g, cx + 5, 5 + by, 'e');
  } else if (p.armMode === 'climbA') {
    fillRect(g, cx - 5, 7 + by, 2, 5, 'm');
    setPx(g, cx - 5, 6 + by, 'k');
    fillRect(g, cx + 4, 11 + by, 2, 4, 'm');
    setPx(g, cx + 5, 15 + by, 'S');
  } else if (p.armMode === 'climbB') {
    fillRect(g, cx - 5, 11 + by, 2, 4, 'm');
    fillRect(g, cx + 4, 7 + by, 2, 5, 'm');
    setPx(g, cx + 4, 6 + by, 'k');
    setPx(g, cx + 5, 15 + by, 'S');
  } else if (p.armMode === 'windup') {
    fillRect(g, cx - 7, 11 + by, 4, 3, 'm');
    setPx(g, cx - 8, 12 + by, 'k');
    fillRect(g, cx - 10, 10 + by, 3, 3, 'S');
    setPx(g, cx - 9, 11 + by, 'e');
  } else if (p.armMode === 'cast') {
    fillRect(g, cx + 4, 11 + by, 5, 3, 'm');
    setPx(g, cx + 9, 12 + by, 'k');
    if (p.showOrb) {
      fillRect(g, cx + 10, 9 + by, 3, 5, 'S');
      fillRect(g, cx + 9, 10 + by, 5, 3, 'S');
      setPx(g, cx + 11, 11 + by, 'w');
    }
  }

  return addOutline(g, 'o').map((row) => row.join(''));
}

/** Deterministic pixel matrices for every frame in the 6x6 sheet */
export function buildArchivistFrameMatrices(): Record<ArchivistAnimName, string[][]> {
  return {
    idle: [
      paintArchivistPose({ bobY: 0, leanX: 0, cloakFlareL: 0, cloakFlareR: 0, cloakLift: 0, scarfWave: 0, scarfLift: 0, legLX: 0, legLY: 0, legRX: 0, legRY: 0, armMode: 'lantern', lanternBob: 0 }),
      paintArchivistPose({ bobY: 1, leanX: 0, cloakFlareL: 1, cloakFlareR: 0, cloakLift: 0, scarfWave: 1, scarfLift: 0, legLX: 0, legLY: 0, legRX: 0, legRY: 0, armMode: 'lantern', lanternBob: 0 }),
      paintArchivistPose({ bobY: 1, leanX: 0, blink: true, cloakFlareL: 1, cloakFlareR: 1, cloakLift: 0, scarfWave: 0, scarfLift: 1, legLX: 0, legLY: 0, legRX: 0, legRY: 0, armMode: 'lantern', lanternBob: 1 }),
      paintArchivistPose({ bobY: 0, leanX: 0, cloakFlareL: 0, cloakFlareR: 0, cloakLift: 0, scarfWave: -1, scarfLift: 0, legLX: 0, legLY: 0, legRX: 0, legRY: 0, armMode: 'lantern', lanternBob: -1 }),
    ],
    run: [
      paintArchivistPose({ bobY: 0, leanX: 1, cloakFlareL: 2, cloakFlareR: 0, cloakLift: 1, scarfWave: 0, scarfLift: 0, legLX: -3, legLY: 0, legRX: 3, legRY: -1, armMode: 'swingF' }),
      paintArchivistPose({ bobY: 1, leanX: 1, cloakFlareL: 2, cloakFlareR: 1, cloakLift: 1, scarfWave: 1, scarfLift: -1, legLX: -1, legLY: 0, legRX: 1, legRY: -2, armMode: 'lantern' }),
      paintArchivistPose({ bobY: 0, leanX: 1, cloakFlareL: 3, cloakFlareR: 0, cloakLift: 2, scarfWave: 0, scarfLift: -1, legLX: 2, legLY: -1, legRX: -2, legRY: -1, armMode: 'swingB' }),
      paintArchivistPose({ bobY: -1, leanX: 1, cloakFlareL: 3, cloakFlareR: 1, cloakLift: 2, scarfWave: -1, scarfLift: 0, legLX: 4, legLY: -2, legRX: -4, legRY: -1, armMode: 'swingB' }),
      paintArchivistPose({ bobY: 1, leanX: 1, cloakFlareL: 2, cloakFlareR: 0, cloakLift: 1, scarfWave: 1, scarfLift: 0, legLX: 1, legLY: -1, legRX: -1, legRY: 0, armMode: 'lantern' }),
      paintArchivistPose({ bobY: 0, leanX: 1, cloakFlareL: 2, cloakFlareR: 1, cloakLift: 1, scarfWave: 0, scarfLift: -1, legLX: -2, legLY: -2, legRX: 2, legRY: 0, armMode: 'swingF' }),
    ],
    jump: [
      paintArchivistPose({ bobY: 1, leanX: 0, cloakFlareL: 1, cloakFlareR: 1, cloakLift: 0, scarfWave: 1, scarfLift: 0, legLX: -1, legLY: 0, legRX: 1, legRY: 0, armMode: 'lantern' }),
      paintArchivistPose({ bobY: -1, leanX: 1, headTilt: -1, cloakFlareL: 2, cloakFlareR: 1, cloakLift: 2, scarfWave: 2, scarfLift: 1, legLX: -2, legLY: -1, legRX: 3, legRY: -4, armMode: 'up' }),
    ],
    fall: [
      paintArchivistPose({ bobY: -1, leanX: 0, cloakFlareL: 3, cloakFlareR: 3, cloakLift: 2, scarfWave: -2, scarfLift: -2, legLX: -2, legLY: 0, legRX: 2, legRY: -1, armMode: 'up' }),
      paintArchivistPose({ bobY: 0, leanX: 0, cloakFlareL: 2, cloakFlareR: 2, cloakLift: 1, scarfWave: -1, scarfLift: -2, legLX: -3, legLY: -1, legRX: 3, legRY: 0, armMode: 'lantern', lanternBob: -2 }),
    ],
    climb: [
      paintArchivistPose({ bobY: 0, leanX: 0, cloakFlareL: 1, cloakFlareR: 1, cloakLift: 1, scarfWave: 0, scarfLift: 0, legLX: -2, legLY: -3, legRX: 2, legRY: 0, armMode: 'climbA' }),
      paintArchivistPose({ bobY: -1, leanX: 0, cloakFlareL: 1, cloakFlareR: 1, cloakLift: 1, scarfWave: 1, scarfLift: 0, legLX: -2, legLY: 0, legRX: 2, legRY: -3, armMode: 'climbB' }),
    ],
    throw: [
      paintArchivistPose({ bobY: 1, leanX: -1, cloakFlareL: 1, cloakFlareR: 0, cloakLift: 0, scarfWave: 0, scarfLift: 0, legLX: -2, legLY: 0, legRX: 1, legRY: 0, armMode: 'windup' }),
      paintArchivistPose({ bobY: 0, leanX: 2, cloakFlareL: 3, cloakFlareR: 0, cloakLift: 1, scarfWave: -1, scarfLift: -1, legLX: -3, legLY: 0, legRX: 3, legRY: 0, armMode: 'cast', showOrb: true }),
    ],
  };
}

export interface ArchivistSpriteSheet {
  canvas: HTMLCanvasElement;
  cellW: number;
  cellH: number;
  cols: number;
  rows: number;
  lens: LensEra;
}

export function buildArchivistSpriteSheet(lens: LensEra): ArchivistSpriteSheet {
  const canvas = document.createElement('canvas');
  canvas.width = ARCHIVIST_ATLAS_COLS * ARCHIVIST_CELL_W;
  canvas.height = ARCHIVIST_ATLAS_ROWS * ARCHIVIST_CELL_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      canvas,
      cellW: ARCHIVIST_CELL_W,
      cellH: ARCHIVIST_CELL_H,
      cols: ARCHIVIST_ATLAS_COLS,
      rows: ARCHIVIST_ATLAS_ROWS,
      lens,
    };
  }
  ctx.imageSmoothingEnabled = false;
  const pal = ARCHIVIST_PALETTES[lens];
  const matrices = buildArchivistFrameMatrices();

  for (const spec of ARCHIVIST_ANIMS) {
    const frames = matrices[spec.name];
    for (let f = 0; f < frames.length; f++) {
      const grid = frames[f];
      const ox = f * ARCHIVIST_CELL_W;
      const oy = spec.row * ARCHIVIST_CELL_H;
      for (let y = 0; y < grid.length; y++) {
        const row = grid[y];
        for (let x = 0; x < row.length; x++) {
          const ch = row[x] as keyof ArchivistPalette;
          const color = pal[ch];
          if (color) {
            ctx.fillStyle = color;
            ctx.fillRect(ox + x, oy + y, 1, 1);
          }
        }
      }
    }
  }

  return {
    canvas,
    cellW: ARCHIVIST_CELL_W,
    cellH: ARCHIVIST_CELL_H,
    cols: ARCHIVIST_ATLAS_COLS,
    rows: ARCHIVIST_ATLAS_ROWS,
    lens,
  };
}

/** Crisp pixel-art museum prop canvases for low-res 640x360 framebuffer */
export interface PixelPropSprites {
  relicFrames: [HTMLCanvasElement, HTMLCanvasElement];
  turretByEra: Record<Era, HTMLCanvasElement>;
  boulderByEra: Record<Era, HTMLCanvasElement>;
  mushroomFuture: HTMLCanvasElement;
  mushroomSquashed: HTMLCanvasElement;
}

function paintMatrixCanvas(rows: string[], pal: Record<string, string>): HTMLCanvasElement {
  const h = rows.length;
  const w = rows[0].length;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) return c;
  g.imageSmoothingEnabled = false;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      const col = pal[rows[y][x]];
      if (col) {
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }
  }
  return c;
}

export function buildPixelPropSprites(): PixelPropSprites {
  const relicPal = {
    '.': '',
    'o': '#3d2809',
    'g': '#d9a441',
    'G': '#fff0b3',
    'a': '#ffcf66',
    's': '#e8c47d',
    'w': '#ffffff',
  };
  const relic0 = paintMatrixCanvas(
    [
      'oooooooooooo',
      'oGGGGGGGGGG'.concat('o'),
      'oggggggggggo',
      '.oGaa..wwGo.',
      '.oGaaaaGGGo.',
      '..oGaaaaGo..',
      '...oGaaGo...',
      '....oGGo....',
      '....oGGo....',
      '...oG..Go...',
      '..oG.aa.Go..',
      '.oG.aaaa.Go.',
      '.oGaaaaaaGo.',
      'oggggggggggo',
      'oGGGGGGGGGGo',
      'oooooooooooo',
    ],
    relicPal
  );
  const relic1 = paintMatrixCanvas(
    [
      'oooooooooooo',
      'oGGGGGGGGGGo',
      'oggggggggggo',
      '.oGw...aaGo.',
      '.oGwwaaGGGo.',
      '..oGaaaaGo..',
      '...oGaaGo...',
      '....oaoo....',
      '....oGGo....',
      '...oG.aGo...',
      '..oG.aa.Go..',
      '.oG.aawa.Go.',
      '.oGaawwaaGo.',
      'oggggggggggo',
      'oGGGGGGGGGGo',
      'oooooooooooo',
    ],
    relicPal
  );

  const makeTurret = (era: Era) => {
    const c = document.createElement('canvas');
    c.width = 24;
    c.height = 28;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    if (era === 'past') {
      g.fillStyle = '#3b2809';
      g.fillRect(2, 2, 18, 24);
      g.fillStyle = '#c99330';
      g.fillRect(3, 3, 16, 22);
      g.fillStyle = '#ffe599';
      g.fillRect(5, 5, 12, 18);
      g.fillStyle = '#a36e1c';
      g.fillRect(5, 18, 12, 5);
      // Rivets & lens socket
      g.fillStyle = '#5c3f0e';
      g.fillRect(4, 4, 2, 2);
      g.fillRect(16, 4, 2, 2);
      g.fillRect(4, 22, 2, 2);
      g.fillRect(16, 22, 2, 2);
      // Brass barrel pointing right (flipped for dir === -1)
      g.fillStyle = '#1b1409';
      g.fillRect(18, 10, 6, 7);
      g.fillStyle = '#5c4318';
      g.fillRect(19, 11, 4, 5);
      g.fillStyle = '#806026';
      g.fillRect(19, 11, 4, 1);
    } else if (era === 'present') {
      g.fillStyle = '#1a1412';
      g.fillRect(2, 3, 18, 23);
      g.fillStyle = '#4e3b35';
      g.fillRect(3, 4, 16, 21);
      g.fillStyle = '#332622';
      g.fillRect(5, 6, 12, 17);
      g.fillStyle = '#241b18';
      g.fillRect(18, 11, 5, 6);
      // Rust streaks
      g.fillStyle = '#704332';
      g.fillRect(6, 9, 2, 7);
      g.fillRect(13, 12, 2, 8);
      g.fillStyle = '#1c232d';
      g.fillRect(10, 9, 4, 4);
    } else {
      g.fillStyle = '#13261d';
      g.fillRect(2, 4, 18, 22);
      g.fillStyle = '#2d4d40';
      g.fillRect(3, 5, 16, 20);
      // Overgrown moss cap
      g.fillStyle = '#3d9968';
      g.fillRect(1, 2, 18, 7);
      g.fillStyle = '#6fe0a4';
      g.fillRect(2, 2, 12, 3);
      g.fillRect(15, 7, 5, 5);
      g.fillStyle = '#53b882';
      g.fillRect(4, 10, 4, 9);
    }
    return c;
  };

  const makeBoulder = (era: Era) => {
    const c = document.createElement('canvas');
    c.width = 24;
    c.height = 24;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    const drawDisc = (col: string, r: number) => {
      g.fillStyle = col;
      for (let y = 0; y < 24; y++) {
        for (let x = 0; x < 24; x++) {
          const dx = x - 11.5;
          const dy = y - 11.5;
          if (dx * dx + dy * dy <= r * r) g.fillRect(x, y, 1, 1);
        }
      }
    };
    if (era === 'past') {
      drawDisc('#5e4315', 11);
      drawDisc('#e8b84f', 10);
      drawDisc('#f2deb1', 8.2);
      // Inscribed diamond chrono glyph
      g.fillStyle = '#997028';
      for (let i = -5; i <= 5; i++) {
        g.fillRect(12 + i, 12 - (5 - Math.abs(i)), 1, 1);
        g.fillRect(12 + i, 12 + (5 - Math.abs(i)), 1, 1);
      }
      g.fillStyle = '#fff5cf';
      g.fillRect(8, 7, 3, 2);
      g.fillRect(11, 11, 2, 2);
    } else if (era === 'present') {
      drawDisc('#151b23', 11);
      drawDisc('#485466', 10);
      drawDisc('#5f6d82', 8.5);
      g.fillStyle = '#7e8fa6';
      g.fillRect(6, 5, 6, 3);
      g.fillRect(5, 8, 3, 3);
      g.fillStyle = '#252e3b';
      g.fillRect(12, 13, 5, 2);
      g.fillRect(10, 15, 3, 3);
    } else {
      drawDisc('#10241b', 11);
      drawDisc('#335246', 10);
      drawDisc('#416957', 8);
      g.fillStyle = '#56bf85';
      g.fillRect(5, 4, 11, 4);
      g.fillRect(4, 7, 6, 3);
      g.fillStyle = '#8ef5be';
      g.fillRect(7, 4, 4, 2);
    }
    return c;
  };

  const makeMushroom = (squashed: boolean) => {
    const c = document.createElement('canvas');
    c.width = 40;
    c.height = 36;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    const capY = squashed ? 16 : 6;
    const capH = squashed ? 9 : 13;
    const stemY = capY + capH - 1;
    const stemH = 36 - stemY;

    // Stalk
    g.fillStyle = '#402f22';
    g.fillRect(14, stemY, 12, stemH);
    g.fillStyle = '#e7d7b8';
    g.fillRect(15, stemY, 10, stemH);
    g.fillStyle = '#fff5dc';
    g.fillRect(16, stemY, 3, stemH);
    g.fillStyle = '#cbb38f';
    g.fillRect(22, stemY, 3, stemH);

    // Cap outline & plump coral-amber dome
    const rx = squashed ? 19 : 16;
    const cx = 20;
    for (let y = 0; y < capH + 2; y++) {
      const ny = y / (capH + 1);
      const halfW = Math.round(rx * Math.sqrt(Math.max(0, 1 - (1 - ny) * (1 - ny))));
      g.fillStyle = '#3d1619';
      g.fillRect(cx - halfW - 1, capY + y, (halfW + 1) * 2, 1);
      if (y > 0 && y < capH + 1) {
        g.fillStyle = y < 4 ? '#ffbe7d' : y < 8 ? '#f2784b' : '#c93e3e';
        g.fillRect(cx - halfW, capY + y, halfW * 2, 1);
      }
    }
    // Glowing cream underside gill lip
    g.fillStyle = '#ffe5b4';
    g.fillRect(cx - rx + 2, capY + capH, (rx - 2) * 2, 2);

    // Luminous pixel spots
    g.fillStyle = '#fff5d1';
    g.fillRect(cx - 9, capY + 5, 4, 3);
    g.fillRect(cx + 3, capY + 3, 5, 4);
    g.fillRect(cx + 10, capY + 8, 3, 2);
    g.fillRect(cx - 2, capY + 8, 2, 2);
    return c;
  };

  return {
    relicFrames: [relic0, relic1],
    turretByEra: {
      past: makeTurret('past'),
      present: makeTurret('present'),
      future: makeTurret('future'),
    },
    boulderByEra: {
      past: makeBoulder('past'),
      present: makeBoulder('present'),
      future: makeBoulder('future'),
    },
    mushroomFuture: makeMushroom(false),
    mushroomSquashed: makeMushroom(true),
  };
}
