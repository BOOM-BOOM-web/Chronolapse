import { CHAMBERS } from './levels';
import {
  WORLD_CONSTANTS,
  type BoulderState,
  type ChamberDef,
  type Era,
  type InputState,
  type LensEra,
  type NpcPlacement,
  type PlatformDef,
  type TimeBubble,
  type WorldState,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function pointToSegmentDistSq(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) {
    const ox = px - ax;
    const oy = py - ay;
    return ox * ox + oy * oy;
  }
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / lenSq, 0, 1);
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  const ex = px - projX;
  const ey = py - projY;
  return ex * ex + ey * ey;
}

export function isPlatformSolidInEra(
  platform: PlatformDef,
  era: Era,
  brokenIds: Set<string>
): boolean {
  if (platform.kind === 'stone') return true;
  if (platform.kind === 'bridge') return era === 'past';
  if (platform.kind === 'grate') return era === 'past';
  if (platform.kind === 'breakable') return !brokenIds.has(platform.id);
  return false; // vines are climbable, not solid floors
}

export function isPlatformClimbableInEra(platform: PlatformDef, era: Era): boolean {
  return platform.kind === 'vine' && era === 'future';
}

export function getEraAtPoint(
  bubbles: ReadonlyArray<TimeBubble>,
  x: number,
  y: number
): Era {
  let chosen: Era = 'present';
  let bestOrder = -1;
  for (let i = 0; i < bubbles.length; i++) {
    const b = bubbles[i];
    if (b.radius <= 6) continue;
    const dx = x - b.x;
    const dy = y - b.y;
    if (dx * dx + dy * dy <= b.radius * b.radius && b.spawnOrder > bestOrder) {
      chosen = b.era;
      bestOrder = b.spawnOrder;
    }
  }
  return chosen;
}

export function createWorldState(chamberIndex: number): WorldState {
  const safeIdx = clamp(Math.floor(chamberIndex), 0, CHAMBERS.length - 1);
  const chamber = CHAMBERS[safeIdx];
  const scarfTrail: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < 8; i++) {
    scarfTrail.push({
      x: chamber.spawn.x + WORLD_CONSTANTS.PLAYER_W / 2 - i * 4,
      y: chamber.spawn.y + 14,
    });
  }
  return {
    chamberIndex: safeIdx,
    chamber,
    player: {
      x: chamber.spawn.x,
      y: chamber.spawn.y,
      w: WORLD_CONSTANTS.PLAYER_W,
      h: WORLD_CONSTANTS.PLAYER_H,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: false,
      onVine: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      scaleX: 1,
      scaleY: 1,
      walkDist: 0,
      hitFlash: 0,
      currentEra: 'present',
      invulnTimer: 0.4,
      lastCheckpoint: { x: chamber.spawn.x, y: chamber.spawn.y },
      scarfTrail,
      touchedFloorSinceRelicStart: false,
      inRelicZone: false,
    },
    bubbles: [],
    nextBubbleId: 1,
    bubbleCounter: 1,
    activeLens: 'past',
    mushrooms: chamber.mushrooms.map((m) => ({
      ...m,
      squash: 0,
      bounceTimer: 0,
    })),
    boulders: chamber.boulders.map((b) => ({
      ...b,
      vx: 0,
      vy: 0,
      frozen: false,
      wasFrozen: false,
      flash: 0,
      grounded: false,
      startX: b.x,
      startY: b.y,
      smashedPlateIds: [],
    })),
    plates: chamber.plates.map((p) => ({
      ...p,
      depressed: false,
      pressAmount: 0,
    })),
    gates: chamber.gates.map((g) => ({
      ...g,
      openAmount: 0,
    })),
    turrets: chamber.turrets.map((t) => ({
      ...t,
      phase: 'rusted',
      timer: t.cycleOffset ?? 0,
      beamLength: 0,
    })),
    spores: chamber.spores.map((s) => ({
      ...s,
      phase: 'dormant',
      timer: s.cycleOffset ?? 0,
      pulse: 0,
    })),
    brokenPlatformIds: new Set<string>(),
    objectEras: {},
    objectFlashes: {},
    lastFootstepDist: 0,
    relicCollected: false,
    relicFloorless: false,
    chamberTime: 0,
    deaths: 0,
    respawnTimer: 0,
    clearTimer: 0,
    chamberCleared: false,
    hitstopTimer: 0,
    shakeTrauma: 0,
    cameraX: clamp(
      chamber.spawn.x - WORLD_CONSTANTS.VIEW_W * 0.35,
      0,
      Math.max(0, chamber.width - WORLD_CONSTANTS.VIEW_W)
    ),
    cameraY: 0,
    time: 0,
    pendingEvents: [],
    aimAngle: -0.15,
    aimWorldX: chamber.spawn.x + 210,
    aimWorldY: chamber.spawn.y - 20,
    usingMouseAim: false,
  };
}

