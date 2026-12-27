import type { ChamberDef } from './types';

export const CHAMBERS: ChamberDef[] = [
  // ── Chamber 1: The Broken Nave (Past Lens only, 1 bubble) ──
  {
    index: 0,
    name: 'The Broken Nave',
    subtitle: 'Restore shattered marble with the Past Lens',
    width: 1480,
    height: 720,
    killY: 775,
    spawn: { x: 110, y: 488 },
    exit: { x: 1310, y: 396, w: 66, h: 104 },
    unlockedLenses: ['past'],
    maxBubbles: 1,
    parTimeSec: 22,
    platforms: [
      // Left boundary & spawn deck
      { id: 'c1_wall_l', x: -40, y: 0, w: 40, h: 720, kind: 'stone' },
      { id: 'c1_start', x: 0, y: 540, w: 340, h: 200, kind: 'stone' },
      // Broken marble bridge #1 (240px gap: solid marble in Past!)
      { id: 'c1_bridge_1', x: 340, y: 540, w: 230, h: 28, kind: 'bridge' },
      // Center sanctuary pillar deck
      { id: 'c1_mid', x: 570, y: 540, w: 240, h: 200, kind: 'stone' },
      // Raised marble plinth for Paradox Relic jump route
      { id: 'c1_relic_step', x: 645, y: 448, w: 92, h: 24, kind: 'stone' },
      // High broken marble bridge #2 leading to exit
      { id: 'c1_bridge_2', x: 810, y: 500, w: 225, h: 28, kind: 'bridge' },
      // Exit terrace & right wall
      { id: 'c1_end', x: 1035, y: 500, w: 445, h: 240, kind: 'stone' },
      { id: 'c1_wall_r', x: 1480, y: 0, w: 40, h: 720, kind: 'stone' },
      // High balcony bridge holding Paradox Relic route
      { id: 'c1_relic_bridge', x: 400, y: 376, w: 190, h: 24, kind: 'bridge' },
    ],
    mushrooms: [],
    boulders: [],
    plates: [],
    gates: [],
    turrets: [],
    spores: [],
    npcs: [
      { id: 'elara', x: 185, y: 540, facing: -1 },
    ],
    relic: { x: 485, y: 318, label: 'Floorless Vault', startX: 645 },
    signs: [
      {
        x: 225,
        y: 506,
        title: 'Past Lens',
        hint: 'Click or press J to throw a Time-Bubble over broken bridges',
      },
      {
        x: 705,
        y: 506,
        title: 'Boomerang Recall',
        hint: 'Right-click or press K to recall early',
      },
    ],
  },

  // ── Chamber 2: Clockwork Gallery (Past Turrets + Boulder/Grate/Plate) ──
  {
    index: 1,
    name: 'Clockwork Gallery',
    subtitle: 'Freeze boulders in Past; drop them in Present',
    width: 1680,
    height: 720,
    killY: 775,
    spawn: { x: 96, y: 508 },
    exit: { x: 1510, y: 406, w: 66, h: 104 },
    unlockedLenses: ['past'],
    maxBubbles: 1,
    parTimeSec: 32,
    platforms: [
      { id: 'c2_wall_l', x: -40, y: 0, w: 40, h: 720, kind: 'stone' },
      { id: 'c2_start', x: 0, y: 560, w: 280, h: 180, kind: 'stone' },
      // Bridge 1 across entry gap
      { id: 'c2_bridge_1', x: 280, y: 560, w: 190, h: 26, kind: 'bridge' },
      // Boulder puzzle chamber floor
      { id: 'c2_mid', x: 470, y: 560, w: 490, h: 180, kind: 'stone' },
      // Overhead ledge with rusted grate supporting the Chrono-Boulder
      { id: 'c2_loft_l', x: 520, y: 318, w: 96, h: 26, kind: 'stone' },
      { id: 'c2_grate_1', x: 616, y: 318, w: 150, h: 22, kind: 'grate' },
      { id: 'c2_loft_r', x: 766, y: 318, w: 80, h: 26, kind: 'stone' },
      // Low step onto gate deck + stone cover block against turret
      { id: 'c2_step_1', x: 868, y: 486, w: 92, h: 74, kind: 'stone' },
      // Overhead arch above gate so player cannot jump over closed gate
      { id: 'c2_gate_cap', x: 920, y: 0, w: 40, h: 370, kind: 'stone' },
      // Turret bridge corridor
      { id: 'c2_bridge_2', x: 960, y: 510, w: 230, h: 26, kind: 'bridge' },
      // Safe turret pedestal deck & exit
      { id: 'c2_turret_deck', x: 1190, y: 510, w: 490, h: 230, kind: 'stone' },
      // Low cover pillar between bridge and turret
      { id: 'c2_cover', x: 1190, y: 432, w: 34, h: 78, kind: 'stone' },
      // High relic perch accessible by bouncing? No — jump from loft!
      { id: 'c2_relic_bridge', x: 350, y: 270, w: 145, h: 22, kind: 'bridge' },
      { id: 'c2_mid_step', x: 520, y: 438, w: 86, h: 22, kind: 'stone' },
      { id: 'c2_wall_r', x: 1680, y: 0, w: 40, h: 720, kind: 'stone' },
    ],
    mushrooms: [],
    boulders: [
      { id: 'c2_boulder_1', x: 690, y: 266, r: 28 },
    ],
    plates: [
      { id: 'c2_plate_1', x: 656, y: 548, w: 68, h: 12, gateId: 'c2_gate_1' },
    ],
    gates: [
      { id: 'c2_gate_1', x: 922, y: 370, w: 34, h: 116 },
    ],
    turrets: [
      { id: 'c2_turret_1', x: 1320, y: 468, dir: -1, range: 430, cycleOffset: 0.4 },
    ],
    spores: [],
    npcs: [
      { id: 'vespera', x: 525, y: 560, facing: 1 },
    ],
    relic: { x: 422, y: 212, label: 'Pendulum Vault', startX: 520 },
    signs: [
      {
        x: 560,
        y: 526,
        title: 'Present vs Past',
        hint: 'Boulders fall through Present grates, and freeze inside Past bubbles',
      },
      {
        x: 1090,
        y: 446,
        title: 'Rust the Turret',
        hint: 'Turrets fire only in the Past — recall to shut them down',
      },
    ],
  },

  // ── Chamber 3: The Conservatory (Future Lens Unlocked!) ──
  {
    index: 2,
    name: 'The Conservatory',
    subtitle: 'Future Lens unlocked — mushrooms bounce, vines climb',
    width: 1780,
    height: 720,
    killY: 775,
    spawn: { x: 96, y: 528 },
    exit: { x: 1615, y: 366, w: 66, h: 104 },
    unlockedLenses: ['past', 'future'],
    maxBubbles: 1,
    parTimeSec: 34,
    platforms: [
      { id: 'c3_wall_l', x: -40, y: 0, w: 40, h: 720, kind: 'stone' },
      { id: 'c3_start', x: 0, y: 580, w: 430, h: 160, kind: 'stone' },
      // Tall mossy cliff reached by Future bounce mushroom!
      { id: 'c3_cliff_1', x: 460, y: 420, w: 280, h: 320, kind: 'stone' },
      // Hanging Future vine over deep conservatory chasm
      { id: 'c3_vine_1', x: 840, y: 220, w: 38, h: 300, kind: 'vine' },
      // Canopy ledge after vine
      { id: 'c3_canopy', x: 960, y: 350, w: 290, h: 390, kind: 'stone' },
      // Relic floating bridge high above canopy
      { id: 'c3_relic_ledge', x: 1070, y: 162, w: 120, h: 22, kind: 'stone' },
      // Broken bridge leading to exit (safe in Past, mossy gap in Future)
      { id: 'c3_bridge_end', x: 1250, y: 470, w: 225, h: 26, kind: 'bridge' },
      { id: 'c3_end', x: 1475, y: 470, w: 305, h: 270, kind: 'stone' },
      { id: 'c3_wall_r', x: 1780, y: 0, w: 40, h: 720, kind: 'stone' },
    ],
    mushrooms: [
      { id: 'c3_mush_1', x: 355, y: 580, w: 68, power: 825 },
      { id: 'c3_mush_2', x: 1015, y: 350, w: 64, power: 790 },
    ],
    boulders: [],
    plates: [],
    gates: [],
    turrets: [],
    spores: [
      // Dormant in Present/Past; bursts into toxic cloud in Future!
      { id: 'c3_spore_1', x: 640, y: 382, r: 30, cycleOffset: 0 },
      { id: 'c3_spore_2', x: 1358, y: 432, r: 30, cycleOffset: 1.1 },
    ],
    npcs: [
      { id: 'bramble', x: 245, y: 580, facing: -1 },
    ],
    relic: { x: 1130, y: 108, label: 'Canopy Crown', startX: 960 },
    signs: [
      {
        x: 205,
        y: 546,
        title: 'Future Lens (Q / 2)',
        hint: 'Switch to Future and throw a bubble onto the dormant mushroom',
      },
      {
        x: 700,
        y: 386,
        title: 'Living Vines',
        hint: 'Climb Future vines with W / Up — beware bursting Future spores',
      },
    ],
  },

  // ── Chamber 4: Vault of Echoes (Dual-Bubble Unlocked!) ──
  {
    index: 3,
    name: 'Vault of Echoes',
    subtitle: 'Hold two active Time-Bubbles across eras simultaneously',
    width: 1920,
    height: 720,
    killY: 775,
    spawn: { x: 96, y: 528 },
    exit: { x: 1755, y: 426, w: 66, h: 104 },
    unlockedLenses: ['past', 'future'],
    maxBubbles: 2,
    parTimeSec: 40,
    platforms: [
      { id: 'c4_wall_l', x: -40, y: 0, w: 40, h: 720, kind: 'stone' },
      { id: 'c4_start', x: 0, y: 580, w: 420, h: 160, kind: 'stone' },
      // Dual-bubble jump combo: Future mushroom launches onto Past bridge!
      { id: 'c4_bridge_1', x: 500, y: 410, w: 220, h: 26, kind: 'bridge' },
      // Mid gallery
      { id: 'c4_mid', x: 720, y: 410, w: 360, h: 330, kind: 'stone' },
      // High vine + relic alcove above mid gallery
      { id: 'c4_vine_1', x: 930, y: 175, w: 38, h: 205, kind: 'vine' },
      // Rusted drop deck with boulder over gate plate
      { id: 'c4_bridge_2', x: 1080, y: 410, w: 180, h: 26, kind: 'bridge' },
      { id: 'c4_vault_floor', x: 1260, y: 530, w: 660, h: 210, kind: 'stone' },
      // Boulder loft above pressure plate
      { id: 'c4_grate_1', x: 1320, y: 310, w: 135, h: 22, kind: 'grate' },
      { id: 'c4_gate_cap', x: 1560, y: 0, w: 40, h: 390, kind: 'stone' },
      { id: 'c4_wall_r', x: 1920, y: 0, w: 40, h: 720, kind: 'stone' },
    ],
    mushrooms: [
      { id: 'c4_mush_1', x: 350, y: 580, w: 68, power: 830 },
      { id: 'c4_mush_2', x: 825, y: 410, w: 62, power: 780 },
    ],
    boulders: [
      { id: 'c4_boulder_1', x: 1388, y: 258, r: 28 },
    ],
    plates: [
      { id: 'c4_plate_1', x: 1354, y: 518, w: 68, h: 12, gateId: 'c4_gate_1' },
    ],
    gates: [
      { id: 'c4_gate_1', x: 1562, y: 390, w: 34, h: 140 },
    ],
    turrets: [
      { id: 'c4_turret_1', x: 1040, y: 368, dir: -1, range: 310, cycleOffset: 0.2 },
    ],
    spores: [
      { id: 'c4_spore_1', x: 960, y: 372, r: 28, cycleOffset: 0.3 },
    ],
    npcs: [
      { id: 'echoes', x: 245, y: 580, facing: -1 },
    ],
    relic: { x: 995, y: 128, label: 'Twin Echo', startX: 780 },
    signs: [
      {
        x: 210,
        y: 546,
        title: 'Dual-Bubble Unlocked',
        hint: 'Pair a Future mushroom with a Past bridge at the same time',
      },
      {
        x: 1310,
        y: 496,
        title: 'Vault Seal',
        hint: 'Keep the boulder frozen or drop it onto the plate',
      },
    ],
  },

  // ── Chamber 5: The Grand Atrium (Synthesis Finale) ──
  {
    index: 4,
    name: 'The Grand Atrium',
    subtitle: 'Chain Past and Future across the collapsing dome',
    width: 2160,
    height: 720,
    killY: 775,
    spawn: { x: 96, y: 508 },
    exit: { x: 1965, y: 376, w: 66, h: 104 },
    unlockedLenses: ['past', 'future'],
    maxBubbles: 2,
    parTimeSec: 48,
    platforms: [
      { id: 'c5_wall_l', x: -40, y: 0, w: 40, h: 720, kind: 'stone' },
      { id: 'c5_start', x: 0, y: 560, w: 290, h: 180, kind: 'stone' },
      // Opening Past bridge with turret watch
      { id: 'c5_bridge_1', x: 290, y: 560, w: 230, h: 26, kind: 'bridge' },
      { id: 'c5_deck_1', x: 520, y: 560, w: 250, h: 180, kind: 'stone' },
      { id: 'c5_cover_1', x: 565, y: 482, w: 34, h: 78, kind: 'stone' },
      // Vine shaft to upper terrace
      { id: 'c5_vine_1', x: 840, y: 300, w: 38, h: 245, kind: 'vine' },
      // Mid mushroom vault deck
      { id: 'c5_deck_2', x: 940, y: 540, w: 230, h: 200, kind: 'stone' },
      // Synergy bridge: Past restores bridge AND suppresses the Future spore on top!
      { id: 'c5_bridge_2', x: 1210, y: 390, w: 250, h: 26, kind: 'bridge' },
      // Paradox Relic floating sky stone above synergy bridge
      { id: 'c5_relic_step', x: 1295, y: 210, w: 80, h: 20, kind: 'bridge' },
      // Final gate courtyard
      { id: 'c5_deck_3', x: 1460, y: 480, w: 700, h: 260, kind: 'stone' },
      { id: 'c5_grate_1', x: 1580, y: 280, w: 130, h: 22, kind: 'grate' },
      { id: 'c5_gate_cap', x: 1800, y: 0, w: 40, h: 340, kind: 'stone' },
      { id: 'c5_wall_r', x: 2160, y: 0, w: 40, h: 720, kind: 'stone' },
    ],
    mushrooms: [
      { id: 'c5_mush_1', x: 1090, y: 540, w: 68, power: 830 },
      { id: 'c5_mush_2', x: 1335, y: 390, w: 62, power: 790 },
    ],
    boulders: [
      { id: 'c5_boulder_1', x: 1645, y: 228, r: 28 },
    ],
    plates: [
      { id: 'c5_plate_1', x: 1611, y: 468, w: 68, h: 12, gateId: 'c5_gate_1' },
    ],
    gates: [
      { id: 'c5_gate_1', x: 1802, y: 340, w: 34, h: 140 },
    ],
    turrets: [
      { id: 'c5_turret_1', x: 710, y: 518, dir: -1, range: 430, cycleOffset: 0.1 },
    ],
    spores: [
      { id: 'c5_spore_1', x: 1255, y: 352, r: 28, cycleOffset: 0.4 },
      { id: 'c5_spore_2', x: 1530, y: 442, r: 28, cycleOffset: 1.0 },
    ],
    npcs: [
      { id: 'orin', x: 225, y: 560, facing: -1 },
    ],
    relic: { x: 1335, y: 152, label: 'Atrium Paradox', startX: 1020 },
    signs: [
      {
        x: 1005,
        y: 506,
        title: 'The Synthesis',
        hint: 'Launch from Future, land on Past, and clear the sky',
      },
    ],
  },
];
