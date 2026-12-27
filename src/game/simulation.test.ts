import assert from 'node:assert/strict';
import test from 'node:test';
import { CHAMBERS } from './levels';
import {
  createWorldState,
  getEraAtPoint,
  isPlatformClimbableInEra,
  isPlatformSolidInEra,
  recallBubbles,
  stepWorld,
  switchLens,
  throwBubble,
} from './simulation';
import type { InputState } from './types';

function emptyInput(): InputState {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    jumpHeld: false,
    jumpJustPressed: false,
    jumpJustReleased: false,
    throwJustPressed: false,
    recallJustPressed: false,
    lensToggleJustPressed: false,
    lensPastJustPressed: false,
    lensFutureJustPressed: false,
  };
}

test('all 5 chambers have valid spawns on solid floor and reachable exit bounds', () => {
  for (const ch of CHAMBERS) {
    const state = createWorldState(ch.index);
    // Player survives 2 seconds standing idle without dying
    for (let i = 0; i < 60; i++) {
      stepWorld(state, emptyInput(), 1 / 60);
    }
    assert.equal(state.deaths, 0, `Chamber ${ch.name} spawn must survive idle start`);
    assert.equal(state.player.onGround, true, `Chamber ${ch.name} spawn must land cleanly`);
    assert.ok(ch.exit.x > ch.spawn.x, `Chamber ${ch.name} exit must lie ahead of spawn`);
    assert.ok(ch.exit.x + ch.exit.w <= ch.width, `Chamber ${ch.name} exit inside bounds`);
  }
});

test('era-shifting platform solidity matches Past/Present/Future rules', () => {
  const broken = new Set<string>();
  const bridge = { id: 'b', x: 0, y: 0, w: 100, h: 20, kind: 'bridge' as const };
  const grate = { id: 'g', x: 0, y: 0, w: 100, h: 20, kind: 'grate' as const };
  const vine = { id: 'v', x: 0, y: 0, w: 30, h: 120, kind: 'vine' as const };

  assert.equal(isPlatformSolidInEra(bridge, 'past', broken), true);
  assert.equal(isPlatformSolidInEra(bridge, 'present', broken), false);
  assert.equal(isPlatformSolidInEra(bridge, 'future', broken), false);

  assert.equal(isPlatformSolidInEra(grate, 'past', broken), true);
  assert.equal(isPlatformSolidInEra(grate, 'present', broken), false);
  assert.equal(isPlatformSolidInEra(grate, 'future', broken), false);

  assert.equal(isPlatformClimbableInEra(vine, 'future'), true);
  assert.equal(isPlatformClimbableInEra(vine, 'present'), false);
  assert.equal(isPlatformClimbableInEra(vine, 'past'), false);
});

test('getEraAtPoint respects newest overlapping bubble priority', () => {
  const state = createWorldState(3); // Vault of Echoes: dual-bubble + Future unlocked
  state.activeLens = 'past';
  const b1 = throwBubble(state, 500, 400);
  b1.x = 500;
  b1.y = 400;
  b1.radius = 120;

  assert.equal(getEraAtPoint(state.bubbles, 500, 400), 'past');
  assert.equal(getEraAtPoint(state.bubbles, 900, 400), 'present');

  switchLens(state, 'future');
  const b2 = throwBubble(state, 540, 400);
  b2.x = 540;
  b2.y = 400;
  b2.radius = 120;

  // Overlap point resolves to newest bubble (Future)
  assert.equal(getEraAtPoint(state.bubbles, 520, 400), 'future');
  // Non-overlapping left edge remains Past
  assert.equal(getEraAtPoint(state.bubbles, 400, 400), 'past');
});

test('single-bubble chamber recalls oldest when throwing a second bubble', () => {
  const state = createWorldState(0); // Chamber 1: maxBubbles = 1
  const b1 = throwBubble(state, 350, 480);
  assert.equal(b1.phase, 'outbound');

  throwBubble(state, 420, 480);
  assert.equal(b1.phase, 'returning');
  assert.equal(state.bubbles.filter((b) => b.phase !== 'returning').length, 1);

  const recalled = recallBubbles(state, true);
  assert.equal(recalled, 1);
});

test('boulder freezes in Past bubble and drops through rusted grate in Present onto plate', () => {
  const state = createWorldState(1); // Clockwork Gallery
  const boulder = state.boulders[0];
  const initialY = boulder.y;

  // Place Past bubble over boulder & grate
  const bubble = throwBubble(state, boulder.x, boulder.y + 40);
  bubble.x = boulder.x;
  bubble.y = boulder.y + 40;
  bubble.radius = 126;
  bubble.phase = 'hover';

  for (let i = 0; i < 30; i++) {
    stepWorld(state, emptyInput(), 1 / 60);
  }
  assert.equal(boulder.frozen, true);
  assert.equal(boulder.y, initialY, 'Frozen Past boulder must not fall');

  // Recall bubble -> boulder falls through Present grate onto plate & opens gate!
  recallBubbles(state, false);
  for (let i = 0; i < 90; i++) {
    stepWorld(state, emptyInput(), 1 / 60);
  }
  assert.equal(boulder.frozen, false);
  assert.ok(boulder.y > initialY + 180, 'Boulder should drop through rusted grate');
  assert.equal(state.plates[0].depressed, true, 'Boulder should depress pressure plate');
  assert.ok(state.gates[0].openAmount > 0.5, 'Gate should open when plate is depressed');
});