export function resetChamberState(state: WorldState, keepDeaths = true): void {
  const fresh = createWorldState(state.chamberIndex);
  const deaths = keepDeaths ? state.deaths : 0;
  const chamberTime = keepDeaths ? state.chamberTime : 0;
  const relicCollected = keepDeaths ? state.relicCollected : false;
  const relicFloorless = keepDeaths ? state.relicFloorless : false;

  state.player = fresh.player;
  state.bubbles = [];
  state.mushrooms = fresh.mushrooms;
  state.boulders = fresh.boulders;
  state.plates = fresh.plates;
  state.gates = fresh.gates;
  state.turrets = fresh.turrets;
  state.spores = fresh.spores;
  state.brokenPlatformIds = fresh.brokenPlatformIds;
  state.deaths = deaths;
  state.chamberTime = chamberTime;
  state.relicCollected = relicCollected;
  state.relicFloorless = relicFloorless;
  state.respawnTimer = 0;
  state.hitstopTimer = 0;
  state.shakeTrauma = 0.25;
  state.chamberCleared = false;
  state.clearTimer = 0;
}

export function switchLens(state: WorldState, target?: LensEra): void {
  const allowed = state.chamber.unlockedLenses;
  if (allowed.length <= 1) return;
  const next: LensEra =
    target && allowed.includes(target)
      ? target
      : state.activeLens === 'past'
        ? 'future'
        : 'past';
  if (next !== state.activeLens) {
    state.activeLens = next;
    state.pendingEvents.push({
      type: 'lens',
      x: state.player.x + state.player.w * 0.5,
      y: state.player.y + state.player.h * 0.5,
      era: next,
    });
  }
}

export function throwBubble(
  state: WorldState,
  targetX?: number,
  targetY?: number
): TimeBubble {
  const px = state.player.x + state.player.w * 0.5;
  const py = state.player.y + state.player.h * 0.44;

  let tx = targetX;
  let ty = targetY;
  if (tx === undefined || ty === undefined) {
    if (state.usingMouseAim) {
      tx = state.aimWorldX;
      ty = state.aimWorldY;
    } else {
      tx = px + state.player.facing * 235;
      ty = py + 12;
    }
  }

  let dx = tx - px;
  let dy = ty - py;
  const dist = Math.hypot(dx, dy);
  if (dist < 10) {
    dx = state.player.facing * 210;
    dy = 0;
  } else if (dist > WORLD_CONSTANTS.BUBBLE_MAX_RANGE) {
    const s = WORLD_CONSTANTS.BUBBLE_MAX_RANGE / dist;
    dx *= s;
    dy *= s;
  }
  const finalTX = clamp(px + dx, 48, state.chamber.width - 48);
  const finalTY = clamp(py + dy, 60, state.chamber.height - 40);

  // Enforce maxBubbles limit by recalling/evicting oldest non-returning bubble
  const activeCount = state.bubbles.filter((b) => b.phase !== 'returning').length;
  if (activeCount >= state.chamber.maxBubbles) {
    let oldestIdx = -1;
    let oldestOrder = Infinity;
    for (let i = 0; i < state.bubbles.length; i++) {
      const b = state.bubbles[i];
      if (b.phase !== 'returning' && b.spawnOrder < oldestOrder) {
        oldestOrder = b.spawnOrder;
        oldestIdx = i;
      }
    }
    if (oldestIdx >= 0) {
      state.bubbles[oldestIdx].phase = 'returning';
    }
  }

  const normDist = Math.max(1, Math.hypot(finalTX - px, finalTY - py));
  const bubble: TimeBubble = {
    id: state.nextBubbleId++,
    era: state.activeLens,
    x: px,
    y: py,
    targetX: finalTX,
    targetY: finalTY,
    vx: ((finalTX - px) / normDist) * WORLD_CONSTANTS.BUBBLE_THROW_SPEED,
    vy: ((finalTY - py) / normDist) * WORLD_CONSTANTS.BUBBLE_THROW_SPEED,
    radius: 26,
    targetRadius: WORLD_CONSTANTS.BUBBLE_RADIUS,
    phase: 'outbound',
    hoverTimer: WORLD_CONSTANTS.BUBBLE_HOVER_TIME,
    maxHover: WORLD_CONSTANTS.BUBBLE_HOVER_TIME,
    spawnOrder: state.bubbleCounter++,
    spin: 0,
  };
  state.bubbles.push(bubble);
  state.pendingEvents.push({
    type: 'throw',
    x: px,
    y: py,
    era: state.activeLens,
  });
  return bubble;
}

