import type { NpcId } from './lore';
import type { Era } from './types';

/**
 * Hand-crafted pixel-art NPC sprites (24x32 px, 2 idle frames per era)
 * and matching crisp 24x24 pixel portraits for dialogue boxes & the Lore Archive.
 */

export interface NpcSpriteSet {
  frames: [HTMLCanvasElement, HTMLCanvasElement];
  portrait: HTMLCanvasElement;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  return [c, g];
}

function rect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawOutlinedBuffer(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const [raw, rg] = makeCanvas(w, h);
  paint(rg);

  const [out, og] = makeCanvas(w, h);
  const img = rg.getImageData(0, 0, w, h);
  const data = img.data;
  const opaque = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return data[(y * w + x) * 4 + 3] > 20;
  };

  // Crisp 1px dark silhouette outline around sprite
  og.fillStyle = '#090d14';
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (opaque(x, y)) continue;
      if (opaque(x - 1, y) || opaque(x + 1, y) || opaque(x, y - 1) || opaque(x, y + 1)) {
        og.fillRect(x, y, 1, 1);
      }
    }
  }
  og.drawImage(raw, 0, 0);
  return out;
}

function paintElara(g: CanvasRenderingContext2D, era: Era, frame: number): void {
  const bob = frame === 1 ? 1 : 0;
  const isPast = era === 'past';
  const body = isPast ? '#d9a441' : '#5e4b41';
  const bodyHi = isPast ? '#fff0b8' : '#856b5d';
  const bodySh = isPast ? '#8f621b' : '#3d2f28';
  const eye = isPast ? '#7cf7c3' : frame === 0 ? '#f59e0b' : '#78350f';
  const coat = isPast ? '#7a2534' : '#3b282b';

  // Pedestal base
  rect(g, 6, 28, 12, 3, bodySh);
  rect(g, 7, 27, 10, 2, body);

  // Coat skirt
  rect(g, 7, 19 + bob, 10, 8 - bob, coat);
  rect(g, 11, 19 + bob, 2, 8 - bob, body);

  // Brass chest & ticket counter tray
  rect(g, 6, 13 + bob, 12, 7, body);
  rect(g, 7, 14 + bob, 4, 5, bodyHi);
  rect(g, 15, 16 + bob, 4, 3, isPast ? '#fff6cf' : '#7f7268'); // ticket stub
  rect(g, 16, 15 + bob, 2, 2, bodySh);

  // Bellhop round head & tilted pillbox hat
  rect(g, 7, 6 + bob, 10, 7, body);
  rect(g, 8, 7 + bob, 8, 5, isPast ? '#f2dfb8' : '#3b322e');
  rect(g, 9, 9 + bob, 2, 2, eye);
  rect(g, 13, 9 + bob, 2, 2, eye);
  // Hat + winding key
  rect(g, 8, 4 + bob, 8, 2, coat);
  rect(g, 9, 3 + bob, 6, 1, bodyHi);
  if (isPast) {
    rect(g, 3, 14 + bob, 3, 2, '#f6d179');
    rect(g, 2, 13 + bob, 1, 4, '#fff0b8');
  }
}

function paintVespera(g: CanvasRenderingContext2D, era: Era, frame: number): void {
  const bob = frame === 1 ? 1 : 0;
  const isPast = era === 'past';
  const cloak = isPast ? '#5c3c18' : '#2a3342';
  const cloakHi = isPast ? '#a87028' : '#4a586e';
  const trim = isPast ? '#f6d179' : '#8596ad';
  const face = isPast ? '#e8cfa6' : '#9ca8b8';

  // Robed hem
  rect(g, 6, 19 + bob, 12, 12 - bob, cloak);
  rect(g, 7, 20 + bob, 4, 10 - bob, cloakHi);
  rect(g, 6, 29, 12, 2, trim);

  // Shawl / cape shoulders
  rect(g, 5, 13 + bob, 14, 7, cloakHi);
  rect(g, 5, 19 + bob, 14, 2, trim);

  // Hood & glowing horologist monocle
  rect(g, 7, 5 + bob, 10, 8, cloak);
  rect(g, 8, 4 + bob, 8, 2, cloakHi);
  rect(g, 9, 7 + bob, 6, 5, face);
  rect(g, 10, 9 + bob, 2, 2, isPast ? '#fff6cf' : '#64748b');
  rect(g, 13, 9 + bob, 2, 2, isPast ? '#f6d179' : '#334155');
  // White beard/collar
  rect(g, 9, 12 + bob, 6, 2, isPast ? '#fff5dc' : '#cbd5e1');

  // Pocket-watch staff
  rect(g, 19, 8, 2, 23, isPast ? '#b88228' : '#525f73');
  rect(g, 17, 5 + (frame === 1 ? 0 : 1), 6, 5, isPast ? '#f6d179' : '#7b8b9e');
  rect(g, 18, 6 + (frame === 1 ? 0 : 1), 4, 3, isPast ? '#fff9db' : '#1e293b');
}