test('Future mushroom bounces player upward when revealed inside Future bubble', () => {
  const state = createWorldState(2); // Chamber 3: The Conservatory
  const mush = state.mushrooms[0];
  state.player.x = mush.x - 12;
  state.player.y = mush.y - 110;
  state.player.vy = 180;

  switchLens(state, 'future');
  const b = throwBubble(state, mush.x, mush.y - 40);
  b.x = mush.x;
  b.y = mush.y - 40;
  b.radius = 126;
  b.phase = 'hover';

  let bounced = false;
  for (let i = 0; i < 20; i++) {
    stepWorld(state, emptyInput(), 1 / 60);
    if (state.player.vy < -650) {
      bounced = true;
      break;
    }
  }
  assert.equal(bounced, true, 'Future mushroom should launch player skyward');
});

test('turret is rusted in Present and activates windup->firing cycle in Past', () => {
  const state = createWorldState(1); // Clockwork Gallery
  const turret = state.turrets[0];

  stepWorld(state, emptyInput(), 1 / 60);
  assert.equal(turret.phase, 'rusted');

  const b = throwBubble(state, turret.x, turret.y);
  b.x = turret.x;
  b.y = turret.y;
  b.radius = 126;
  b.phase = 'hover';
  b.hoverTimer = 5;

  let sawWindup = false;
  let sawFiring = false;
  for (let i = 0; i < 100; i++) {
    stepWorld(state, emptyInput(), 1 / 60);
    const phase = state.turrets[0].phase as string;
    if (phase === 'windup') sawWindup = true;
    if (phase === 'firing') sawFiring = true;
  }
  assert.equal(sawWindup, true, 'Past turret must show clear windup telegraph');
  assert.equal(sawFiring, true, 'Past turret must fire after windup');
});

test('Future lens cannot be toggled before Chamber 3', () => {
  const c1 = createWorldState(0);
  switchLens(c1, 'future');
  assert.equal(c1.activeLens, 'past');

  const c3 = createWorldState(2);
  switchLens(c3, 'future');
  assert.equal(c3.activeLens, 'future');
});

test('Chamber 4 holds two simultaneous Time-Bubbles across Past and Future', () => {
  const state = createWorldState(3); // Vault of Echoes: maxBubbles = 2
  switchLens(state, 'future');
  const b1 = throwBubble(state, 350, 520);
  b1.x = 350;
  b1.y = 520;
  b1.radius = 126;
  b1.phase = 'hover';

  switchLens(state, 'past');
  const b2 = throwBubble(state, 610, 410);
  b2.x = 610;
  b2.y = 410;
  b2.radius = 126;
  b2.phase = 'hover';

  assert.equal(state.bubbles.filter((b) => b.phase !== 'returning').length, 2);
  assert.equal(getEraAtPoint(state.bubbles, 350, 520), 'future');
  assert.equal(getEraAtPoint(state.bubbles, 610, 410), 'past');

  // Third throw recalls only the oldest bubble (b1) while keeping b2 active!
  throwBubble(state, 740, 410);
  assert.equal(b1.phase, 'returning');
  assert.equal(b2.phase, 'hover');
});

test('toxic Future spores stay dormant in Past/Present and swell->burst in Future', () => {
  const state = createWorldState(2); // Chamber 3: The Conservatory
  const spore = state.spores[0];

  stepWorld(state, emptyInput(), 1 / 60);
  assert.equal(spore.phase, 'dormant');

  switchLens(state, 'future');
  const b = throwBubble(state, spore.x, spore.y);
  b.x = spore.x;
  b.y = spore.y;
  b.radius = 126;
  b.phase = 'hover';
  b.hoverTimer = 5;

  let sawSwell = false;
  let sawBurst = false;
  for (let i = 0; i < 80; i++) {
    stepWorld(state, emptyInput(), 1 / 60);
    const phase = state.spores[0].phase as string;
    if (phase === 'swelling') sawSwell = true;
    if (phase === 'burst') sawBurst = true;
  }
  assert.equal(sawSwell, true);
  assert.equal(sawBurst, true);
});