export function recallBubbles(state: WorldState, oldestOnly = true): number {
  const candidates = state.bubbles.filter((b) => b.phase !== 'returning');
  if (candidates.length === 0) return 0;

  let count = 0;
  if (oldestOnly && candidates.length > 0) {
    candidates.sort((a, b) => a.spawnOrder - b.spawnOrder);
    candidates[0].phase = 'returning';
    count = 1;
    state.pendingEvents.push({
      type: 'recall',
      x: candidates[0].x,
      y: candidates[0].y,
      era: candidates[0].era,
    });
  } else {
    for (const b of candidates) {
      b.phase = 'returning';
      count++;
      state.pendingEvents.push({ type: 'recall', x: b.x, y: b.y, era: b.era });
    }
  }
  return count;
}

function triggerPlayerDeath(state: WorldState): void {
  if (state.respawnTimer > 0 || state.chamberCleared) return;
  state.respawnTimer = WORLD_CONSTANTS.RESPAWN_DELAY;
  state.deaths += 1;
  state.hitstopTimer = 0.055;
  state.shakeTrauma = 0.72;
  state.player.hitFlash = 0.16;
  state.pendingEvents.push({
    type: 'death',
    x: state.player.x + state.player.w * 0.5,
    y: state.player.y + state.player.h * 0.5,
    intensity: 1,
  });
}

function collectSolidRectsForEntity(
  state: WorldState,
  era: Era
): Array<{ x: number; y: number; w: number; h: number; id: string }> {
  const rects: Array<{ x: number; y: number; w: number; h: number; id: string }> = [];
  for (const p of state.chamber.platforms) {
    if (isPlatformSolidInEra(p, era, state.brokenPlatformIds)) {
      rects.push({ x: p.x, y: p.y, w: p.w, h: p.h, id: p.id });
    }
  }
  for (const g of state.gates) {
    if (g.openAmount < 0.75) {
      rects.push({
        x: g.x,
        y: g.y - g.openAmount * g.h,
        w: g.w,
        h: g.h,
        id: g.id,
      });
    }
  }
  // Frozen boulders act as solid stepping blocks too!
  for (const b of state.boulders) {
    if (b.frozen) {
      rects.push({
        x: b.x - b.r * 0.85,
        y: b.y - b.r * 0.85,
        w: b.r * 1.7,
        h: b.r * 1.7,
        id: b.id,
      });
    }
  }
  return rects;
}

function stepBubbles(state: WorldState, dt: number): void {
  const px = state.player.x + state.player.w * 0.5;
  const py = state.player.y + state.player.h * 0.44;

  for (let i = state.bubbles.length - 1; i >= 0; i--) {
    const b = state.bubbles[i];
    b.spin += dt * (b.phase === 'hover' ? 0.55 : 2.1);

    if (b.phase === 'outbound') {
      const dx = b.targetX - b.x;
      const dy = b.targetY - b.y;
      const dist = Math.hypot(dx, dy);
      const step = WORLD_CONSTANTS.BUBBLE_THROW_SPEED * dt;
      if (dist <= step) {
        b.x = b.targetX;
        b.y = b.targetY;
        b.vx = 0;
        b.vy = 0;
        b.phase = 'hover';
      } else {
        b.x += (dx / dist) * step;
        b.y += (dy / dist) * step;
      }
      b.radius += (b.targetRadius - b.radius) * Math.min(1, dt * 13);
    } else if (b.phase === 'hover') {
      b.radius += (b.targetRadius - b.radius) * Math.min(1, dt * 10);
      b.hoverTimer -= dt;
      if (b.hoverTimer <= 0) {
        b.phase = 'returning';
        state.pendingEvents.push({ type: 'recall', x: b.x, y: b.y, era: b.era });
      }
    } else {
      // Returning boomerang
      const dx = px - b.x;
      const dy = py - b.y;
      const dist = Math.hypot(dx, dy);
      const step = WORLD_CONSTANTS.BUBBLE_RETURN_SPEED * dt;
      b.radius += (18 - b.radius) * Math.min(1, dt * 8.5);
      if (dist <= step + 18) {
        state.bubbles.splice(i, 1);
      } else {
        b.x += (dx / dist) * step;
        b.y += (dy / dist) * step;
      }
    }
  }
}

