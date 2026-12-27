import type { NpcId } from './lore';

export type Era = 'past' | 'present' | 'future';
export type LensEra = 'past' | 'future';

export type GameScreen = 'title' | 'playing' | 'paused' | 'victory';

export type PlatformKind =
  | 'stone'         // Solid in all eras (museum walls, bedrock, pedestals)
  | 'bridge'        // Broken gap in Present, solid gilded marble in Past, broken + hanging moss rim in Future
  | 'grate'         // Rusted open/passable in Present & Future, solid bronze floor in Past
  | 'vine'          // Hanging climbable vine ONLY in Future (wilted stub in Past/Present)
  | 'breakable';    // Cracked floor seal shattered by falling boulder impact

export interface PlatformDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: PlatformKind;
  /** Optional broken state default for 'breakable' platforms */
  cracked?: boolean;
}

export interface MushroomDef {
  id: string;
  x: number; // center x
  y: number; // base ground y (cap sits above)
  w: number;
  power?: number; // upward impulse override
}

export interface MushroomState extends MushroomDef {
  squash: number; // 0..1 spring animation
  bounceTimer: number;
}

export interface BoulderDef {
  id: string;
  x: number;
  y: number;
  r: number;
}

export interface BoulderState extends BoulderDef {
  vx: number;
  vy: number;
  frozen: boolean;
  wasFrozen: boolean;
  flash: number;
  grounded: boolean;
  startX: number;
  startY: number;
  smashedPlateIds: string[];
}

export interface PressurePlateDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  gateId: string;
}

export interface PressurePlateState extends PressurePlateDef {
  depressed: boolean;
  pressAmount: number;
}

export interface GateDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface GateState extends GateDef {
  openAmount: number; // 0 = closed (solid), 1 = open (passable)
}

export interface TurretDef {
  id: string;
  x: number; // mount center x
  y: number; // mount center y
  dir: 1 | -1; // fires right (1) or left (-1)
  range: number;
  cycleOffset?: number;
}

export type TurretPhase = 'rusted' | 'idle' | 'windup' | 'firing' | 'cooldown';

export interface TurretState extends TurretDef {
  phase: TurretPhase;
  timer: number;
  beamLength: number;
}

export interface SporeDef {
  id: string;
  x: number;
  y: number;
  r: number;
  cycleOffset?: number;
}

export interface SporeState extends SporeDef {
  phase: 'dormant' | 'swelling' | 'burst';
  timer: number;
  pulse: number;
}

export interface RelicDef {
  x: number;
  y: number;
  label: string;
  /** Optional safe-floor threshold: player entering relic zone starts tracking floorless streak */
  startX?: number;
}

export interface ChamberSign {
  x: number;
  y: number;
  title: string;
  hint: string;
}

export interface NpcPlacement {
  id: NpcId;
  x: number; // ground center x
  y: number; // ground surface y
  facing: 1 | -1;
}

export interface ChamberDef {
  index: number;
  name: string;
  subtitle: string;
  width: number;
  height: number;
  killY: number;
  spawn: { x: number; y: number };
  exit: { x: number; y: number; w: number; h: number };
  unlockedLenses: LensEra[];
  maxBubbles: 1 | 2;
  parTimeSec: number;
  platforms: PlatformDef[];
  mushrooms: MushroomDef[];
  boulders: BoulderDef[];
  plates: PressurePlateDef[];
  gates: GateDef[];
  turrets: TurretDef[];
  spores: SporeDef[];
  npcs: NpcPlacement[];
  relic: RelicDef;
  signs: ChamberSign[];
}

export type BubblePhase = 'outbound' | 'hover' | 'returning';

export interface TimeBubble {
  id: number;
  era: LensEra;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  vx: number;
  vy: number;
  radius: number;
  targetRadius: number;
  phase: BubblePhase;
  hoverTimer: number;
  maxHover: number;
  spawnOrder: number;
  spin: number;
}

export interface PlayerState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  onVine: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  scaleX: number;
  scaleY: number;
  walkDist: number;
  hitFlash: number;
  currentEra: Era;
  invulnTimer: number;
  lastCheckpoint: { x: number; y: number };
  scarfTrail: Array<{ x: number; y: number }>;
  touchedFloorSinceRelicStart: boolean;
  inRelicZone: boolean;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  alpha: number;
  gravity: number;
}

export interface WorldEvent {
  type:
    | 'jump'
    | 'land'
    | 'footstep'
    | 'throw'
    | 'recall'
    | 'lens'
    | 'bounce'
    | 'freeze'
    | 'unfreeze'
    | 'smash'
    | 'plate'
    | 'turret_windup'
    | 'turret_fire'
    | 'spore_burst'
    | 'relic'
    | 'death'
    | 'portal'
    | 'era_shift'
    | 'object_shift';
  x: number;
  y: number;
  era?: Era;
  intensity?: number;
  objectKind?: string;
}