function paintBramble(g: CanvasRenderingContext2D, era: Era, frame: number): void {
  const bob = frame === 1 ? 1 : 0;
  if (era === 'past') {
    // Botanist Hale: scholarly waistcoat + tiny glowing sprout
    rect(g, 8, 26, 3, 5, '#3b2b20');
    rect(g, 13, 26, 3, 5, '#3b2b20');
    rect(g, 7, 14 + bob, 10, 12, '#3d5e48');
    rect(g, 10, 14 + bob, 4, 10, '#e8dcc0'); // shirt front
    rect(g, 11, 14 + bob, 2, 10, '#8f621b'); // buttons
    rect(g, 8, 6 + bob, 8, 8, '#e8c49e');
    rect(g, 7, 4 + bob, 10, 3, '#5e4326'); // hair/hat
    rect(g, 10, 9 + bob, 2, 2, '#1f2937');
    rect(g, 14, 9 + bob, 2, 2, '#1f2937');
    // Potted sprout in hand
    rect(g, 17, 17 + bob, 4, 4, '#a65c3a');
    rect(g, 18, 14 + bob, 2, 3, '#5ed18f');
    rect(g, 17, 13 + bob, 2, 2, '#a2f5cf');
    return;
  }

  const isFuture = era === 'future';
  const bark = isFuture ? '#2a5943' : '#4a524c';
  const barkHi = isFuture ? '#499e75' : '#6c756e';
  const leaf = isFuture ? '#7cf7c3' : '#537a5f';
  const eye = isFuture ? '#e8fff5' : '#a8e6c1';

  // Root feet
  rect(g, 5, 27, 6, 4, bark);
  rect(g, 13, 27, 6, 4, bark);

  // Mossy cloak torso
  rect(g, 6, 13 + bob, 12, 15 - bob, bark);
  rect(g, 7, 14 + bob, 5, 11, barkHi);
  rect(g, 6, 12 + bob, 12, 3, leaf);

  // Antler/branch crown & glowing head
  rect(g, 7, 6 + bob, 10, 7, bark);
  rect(g, 9, 9 + bob, 2, 2, eye);
  rect(g, 13, 9 + bob, 2, 2, eye);
  if (isFuture) {
    rect(g, 5, 3 + bob, 3, 4, '#5ed18f');
    rect(g, 16, 3 + bob, 3, 4, '#5ed18f');
    rect(g, 10, 2 + bob, 4, 4, '#c8ffea'); // bioluminescent blossom
    rect(g, 11, 1 + bob, 2, 2, '#fff5a8');
  } else {
    rect(g, 6, 4 + bob, 2, 3, '#3f5246');
    rect(g, 16, 4 + bob, 2, 3, '#3f5246');
  }
}

function paintEchoes(g: CanvasRenderingContext2D, era: Era, frame: number): void {
  const float = frame === 1 ? -1 : 0;

  if (era === 'present') {
    // Cracked marble pedestal bust split between gold & emerald energy
    rect(g, 6, 26, 12, 5, '#3b4757');
    rect(g, 8, 21, 8, 5, '#596778');
    // Left half bust (Past fracture)
    rect(g, 6, 11 + float, 6, 10, '#7e8fa3');
    rect(g, 7, 6 + float, 5, 6, '#9cb0c7');
    rect(g, 8, 9 + float, 2, 2, '#f6d179');
    // Right half bust (Future fracture)
    rect(g, 12, 10 - float, 6, 10, '#5a786e');
    rect(g, 12, 5 - float, 5, 6, '#719e8e');
    rect(g, 14, 8 - float, 2, 2, '#7cf7c3');
    // Glowing vertical split crack
    rect(g, 11, 6, 2, 14, '#e0f2fe');
    return;
  }

  if (era === 'past') {
    // Mara — gilded sentinel echo
    rect(g, 7, 25, 10, 6, '#8f621b');
    rect(g, 6, 13 + float, 12, 12, '#d9a441');
    rect(g, 8, 15 + float, 8, 7, '#fff0b8');
    rect(g, 7, 5 + float, 10, 8, '#c48d31');
    rect(g, 9, 8 + float, 6, 3, '#fff9db');
    rect(g, 6, 3 + float, 12, 3, '#f6d179'); // helm crest
    // Shield accent
    rect(g, 17, 14 + float, 4, 9, '#fff0b8');
    rect(g, 18, 16 + float, 2, 5, '#d9a441');
    return;
  }

  // Rowan — emerald hooded descendant
  rect(g, 7, 23 + float, 10, 7, '#1d5940');
  rect(g, 6, 13 + float, 12, 11, '#31a375');
  rect(g, 8, 14 + float, 6, 8, '#7cf7c3');
  rect(g, 7, 5 + float, 10, 8, '#247555');
  rect(g, 9, 8 + float, 6, 4, '#0d261e');
  rect(g, 10, 9 + float, 2, 2, '#d9ffef');
  rect(g, 13, 9 + float, 2, 2, '#d9ffef');
  rect(g, 5, 2 + float, 4, 3, '#7cf7c3');
}