function stepBouldersAndPlates(state: WorldState, dt: number): void {
  for (const b of state.boulders) {
    const era = getEraAtPoint(state.bubbles, b.x, b.y);
    b.wasFrozen = b.frozen;
    b.frozen = era === 'past';
    if (b.flash > 0) b.flash = Math.max(0, b.flash - dt);

    if (b.frozen && !b.wasFrozen) {
      b.flash = 0.18;
      b.vy = 0;
      b.vx = 0;
      state.pendingEvents.push({ type: 'freeze', x: b.x, y: b.y, era: 'past' });
    } else if (!b.frozen && b.wasFrozen) {
      state.pendingEvents.push({ type: 'unfreeze', x: b.x, y: b.y, era: 'present' });
    }

    if (!b.frozen) {
      const prevVy = b.vy;
      b.vy = Math.min(
        WORLD_CONSTANTS.BOULDER_MAX_FALL,
        b.vy + WORLD_CONSTANTS.BOULDER_GRAVITY * dt
      );
      b.y += b.vy * dt;
      b.grounded = false;

      // Check vertical collision against platforms in the boulder's current era
      for (const p of state.chamber.platforms) {
        if (!isPlatformSolidInEra(p, era, state.brokenPlatformIds)) continue;
        if (b.x + b.r * 0.72 > p.x && b.x - b.r * 0.72 < p.x + p.w) {
          if (b.vy >= 0 && b.y + b.r >= p.y && b.y + b.r - b.vy * dt <= p.y + 18) {
            if (p.kind === 'breakable' && prevVy > 220) {
              state.brokenPlatformIds.add(p.id);
              state.shakeTrauma = Math.max(state.shakeTrauma, 0.55);
              state.hitstopTimer = 0.04;
              state.pendingEvents.push({ type: 'smash', x: b.x, y: p.y, intensity: 1 });
              continue;
            }
            b.y = p.y - b.r;
            if (prevVy > 260) {
              state.shakeTrauma = Math.max(state.shakeTrauma, 0.42);
              state.pendingEvents.push({ type: 'smash', x: b.x, y: p.y, intensity: 0.7 });
            }
            b.vy = 0;
            b.grounded = true;
          }
        }
      }

      if (b.y > state.chamber.killY + 80) {
        b.x = b.startX;
        b.y = b.startY;
        b.vy = 0;
      }
    }
  }

  // Update pressure plates
  for (const plate of state.plates) {
    const wasDepressed = plate.depressed;
    let active = false;
    // Depressed by any boulder sitting on it
    for (const b of state.boulders) {
      if (
        b.x + b.r * 0.7 > plate.x &&
        b.x - b.r * 0.7 < plate.x + plate.w &&
        b.y + b.r >= plate.y - 6 &&
        b.y - b.r <= plate.y + plate.h + 10
      ) {
        active = true;
        break;
      }
    }
    // Or depressed by player standing on it
    const p = state.player;
    if (
      !active &&
      rectsOverlap(p.x, p.y, p.w, p.h, plate.x, plate.y - 4, plate.w, plate.h + 6)
    ) {
      active = true;
    }

    plate.depressed = active;
    plate.pressAmount += ((active ? 1 : 0) - plate.pressAmount) * Math.min(1, dt * 12);
    if (active && !wasDepressed) {
      state.pendingEvents.push({
        type: 'plate',
        x: plate.x + plate.w * 0.5,
        y: plate.y,
      });
    }
  }

  // Animate gates driven by plates
  for (const g of state.gates) {
    const isOpen = state.plates.some((pl) => pl.gateId === g.id && pl.depressed);
    const target = isOpen ? 1 : 0;
    g.openAmount += (target - g.openAmount) * Math.min(1, dt * 8.5);
  }
}

function stepTurrets(state: WorldState, dt: number): void {
  const pl = state.player;
  const pCx = pl.x + pl.w * 0.5;
  const pCy = pl.y + pl.h * 0.5;

  for (const t of state.turrets) {
    const era = getEraAtPoint(state.bubbles, t.x, t.y);
    if (era !== 'past') {
      // Rusted shut in Present and overgrown/inert in Future!
      t.phase = 'rusted';
      t.timer = 0;
      t.beamLength = 0;
      continue;
    }

    // Active in Past: idle -> windup (0.65s clear telegraph!) -> firing (0.42s) -> cooldown (0.85s)
    if (t.phase === 'rusted') {
      t.phase = 'idle';
      t.timer = 0.45;
    }

    // Compute beam stop against stone pillars/walls
    let maxLen = t.range;
    for (const plat of state.chamber.platforms) {
      if (!isPlatformSolidInEra(plat, 'past', state.brokenPlatformIds)) continue;
      if (t.y >= plat.y && t.y <= plat.y + plat.h) {
        if (t.dir === 1 && plat.x > t.x && plat.x - t.x < maxLen) {
          maxLen = plat.x - t.x;
        } else if (t.dir === -1 && plat.x + plat.w < t.x && t.x - (plat.x + plat.w) < maxLen) {
          maxLen = t.x - (plat.x + plat.w);
        }
      }
    }
    t.beamLength = maxLen;

    t.timer -= dt;
    if (t.phase === 'idle' && t.timer <= 0) {
      t.phase = 'windup';
      t.timer = 0.65;
      state.pendingEvents.push({ type: 'turret_windup', x: t.x, y: t.y });
    } else if (t.phase === 'windup' && t.timer <= 0) {
      t.phase = 'firing';
      t.timer = 0.42;
      state.shakeTrauma = Math.max(state.shakeTrauma, 0.25);
      state.pendingEvents.push({ type: 'turret_fire', x: t.x, y: t.y });
    } else if (t.phase === 'firing') {
      // Check beam intersection against player hitbox
      if (pl.invulnTimer <= 0 && state.respawnTimer <= 0) {
        const bx = t.dir === 1 ? t.x : t.x - t.beamLength;
        if (rectsOverlap(pl.x + 3, pl.y + 4, pl.w - 6, pl.h - 6, bx, t.y - 7, t.beamLength, 14)) {
          triggerPlayerDeath(state);
        }
      }
      if (t.timer <= 0) {
        t.phase = 'cooldown';
        t.timer = 0.9;
      }
    } else if (t.phase === 'cooldown' && t.timer <= 0) {
      t.phase = 'windup';
      t.timer = 0.65;
      state.pendingEvents.push({ type: 'turret_windup', x: t.x, y: t.y });
    }
  }
  void pCx;
  void pCy;
}