export interface WorldState {
  chamberIndex: number;
  chamber: ChamberDef;
  player: PlayerState;
  bubbles: TimeBubble[];
  nextBubbleId: number;
  bubbleCounter: number;
  activeLens: LensEra;
  mushrooms: MushroomState[];
  boulders: BoulderState[];
  plates: PressurePlateState[];
  gates: GateState[];
  turrets: TurretState[];
  spores: SporeState[];
  brokenPlatformIds: Set<string>;
  objectEras: Record<string, Era>;
  objectFlashes: Record<string, number>;
  lastFootstepDist: number;
  relicCollected: boolean;
  relicFloorless: boolean;
  chamberTime: number;
  deaths: number;
  respawnTimer: number;
  clearTimer: number;
  chamberCleared: boolean;
  hitstopTimer: number;
  shakeTrauma: number;
  cameraX: number;
  cameraY: number;
  time: number;
  pendingEvents: WorldEvent[];
  aimAngle: number;
  aimWorldX: number;
  aimWorldY: number;
  usingMouseAim: boolean;
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  jumpJustReleased: boolean;
  throwJustPressed: boolean;
  recallJustPressed: boolean;
  lensToggleJustPressed: boolean;
  lensPastJustPressed: boolean;
  lensFutureJustPressed: boolean;
}

export interface SavedProgress {
  highestUnlocked: number;
  bestTimes: Record<number, number>;
  relics: Record<number, { collected: boolean; floorless: boolean }>;
  discoveredLore: Record<string, true>;
  muted: boolean;
}

export const WORLD_CONSTANTS = {
  VIEW_W: 1280,
  VIEW_H: 720,
  PLAYER_W: 26,
  PLAYER_H: 42,
  GRAVITY: 1450,
  MAX_FALL: 760,
  RUN_SPEED: 275,
  GROUND_ACCEL: 2600,
  GROUND_DECEL: 2300,
  AIR_ACCEL: 1750,
  AIR_DECEL: 820,
  JUMP_SPEED: 565,
  JUMP_CUT: 0.48,
  COYOTE_TIME: 0.11,
  JUMP_BUFFER: 0.13,
  VINE_CLIMB_SPEED: 190,
  MUSHROOM_BOUNCE: 785,
  BUBBLE_RADIUS: 126,
  BUBBLE_MAX_RANGE: 380,
  BUBBLE_THROW_SPEED: 940,
  BUBBLE_RETURN_SPEED: 1080,
  BUBBLE_HOVER_TIME: 3.8,
  BOULDER_GRAVITY: 1180,
  BOULDER_MAX_FALL: 680,
  RESPAWN_DELAY: 0.42,
} as const;

export const ERA_PALETTES = {
  past: {
    name: 'Past',
    skyTop: '#243a5e',
    skyMid: '#5878a3',
    skyBottom: '#e9d3a8',
    farWall: '#c8b48c',
    midWall: '#e2d1ae',
    pillar: '#f0e5cc',
    pillarShade: '#b8a074',
    accent: '#d9a441',
    accentBright: '#f6d179',
    glassTint: 'rgba(246, 209, 121, 0.12)',
    rimColor: '#e2b14d',
    rimHighlight: '#fff2c2',
    floorTop: '#f5ebd4',
    floorBody: '#cbb68e',
    floorEdge: '#8f7242',
    dustColor: '#ffefc2',
  },
  present: {
    name: 'Present',
    skyTop: '#101620',
    skyMid: '#1d2735',
    skyBottom: '#2d3744',
    farWall: '#1a212c',
    midWall: '#252f3d',
    pillar: '#354152',
    pillarShade: '#1c242f',
    accent: '#8ca0b8',
    accentBright: '#cbd8e6',
    glassTint: 'rgba(140, 160, 184, 0.08)',
    rimColor: '#6b7e96',
    rimHighlight: '#b7c7d9',
    floorTop: '#4e5d70',
    floorBody: '#2b3441',
    floorEdge: '#151b23',
    dustColor: '#a8b7c7',
  },
  future: {
    name: 'Future',
    skyTop: '#0d2622',
    skyMid: '#1c4d41',
    skyBottom: '#4b8a6b',
    farWall: '#16382f',
    midWall: '#1f4a3d',
    pillar: '#2d6150',
    pillarShade: '#142f26',
    accent: '#54d19f',
    accentBright: '#a2f5cf',
    glassTint: 'rgba(84, 209, 159, 0.12)',
    rimColor: '#40b889',
    rimHighlight: '#b6f7da',
    floorTop: '#56a377',
    floorBody: '#244736',
    floorEdge: '#10241b',
    dustColor: '#b7f7d4',
  },
} as const;
