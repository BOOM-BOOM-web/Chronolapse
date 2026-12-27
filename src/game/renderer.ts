import { createEraArtCache, PIXEL_H, PIXEL_W, type EraArtAssets } from './artTextures';
import { loreKey, NPC_LORE, resolveNpcEraRecord } from './lore';
import { getNpcSpriteAtlas, type NpcSpriteAtlas } from './npcSprites';
import {
  ARCHIVIST_ANIM_MAP,
  buildArchivistSpriteSheet,
  buildPixelPropSprites,
  type ArchivistAnimName,
  type ArchivistSpriteSheet,
  type PixelPropSprites,
} from './pixelSprites';
import { getEraAtPoint, getNearbyNpc } from './simulation';
import {
  ERA_PALETTES,
  WORLD_CONSTANTS,
  type Era,
  type LensEra,
  type Particle,
  type PlatformDef,
  type TimeBubble,
  type WorldEvent,
  type WorldState,
} from './types';

const PARTICLE_POOL_SIZE = 260;
const S = 0.5; // Simulation 1280x720 -> exact 2:1 pixel framebuffer 640x360

interface DustMote {
  x: number;
  y: number;
  size: number;
  speedX: number;
  speedY: number;
  phase: number;
  layer: number;
}

interface RippleRing {
  active: boolean;
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  alpha: number;
}

export class ChronolapseRenderer {
  private buffer: HTMLCanvasElement;
  private bctx: CanvasRenderingContext2D;
  private particles: Particle[] = [];
  private particleCursor = 0;
  private ripples: RippleRing[] = [];
  private rippleCursor = 0;
  private dust: DustMote[] = [];
  private artCache: Record<Era, EraArtAssets> | null = null;
  private sheets: Record<LensEra, ArchivistSpriteSheet> | null = null;
  private npcAtlas: NpcSpriteAtlas | null = null;
  private props: PixelPropSprites | null = null;
  private throwAnimTimer = 0;