function paintOrin(g: CanvasRenderingContext2D, era: Era, frame: number): void {
  const float = frame === 1 ? -1 : 0;
  const coat = era === 'past' ? '#2c3d59' : era === 'future' ? '#2c594f' : '#181e29';
  const coatHi = era === 'past' ? '#4f6d99' : era === 'future' ? '#519e8c' : '#354052';
  const trim = era === 'past' ? '#f6d179' : era === 'future' ? '#a2f5cf' : '#cbd5e1';
  const eye = era === 'past' ? '#fff6cf' : era === 'future' ? '#e6fff4' : '#f6d179';

  // Floating curator greatcoat silhouette
  rect(g, 6, 14 + float, 12, 16, coat);
  rect(g, 7, 15 + float, 5, 13, coatHi);
  rect(g, 11, 14 + float, 2, 16, trim);
  rect(g, 6, 28 + float, 12, 2, trim);

  // Regal high collar + crown astrolabe ring behind head
  rect(g, 4, 5 + float, 16, 2, trim);
  rect(g, 11, 2 + float, 2, 5, trim);
  rect(g, 5, 11 + float, 14, 4, coatHi);

  // Face / tall hood
  rect(g, 8, 5 + float, 8, 7, coat);
  rect(g, 9, 7 + float, 6, 4, '#090d14');
  rect(g, 10, 8 + float, 2, 2, eye);
  rect(g, 13, 8 + float, 2, 2, eye);

  // Orbiting miniature cracked astrolabe at side
  const orbY = 16 + (frame === 1 ? -2 : 0);
  rect(g, 18, orbY, 4, 4, trim);
  rect(g, 19, orbY + 1, 2, 2, eye);
}

const PAINTERS: Record<NpcId, (g: CanvasRenderingContext2D, era: Era, frame: number) => void> = {
  elara: paintElara,
  vespera: paintVespera,
  bramble: paintBramble,
  echoes: paintEchoes,
  orin: paintOrin,
};

function makePortrait(sprite: HTMLCanvasElement, era: Era): HTMLCanvasElement {
  const [c, g] = makeCanvas(24, 24);
  const bg =
    era === 'past' ? '#2c2110' : era === 'future' ? '#102b22' : '#161e2b';
  const rim =
    era === 'past' ? '#e2b14d' : era === 'future' ? '#54d19f' : '#64748b';
  rect(g, 0, 0, 24, 24, bg);
  // Subtle diagonal window glow behind character head
  g.fillStyle = era === 'past' ? 'rgba(246,209,121,0.16)' : era === 'future' ? 'rgba(124,247,195,0.16)' : 'rgba(148,163,184,0.12)';
  g.fillRect(0, 0, 24, 10);
  // Crop head & shoulders cleanly centered
  g.drawImage(sprite, 0, 1, 24, 22, 0, 2, 24, 22);
  // Crisp inner corner bevel
  rect(g, 0, 0, 24, 1, rim);
  rect(g, 0, 23, 24, 1, rim);
  rect(g, 0, 0, 1, 24, rim);
  rect(g, 23, 0, 1, 24, rim);
  return c;
}

export type NpcSpriteAtlas = Record<NpcId, Record<Era, NpcSpriteSet>>;

let cachedAtlas: NpcSpriteAtlas | null = null;

export function getNpcSpriteAtlas(): NpcSpriteAtlas {
  if (cachedAtlas) return cachedAtlas;
  const ids: NpcId[] = ['elara', 'vespera', 'bramble', 'echoes', 'orin'];
  const eras: Era[] = ['past', 'present', 'future'];
  const atlas = {} as NpcSpriteAtlas;
  for (const id of ids) {
    atlas[id] = {} as Record<Era, NpcSpriteSet>;
    const painter = PAINTERS[id];
    for (const era of eras) {
      const f0 = drawOutlinedBuffer(24, 32, (g) => painter(g, era, 0));
      const f1 = drawOutlinedBuffer(24, 32, (g) => painter(g, era, 1));
      atlas[id][era] = {
        frames: [f0, f1],
        portrait: makePortrait(f0, era),
      };
    }
  }
  cachedAtlas = atlas;
  return atlas;
}