function stepSpores(state: WorldState, dt: number): void {
  const pl = state.player;
  const pCx = pl.x + pl.w * 0.5;
  const pCy = pl.y + pl.h * 0.5;

  for (const s of state.spores) {
    const era = getEraAtPoint(state.bubbles, s.x, s.y);
    if (era !== 'future') {
      // Spores haven't sprouted in Past / lie shriveled in Present
      s.phase = 'dormant';
      s.timer = 0;
      s.pulse = 0;
      continue;
    }

    if (s.phase === 'dormant') {
      s.phase = 'swelling';
      s.timer = 0.62;
    }

    s.timer -= dt;
    s.pulse = Math.sin(state.time * 12) * 0.5 + 0.5;

    if (s.phase === 'swelling' && s.timer <= 0) {
      s.phase = 'burst';
      s.timer = 0.55;
      state.pendingEvents.push({ type: 'spore_burst', x: s.x, y: s.y, era: 'future' });
    } else if (s.phase === 'burst') {
      if (pl.invulnTimer <= 0 && state.respawnTimer <= 0) {
        const hitR = s.r * 1.48;
        const dx = pCx - s.x;
        const dy = pCy - s.y;
        if (dx * dx + dy * dy <= (hitR + 10) * (hitR + 10)) {
          triggerPlayerDeath(state);
        }
      }
      if (s.timer <= 0) {
        s.phase = 'swelling';
        s.timer = 1.05;
      }
    }
  }
}

function stepMushrooms(state: WorldState, dt: number): void {
  const pl = state.player;
  for (const m of state.mushrooms) {
    if (m.squash > 0) m.squash = Math.max(0, m.squash - dt * 4.5);
    if (m.bounceTimer > 0) m.bounceTimer = Math.max(0, m.bounceTimer - dt);

    const capY = m.y - 42;
    const era = getEraAtPoint(state.bubbles, m.x, capY);
    if (era !== 'future') continue;

    // Bounce player when falling onto or clipping the plump Future mushroom cap!
    const capX = m.x - m.w * 0.52;
    const capW = m.w * 1.04;
    if (
      pl.vy >= -40 &&
      m.bounceTimer <= 0 &&
      rectsOverlap(pl.x, pl.y + pl.h * 0.45, pl.w, pl.h * 0.6, capX, capY - 12, capW, 28)
    ) {
      const power = m.power ?? WORLD_CONSTANTS.MUSHROOM_BOUNCE;
      pl.y = capY - pl.h - 2;
      pl.vy = -power;
      pl.onGround = false;
      pl.coyoteTimer = 0;
      pl.scaleX = 0.72;
      pl.scaleY = 1.34;
      m.squash = 1;
      m.bounceTimer = 0.16;
      state.shakeTrauma = Math.max(state.shakeTrauma, 0.22);
      state.pendingEvents.push({
        type: 'bounce',
        x: m.x,
        y: capY,
        era: 'future',
      });
    }
  }
}