  constructor() {
    this.buffer = document.createElement('canvas');
    this.buffer.width = PIXEL_W;
    this.buffer.height = PIXEL_H;
    const bctx = this.buffer.getContext('2d');
    if (!bctx) {
      throw new Error('Could not allocate pixel framebuffer context');
    }
    bctx.imageSmoothingEnabled = false;
    this.bctx = bctx;

    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        size: 3,
        color: '#ffffff',
        alpha: 1,
        gravity: 0,
      });
    }
    for (let i = 0; i < 16; i++) {
      this.ripples.push({
        active: false,
        x: 0,
        y: 0,
        r: 0,
        maxR: 60,
        color: '#f6d179',
        alpha: 0,
      });
    }
    for (let i = 0; i < 64; i++) {
      this.dust.push({
        x: Math.random() * 2400,
        y: Math.random() * WORLD_CONSTANTS.VIEW_H,
        size: i % 5 === 0 ? 2 : 1,
        speedX: -7 + Math.random() * 14,
        speedY: 4 + Math.random() * 15,
        phase: Math.random() * Math.PI * 2,
        layer: i % 3 === 0 ? 1 : 0,
      });
    }
  }

  private ensureAssets(): {
    art: Record<Era, EraArtAssets>;
    sheets: Record<LensEra, ArchivistSpriteSheet>;
    npcAtlas: NpcSpriteAtlas;
    props: PixelPropSprites;
  } {
    if (!this.artCache) {
      this.artCache = createEraArtCache(this.bctx);
    }
    if (!this.sheets) {
      this.sheets = {
        past: buildArchivistSpriteSheet('past'),
        future: buildArchivistSpriteSheet('future'),
      };
    }
    if (!this.npcAtlas) {
      this.npcAtlas = getNpcSpriteAtlas();
    }
    if (!this.props) {
      this.props = buildPixelPropSprites();
    }
    return {
      art: this.artCache,
      sheets: this.sheets,
      npcAtlas: this.npcAtlas,
      props: this.props,
    };
  }

  public spawnParticlesForEvent(ev: WorldEvent): void {
    switch (ev.type) {
      case 'footstep': {
        const dustColor =
          ev.era === 'past' ? '#f5ebd4' : ev.era === 'future' ? '#7cf7c3' : '#94a8bd';
        this.burst(ev.x, ev.y - 2, 4, 58, -32, dustColor, 2, 0.28, 60);
        break;
      }
      case 'jump':
        this.burst(ev.x, ev.y, 8, 115, -55, '#dce7f2', 2, 0.36, 150);
        break;
      case 'land':
        this.burst(ev.x, ev.y, 10, 165, -45, '#b8c8d8', 2, 0.42, 210);
        this.spawnRipple(ev.x, ev.y, 44, '#cbd8e6');
        break;
      case 'throw': {
        this.throwAnimTimer = 0.22;
        const c = ev.era === 'future' ? '#5ef0b5' : '#f6d179';
        this.burst(ev.x, ev.y, 12, 185, 0, c, 2.5, 0.42, -25);
        this.spawnRipple(ev.x, ev.y, 64, c);
        break;
      }
      case 'recall': {
        const c = ev.era === 'future' ? '#7cf7c3' : '#ffe399';
        this.burst(ev.x, ev.y, 10, 140, 0, c, 2, 0.36, 0);
        this.spawnRipple(ev.x, ev.y, 54, c);
        break;
      }
      case 'object_shift': {
        const c =
          ev.era === 'future' ? '#6ee7b7' : ev.era === 'past' ? '#f6d179' : '#94a3b8';
        this.burst(ev.x, ev.y, 14, 170, -40, c, 2.5, 0.5, 45);
        this.spawnRipple(ev.x, ev.y, 78, c);
        break;
      }
      case 'bounce':
        this.burst(ev.x, ev.y, 20, 240, -210, '#ffae6e', 3, 0.58, 280);
        this.burst(ev.x, ev.y, 12, 175, -100, '#72f0be', 2, 0.48, 80);
        this.spawnRipple(ev.x, ev.y, 88, '#ffae6e');
        break;
      case 'freeze':
        this.burst(ev.x, ev.y, 18, 190, -30, '#fff2c2', 2.5, 0.52, 20);
        this.spawnRipple(ev.x, ev.y, 74, '#fff2c2');
        break;
      case 'smash':
        this.burst(ev.x, ev.y, 24, 290, -160, '#e5d4b1', 3, 0.65, 560);
        this.spawnRipple(ev.x, ev.y, 92, '#f6d179');
        break;
      case 'spore_burst':
        this.burst(ev.x, ev.y, 20, 175, -45, '#a3e635', 3, 0.62, -35);
        this.spawnRipple(ev.x, ev.y, 84, '#bef264');
        break;
      case 'relic':
        this.burst(ev.x, ev.y, 28, 260, -110, '#f7cf68', 3, 0.9, 50);
        this.burst(ev.x, ev.y, 14, 175, -40, '#ffffff', 2, 0.65, -20);
        this.spawnRipple(ev.x, ev.y, 114, '#fff2c2');
        break;
      case 'death':
        this.burst(ev.x, ev.y, 26, 280, -110, '#f4a261', 3, 0.56, 220);
        this.burst(ev.x, ev.y, 12, 200, -50, '#ffffff', 2, 0.42, 120);
        this.spawnRipple(ev.x, ev.y, 102, '#f4a261');
        break;
      case 'portal':
        this.burst(ev.x, ev.y, 30, 240, -100, '#ffe899', 3, 0.95, -40);
        this.spawnRipple(ev.x, ev.y, 124, '#fff2c2');
        break;
      default:
        break;
    }
  }

  private spawnRipple(x: number, y: number, maxR: number, color: string): void {
    const r = this.ripples[this.rippleCursor];
    this.rippleCursor = (this.rippleCursor + 1) % this.ripples.length;
    r.active = true;
    r.x = x;
    r.y = y;
    r.r = 10;
    r.maxR = maxR;
    r.color = color;
    r.alpha = 0.9;
  }

  private burst(
    x: number,
    y: number,
    count: number,
    speed: number,
    biasY: number,
    color: string,
    size: number,
    maxLife: number,
    gravity: number
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      const angle = Math.random() * Math.PI * 2;
      const mag = speed * (0.35 + Math.random() * 0.78);
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 12;
      p.y = y + (Math.random() - 0.5) * 12;
      p.vx = Math.cos(angle) * mag;
      p.vy = Math.sin(angle) * mag + biasY;
      p.life = maxLife * (0.65 + Math.random() * 0.55);
      p.maxLife = p.life;
      p.size = size;
      p.color = color;
      p.alpha = 1;
      p.gravity = gravity;
    }
  }

  public stepParticles(dt: number): void {
    if (this.throwAnimTimer > 0) {
      this.throwAnimTimer = Math.max(0, this.throwAnimTimer - dt);
    }
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha = p.life / p.maxLife;
    }
    for (let i = 0; i < this.ripples.length; i++) {
      const r = this.ripples[i];
      if (!r.active) continue;
      r.r += (r.maxR - r.r) * Math.min(1, dt * 8.5) + dt * 45;
      r.alpha -= dt * 2.1;
      if (r.alpha <= 0 || r.r >= r.maxR) r.active = false;
    }
    for (let i = 0; i < this.dust.length; i++) {
      const d = this.dust[i];
      d.x += d.speedX * dt * (d.layer === 1 ? 1.45 : 1);
      d.y += d.speedY * dt * (d.layer === 1 ? 1.25 : 1);
      if (d.y > WORLD_CONSTANTS.VIEW_H + 10) d.y = -10;
      if (d.x < -20) d.x += 2400;
      if (d.x > 2400) d.x -= 2400;
    }
  }

  public getViewportTransform(canvasCssW: number, canvasCssH: number): {
    scale: number;
    offsetX: number;
    offsetY: number;
  } {
    const scaleX = canvasCssW / WORLD_CONSTANTS.VIEW_W;
    const scaleY = canvasCssH / WORLD_CONSTANTS.VIEW_H;
    const scale = Math.min(scaleX, scaleY);
    return {
      scale,
      offsetX: (canvasCssW - WORLD_CONSTANTS.VIEW_W * scale) * 0.5,
      offsetY: (canvasCssH - WORLD_CONSTANTS.VIEW_H * scale) * 0.5,
    };
  }

  public render(
    ctx: CanvasRenderingContext2D,
    state: WorldState,
    canvasCssW: number,
    canvasCssH: number,
    opts?: { discoveredLore?: Record<string, true>; hideNpcPrompt?: boolean }
  ): void {
    const { art, sheets, npcAtlas, props } = this.ensureAssets();
    const discoveredLore = opts?.discoveredLore ?? {};
    const g = this.bctx;
    g.imageSmoothingEnabled = false;

    // Camera shake snapped to integer pixels inside the 640x360 framebuffer
    const shakeMag = state.shakeTrauma * state.shakeTrauma * 7;
    const shakeX = Math.round((Math.random() - 0.5) * 2 * shakeMag);
    const shakeY = Math.round((Math.random() - 0.5) * 2 * shakeMag);

    g.fillStyle = '#080c12';
    g.fillRect(0, 0, PIXEL_W, PIXEL_H);

    g.save();
    g.translate(shakeX, shakeY);

    // 1. Base Layer: PRESENT (Ruined Museum) in crisp 640x360 pixel art
    this.renderEraScene(g, state, 'present', art.present, props, npcAtlas, discoveredLore);

    // 2. Time-Bubble Clipped Era Windows (pixel-crisp rippling edge!)
    const sorted = state.bubbles.slice().sort((a, b) => a.spawnOrder - b.spawnOrder);
    for (let i = 0; i < sorted.length; i++) {
      const b = sorted[i];
      if (b.radius <= 3) continue;
      const sx = Math.round((b.x - state.cameraX) * S);
      const sy = Math.round((b.y - state.cameraY) * S);
      const pr = Math.round(b.radius * S);

      g.save();
      this.traceRipplingPixelBubble(g, sx, sy, pr, state.time + b.id * 1.3);
      g.clip();

      this.renderEraScene(g, state, b.era, art[b.era], props, npcAtlas, discoveredLore, {
        minX: sx - pr - 6,
        maxX: sx + pr + 6,
        minY: sy - pr - 6,
        maxY: sy + pr + 6,
      });

      // Subtle stained-glass inner sheen tint
      g.fillStyle =
        b.era === 'past' ? 'rgba(255, 224, 130, 0.09)' : 'rgba(84, 225, 165, 0.1)';
      g.fillRect(sx - pr - 6, sy - pr - 6, pr * 2 + 12, pr * 2 + 12);
      g.restore();
    }

    // 3. World-space foreground actors, plaques, portals, relics, particles
    const camPX = Math.round(state.cameraX * S);
    const camPY = Math.round(state.cameraY * S);
    g.save();
    g.translate(-camPX, -camPY);

    this.drawExitPortal(g, state);
    this.drawParadoxRelic(g, state, props);
    this.drawAimPreview(g, state);
    this.drawPlayer(g, state, sheets[state.activeLens]);
    this.drawRipples(g);
    this.drawParticles(g);

    g.restore();

    // 4. Stepped pixel brass/jade astrolabe Time-Bubble bezels
    for (let i = 0; i < sorted.length; i++) {
      this.drawBubblePixelBezel(g, state, sorted[i]);
    }

    // 5. Crisp dark corner arch frame
    this.drawForegroundFrame(g);

    // Respawn rewind warm pixel wash
    if (state.respawnTimer > 0) {
      const a = Math.min(0.65, (state.respawnTimer / WORLD_CONSTANTS.RESPAWN_DELAY) * 0.72);
      g.fillStyle = `rgba(244, 162, 97, ${a * 0.36})`;
      g.fillRect(0, 0, PIXEL_W, PIXEL_H);
    }

    g.restore();

    // Blit crisp 640x360 pixel framebuffer onto display canvas with ZERO blurring!
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#080c12';
    ctx.fillRect(0, 0, canvasCssW, canvasCssH);

    const { scale, offsetX, offsetY } = this.getViewportTransform(canvasCssW, canvasCssH);
    const drawW = Math.round(WORLD_CONSTANTS.VIEW_W * scale);
    const drawH = Math.round(WORLD_CONSTANTS.VIEW_H * scale);
    ctx.drawImage(
      this.buffer,
      0,
      0,
      PIXEL_W,
      PIXEL_H,
      Math.round(offsetX),
      Math.round(offsetY),
      drawW,
      drawH
    );

    // Draw razor-sharp pixel-font museum plaques & NPC talk prompt cleanly in viewport coordinates
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);
    ctx.translate(-state.cameraX, -state.cameraY);
    this.drawWorldSigns(ctx, state);
    if (!opts?.hideNpcPrompt) {
      this.drawNpcTalkPrompt(ctx, state, discoveredLore);
    }
    ctx.restore();
  }

  private traceRipplingPixelBubble(
    g: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    t: number
  ): void {
    const segs = 32;
    g.beginPath();
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const wobble = Math.sin(a * 5 + t * 5.2) * 1.4 + Math.cos(a * 3 - t * 3.8) * 0.9;
      const rr = radius + wobble;
      const x = Math.round(cx + Math.cos(a) * rr);
      const y = Math.round(cy + Math.sin(a) * rr);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
  }

  private renderEraScene(
    g: CanvasRenderingContext2D,
    state: WorldState,
    era: Era,
    assets: EraArtAssets,
    props: PixelPropSprites,
    npcAtlas: NpcSpriteAtlas,
    discoveredLore: Record<string, true>,
    clipRect?: { minX: number; maxX: number; minY: number; maxY: number }
  ): void {
    const pal = ERA_PALETTES[era];

    // Plane 0: Cached 640x360 pixel backdrop (rose windows, dithered shafts, banners)
    if (clipRect) {
      const sx = Math.max(0, Math.floor(clipRect.minX));
      const sy = Math.max(0, Math.floor(clipRect.minY));
      const sw = Math.min(PIXEL_W, Math.ceil(clipRect.maxX)) - sx;
      const sh = Math.min(PIXEL_H, Math.ceil(clipRect.maxY)) - sy;
      if (sw > 0 && sh > 0) {
        g.drawImage(assets.backdropCanvas, sx, sy, sw, sh, sx, sy, sw, sh);
      }
    } else {
      g.drawImage(assets.backdropCanvas, 0, 0);
    }

    // Plane 1 & 2: Integer-snapped pixel parallax colonnades & chandeliers
    this.drawParallaxArchitecture(g, state, era, assets);

    // Plane 3: World-space pixel tiles & interactive props
    const camPX = Math.round(state.cameraX * S);
    const camPY = Math.round(state.cameraY * S);
    g.save();
    g.translate(-camPX, -camPY);

    const wMinX = clipRect ? (clipRect.minX + camPX) / S : state.cameraX - 48;
    const wMaxX = clipRect
      ? (clipRect.maxX + camPX) / S
      : state.cameraX + WORLD_CONSTANTS.VIEW_W + 48;

    for (let i = 0; i < state.chamber.platforms.length; i++) {
      const p = state.chamber.platforms[i];
      if (p.x + p.w < wMinX || p.x > wMaxX) continue;
      this.drawPlatform(g, state, p, era, assets);
    }
    for (let i = 0; i < state.plates.length; i++) {
      this.drawPlate(g, state.plates[i]);
    }
    for (let i = 0; i < state.gates.length; i++) {
      this.drawGate(g, state.gates[i], era);
    }
    for (let i = 0; i < state.mushrooms.length; i++) {
      this.drawMushroom(g, state, state.mushrooms[i], era, props);
    }
    for (let i = 0; i < state.spores.length; i++) {
      this.drawSpore(g, state.spores[i], era);
    }
    for (let i = 0; i < state.turrets.length; i++) {
      this.drawTurret(g, state, state.turrets[i], era, props);
    }
    for (let i = 0; i < state.boulders.length; i++) {
      this.drawBoulder(g, state.boulders[i], era, props);
    }
    for (let i = 0; i < state.chamber.npcs.length; i++) {
      const npc = state.chamber.npcs[i];
      if (npc.x < wMinX - 36 || npc.x > wMaxX + 36) continue;
      this.drawNpc(g, state, npc, era, npcAtlas, discoveredLore);
    }

    // Crisp square pixel dust/pollen motes
    g.fillStyle = pal.dustColor;
    for (let i = 0; i < this.dust.length; i++) {
      const d = this.dust[i];
      if (d.x < wMinX || d.x > wMaxX) continue;
      const flicker = Math.sin(state.time * 2.1 + d.phase);
      if (flicker < -0.35) continue;
      g.globalAlpha = d.layer === 1 ? 0.8 : 0.45;
      const sz = era === 'future' && d.size > 1 ? 2 : 1;
      g.fillRect(Math.round(d.x * S), Math.round(d.y * S), sz, sz);
    }
    g.globalAlpha = 1;
    g.restore();
  }

  private drawParallaxArchitecture(
    g: CanvasRenderingContext2D,
    state: WorldState,
    era: Era,
    assets: EraArtAssets
  ): void {
    const pal = ERA_PALETTES[era];
    const cam = state.cameraX * S;

    // Plane 1: Far colonnade piers (0.3x parallax)
    const bayW = 120;
    const farStart = Math.floor((cam * 0.3) / bayW) - 1;
    for (let i = farStart; i < farStart + 8; i++) {
      const ax = Math.round(i * bayW - cam * 0.3);
      g.globalAlpha = era === 'present' ? 0.46 : 0.36;
      g.fillStyle = pal.farWall;
      g.fillRect(ax, 54, 15, PIXEL_H);
      // Stepped arch lintel across bay
      for (let bx = 0; bx < bayW; bx += 4) {
        const arc = Math.sin((bx / bayW) * Math.PI);
        const ly = Math.round(92 - arc * 36);
        g.fillRect(ax + bx, ly, 4, 8);
      }

      if (era === 'future') {
        g.globalAlpha = 0.82;
        const sway = Math.round(Math.sin(state.time * 1.6 + i) * 3);
        g.fillStyle = '#3da36e';
        for (let y = 44; y < 165; y += 6) {
          const sx = Math.round(sway * ((y - 44) / 120));
          g.fillRect(ax + 34 + sx, y, 2, 6);
          if (y % 18 === 0) {
            g.fillStyle = '#5ed18f';
            g.fillRect(ax + 30 + sx, y, 5, 3);
            g.fillStyle = '#3da36e';
          }
        }
      }
    }
    g.globalAlpha = 1;

    // Plane 2: Monumental fluted pixel pillars + swaying chandeliers (0.55x)
    const pSpacing = 190;
    const midStart = Math.floor((cam * 0.55) / pSpacing) - 1;
    for (let i = midStart; i < midStart + 6; i++) {
      const px = Math.round(i * pSpacing - cam * 0.55);
      const isBroken = era === 'present' && Math.abs(i) % 2 === 1;
      const topY = isBroken ? 128 : 0;

      g.globalAlpha = era === 'present' ? 0.55 : 0.48;
      g.fillStyle = pal.pillarShade;
      g.fillRect(px, topY, 26, PIXEL_H - topY);
      g.fillStyle = pal.pillar;
      g.fillRect(px + 3, topY, 9, PIXEL_H - topY);
      // Fluted pixel grooves
      g.fillStyle = 'rgba(0,0,0,0.22)';
      for (const fx of [7, 12, 17, 22]) {
        g.fillRect(px + fx, topY, 1, PIXEL_H - topY);
      }

      if (isBroken) {
        g.fillStyle = pal.pillarShade;
        g.fillRect(px + 2, topY - 6, 8, 6);
        g.fillRect(px + 14, topY - 9, 7, 9);
      } else if (era === 'past') {
        g.fillStyle = pal.accent;
        g.fillRect(px - 4, 46, 34, 6);
        g.fillStyle = pal.accentBright;
        g.fillRect(px - 5, 43, 36, 3);
      } else if (era === 'future') {
        g.fillStyle = '#47b87d';
        g.fillRect(px - 4, 58, 34, 14);
        g.fillStyle = '#73e8a8';
        g.fillRect(px - 2, 56, 22, 5);
        g.fillStyle = '#3da36e';
        for (let y = 72; y < 220; y += 8) {
          g.fillRect(px + 11 + Math.round(Math.sin(y * 0.1) * 9), y, 3, 8);
        }
      }

      // Hanging pixel chandelier between bays
      if (Math.abs(i) % 2 === 0) {
        const swayPx = Math.round(Math.sin(state.time * 1.1 + i) * 2);
        g.globalAlpha = era === 'present' ? 0.78 : 0.94;
        g.drawImage(assets.chandeliers[era], px + Math.round(pSpacing * 0.5) - 24 + swayPx, 0);
      }
    }
    g.globalAlpha = 1;
  }

  private drawPlatform(
    g: CanvasRenderingContext2D,
    state: WorldState,
    p: PlatformDef,
    era: Era,
    assets: EraArtAssets
  ): void {
    const pal = ERA_PALETTES[era];
    const x = Math.round(p.x * S);
    const y = Math.round(p.y * S);
    const w = Math.round(p.w * S);
    const h = Math.round(p.h * S);
    const flash = state.objectFlashes[p.id] ?? 0;

    if (p.kind === 'stone') {
      g.fillStyle = assets.stonePattern ?? pal.floorBody;
      g.fillRect(x, y, w, h);

      if (era === 'past') {
        g.fillStyle = '#fff5de';
        g.fillRect(x, y, w, 4);
        g.fillStyle = '#d9a441';
        g.fillRect(x, y + 4, w, 2);
        g.fillStyle = '#9c7130';
        g.fillRect(x, y + 6, w, 1);
      } else if (era === 'future') {
        g.fillStyle = '#2d6e4c';
        g.fillRect(x - 1, y, w + 2, 7);
        g.fillStyle = '#5ed18f';
        g.fillRect(x - 1, y - 1, w + 2, 4);
        // Pixel turf drip overhangs
        for (let mx = x + 4; mx < x + w - 4; mx += 11) {
          const drop = 2 + ((mx * 7) % 5);
          g.fillRect(mx, y + 3, 5, drop);
        }
        // Dangling vines along tall ledges
        if (h >= 60) {
          g.fillStyle = '#3da36e';
          for (let vx = x + 10; vx < x + w - 8; vx += 38) {
            const len = 18 + (vx % 14);
            const sway = Math.round(Math.sin(state.time * 2 + vx * 0.1) * 2);
            for (let vy = 0; vy < len; vy += 4) {
              g.fillRect(vx + Math.round((vy / len) * sway), y + 6 + vy, 2, 4);
            }
          }
        }
      } else {
        g.fillStyle = '#607085';
        g.fillRect(x, y, w, 4);
        g.fillStyle = '#3a4657';
        g.fillRect(x, y + 4, w, 2);
        // Edge chips
        g.fillStyle = '#151b23';
        for (let cx = x + 14; cx < x + w - 10; cx += 31) {
          g.fillRect(cx, y, 5, 2);
        }
      }

      // Crisp 1px silhouette outline
      g.strokeStyle = pal.floorEdge;
      g.lineWidth = 1;
      g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      return;
    }

    if (p.kind === 'bridge') {
      if (era === 'past') {
        g.fillStyle = assets.stonePattern ?? '#e5d4b1';
        g.fillRect(x, y, w, h);
        g.fillStyle = '#fff5de';
        g.fillRect(x, y, w, 3);
        g.fillStyle = '#d9a441';
        g.fillRect(x, y + 3, w, 2);
        // Golden parapet posts behind bridge
        g.fillStyle = '#e5b34c';
        for (let bx = x + 8; bx < x + w - 6; bx += 14) {
          g.fillRect(bx, y - 7, 2, 7);
        }
        g.fillRect(x + 3, y - 8, w - 6, 2);
        // Dark crisp border
        g.strokeStyle = '#6e5224';
        g.lineWidth = 1;
        g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      } else {
        // Dashed pixel blueprint hint signaling Past restore
        g.fillStyle =
          era === 'future' ? 'rgba(130, 220, 175, 0.35)' : 'rgba(246, 209, 121, 0.65)';
        for (let dx = x; dx < x + w; dx += 8) {
          g.fillRect(dx, y, Math.min(4, x + w - dx), 1);
          g.fillRect(dx, y + h - 1, Math.min(4, x + w - dx), 1);
        }
        // Broken masonry stubs on left/right ends
        g.fillStyle = pal.floorBody;
        g.fillRect(x, y, 10, h);
        g.fillRect(x + 10, y + 2, 4, h - 5);
        g.fillRect(x + w - 10, y, 10, h);
        g.fillRect(x + w - 14, y + 2, 4, h - 5);
        if (era === 'future') {
          g.fillStyle = '#5ed18f';
          g.fillRect(x + 4, y - 1, 7, 4);
          g.fillRect(x + w - 11, y - 1, 7, 4);
        }
      }
      if (flash > 0) {
        g.fillStyle = `rgba(255, 240, 175, ${flash * 0.55})`;
        g.fillRect(x - 2, y - 2, w + 4, h + 4);
      }
      return;
    }

    if (p.kind === 'grate') {
      if (era === 'past') {
        g.fillStyle = '#9c7130';
        g.fillRect(x, y, w, h);
        g.fillStyle = '#f6cf78';
        g.fillRect(x, y, w, 3);
        g.fillStyle = '#4a3310';
        for (let gx = x + 6; gx < x + w - 4; gx += 9) {
          g.fillRect(gx, y + 3, 2, h - 4);
        }
        g.strokeStyle = '#523812';
        g.lineWidth = 1;
        g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      } else {
        g.fillStyle = 'rgba(195, 130, 88, 0.65)';
        for (let dx = x; dx < x + w; dx += 6) {
          g.fillRect(dx, y + 1, 3, 1);
          g.fillRect(dx, y + h - 2, 3, 1);
        }
        g.fillStyle = '#6b4032';
        g.fillRect(x, y, 6, h);
        g.fillRect(x + w - 6, y, 6, h);
      }
      if (flash > 0) {
        g.fillStyle = `rgba(255, 224, 130, ${flash * 0.5})`;
        g.fillRect(x - 2, y - 2, w + 4, h + 4);
      }
      return;
    }

    if (p.kind === 'vine') {
      const cx = Math.round(x + w * 0.5);
      if (era === 'future') {
        g.fillStyle = 'rgba(94, 240, 175, 0.14)';
        g.fillRect(x - 2, y, w + 4, h);
        const sway = Math.round(Math.sin(state.time * 2.4 + p.x * 0.02) * 2);
        for (let vy = 0; vy < h; vy += 4) {
          const off = Math.round(sway * Math.sin((vy / h) * Math.PI));
          g.fillStyle = '#1b4733';
          g.fillRect(cx + off - 3, y + vy, 6, 4);
          g.fillStyle = '#5ed18f';
          g.fillRect(cx + off - 1, y + vy, 2, 4);
          if ((vy / 12) % 1 === 0) {
            const side = ((vy / 12) | 0) % 2 === 0 ? 1 : -1;
            g.fillStyle = side > 0 ? '#50d18d' : '#35a66e';
            g.fillRect(cx + off + side * 3, y + vy, 5, 3);
            g.fillStyle = '#8ef5c4';
            g.fillRect(cx + off + side * 4, y + vy, 2, 1);
          }
        }
      } else {
        g.fillStyle = era === 'past' ? 'rgba(217, 164, 65, 0.35)' : 'rgba(90, 210, 155, 0.55)';
        for (let vy = y; vy < y + h; vy += 7) {
          g.fillRect(cx - 1, vy, 2, 3);
        }
        g.fillStyle = era === 'past' ? '#c9a66b' : '#3b5748';
        g.fillRect(cx - 3, y, 6, 5);
      }
      if (flash > 0) {
        g.fillStyle = `rgba(124, 247, 195, ${flash * 0.45})`;
        g.fillRect(x - 2, y, w + 4, h);
      }
      return;
    }

    if (p.kind === 'breakable' && !state.brokenPlatformIds.has(p.id)) {
      g.fillStyle = assets.stonePattern ?? '#524942';
      g.fillRect(x, y, w, h);
      g.fillStyle = '#f2c17e';
      g.fillRect(x + Math.round(w * 0.28), y, 2, Math.round(h * 0.6));
      g.fillRect(x + Math.round(w * 0.32), y + Math.round(h * 0.55), 2, Math.round(h * 0.45));
      g.fillRect(x + Math.round(w * 0.68), y, 2, Math.round(h * 0.55));
      g.fillRect(x + Math.round(w * 0.64), y + Math.round(h * 0.5), 2, Math.round(h * 0.5));
    }
  }

  private drawMushroom(
    g: CanvasRenderingContext2D,
    state: WorldState,
    m: WorldState['mushrooms'][number],
    era: Era,
    props: PixelPropSprites
  ): void {
    const mx = Math.round(m.x * S);
    const my = Math.round(m.y * S);
    const flash = state.objectFlashes[m.id] ?? 0;

    if (era === 'future') {
      const sprite = m.squash > 0.22 ? props.mushroomSquashed : props.mushroomFuture;
      g.drawImage(sprite, mx - Math.round(sprite.width * 0.5), my - sprite.height);
      if (flash > 0) {
        g.strokeStyle = `rgba(170, 255, 214, ${flash})`;
        g.lineWidth = 2;
        g.strokeRect(mx - 20, my - 34, 40, 34);
      }
    } else {
      // Dormant pixel bud + dotted Future mushroom silhouette
      g.fillStyle = era === 'past' ? '#bfa372' : '#4a5d54';
      g.fillRect(mx - 8, my - 5, 16, 5);
      g.fillRect(mx - 5, my - 8, 10, 3);
      g.fillStyle = era === 'past' ? '#e2b14d' : 'rgba(94, 240, 175, 0.58)';
      for (let dx = -14; dx <= 14; dx += 4) {
        g.fillRect(mx + dx, my - 18 + Math.round(Math.abs(dx) * 0.25), 2, 1);
      }
    }
  }

  private drawSpore(
    g: CanvasRenderingContext2D,
    s: WorldState['spores'][number],
    era: Era
  ): void {
    const sx = Math.round(s.x * S);
    const sy = Math.round(s.y * S);
    const r = Math.round(s.r * S);

    if (era !== 'future') {
      g.fillStyle = era === 'past' ? '#c9b28a' : '#3a4a42';
      g.fillRect(sx - 4, sy + 7, 8, 4);
      return;
    }

    const isBurst = s.phase === 'burst';
    const isSwell = s.phase === 'swelling';

    if (isBurst) {
      const cr = Math.round(r * 1.48);
      g.fillStyle = 'rgba(135, 224, 45, 0.55)';
      for (let dy = -cr; dy <= cr; dy += 2) {
        for (let dx = -cr; dx <= cr; dx += 2) {
          if (dx * dx + dy * dy <= cr * cr) {
            g.fillRect(sx + dx, sy + dy, 2, 2);
          }
        }
      }
      g.fillStyle = '#e4ff9e';
      g.fillRect(sx - r + 2, sy - r + 2, (r - 2) * 2, (r - 2) * 2);
    } else {
      const br = Math.round(r * (isSwell ? 0.78 + s.pulse * 0.14 : 0.72));
      g.fillStyle = '#315408';
      g.fillRect(sx - br - 1, sy - br + 1, (br + 1) * 2, (br - 1) * 2);
      g.fillRect(sx - br + 1, sy - br - 1, (br - 1) * 2, (br + 1) * 2);
      g.fillStyle = isSwell ? '#a3e635' : '#65a30d';
      g.fillRect(sx - br, sy - br, br * 2, br * 2);
      g.fillStyle = '#d9f99d';
      g.fillRect(sx - br + 2, sy - br + 2, 3, 2);
      if (isSwell) {
        g.strokeStyle = '#d9f99d';
        g.lineWidth = 1;
        g.strokeRect(sx - Math.round(r * 1.3), sy - Math.round(r * 1.3), Math.round(r * 2.6), Math.round(r * 2.6));
      }
    }
  }

  private drawTurret(
    g: CanvasRenderingContext2D,
    state: WorldState,
    t: WorldState['turrets'][number],
    era: Era,
    props: PixelPropSprites
  ): void {
    const tx = Math.round(t.x * S);
    const ty = Math.round(t.y * S);
    const sprite = props.turretByEra[era];

    g.save();
    g.translate(tx, ty);
    if (t.dir === -1) g.scale(-1, 1);
    g.drawImage(sprite, -12, -14);

    if (era === 'past') {
      const beamLen = Math.round(t.beamLength * S);
      if (t.phase === 'windup') {
        const flash = Math.sin(state.time * 28) > 0;
        g.fillStyle = flash ? '#ff784b' : '#ffc278';
        g.fillRect(12, -2, 4, 4);
        for (let bx = 16; bx < beamLen; bx += 8) {
          g.fillRect(bx, -1, 4, 2);
        }
      } else if (t.phase === 'firing') {
        const bw = beamLen - 12;
        g.fillStyle = 'rgba(255, 90, 45, 0.45)';
        g.fillRect(12, -7, bw, 14);
        g.fillStyle = '#ff6b35';
        g.fillRect(12, -3, bw, 6);
        g.fillStyle = '#fff8d6';
        g.fillRect(12, -1, bw, 2);
      } else {
        g.fillStyle = '#ff8a5b';
        g.fillRect(4, -3, 3, 3);
      }
    }
    g.restore();
  }

  private drawBoulder(
    g: CanvasRenderingContext2D,
    b: WorldState['boulders'][number],
    era: Era,
    props: PixelPropSprites
  ): void {
    const bx = Math.round(b.x * S);
    const by = Math.round(b.y * S);
    const sprite = props.boulderByEra[era];
    g.drawImage(sprite, bx - 12, by - 12);
    if (era === 'past' && b.flash > 0) {
      g.fillStyle = 'rgba(255, 255, 255, 0.65)';
      g.fillRect(bx - 10, by - 10, 20, 20);
    }
  }

  private drawPlate(g: CanvasRenderingContext2D, plate: WorldState['plates'][number]): void {
    const sink = Math.round(plate.pressAmount * 3);
    const x = Math.round(plate.x * S);
    const y = Math.round(plate.y * S) + sink;
    const w = Math.round(plate.w * S);
    const h = Math.max(2, Math.round(plate.h * S) - Math.floor(sink * 0.5));
    g.fillStyle = plate.depressed ? '#6ee7b7' : '#d9a441';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#11161e';
    g.fillRect(x, y + h, w, 1);
  }

  private drawGate(g: CanvasRenderingContext2D, gate: WorldState['gates'][number], era: Era): void {
    const yOff = Math.round(-gate.openAmount * gate.h * S);
    const x = Math.round(gate.x * S);
    const y = Math.round(gate.y * S) + yOff;
    const w = Math.round(gate.w * S);
    const h = Math.round(gate.h * S);
    g.fillStyle = era === 'past' ? '#d9a441' : '#5c6b7c';
    g.fillRect(x, y, w, h);
    g.fillStyle = era === 'past' ? '#fff0bd' : '#8fa2b5';
    g.fillRect(x + 3, y + 3, 2, h - 6);
    g.fillRect(x + w - 5, y + 3, 2, h - 6);
    g.strokeStyle = '#11161e';
    g.lineWidth = 1;
    g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }

  private drawNpc(
    g: CanvasRenderingContext2D,
    state: WorldState,
    npc: WorldState['chamber']['npcs'][number],
    era: Era,
    npcAtlas: NpcSpriteAtlas,
    discoveredLore: Record<string, true>
  ): void {
    const cx = Math.round(npc.x * S);
    const bottomY = Math.round(npc.y * S);
    const frameIdx = Math.floor(state.time * 2.2) % 2;
    const sprite = npcAtlas[npc.id][era].frames[frameIdx];

    // Subtle contact shadow + era aura glow under feet
    g.fillStyle = 'rgba(0, 0, 0, 0.36)';
    g.fillRect(cx - 8, bottomY - 1, 16, 2);
    if (era !== 'present') {
      g.fillStyle = era === 'past' ? 'rgba(246, 209, 121, 0.22)' : 'rgba(124, 247, 195, 0.22)';
      g.fillRect(cx - 10, bottomY - 3, 20, 3);
    }

    g.save();
    g.translate(cx, bottomY);
    if (npc.facing === -1) g.scale(-1, 1);
    g.drawImage(sprite, -12, -31);
    g.restore();

    // Unread memory marker pip above NPC head when player is not yet within prompt range
    const nearby = getNearbyNpc(state);
    const isPrompted = nearby?.placement.id === npc.id;
    const { resolvedEra } = resolveNpcEraRecord(npc.id, era);
    const hasUnique = Boolean(NPC_LORE[npc.id].eras[era]);
    if (!isPrompted && hasUnique && !discoveredLore[loreKey(npc.id, resolvedEra)]) {
      const bob = Math.round(Math.sin(state.time * 4.2 + npc.x * 0.05) * 2);
      const pipY = bottomY - 38 + bob;
      const fill =
        resolvedEra === 'past'
          ? '#f6d179'
          : resolvedEra === 'future'
            ? '#7cf7c3'
            : '#e2e8f0';
      g.fillStyle = '#090d14';
      g.fillRect(cx - 4, pipY - 4, 8, 8);
      g.fillStyle = fill;
      g.fillRect(cx - 3, pipY - 3, 6, 6);
      g.fillStyle = '#090d14';
      g.fillRect(cx - 1, pipY - 2, 2, 3);
      g.fillRect(cx - 1, pipY + 2, 2, 1);
    }
  }

  private drawNpcTalkPrompt(
    ctx: CanvasRenderingContext2D,
    state: WorldState,
    discoveredLore: Record<string, true>
  ): void {
    const nearby = getNearbyNpc(state);
    if (!nearby) return;

    const npcEra = getEraAtPoint(state.bubbles, nearby.placement.x, nearby.placement.y - 28);
    const { resolvedEra, record } = resolveNpcEraRecord(nearby.placement.id, npcEra);
    const isNew = !discoveredLore[loreKey(nearby.placement.id, resolvedEra)];

    const label = `[E] ${record.displayName}`;
    const sub =
      resolvedEra === 'past'
        ? isNew
          ? 'Past Memory · New'
          : 'Past Memory'
        : resolvedEra === 'future'
          ? isNew
            ? 'Future Memory · New'
            : 'Future Memory'
          : isNew
            ? 'Present · Speak'
            : 'Present';

    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '700 11px "Silkscreen", monospace';
    const lw = ctx.measureText(label).width;
    ctx.font = '500 12px "Pixelify Sans", monospace';
    const sw = ctx.measureText(sub).width;
    const bw = Math.ceil(Math.max(lw, sw) + 26);
    const bh = 40;
    const minBx = state.cameraX + 16;
    const maxBx = state.cameraX + WORLD_CONSTANTS.VIEW_W - bw - 16;
    const bx = Math.round(Math.max(minBx, Math.min(maxBx, nearby.placement.x - bw * 0.5)));
    const bob = Math.round(Math.sin(state.time * 4.5) * 2.5);
    const by = Math.round(nearby.placement.y - 122 + bob);
    const cx = Math.round(bx + bw * 0.5);

    const border =
      resolvedEra === 'past'
        ? '#f6d179'
        : resolvedEra === 'future'
          ? '#6ee7b7'
          : '#cbd5e1';

    ctx.fillStyle = 'rgba(11, 16, 24, 0.94)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);

    ctx.fillStyle = border;
    ctx.font = '700 11px "Silkscreen", monospace';
    ctx.fillText(label, cx, by + 16);

    ctx.fillStyle = isNew ? '#fff2c2' : '#94a3b8';
    ctx.font = '500 12px "Pixelify Sans", monospace';
    ctx.fillText(sub, cx, by + 32);
    ctx.restore();
  }

  private drawWorldSigns(ctx: CanvasRenderingContext2D, state: WorldState): void {
    ctx.save();
    ctx.textAlign = 'center';
    for (const sign of state.chamber.signs) {
      const sx = Math.round(sign.x);
      const topY = Math.round(sign.y - 165);

      ctx.font = '700 11px "Silkscreen", monospace';
      const tw = ctx.measureText(sign.title).width;
      ctx.font = '500 13px "Pixelify Sans", monospace';
      const hw = ctx.measureText(sign.hint).width;
      const bw = Math.ceil(Math.max(tw, hw) + 28);
      const bh = 44;
      const minBx = state.cameraX + 16;
      const maxBx = state.cameraX + WORLD_CONSTANTS.VIEW_W - bw - 16;
      const bx = Math.round(Math.max(minBx, Math.min(maxBx, sx - bw * 0.5)));
      const textCx = Math.round(bx + bw * 0.5);

      ctx.fillStyle = 'rgba(11, 16, 24, 0.90)';
      ctx.fillRect(bx, topY, bw, bh);
      ctx.strokeStyle = '#d9a441';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, topY, bw, bh);

      // Corner brass pixel rivets
      ctx.fillStyle = '#fff2c2';
      ctx.fillRect(bx + 4, topY + 4, 2, 2);
      ctx.fillRect(bx + bw - 6, topY + 4, 2, 2);
      ctx.fillRect(bx + 4, topY + bh - 6, 2, 2);
      ctx.fillRect(bx + bw - 6, topY + bh - 6, 2, 2);

      ctx.fillStyle = '#f6d88a';
      ctx.font = '700 11px "Silkscreen", monospace';
      ctx.fillText(sign.title, textCx, topY + 18);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '500 13px "Pixelify Sans", monospace';
      ctx.fillText(sign.hint, textCx, topY + 35);
    }
    ctx.restore();
  }

  private drawExitPortal(g: CanvasRenderingContext2D, state: WorldState): void {
    const ex = state.chamber.exit;
    const x = Math.round(ex.x * S);
    const y = Math.round(ex.y * S);
    const w = Math.round(ex.w * S);
    const h = Math.round(ex.h * S);
    const cx = Math.round(x + w * 0.5);
    const cy = Math.round(y + h * 0.5);
    const pulse = Math.sin(state.time * 3.8);

    // Outer pixel gold halo blocks
    g.fillStyle = pulse > 0 ? 'rgba(246, 209, 121, 0.28)' : 'rgba(246, 209, 121, 0.16)';
    g.fillRect(x - 6, y - 4, w + 12, h + 8);
    g.fillRect(x - 3, y - 9, w + 6, h + 13);

    // Stepped arched doorway filled with glowing cream-gold portal energy
    g.fillStyle = '#8c621b';
    g.fillRect(x, y + 8, w, h - 8);
    g.fillRect(x + 3, y + 4, w - 6, 4);
    g.fillRect(x + 7, y + 1, w - 14, 3);

    g.fillStyle = '#d9a441';
    g.fillRect(x + 2, y + 9, w - 4, h - 9);
    g.fillRect(x + 5, y + 5, w - 10, 4);

    g.fillStyle = pulse > 0 ? '#fff9d6' : '#ffefba';
    g.fillRect(x + 5, y + 11, w - 10, h - 11);
    g.fillRect(x + 7, y + 7, w - 14, 4);

    // Shimmering vertical portal streaks
    g.fillStyle = '#ffffff';
    const shimmerY = y + 10 + Math.round(((state.time * 18) % (h - 14)));
    g.fillRect(cx - 2, shimmerY, 4, 2);

    // Floating rotating pixel astrolabe emblem above arch
    const oy = y - 10 + Math.round(Math.sin(state.time * 2.5) * 1.5);
    g.fillStyle = '#f6d179';
    g.fillRect(cx - 5, oy - 1, 11, 2);
    g.fillRect(cx - 1, oy - 5, 2, 11);
    g.fillStyle = '#fff5cf';
    g.fillRect(cx - 2, oy - 2, 4, 4);
    void cy;
  }

  private drawParadoxRelic(
    g: CanvasRenderingContext2D,
    state: WorldState,
    props: PixelPropSprites
  ): void {
    if (state.relicCollected) return;
    const r = state.chamber.relic;
    const bob = Math.round(Math.sin(state.time * 3.6) * 3);
    const cx = Math.round(r.x * S);
    const cy = Math.round(r.y * S) + bob;

    // Stepped pixel glow ring behind relic
    const pulse = Math.sin(state.time * 5) > 0;
    g.fillStyle = pulse ? 'rgba(255, 232, 145, 0.34)' : 'rgba(255, 232, 145, 0.2)';
    g.fillRect(cx - 11, cy - 11, 22, 22);
    g.fillRect(cx - 14, cy - 7, 28, 14);
    g.fillRect(cx - 7, cy - 14, 14, 28);

    const frame = Math.floor(state.time * 3.5) % 2;
    const img = props.relicFrames[frame];
    g.drawImage(img, cx - 6, cy - 8);
  }

  private drawAimPreview(g: CanvasRenderingContext2D, state: WorldState): void {
    const pl = state.player;
    const px = pl.x + pl.w * 0.5;
    const py = pl.y + pl.h * 0.44;
    let tx = state.usingMouseAim ? state.aimWorldX : px + pl.facing * 235;
    let ty = state.usingMouseAim ? state.aimWorldY : py + 12;

    const dx = tx - px;
    const dy = ty - py;
    const dist = Math.hypot(dx, dy);
    if (dist > WORLD_CONSTANTS.BUBBLE_MAX_RANGE) {
      tx = px + (dx / dist) * WORLD_CONSTANTS.BUBBLE_MAX_RANGE;
      ty = py + (dy / dist) * WORLD_CONSTANTS.BUBBLE_MAX_RANGE;
    }

    const accent = state.activeLens === 'past' ? '#f6d179' : '#6ee7b7';
    g.fillStyle = accent;
    g.globalAlpha = 0.55;
    const steps = 10;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = Math.round((px + (tx - px) * t) * S);
      const sy = Math.round((py + (ty - py) * t) * S);
      g.fillRect(sx, sy, 2, 2);
    }

    // Crisp pixel crosshair reticle at target
    const rx = Math.round(tx * S);
    const ry = Math.round(ty * S);
    g.globalAlpha = 0.85;
    g.fillRect(rx - 5, ry, 3, 1);
    g.fillRect(rx + 3, ry, 3, 1);
    g.fillRect(rx, ry - 5, 1, 3);
    g.fillRect(rx, ry + 3, 1, 3);
    g.globalAlpha = 1;
  }

  private drawPlayer(
    g: CanvasRenderingContext2D,
    state: WorldState,
    sheet: ArchivistSpriteSheet
  ): void {
    const pl = state.player;
    const cx = Math.round((pl.x + pl.w * 0.5) * S);
    const bottomY = Math.round((pl.y + pl.h) * S);

    // Subtle chunky pixel trailing scarf tail for kinetic energy
    const scarfCol = state.activeLens === 'past' ? '#d99e36' : '#30ad7e';
    const scarfHi = state.activeLens === 'past' ? '#f6d179' : '#7cf7c3';
    for (let i = 1; i < pl.scarfTrail.length; i++) {
      const pt = pl.scarfTrail[i];
      const sz = Math.max(1, 3 - Math.floor(i * 0.4));
      g.fillStyle = i % 2 === 0 ? scarfHi : scarfCol;
      g.fillRect(Math.round(pt.x * S) - 1, Math.round(pt.y * S) - 1, sz, sz);
    }

    // Grounded contact shadow strip
    if (pl.onGround) {
      g.fillStyle = 'rgba(0, 0, 0, 0.4)';
      g.fillRect(cx - 8, bottomY - 1, 16, 2);
    }

    // Select animation row & frame from sprite sheet!
    let animName: ArchivistAnimName = 'idle';
    if (this.throwAnimTimer > 0) {
      animName = 'throw';
    } else if (pl.onVine) {
      animName = 'climb';
    } else if (!pl.onGround && pl.vy < -15) {
      animName = 'jump';
    } else if (!pl.onGround && pl.vy >= -15) {
      animName = 'fall';
    } else if (Math.abs(pl.vx) > 25) {
      animName = 'run';
    }

    const spec = ARCHIVIST_ANIM_MAP[animName];
    let frameIdx = 0;
    if (animName === 'throw') {
      frameIdx = this.throwAnimTimer > 0.14 ? 0 : 1;
    } else if (animName === 'run') {
      frameIdx = Math.floor(pl.walkDist * 0.085) % spec.frames;
    } else if (animName === 'jump') {
      frameIdx = pl.vy < -280 ? 0 : 1;
    } else if (animName === 'climb') {
      frameIdx = Math.floor(Math.abs(pl.y) * 0.08) % spec.frames;
    } else {
      frameIdx = Math.floor(state.time * spec.fps) % spec.frames;
    }

    // Draw sprite sheet cell (24x32 px) cleanly anchored to feet with subtle squash/stretch
    const sx = frameIdx * sheet.cellW;
    const sy = spec.row * sheet.cellH;
    const drawW = Math.round(sheet.cellW * pl.scaleX);
    const drawH = Math.round(sheet.cellH * pl.scaleY);

    g.save();
    g.translate(cx, bottomY);
    if (pl.facing === -1) g.scale(-1, 1);
    g.drawImage(
      sheet.canvas,
      sx,
      sy,
      sheet.cellW,
      sheet.cellH,
      -Math.round(drawW * 0.5),
      -drawH + 2,
      drawW,
      drawH
    );

    // Hit flash silhouette pulse
    if (pl.hitFlash > 0) {
      g.fillStyle = 'rgba(255, 255, 255, 0.5)';
      g.fillRect(-7, -26, 14, 24);
    }
    g.restore();
  }

  private drawBubblePixelBezel(
    g: CanvasRenderingContext2D,
    state: WorldState,
    b: TimeBubble
  ): void {
    const sx = Math.round((b.x - state.cameraX) * S);
    const sy = Math.round((b.y - state.cameraY) * S);
    const r = Math.round(b.radius * S);
    const pal = ERA_PALETTES[b.era];

    // Dark crisp outline ring + glowing colored brass/jade bezel
    g.strokeStyle = 'rgba(10, 14, 20, 0.85)';
    g.lineWidth = 4;
    this.traceRipplingPixelBubble(g, sx, sy, r, state.time + b.id * 1.3);
    g.stroke();

    g.strokeStyle = pal.rimColor;
    g.lineWidth = 2;
    this.traceRipplingPixelBubble(g, sx, sy, r, state.time + b.id * 1.3);
    g.stroke();

    // Inner bright highlight shimmer arc
    g.strokeStyle = pal.rimHighlight;
    g.lineWidth = 1;
    this.traceRipplingPixelBubble(g, sx, sy, Math.max(2, r - 2), state.time + b.id * 1.3);
    g.stroke();

    // Pixel countdown dots around outer ring during hover
    if (b.phase === 'hover') {
      const frac = Math.max(0, b.hoverTimer / b.maxHover);
      const totalDots = 24;
      const litDots = Math.ceil(frac * totalDots);
      g.fillStyle = pal.accentBright;
      for (let i = 0; i < litDots; i++) {
        const a = -Math.PI * 0.5 + (i / totalDots) * Math.PI * 2;
        const dx = Math.round(sx + Math.cos(a) * (r + 5));
        const dy = Math.round(sy + Math.sin(a) * (r + 5));
        g.fillRect(dx, dy, 2, 2);
      }
    }

    // 4 rotating pixel diamond astrolabe clasps
    for (let i = 0; i < 4; i++) {
      const a = b.spin + (i * Math.PI) / 2;
      const dx = Math.round(sx + Math.cos(a) * r);
      const dy = Math.round(sy + Math.sin(a) * r);
      g.fillStyle = '#090d14';
      g.fillRect(dx - 3, dy - 3, 6, 6);
      g.fillStyle = pal.rimHighlight;
      g.fillRect(dx - 2, dy - 2, 4, 4);
      g.fillStyle = '#ffffff';
      g.fillRect(dx - 1, dy - 1, 2, 2);
    }
  }

  private drawForegroundFrame(g: CanvasRenderingContext2D): void {
    g.fillStyle = 'rgba(6, 9, 14, 0.42)';
    for (let i = 0; i < 24; i++) {
      const h = Math.round(64 - i * 2.6);
      if (h <= 0) break;
      g.fillRect(i * 3, 0, 3, h);
      g.fillRect(PIXEL_W - (i + 1) * 3, 0, 3, h);
    }
  }

  private drawRipples(g: CanvasRenderingContext2D): void {
    for (let i = 0; i < this.ripples.length; i++) {
      const r = this.ripples[i];
      if (!r.active) continue;
      g.globalAlpha = Math.max(0, r.alpha);
      g.fillStyle = r.color;
      const cx = Math.round(r.x * S);
      const cy = Math.round(r.y * S);
      const rr = Math.round(r.r * S);
      const steps = 20;
      for (let s = 0; s < steps; s++) {
        const a = (s / steps) * Math.PI * 2;
        g.fillRect(Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr), 2, 2);
      }
    }
    g.globalAlpha = 1;
  }

  private drawParticles(g: CanvasRenderingContext2D): void {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      g.globalAlpha = Math.max(0, p.alpha);
      g.fillStyle = p.color;
      const sz = Math.max(1, Math.round(p.size * (0.5 + p.alpha * 0.5)));
      g.fillRect(Math.round(p.x * S), Math.round(p.y * S), sz, sz);
    }
    g.globalAlpha = 1;
  }
}