test('running emits surface-synced footsteps and bubble arrival emits object_shift', () => {
  const state = createWorldState(0);
  // Land player cleanly first
  for (let i = 0; i < 15; i++) {
    stepWorld(state, emptyInput(), 1 / 60);
  }
  state.pendingEvents.length = 0;

  const runRight: InputState = { ...emptyInput(), right: true };
  let sawFootstep = false;
  for (let i = 0; i < 40; i++) {
    stepWorld(state, runRight, 1 / 60);
    if (state.pendingEvents.some((e) => e.type === 'footstep')) {
      sawFootstep = true;
    }
  }
  assert.equal(sawFootstep, true, 'Running along stone must emit footstep events');

  state.pendingEvents.length = 0;
  const bridge = state.chamber.platforms.find((p) => p.kind === 'bridge')!;
  const b = throwBubble(state, bridge.x + bridge.w * 0.5, bridge.y + bridge.h * 0.5);
  b.x = bridge.x + bridge.w * 0.5;
  b.y = bridge.y + bridge.h * 0.5;
  b.radius = 130;
  b.phase = 'hover';
  stepWorld(state, emptyInput(), 1 / 60);
  assert.equal(
    state.pendingEvents.some((e) => e.type === 'object_shift' && e.objectKind === 'bridge'),
    true,
    'Bridge shifting from Present to Past must emit object_shift event'
  );
});

test('archivist sprite sheet defines 6 animations with exact 24x32 pixel matrices', async () => {
  const {
    ARCHIVIST_ANIMS,
    ARCHIVIST_ATLAS_COLS,
    ARCHIVIST_CELL_H,
    ARCHIVIST_CELL_W,
    buildArchivistFrameMatrices,
  } = await import('./pixelSprites');
  const matrices = buildArchivistFrameMatrices();
  assert.equal(ARCHIVIST_ANIMS.length, 6);
  for (const spec of ARCHIVIST_ANIMS) {
    const frames = matrices[spec.name];
    assert.equal(frames.length, spec.frames, `${spec.name} frame count`);
    assert.ok(spec.frames <= ARCHIVIST_ATLAS_COLS, `${spec.name} fits in atlas columns`);
    for (const frame of frames) {
      assert.equal(frame.length, ARCHIVIST_CELL_H, `${spec.name} frame height`);
      for (const row of frame) {
        assert.equal(row.length, ARCHIVIST_CELL_W, `${spec.name} row width`);
      }
    }
  }
});

test('all SFX_MANIFEST and MUSIC_MANIFEST audio files exist on disk in public/', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { MUSIC_MANIFEST, SFX_MANIFEST } = await import('./audio');
  for (const [group, urls] of Object.entries(SFX_MANIFEST)) {
    assert.ok(urls.length > 0, `${group} must have at least one sample`);
    for (const url of urls) {
      const diskPath = path.join(process.cwd(), 'public', url.replace(/^\//, ''));
      assert.ok(fs.existsSync(diskPath), `Missing SFX file for ${group}: ${diskPath}`);
      const stat = fs.statSync(diskPath);
      assert.ok(stat.size > 1000, `SFX file suspiciously small: ${diskPath}`);
    }
  }
  for (const [era, url] of Object.entries(MUSIC_MANIFEST)) {
    const diskPath = path.join(process.cwd(), 'public', url.replace(/^\//, ''));
    assert.ok(fs.existsSync(diskPath), `Missing ambient music file for ${era}: ${diskPath}`);
    const stat = fs.statSync(diskPath);
    assert.ok(stat.size > 100_000, `Ambient music file suspiciously small: ${diskPath}`);
  }
});

test('all 5 chambers place NPCs safely on solid stone and getNearbyNpc shifts era inside bubbles', async () => {
  const { getNearbyNpc } = await import('./simulation');
  const { getTotalLoreMemories, NPC_LIST, resolveNpcEraRecord } = await import('./lore');

  assert.equal(NPC_LIST.length, 5);
  assert.equal(getTotalLoreMemories(), 13);

  for (const npc of NPC_LIST) {
    for (const era of npc.availableEras) {
      const rec = npc.eras[era];
      assert.ok(rec && rec.lines.length >= 2, `${npc.id}:${era} must have at least 2 dialogue lines`);
      assert.ok(rec.journalQuote.length > 10, `${npc.id}:${era} must have a journal quote`);
    }
  }

  for (const ch of CHAMBERS) {
    assert.ok(ch.npcs.length >= 1, `Chamber ${ch.name} should feature an NPC`);
    for (const npc of ch.npcs) {
      const onStone = ch.platforms.some(
        (p) => p.kind === 'stone' && npc.x >= p.x && npc.x <= p.x + p.w && Math.abs(npc.y - p.y) <= 2
      );
      assert.ok(onStone, `NPC ${npc.id} in ${ch.name} must stand flush on solid stone`);
    }
  }

  // Era resolution shifts Bramble to Botanist Hale in Past and Awakened in Future
  const c3 = createWorldState(2);
  const bramble = c3.chamber.npcs[0];
  c3.player.x = bramble.x - 10;
  c3.player.y = bramble.y - 42;
  assert.equal(getNearbyNpc(c3)?.era, 'present');

  switchLens(c3, 'future');
  const b = throwBubble(c3, bramble.x, bramble.y - 28);
  b.x = bramble.x;
  b.y = bramble.y - 28;
  b.radius = 120;
  assert.equal(getNearbyNpc(c3)?.era, 'future');
  assert.equal(resolveNpcEraRecord('bramble', 'future').record.displayName, 'Bramble (Awakened)');
  assert.equal(resolveNpcEraRecord('bramble', 'past').record.displayName, 'Botanist Hale');
});