export function stepWorld(state: WorldState, input: InputState, rawDt: number): void {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  state.time += dt;

  // Decay screen shake & hit flashes in real time even during hitstop
  if (state.shakeTrauma > 0) {
    state.shakeTrauma = Math.max(0, state.shakeTrauma - dt * 2.2);
  }
  if (state.player.hitFlash > 0) {
    state.player.hitFlash = Math.max(0, state.player.hitFlash - dt);
  }

  // Hitstop freezes physics briefly on juicy impacts
  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return;
  }

  if (state.chamberCleared) {
    state.clearTimer += dt;
    return;
  }

  state.chamberTime += dt;

  // Respawn countdown after hazard/pit death
  if (state.respawnTimer > 0) {
    state.respawnTimer -= dt;
    if (state.respawnTimer <= 0) {
      resetChamberState(state, true);
    }
    return;
  }

  // Input actions: Lens switch, throw, recall
  if (input.lensPastJustPressed) switchLens(state, 'past');
  if (input.lensFutureJustPressed) switchLens(state, 'future');
  if (input.lensToggleJustPressed) switchLens(state);

  if (input.throwJustPressed) {
    throwBubble(state);
  }
  if (input.recallJustPressed) {
    recallBubbles(state, true);
  }

  // Step bubbles first so world eras update immediately on the frame they arrive
  stepBubbles(state, dt);

  // Decay per-object era-shift glow flashes
  for (const key in state.objectFlashes) {
    state.objectFlashes[key] = Math.max(0, state.objectFlashes[key] - dt * 2.4);
    if (state.objectFlashes[key] <= 0) {
      delete state.objectFlashes[key];
    }
  }

  // Detect era transitions on interactive platforms, mushrooms, turrets & spores for juicy bursts/chimes!
  const checkObjectShift = (id: string, x: number, y: number, kind: string, heavy = false) => {
    const curr = getEraAtPoint(state.bubbles, x, y);
    const prev = state.objectEras[id] ?? 'present';
    if (curr !== prev) {
      state.objectEras[id] = curr;
      state.objectFlashes[id] = 1;
      if (heavy) {
        state.shakeTrauma = Math.max(state.shakeTrauma, 0.14);
        state.hitstopTimer = Math.max(state.hitstopTimer, 0.018);
      }
      state.pendingEvents.push({
        type: 'object_shift',
        x,
        y,
        era: curr,
        objectKind: kind,
      });
    }
  };

  for (const plat of state.chamber.platforms) {
    if (plat.kind === 'bridge' || plat.kind === 'grate' || plat.kind === 'vine') {
      checkObjectShift(plat.id, plat.x + plat.w * 0.5, plat.y + plat.h * 0.5, plat.kind, plat.kind === 'bridge');
    }
  }
  for (const m of state.mushrooms) {
    checkObjectShift(m.id, m.x, m.y - 38, 'mushroom', true);
  }
  for (const t of state.turrets) {
    checkObjectShift(t.id, t.x, t.y, 'turret', false);
  }
  for (const s of state.spores) {
    checkObjectShift(s.id, s.x, s.y, 'spore', false);
  }

  // Player era for musical crossfade & visual aura
  const pl = state.player;
  const newEra = getEraAtPoint(state.bubbles, pl.x + pl.w * 0.5, pl.y + pl.h * 0.5);
  if (newEra !== pl.currentEra) {
    pl.currentEra = newEra;
    state.pendingEvents.push({
      type: 'era_shift',
      x: pl.x + pl.w * 0.5,
      y: pl.y + pl.h * 0.5,
      era: newEra,
    });
  }

  if (pl.invulnTimer > 0) pl.invulnTimer = Math.max(0, pl.invulnTimer - dt);

  // Step dynamic world props
  stepBouldersAndPlates(state, dt);
  stepTurrets(state, dt);
  stepSpores(state, dt);
  stepMushrooms(state, dt);

  // Check if player overlaps a climbable Future vine
  let touchingVine = false;
  for (const plat of state.chamber.platforms) {
    if (plat.kind !== 'vine') continue;
    const vineEra = getEraAtPoint(state.bubbles, plat.x + plat.w * 0.5, pl.y + pl.h * 0.5);
    if (isPlatformClimbableInEra(plat, vineEra)) {
      if (rectsOverlap(pl.x, pl.y, pl.w, pl.h, plat.x - 6, plat.y, plat.w + 12, plat.h)) {
        touchingVine = true;
        break;
      }
    }
  }
  pl.onVine = touchingVine && (input.up || input.down || (!pl.onGround && Math.abs(pl.vy) < 420));

  // Horizontal movement
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (moveDir !== 0) {
    pl.facing = moveDir as 1 | -1;
    const accel = pl.onGround ? WORLD_CONSTANTS.GROUND_ACCEL : WORLD_CONSTANTS.AIR_ACCEL;
    pl.vx += moveDir * accel * dt;
    pl.vx = clamp(pl.vx, -WORLD_CONSTANTS.RUN_SPEED, WORLD_CONSTANTS.RUN_SPEED);
  } else {
    const decel = pl.onGround ? WORLD_CONSTANTS.GROUND_DECEL : WORLD_CONSTANTS.AIR_DECEL;
    if (Math.abs(pl.vx) <= decel * dt) pl.vx = 0;
    else pl.vx -= Math.sign(pl.vx) * decel * dt;
  }

  // Coyote time & jump buffering
  if (pl.onGround || pl.onVine) {
    pl.coyoteTimer = WORLD_CONSTANTS.COYOTE_TIME;
  } else {
    pl.coyoteTimer = Math.max(0, pl.coyoteTimer - dt);
  }

  if (input.jumpJustPressed) {
    pl.jumpBufferTimer = WORLD_CONSTANTS.JUMP_BUFFER;
  } else {
    pl.jumpBufferTimer = Math.max(0, pl.jumpBufferTimer - dt);
  }

  // Vertical movement: Vine climb vs Gravity/Jump
  if (pl.onVine && (input.up || input.down)) {
    pl.vy = input.up ? -WORLD_CONSTANTS.VINE_CLIMB_SPEED : WORLD_CONSTANTS.VINE_CLIMB_SPEED;
    if (input.jumpJustPressed && !input.down) {
      // Allow crisp jump off vine!
      pl.vy = -WORLD_CONSTANTS.JUMP_SPEED * 0.92;
      pl.onVine = false;
      pl.jumpBufferTimer = 0;
      pl.scaleX = 0.84;
      pl.scaleY = 1.2;
      state.pendingEvents.push({ type: 'jump', x: pl.x + pl.w * 0.5, y: pl.y + pl.h });
    }
  } else if (pl.onVine) {
    pl.vy *= Math.pow(0.08, dt);
    if (input.jumpJustPressed) {
      pl.vy = -WORLD_CONSTANTS.JUMP_SPEED * 0.94;
      pl.onVine = false;
      pl.jumpBufferTimer = 0;
      pl.scaleX = 0.84;
      pl.scaleY = 1.2;
      state.pendingEvents.push({ type: 'jump', x: pl.x + pl.w * 0.5, y: pl.y + pl.h });
    }
  } else {
    pl.vy = Math.min(WORLD_CONSTANTS.MAX_FALL, pl.vy + WORLD_CONSTANTS.GRAVITY * dt);
    if (pl.jumpBufferTimer > 0 && pl.coyoteTimer > 0) {
      pl.vy = -WORLD_CONSTANTS.JUMP_SPEED;
      pl.onGround = false;
      pl.coyoteTimer = 0;
      pl.jumpBufferTimer = 0;
      pl.scaleX = 0.83;
      pl.scaleY = 1.2;
      state.pendingEvents.push({ type: 'jump', x: pl.x + pl.w * 0.5, y: pl.y + pl.h });
    }
    if (input.jumpJustReleased && pl.vy < -120) {
      pl.vy *= WORLD_CONSTANTS.JUMP_CUT;
    }
  }

  // Evaluate solid geometry under player's current center era (+ feet era for smooth bridge stepping!)
  const feetEra = getEraAtPoint(state.bubbles, pl.x + pl.w * 0.5, pl.y + pl.h + 4);
  const bodyEra = getEraAtPoint(state.bubbles, pl.x + pl.w * 0.5, pl.y + pl.h * 0.5);
  const solids = collectSolidRectsForEntity(state, feetEra);
  if (bodyEra !== feetEra) {
    const extra = collectSolidRectsForEntity(state, bodyEra);
    for (const r of extra) {
      if (!solids.some((s) => s.id === r.id)) solids.push(r);
    }
  }

  // Resolve horizontal axis
  pl.x += pl.vx * dt;
  for (const s of solids) {
    if (rectsOverlap(pl.x, pl.y, pl.w, pl.h, s.x, s.y, s.w, s.h)) {
      if (pl.vx > 0) {
        pl.x = s.x - pl.w;
        pl.vx = 0;
      } else if (pl.vx < 0) {
        pl.x = s.x + s.w;
        pl.vx = 0;
      }
    }
  }

  // Resolve vertical axis
  const wasOnGround = pl.onGround;
  const fallSpeed = pl.vy;
  pl.onGround = false;
  pl.y += pl.vy * dt;
  for (const s of solids) {
    if (rectsOverlap(pl.x, pl.y, pl.w, pl.h, s.x, s.y, s.w, s.h)) {
      if (pl.vy > 0) {
        pl.y = s.y - pl.h;
        pl.vy = 0;
        pl.onGround = true;
      } else if (pl.vy < 0) {
        pl.y = s.y + s.h;
        pl.vy = 0;
      }
    }
  }

  if (pl.onGround && !wasOnGround && fallSpeed > 180) {
    pl.scaleX = 1.24;
    pl.scaleY = 0.76;
    state.pendingEvents.push({
      type: 'land',
      x: pl.x + pl.w * 0.5,
      y: pl.y + pl.h,
      intensity: Math.min(1, fallSpeed / 650),
    });
  }

  // Track floorless Paradox Relic streak
  const relicStart = state.chamber.relic.startX;
  if (relicStart !== undefined && Math.abs(pl.x - relicStart) < 120) {
    if (!pl.inRelicZone) {
      pl.inRelicZone = true;
      pl.touchedFloorSinceRelicStart = false;
    }
  }
  if (pl.onGround && pl.inRelicZone && pl.x !== relicStart) {
    pl.touchedFloorSinceRelicStart = true;
  }

  // Distance-synced gait, running footstep dust/audio & spring back squash-and-stretch
  if (pl.onGround && Math.abs(pl.vx) > 25) {
    pl.walkDist += Math.abs(pl.vx) * dt;
    if (pl.walkDist - state.lastFootstepDist >= 46) {
      state.lastFootstepDist = pl.walkDist;
      state.pendingEvents.push({
        type: 'footstep',
        x: pl.x + pl.w * 0.5,
        y: pl.y + pl.h,
        era: pl.currentEra,
      });
    }
  }
  pl.scaleX += (1 - pl.scaleX) * Math.min(1, dt * 15);
  pl.scaleY += (1 - pl.scaleY) * Math.min(1, dt * 15);

  // Scarf trail Verlet-like follow
  const headX = pl.x + pl.w * 0.5 - pl.facing * 5;
  const headY = pl.y + 15;
  pl.scarfTrail[0].x = headX;
  pl.scarfTrail[0].y = headY;
  for (let i = 1; i < pl.scarfTrail.length; i++) {
    const prev = pl.scarfTrail[i - 1];
    const curr = pl.scarfTrail[i];
    const wave = Math.sin(state.time * 7 + i * 0.8) * 18 * dt;
    curr.x += ((prev.x - pl.facing * 6) - curr.x) * Math.min(1, dt * 18);
    curr.y += (prev.y + wave - curr.y) * Math.min(1, dt * 16);
  }

  // Check Paradox Relic pickup
  if (!state.relicCollected) {
    const rx = state.chamber.relic.x;
    const ry = state.chamber.relic.y;
    const dx = pl.x + pl.w * 0.5 - rx;
    const dy = pl.y + pl.h * 0.5 - ry;
    if (dx * dx + dy * dy <= 34 * 34) {
      state.relicCollected = true;
      state.relicFloorless = !pl.touchedFloorSinceRelicStart;
      state.hitstopTimer = 0.05;
      state.shakeTrauma = 0.36;
      state.pendingEvents.push({ type: 'relic', x: rx, y: ry, era: 'past' });
    }
  }

  // Check Exit Portal
  const ex = state.chamber.exit;
  if (rectsOverlap(pl.x, pl.y, pl.w, pl.h, ex.x, ex.y, ex.w, ex.h)) {
    state.chamberCleared = true;
    state.hitstopTimer = 0.045;
    state.shakeTrauma = 0.3;
    state.pendingEvents.push({
      type: 'portal',
      x: ex.x + ex.w * 0.5,
      y: ex.y + ex.h * 0.5,
      era: 'past',
    });
  }

  // Pit fall check
  if (pl.y > state.chamber.killY) {
    triggerPlayerDeath(state);
  }

  // Smooth horizontal camera with subtle facing lookahead
  const targetCamX = clamp(
    pl.x + pl.w * 0.5 + pl.facing * 85 - WORLD_CONSTANTS.VIEW_W * 0.5,
    0,
    Math.max(0, state.chamber.width - WORLD_CONSTANTS.VIEW_W)
  );
  state.cameraX += (targetCamX - state.cameraX) * Math.min(1, dt * 6.5);
  state.cameraY = 0;

  // Unused helper kept referenced for clean projectile geometry checks
  void pointToSegmentDistSq;
}

export function drainEvents(state: WorldState): typeof state.pendingEvents {
  if (state.pendingEvents.length === 0) return [];
  const copy = state.pendingEvents.slice();
  state.pendingEvents.length = 0;
  return copy;
}

export function getChamberDef(index: number): ChamberDef {
  return CHAMBERS[clamp(index, 0, CHAMBERS.length - 1)];
}

export function getNearbyNpc(
  state: WorldState,
  maxDistX = 96,
  maxDistY = 78
): { placement: NpcPlacement; era: Era } | null {
  const px = state.player.x + state.player.w * 0.5;
  const py = state.player.y + state.player.h * 0.5;
  let best: { placement: NpcPlacement; era: Era; dist: number } | null = null;
  for (const npc of state.chamber.npcs) {
    const dx = Math.abs(px - npc.x);
    const dy = Math.abs(py - (npc.y - 26));
    if (dx <= maxDistX && dy <= maxDistY) {
      const dist = dx + dy;
      if (!best || dist < best.dist) {
        best = {
          placement: npc,
          era: getEraAtPoint(state.bubbles, npc.x, npc.y - 28),
          dist,
        };
      }
    }
  }
  return best ? { placement: best.placement, era: best.era } : null;
}

export function getTotalChambers(): number {
  return CHAMBERS.length;
}
