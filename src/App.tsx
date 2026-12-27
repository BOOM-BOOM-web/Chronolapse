import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BubbleSocketIcon,
  ChronolapseLogo,
  LensLeafIcon,
  LensSunIcon,
  PauseIcon,
  RelicIcon,
  RestartIcon,
  SoundIcon,
} from './components/GameIcons';
import { DialogueBox } from './components/DialogueBox';
import { LoreModal } from './components/LoreModal';
import { SpriteSheetModal } from './components/SpriteSheetModal';
import { ChronolapseAudio, type AudioStatus } from './game/audio';
import { CHAMBERS } from './game/levels';
import {
  getDiscoveredLoreCount,
  getTotalLoreMemories,
  loreKey,
  resolveNpcEraRecord,
  type NpcId,
} from './game/lore';
import { ChronolapseRenderer } from './game/renderer';
import {
  createWorldState,
  drainEvents,
  getChamberDef,
  getNearbyNpc,
  resetChamberState,
  stepWorld,
  switchLens,
} from './game/simulation';
import { loadProgress, saveProgress } from './game/storage';
import type {
  Era,
  GameScreen,
  InputState,
  LensEra,
  SavedProgress,
  WorldState,
} from './game/types';

interface HudSnapshot {
  chamberIndex: number;
  chamberName: string;
  chamberSubtitle: string;
  currentEra: Era;
  activeLens: LensEra;
  unlockedLenses: LensEra[];
  maxBubbles: 1 | 2;
  activeBubbles: Array<{ era: LensEra }>;
  relicCollected: boolean;
  relicFloorless: boolean;
  chamberTime: number;
  deaths: number;
  parTimeSec: number;
  bannerText: string | null;
}

function makeHudSnapshot(world: WorldState, bannerText: string | null): HudSnapshot {
  return {
    chamberIndex: world.chamberIndex,
    chamberName: world.chamber.name,
    chamberSubtitle: world.chamber.subtitle,
    currentEra: world.player.currentEra,
    activeLens: world.activeLens,
    unlockedLenses: world.chamber.unlockedLenses,
    maxBubbles: world.chamber.maxBubbles,
    activeBubbles: world.bubbles
      .filter((b) => b.phase !== 'returning')
      .map((b) => ({ era: b.era })),
    relicCollected: world.relicCollected,
    relicFloorless: world.relicFloorless,
    chamberTime: Math.floor(world.chamberTime),
    deaths: world.deaths,
    parTimeSec: world.chamber.parTimeSec,
    bannerText,
  };
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export default function App() {
  const initialParams = useRef<{ autostart: boolean; chamber: number } | null>(null);
  if (!initialParams.current) {
    const params = new URLSearchParams(window.location.search);
    const rawChamber = parseInt(params.get('chamber') ?? '0', 10);
    const chamber = Number.isFinite(rawChamber)
      ? Math.max(0, Math.min(CHAMBERS.length - 1, rawChamber))
      : 0;
    initialParams.current = {
      autostart: params.get('autostart') === '1',
      chamber,
    };
  }

  const [progress, setProgress] = useState<SavedProgress>(() => loadProgress());
  const [screen, setScreen] = useState<GameScreen>(() =>
    initialParams.current!.autostart ? 'playing' : 'title'
  );
  const [showChambers, setShowChambers] = useState(false);
  const [showSpriteSheet, setShowSpriteSheet] = useState(false);
  const [showLore, setShowLore] = useState(false);
  const [activeDialogue, setActiveDialogue] = useState<{ npcId: NpcId; era: Era } | null>(null);
  const [titleImgError, setTitleImgError] = useState(false);
  const [audioActivated, setAudioActivated] = useState<boolean>(() =>
    Boolean(initialParams.current?.autostart)
  );
  const [audioStatus, setAudioStatus] = useState<AudioStatus>({
    unlocked: false,
    musicFetchedCount: 0,
    musicDecodedCount: 0,
    musicTotal: 3,
    musicReady: false,
  });
  const [victorySnapshot, setVictorySnapshot] = useState<{
    chamberIndex: number;
    chamberName: string;
    clearTime: number;
    bestTime: number;
    deaths: number;
    relicCollected: boolean;
    relicFloorless: boolean;
    parTimeSec: number;
    isFinalChamber: boolean;
  } | null>(null);

  const worldRef = useRef<WorldState>(createWorldState(initialParams.current!.chamber));
  const rendererRef = useRef<ChronolapseRenderer | null>(null);
  const audioRef = useRef<ChronolapseAudio | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const titleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const screenRef = useRef<GameScreen>(screen);
  const progressRef = useRef<SavedProgress>(progress);
  const bannerRef = useRef<{ text: string | null; timer: number }>({ text: null, timer: 0 });
  const keysHeldRef = useRef<Set<string>>(new Set());
  const pendingRef = useRef({
    jumpJustPressed: false,
    jumpJustReleased: false,
    throwJustPressed: false,
    recallJustPressed: false,
    lensToggleJustPressed: false,
    lensPastJustPressed: false,
    lensFutureJustPressed: false,
  });

  const [hud, setHud] = useState<HudSnapshot>(() =>
    makeHudSnapshot(worldRef.current, null)
  );

  const audioActivatedRef = useRef<boolean>(audioActivated);
  const mutedRef = useRef<boolean>(progress.muted);
  const activeDialogueRef = useRef<{ npcId: NpcId; era: Era } | null>(activeDialogue);
  const showLoreRef = useRef<boolean>(showLore);

  useEffect(() => {
    activeDialogueRef.current = activeDialogue;
  }, [activeDialogue]);

  useEffect(() => {
    showLoreRef.current = showLore;
  }, [showLore]);

  useEffect(() => {
    audioActivatedRef.current = audioActivated;
    mutedRef.current = progress.muted;
    document.body.dataset.audio = !audioActivated
      ? 'locked'
      : progress.muted
        ? 'silent'
        : 'active';
    document.body.dataset.musicReady = audioStatus.musicReady ? '1' : '0';
  }, [audioActivated, audioStatus.musicReady, progress.muted]);

  useEffect(() => {
    screenRef.current = screen;
    document.body.dataset.state = screen === 'victory' ? 'gameover' : screen;
    const audio = audioRef.current;
    if (audio) {
      const shouldPlayMusic =
        audioActivated &&
        (screen === 'title' || screen === 'playing' || screen === 'paused');
      audio.setMusicActive(shouldPlayMusic);
    }
  }, [screen, audioActivated]);

  useEffect(() => {
    progressRef.current = progress;
    saveProgress(progress);
  }, [progress]);

  const clearInputs = useCallback(() => {
    keysHeldRef.current.clear();
    pendingRef.current.jumpJustPressed = false;
    pendingRef.current.jumpJustReleased = false;
    pendingRef.current.throwJustPressed = false;
    pendingRef.current.recallJustPressed = false;
    pendingRef.current.lensToggleJustPressed = false;
    pendingRef.current.lensPastJustPressed = false;
    pendingRef.current.lensFutureJustPressed = false;
  }, []);

  const announceChamber = useCallback((idx: number) => {
    const ch = getChamberDef(idx);
    let text = `${idx + 1}. ${ch.name}`;
    if (idx === 2) text = 'Future Lens Unlocked · Q or 2';
    if (idx === 3) text = 'Dual-Bubble Unlocked · Hold 2 Eras';
    bannerRef.current = { text, timer: 2.6 };
  }, []);

  const syncBodyData = useCallback((world: WorldState) => {
    document.body.dataset.chamber = String(world.chamberIndex);
    document.body.dataset.era = world.player.currentEra;
    document.body.dataset.lens = world.activeLens;
    document.body.dataset.bubbles = String(world.bubbles.filter((b) => b.phase !== 'returning').length);
    document.body.dataset.relic = world.relicCollected ? '1' : '0';
  }, []);

  const startChamber = useCallback(
    (idx: number) => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      const next = createWorldState(idx);
      worldRef.current = next;
      clearInputs();
      announceChamber(idx);
      setShowChambers(false);
      setShowLore(false);
      setActiveDialogue(null);
      setVictorySnapshot(null);
      setScreen('playing');
      setHud(makeHudSnapshot(next, bannerRef.current.text));
      syncBodyData(next);
      audioRef.current?.unlock();
      audioRef.current?.setEra(next.player.currentEra);
      audioRef.current?.setMusicActive(true);
      setAudioActivated(true);
    },
    [announceChamber, clearInputs, syncBodyData]
  );

  const handleRestartChamber = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    resetChamberState(worldRef.current, false);
    clearInputs();
    announceChamber(worldRef.current.chamberIndex);
    setVictorySnapshot(null);
    setActiveDialogue(null);
    setScreen('playing');
    setHud(makeHudSnapshot(worldRef.current, bannerRef.current.text));
    audioRef.current?.unlock();
    audioRef.current?.setMusicActive(true);
  }, [announceChamber, clearInputs]);

  const handleActivateAudio = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.unlock();
      audio.setMuted(false);
      audio.setEra(screenRef.current === 'title' ? 'present' : worldRef.current.player.currentEra);
      audio.setMusicActive(true);
    }
    setProgress((prev) => (prev.muted ? { ...prev, muted: false } : prev));
    setAudioActivated(true);
  }, []);

  const handleContinueSilently = useCallback(() => {
    audioRef.current?.setMuted(true);
    audioRef.current?.setMusicActive(false);
    setProgress((prev) => (prev.muted ? prev : { ...prev, muted: true }));
    setAudioActivated(true);
  }, []);

  const handleToggleMute = useCallback(() => {
    audioRef.current?.unlock();
    setProgress((prev) => {
      const nextMuted = !prev.muted;
      audioRef.current?.setMuted(nextMuted);
      if (!nextMuted) {
        audioRef.current?.setMusicActive(true);
        setAudioActivated(true);
      }
      return { ...prev, muted: nextMuted };
    });
  }, []);

  const handleTogglePause = useCallback(() => {
    setScreen((curr) => {
      if (curr === 'playing') {
        clearInputs();
        return 'paused';
      }
      if (curr === 'paused') {
        clearInputs();
        return 'playing';
      }
      return curr;
    });
  }, [clearInputs]);

  const handleReturnTitle = useCallback(() => {
    clearInputs();
    setVictorySnapshot(null);
    setShowChambers(false);
    setShowLore(false);
    setActiveDialogue(null);
    audioRef.current?.setEra('present');
    setScreen('title');
  }, [clearInputs]);

  const handleCloseDialogue = useCallback(() => {
    setActiveDialogue(null);
    clearInputs();
  }, [clearInputs]);

  const openNpcDialogue = useCallback((npcId: NpcId, era: Era) => {
    const { resolvedEra } = resolveNpcEraRecord(npcId, era);
    clearInputs();
    setActiveDialogue({ npcId, era: resolvedEra });
    audioRef.current?.unlock();
    audioRef.current?.playDialogueOpen(resolvedEra);
    setProgress((prev) => {
      const k = loreKey(npcId, resolvedEra);
      if (prev.discoveredLore[k]) return prev;
      return {
        ...prev,
        discoveredLore: { ...prev.discoveredLore, [k]: true },
      };
    });
  }, [clearInputs]);

  const handleLensClick = useCallback((era: LensEra) => {
    if (screenRef.current !== 'playing' || activeDialogueRef.current) return;
    switchLens(worldRef.current, era);
    audioRef.current?.unlock();
    setHud(makeHudSnapshot(worldRef.current, bannerRef.current.text));
  }, []);

  // Init audio & renderer once, eagerly prefetching ambient music ArrayBuffers
  useEffect(() => {
    rendererRef.current = new ChronolapseRenderer();
    const audio = new ChronolapseAudio(progressRef.current.muted);
    audioRef.current = audio;
    const unsubscribe = audio.onStatusChange((status) => {
      setAudioStatus(status);
    });
    audio.preloadAssets();
    if (screenRef.current === 'playing') {
      announceChamber(worldRef.current.chamberIndex);
    }
    syncBodyData(worldRef.current);
    return () => {
      unsubscribe();
      audio.dispose();
    };
  }, [announceChamber, syncBodyData]);

  // Subtle ambient dust motes on Title Screen canvas
  useEffect(() => {
    if (screen !== 'title') return;
    const canvas = titleCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motes = Array.from({ length: 42 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 1 + Math.random() * 2.2,
      vx: -4 + Math.random() * 8,
      vy: 6 + Math.random() * 14,
      p: Math.random() * Math.PI * 2,
      gold: Math.random() > 0.35,
    }));

    let raf = 0;
    let last = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (const m of motes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.y > window.innerHeight + 10) {
          m.y = -10;
          m.x = Math.random() * window.innerWidth;
        }
        const a = 0.2 + 0.45 * (Math.sin(now * 0.0018 + m.p) * 0.5 + 0.5);
        ctx.globalAlpha = a;
        ctx.fillStyle = m.gold ? '#f6d179' : '#7cf7c3';
        const px = Math.round(m.x);
        const py = Math.round(m.y);
        const sz = m.r > 2.2 ? 4 : 2;
        ctx.fillRect(px, py, sz, sz);
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [screen]);

  // Global keyboard & focus-loss handlers
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;

      if (screenRef.current === 'title') {
        if (showSpriteSheet || showLoreRef.current) return;
        if (code === 'Enter' || code === 'Space') {
          e.preventDefault();
          if (!audioActivatedRef.current) {
            handleActivateAudio();
            return;
          }
          startChamber(
            initialParams.current?.autostart
              ? initialParams.current.chamber
              : Math.min(progressRef.current.highestUnlocked, CHAMBERS.length - 1)
          );
        }
        return;
      }

      if (activeDialogueRef.current || showLoreRef.current) {
        return;
      }

      if (code === 'KeyM') {
        e.preventDefault();
        handleToggleMute();
        return;
      }

      if (code === 'Escape' || code === 'KeyP') {
        if (screenRef.current === 'playing' || screenRef.current === 'paused') {
          e.preventDefault();
          handleTogglePause();
        }
        return;
      }

      if (code === 'KeyR' && (screenRef.current === 'playing' || screenRef.current === 'paused')) {
        e.preventDefault();
        handleRestartChamber();
        return;
      }

      if (screenRef.current === 'victory') {
        if (code === 'Enter' || code === 'Space') {
          e.preventDefault();
          const idx = worldRef.current.chamberIndex;
          startChamber(idx < CHAMBERS.length - 1 ? idx + 1 : 0);
        }
        return;
      }

      if (screenRef.current !== 'playing') return;

      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space' ||
        code === 'Tab'
      ) {
        e.preventDefault();
      }

      audioRef.current?.unlock();

      if (!keysHeldRef.current.has(code)) {
        if (code === 'KeyE') {
          const nearby = getNearbyNpc(worldRef.current);
          if (nearby) {
            e.preventDefault();
            openNpcDialogue(nearby.placement.id, nearby.era);
            return;
          }
        }
        if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') {
          pendingRef.current.jumpJustPressed = true;
        }
        if (code === 'KeyJ' || code === 'KeyE' || code === 'KeyF') {
          pendingRef.current.throwJustPressed = true;
        }
        if (code === 'KeyK' || code === 'ShiftLeft' || code === 'ShiftRight') {
          pendingRef.current.recallJustPressed = true;
        }
        if (code === 'KeyQ' || code === 'Tab') {
          pendingRef.current.lensToggleJustPressed = true;
        }
        if (code === 'Digit1') {
          pendingRef.current.lensPastJustPressed = true;
        }
        if (code === 'Digit2') {
          pendingRef.current.lensFutureJustPressed = true;
        }
      }
      keysHeldRef.current.add(code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      keysHeldRef.current.delete(code);
      if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') {
        pendingRef.current.jumpJustReleased = true;
      }
    };

    const onBlur = () => clearInputs();
    const onVisibility = () => {
      if (document.hidden) clearInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [
    clearInputs,
    handleActivateAudio,
    handleRestartChamber,
    handleToggleMute,
    handleTogglePause,
    openNpcDialogue,
    showSpriteSheet,
    startChamber,
  ]);

  // Isolated 60fps Canvas Loop (zero React re-renders per frame!)
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cssW = container.clientWidth || window.innerWidth;
    let cssH = container.clientHeight || window.innerHeight;

    const resize = () => {
      cssW = Math.max(1, container.clientWidth);
      cssH = Math.max(1, container.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const screenToWorld = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const renderer = rendererRef.current!;
      const tf = renderer.getViewportTransform(cssW, cssH);
      const vx = (clientX - rect.left - tf.offsetX) / tf.scale;
      const vy = (clientY - rect.top - tf.offsetY) / tf.scale;
      return {
        x: vx + worldRef.current.cameraX,
        y: vy + worldRef.current.cameraY,
      };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (screenRef.current !== 'playing') return;
      const pt = screenToWorld(e.clientX, e.clientY);
      worldRef.current.aimWorldX = pt.x;
      worldRef.current.aimWorldY = pt.y;
      worldRef.current.usingMouseAim = true;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (screenRef.current !== 'playing' || activeDialogueRef.current || showLoreRef.current) return;
      audioRef.current?.unlock();
      const pt = screenToWorld(e.clientX, e.clientY);
      worldRef.current.aimWorldX = pt.x;
      worldRef.current.aimWorldY = pt.y;
      worldRef.current.usingMouseAim = true;
      if (e.button === 2) {
        pendingRef.current.recallJustPressed = true;
      } else if (e.button === 0) {
        pendingRef.current.throwJustPressed = true;
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      if (screenRef.current === 'playing') {
        e.preventDefault();
      }
    };

    const onWheel = () => {
      if (screenRef.current !== 'playing') return;
      pendingRef.current.lensToggleJustPressed = true;
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('contextmenu', onContextMenu);
    canvas.addEventListener('wheel', onWheel, { passive: true });

    let raf = 0;
    let last = performance.now();
    let lastHudPush = 0;

    const frame = (now: number) => {
      const rawDt = (now - last) / 1000;
      last = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      const world = worldRef.current;
      const renderer = rendererRef.current!;
      const audio = audioRef.current;

      if (screenRef.current === 'playing' && !activeDialogueRef.current && !showLoreRef.current) {
        const held = keysHeldRef.current;
        const pend = pendingRef.current;
        const input: InputState = {
          left: held.has('KeyA') || held.has('ArrowLeft'),
          right: held.has('KeyD') || held.has('ArrowRight'),
          up: held.has('KeyW') || held.has('ArrowUp'),
          down: held.has('KeyS') || held.has('ArrowDown'),
          jumpHeld: held.has('Space') || held.has('KeyW') || held.has('ArrowUp'),
          jumpJustPressed: pend.jumpJustPressed,
          jumpJustReleased: pend.jumpJustReleased,
          throwJustPressed: pend.throwJustPressed,
          recallJustPressed: pend.recallJustPressed,
          lensToggleJustPressed: pend.lensToggleJustPressed,
          lensPastJustPressed: pend.lensPastJustPressed,
          lensFutureJustPressed: pend.lensFutureJustPressed,
        };
        pend.jumpJustPressed = false;
        pend.jumpJustReleased = false;
        pend.throwJustPressed = false;
        pend.recallJustPressed = false;
        pend.lensToggleJustPressed = false;
        pend.lensPastJustPressed = false;
        pend.lensFutureJustPressed = false;

        stepWorld(world, input, dt);

        if (bannerRef.current.timer > 0) {
          bannerRef.current.timer -= dt;
          if (bannerRef.current.timer <= 0) {
            bannerRef.current.text = null;
          }
        }

        const events = drainEvents(world);
        for (const ev of events) {
          renderer.spawnParticlesForEvent(ev);
          audio?.playEvent(ev);
          if (ev.type === 'era_shift' && ev.era) {
            audio?.setEra(ev.era);
          }
          if (ev.type === 'portal') {
            // Save progress and transition cleanly to victory/stage-clear modal after brief beat
            const cIdx = world.chamberIndex;
            const clearTime = world.chamberTime;
            setProgress((prev) => {
              const prevBest = prev.bestTimes[cIdx];
              const nextBest = prevBest === undefined ? clearTime : Math.min(prevBest, clearTime);
              const prevRelic = prev.relics[cIdx];
              const nextRelic = {
                collected: Boolean(prevRelic?.collected || world.relicCollected),
                floorless: Boolean(prevRelic?.floorless || world.relicFloorless),
              };
              return {
                ...prev,
                highestUnlocked: Math.max(prev.highestUnlocked, Math.min(CHAMBERS.length - 1, cIdx + 1)),
                bestTimes: { ...prev.bestTimes, [cIdx]: nextBest },
                relics: { ...prev.relics, [cIdx]: nextRelic },
              };
            });
            const prevBest = progressRef.current.bestTimes[cIdx];
            const bestTime = prevBest === undefined ? clearTime : Math.min(prevBest, clearTime);
            setVictorySnapshot({
              chamberIndex: cIdx,
              chamberName: world.chamber.name,
              clearTime,
              bestTime,
              deaths: world.deaths,
              relicCollected: world.relicCollected,
              relicFloorless: world.relicFloorless,
              parTimeSec: world.chamber.parTimeSec,
              isFinalChamber: cIdx >= CHAMBERS.length - 1,
            });
          }
        }

        // Show victory modal after brief 0.45s celebration beat
        if (world.chamberCleared && world.clearTimer >= 0.45 && screenRef.current === 'playing') {
          setScreen('victory');
        }

        renderer.stepParticles(dt);
        syncBodyData(world);

        // Push discrete HUD updates at ~10 Hz (never 60Hz reconciliation!)
        if (now - lastHudPush >= 95 || events.length > 0) {
          lastHudPush = now;
          setHud(makeHudSnapshot(world, bannerRef.current.text));
        }
      } else if (screenRef.current === 'playing' && activeDialogueRef.current) {
        // Keep bubbles shimmering, dust drifting, and NPC idle animations breathing while reading
        world.time += dt;
        renderer.stepParticles(dt);
      }

      if (screenRef.current !== 'title') {
        renderer.render(ctx, world, cssW, cssH, {
          discoveredLore: progressRef.current.discoveredLore,
          hideNpcPrompt: Boolean(activeDialogueRef.current),
        });
      }

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('wheel', onWheel);
    };
  }, [syncBodyData]);

  const futureUnlocked = hud.unlockedLenses.includes('future');
  const continueIndex = Math.min(progress.highestUnlocked, CHAMBERS.length - 1);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090d13]">
      {/* Isolated Gameplay Canvas Container */}
      <div
        ref={containerRef}
        className={`absolute inset-0 ${screen === 'title' ? 'invisible' : 'visible'}`}
      >
        <canvas
          ref={canvasRef}
          data-testid="game-canvas"
          className="block w-full h-full cursor-crosshair pixelated"
        />
      </div>

      {/* ── TITLE SCREEN ── */}
      {screen === 'title' && (
        <div
          className="absolute inset-0 z-20 flex flex-col justify-between overflow-hidden bg-[#0e131a]"
          onClick={
            !audioActivated
              ? (e) => {
                  const target = e.target as HTMLElement;
                  if (target.closest('button')) return;
                  handleActivateAudio();
                }
              : undefined
          }
        >
          {/* Bespoke 16-bit Pixel-Art Key-Art Backdrop with CSS fallback */}
          {!titleImgError ? (
            <img
              src="/src/assets/images/title_bg_pixel_1798391460684.jpg"
              alt="16-bit pixel art collapsing museum hall framed through a floating brass astrolabe revealing sunlit marble and lush overgrowth"
              referrerPolicy="no-referrer"
              onError={() => setTitleImgError(true)}
              className="absolute inset-0 w-full h-full object-cover object-center pixelated"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#0d1520] via-[#1c2838] to-[#1a3a2f]" />
          )}

          {/* Measured left-third twilight scrim for crisp SVG lockup legibility */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(95deg, rgba(10,14,20,0.88) 0%, rgba(10,14,20,0.62) 38%, rgba(10,14,20,0.10) 70%, rgba(10,14,20,0.28) 100%)',
            }}
          />

          {/* Ambient drifting gold/jade dust motes */}
          <canvas
            ref={titleCanvasRef}
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          />

          {/* Top-right mute button once audio gate is dismissed */}
          <div className="relative z-10 flex justify-end p-6 min-h-[88px]">
            {audioActivated && (
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={progress.muted ? 'Unmute audio' : 'Mute audio'}
                className="hud-btn w-10 h-10 flex items-center justify-center rounded-md border border-[#d9a441]/40 bg-[#0d131c]/75 text-[#f2e7ce] hover:border-[#f6d179] cursor-pointer"
              >
                <SoundIcon muted={progress.muted} />
              </button>
            )}
          </div>

          {/* Left-third Hero Lockup over calm negative space */}
          <div className="relative z-10 flex-1 flex items-center px-8 sm:px-14 lg:px-20">
            <div className="max-w-xl w-full">
              <ChronolapseLogo className="w-full max-w-[540px] h-auto mb-3" />

              <p className="font-pixel-body text-[15px] text-[#d5deea] leading-relaxed mb-7 pl-1 max-w-sm hud-text-stroke">
                Throw a stained-glass Time-Bubble across a fractured museum to reshape stone, vines, and momentum.
              </p>

              {!audioActivated ? (
                <div className="pl-1 flex flex-col items-start gap-3">
                  <button
                    type="button"
                    data-audio-gate="true"
                    onClick={handleActivateAudio}
                    className="title-cta pixel-btn-gold flex items-center gap-3 px-7 py-3 bg-[#e2b14d] text-[#11151d] font-display text-xs tracking-wider border-2 border-[#fff2c2]/90 hover:bg-[#f0c563] cursor-pointer whitespace-nowrap"
                  >
                    <SoundIcon muted={false} />
                    <span>Tap to Enable Audio</span>
                  </button>
                  <div className="flex flex-wrap items-center gap-4 text-xs font-pixel-body">
                    <span className="text-[#cbd5e1]/90 hud-text-stroke">
                      {audioStatus.musicReady
                        ? 'Ambient museum score ready'
                        : `Loading ambience… ${audioStatus.musicFetchedCount}/${audioStatus.musicTotal}`}
                    </span>
                    <button
                      type="button"
                      data-audio-silent="true"
                      onClick={handleContinueSilently}
                      className="text-[#94a3b8] hover:text-[#fff2c2] underline underline-offset-4 cursor-pointer"
                    >
                      Enter silently
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2.5 pl-1">
                  <button
                    type="button"
                    data-start="true"
                    onClick={() =>
                      startChamber(
                        initialParams.current?.autostart
                          ? initialParams.current.chamber
                          : continueIndex
                      )
                    }
                    className="title-cta pixel-btn-gold px-7 py-2.5 bg-[#e2b14d] text-[#11151d] font-display text-xs tracking-wider border-2 border-[#fff2c2]/80 hover:bg-[#f0c563] cursor-pointer whitespace-nowrap"
                  >
                    {progress.highestUnlocked > 0 ? 'Continue' : 'Play'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowChambers((v) => !v)}
                    className="title-cta pixel-btn-dark px-5 py-2.5 bg-[#111822]/90 text-[#e8ecf2] font-display text-xs border-2 border-[#cbd5e1]/30 hover:border-[#e2b14d] cursor-pointer whitespace-nowrap"
                  >
                    Chambers
                  </button>

                  <button
                    type="button"
                    data-lore-btn="true"
                    onClick={() => setShowLore(true)}
                    className="title-cta pixel-btn-dark px-4 py-2.5 bg-[#111822]/90 text-[#a2f5cf] font-display text-xs border-2 border-[#54d19f]/45 hover:border-[#c8ffea] cursor-pointer whitespace-nowrap"
                  >
                    Lore {getDiscoveredLoreCount(progress.discoveredLore)}/{getTotalLoreMemories()}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowSpriteSheet(true)}
                    className="title-cta pixel-btn-dark px-4 py-2.5 bg-[#111822]/90 text-[#f6d179] font-display text-xs border-2 border-[#d9a441]/45 hover:border-[#fff2c2] cursor-pointer whitespace-nowrap"
                  >
                    Sprite Sheet
                  </button>
                </div>
              )}

              {showChambers && (
                <div className="modal-enter mt-5 pl-1 grid grid-cols-1 gap-1.5 max-w-md">
                  {CHAMBERS.map((ch) => {
                    const best = progress.bestTimes[ch.index];
                    const relic = progress.relics[ch.index]?.collected;
                    const lensTag =
                      ch.maxBubbles === 2
                        ? 'Past · Future · Dual'
                        : ch.unlockedLenses.includes('future')
                          ? 'Past · Future'
                          : 'Past Lens';
                    return (
                      <button
                        key={ch.index}
                        type="button"
                        onClick={() => startChamber(ch.index)}
                        className="pixel-panel flex items-center justify-between gap-3 px-3.5 py-2 border-2 bg-[#121923]/94 border-[#d9a441]/45 text-left text-sm text-[#eef0f3] hover:border-[#f6d179] hover:bg-[#192331] cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-pixel-body font-semibold text-sm">
                            <span className="font-mono-num text-[#e2b14d] mr-2 text-xs">
                              {ch.index + 1}.
                            </span>
                            {ch.name}
                          </div>
                          <div className="text-[11px] text-[#94a3b8] pl-5 font-pixel-body">
                            {lensTag}
                          </div>
                        </div>
                        <span className="flex items-center gap-2 shrink-0 text-[11px] font-mono-num text-[#cbd5e1]">
                          {relic && <RelicIcon collected />}
                          {best !== undefined ? formatClock(best) : 'Play'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Flat borderless bottom control hint line */}
          <div className="relative z-10 px-8 sm:px-14 lg:px-20 pb-6">
            <p className="text-xs text-[#cbd5e1]/85 tracking-wide font-pixel-body hud-text-stroke">
              {!audioActivated
                ? 'Tap anywhere or press Enter to awaken the museum ambience'
                : 'A/D Move · Space Jump · Click/J Throw Bubble · Right-Click/K Recall · Q Switch Lens · Esc Pause'}
            </p>
          </div>
          {showSpriteSheet && <SpriteSheetModal onClose={() => setShowSpriteSheet(false)} />}
        </div>
      )}

      {/* ── PLAYING HUD (Perimeter corners only, zero backdrop-filter, >= 85% clear!) ── */}
      {(screen === 'playing' || screen === 'paused') && (
        <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-5">
          <div className="flex items-start justify-between gap-4">
            {/* Top-left: Chamber + Lens selector + Bubble Sockets */}
            <div className="flex flex-col gap-2 pointer-events-auto">
              <div className="pixel-panel flex items-center gap-2.5 bg-[#0e141e]/88 border-2 border-[#d9a441]/50 px-3 py-1.5">
                <span className="font-mono-num text-[11px] text-[#e2b14d] font-bold">
                  {hud.chamberIndex + 1}/{CHAMBERS.length}
                </span>
                <span className="font-display text-xs text-[#fff5dc] tracking-wide whitespace-nowrap">
                  {hud.chamberName}
                </span>
                <span aria-hidden="true" className="text-[#64748b]">·</span>
                <span className="text-[10px] font-display uppercase tracking-wider text-[#cbd5e1]">
                  {hud.currentEra}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {/* Past Lens button */}
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    handleLensClick('past');
                  }}
                  aria-label="Select Past Lens"
                  className={`hud-btn flex items-center gap-1.5 px-2.5 py-1.5 border-2 text-[11px] font-display cursor-pointer ${
                    hud.activeLens === 'past'
                      ? 'pixel-panel bg-[#2a2112]/94 border-[#f6d179] text-[#fff2c2]'
                      : 'pixel-btn-dark bg-[#0e141e]/84 border-[#d9a441]/35 text-[#cbd5e1]'
                  }`}
                >
                  <LensSunIcon active={hud.activeLens === 'past'} />
                  <span>Past</span>
                  <span className="font-mono-num text-[10px] opacity-75">1</span>
                </button>

                {/* Future Lens button (locks visibly until Chamber 3) */}
                <button
                  type="button"
                  tabIndex={-1}
                  disabled={!futureUnlocked}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    handleLensClick('future');
                  }}
                  aria-label={futureUnlocked ? 'Select Future Lens' : 'Future Lens locked'}
                  className={`hud-btn flex items-center gap-1.5 px-2.5 py-1.5 border-2 text-[11px] font-display ${
                    !futureUnlocked
                      ? 'bg-[#0e141e]/65 border-[#334155]/60 text-[#64748b] cursor-not-allowed'
                      : hud.activeLens === 'future'
                        ? 'pixel-panel bg-[#112c24]/95 border-[#6ee7b7] text-[#d9ffef] cursor-pointer'
                        : 'pixel-btn-dark bg-[#0e141e]/84 border-[#54d19f]/35 text-[#cbd5e1] cursor-pointer'
                  }`}
                >
                  <LensLeafIcon active={hud.activeLens === 'future'} locked={!futureUnlocked} />
                  <span>Future</span>
                  {futureUnlocked && <span className="font-mono-num text-[10px] opacity-75">2</span>}
                </button>

                {/* Active Bubble Sockets */}
                <div
                  className="pixel-panel flex items-center gap-1.5 px-2.5 py-1.5 bg-[#0e141e]/85 border-2 border-[#64748b]/40"
                  aria-label={`${hud.activeBubbles.length} of ${hud.maxBubbles} active bubbles`}
                >
                  {Array.from({ length: hud.maxBubbles }).map((_, i) => {
                    const b = hud.activeBubbles[i];
                    return <BubbleSocketIcon key={i} filled={Boolean(b)} era={b?.era} />;
                  })}
                </div>
              </div>
            </div>

            {/* Top-right: Timer + Relic + Utility Icon Buttons */}
            <div className="flex items-center gap-2 pointer-events-auto">
              <div className="pixel-panel flex items-center gap-3 px-3 py-1.5 bg-[#0e141e]/88 border-2 border-[#64748b]/45 text-[#eef0f3]">
                <div className="flex items-center gap-1.5">
                  <RelicIcon collected={hud.relicCollected} />
                  <span className="text-[10px] font-display uppercase tracking-wider text-[#cbd5e1]">
                    {hud.relicCollected ? (hud.relicFloorless ? 'Floorless' : 'Relic') : '0/1'}
                  </span>
                </div>
                <span aria-hidden="true" className="text-[#475569]">|</span>
                <span className="font-mono-num text-sm font-bold text-[#fff2c2] hud-text-stroke">
                  {formatClock(hud.chamberTime)}
                </span>
              </div>

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleToggleMute();
                }}
                aria-label={progress.muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
                className="hud-btn pixel-btn-dark w-9 h-9 flex items-center justify-center bg-[#0e141e]/88 border-2 border-[#64748b]/45 text-[#e2e8f0] hover:border-[#f6d179] cursor-pointer"
              >
                <SoundIcon muted={progress.muted} />
              </button>

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleRestartChamber();
                }}
                aria-label="Restart chamber (R)"
                className="hud-btn pixel-btn-dark w-9 h-9 flex items-center justify-center bg-[#0e141e]/88 border-2 border-[#64748b]/45 text-[#e2e8f0] hover:border-[#f6d179] cursor-pointer"
              >
                <RestartIcon />
              </button>

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleTogglePause();
                }}
                aria-label="Pause game (Esc)"
                className="hud-btn pixel-btn-dark w-9 h-9 flex items-center justify-center bg-[#0e141e]/88 border-2 border-[#64748b]/45 text-[#e2e8f0] hover:border-[#f6d179] cursor-pointer"
              >
                <PauseIcon />
              </button>
            </div>
          </div>

          {/* Ephemeral Chamber / Unlock Toast Banner (top-center, auto-clears after 2.6s) */}
          {hud.bannerText && screen === 'playing' && (
            <div className="fixed top-5 left-1/2 -translate-x-1/2 pointer-events-none z-20">
              <div className="pixel-panel px-5 py-2 bg-[#0d131d]/92 border-2 border-[#e2b14d]/70 text-[#fff0be] font-display text-xs tracking-wider whitespace-nowrap">
                {hud.bannerText}
              </div>
            </div>
          )}

          {/* Subtle bottom-left key reminder (only while playing & not speaking) */}
          {screen === 'playing' && !activeDialogue && (
            <div className="flex items-end justify-between">
              <p className="text-xs font-pixel-body text-[#cbd5e1]/75 tracking-wide hud-text-stroke">
                A/D Move · Space Jump · E Talk · Click/J Throw · Right-Click/K Recall
                {futureUnlocked ? ' · Q/2 Future' : ''}
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── ACTIVE NPC DIALOGUE BOX ── */}
      {screen === 'playing' && activeDialogue && (
        <DialogueBox
          npcId={activeDialogue.npcId}
          era={activeDialogue.era}
          discoveredLore={progress.discoveredLore}
          onAdvanceAudio={(era) => audioRef.current?.playDialogueAdvance(era)}
          onClose={handleCloseDialogue}
        />
      )}

      {/* ── MERIDIAN ARCHIVE LORE MODAL ── */}
      {showLore && (
        <LoreModal
          discoveredLore={progress.discoveredLore}
          onClose={() => setShowLore(false)}
        />
      )}

      {/* ── PAUSE MODAL ── */}
      {screen === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090d13]/76">
          <div className="modal-enter pixel-panel w-full max-w-sm mx-4 bg-[#121923] border-2 border-[#d9a441]/60 p-6">
            <h2 className="font-display text-xl text-[#fff2c2] tracking-wider mb-1">
              Paused
            </h2>
            <p className="text-xs font-pixel-body text-[#94a3b8] mb-5">
              Chamber {hud.chamberIndex + 1} · {hud.chamberName}
            </p>

            <div className="grid grid-cols-2 gap-3 mb-6">
              <div className="bg-[#0d121a] border border-white/15 p-3">
                <div className="text-[10px] font-display uppercase tracking-wider text-[#94a3b8]">Time</div>
                <div className="font-mono-num text-lg font-bold text-[#fff2c2]">
                  {formatClock(hud.chamberTime)}
                </div>
              </div>
              <div className="bg-[#0d121a] border border-white/15 p-3">
                <div className="text-[10px] font-display uppercase tracking-wider text-[#94a3b8]">Rewinds</div>
                <div className="font-mono-num text-lg font-bold text-[#eef0f3]">
                  {hud.deaths}
                </div>
              </div>
            </div>

            <div className="mb-5">
              <div className="text-[10px] font-display uppercase tracking-wider text-[#94a3b8] mb-2">
                Chambers
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {CHAMBERS.map((ch) => {
                  const active = ch.index === hud.chamberIndex;
                  const relic = progress.relics[ch.index]?.collected;
                  return (
                    <button
                      key={ch.index}
                      type="button"
                      onClick={() => startChamber(ch.index)}
                      aria-label={`Jump to chamber ${ch.index + 1}: ${ch.name}`}
                      className={`py-2 border-2 font-mono-num text-xs font-bold cursor-pointer ${
                        active
                          ? 'pixel-btn-gold bg-[#e2b14d] border-[#fff2c2] text-[#11151d]'
                          : 'pixel-btn-dark bg-[#0d121a] border-white/20 text-[#cbd5e1] hover:border-[#d9a441]'
                      }`}
                    >
                      {ch.index + 1}
                      {relic ? '★' : ''}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handleTogglePause}
                className="title-cta pixel-btn-gold w-full py-2.5 bg-[#e2b14d] border-2 border-[#fff2c2]/80 text-[#11151d] font-display text-xs tracking-wider hover:bg-[#f0c563] cursor-pointer"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => setShowLore(true)}
                className="title-cta pixel-btn-dark w-full py-2.5 bg-[#122624] text-[#a2f5cf] font-display text-xs border-2 border-[#54d19f]/50 hover:border-[#c8ffea] cursor-pointer"
              >
                Lore Archive ({getDiscoveredLoreCount(progress.discoveredLore)}/{getTotalLoreMemories()})
              </button>
              <button
                type="button"
                onClick={handleRestartChamber}
                className="title-cta pixel-btn-dark w-full py-2.5 bg-[#1c2533] text-[#eef0f3] font-display text-xs border-2 border-white/20 hover:border-[#d9a441] cursor-pointer"
              >
                Restart Chamber
              </button>
              <button
                type="button"
                onClick={handleReturnTitle}
                className="title-cta w-full py-2 text-[#94a3b8] font-pixel-body text-sm hover:text-[#eef0f3] cursor-pointer"
              >
                Return to Title
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── VICTORY / CHAMBER CLEAR MODAL ── */}
      {screen === 'victory' && victorySnapshot && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090d13]/78">
          <div className="modal-enter pixel-panel w-full max-w-md mx-4 bg-[#121923] border-2 border-[#e2b14d]/70 p-6">
            <h2 className="font-display text-xl text-[#fff2c2] tracking-wider mb-1">
              {victorySnapshot.isFinalChamber ? 'Museum Escaped' : 'Chamber Restored'}
            </h2>
            <p className="text-xs font-pixel-body text-[#cbd5e1] mb-5">
              Chamber {victorySnapshot.chamberIndex + 1} · {victorySnapshot.chamberName}
            </p>

            <div className="grid grid-cols-3 gap-2.5 mb-6">
              <div className="bg-[#0d121a] border border-white/15 p-3">
                <div className="text-[10px] font-display uppercase tracking-wider text-[#94a3b8]">Time</div>
                <div className="font-mono-num text-base font-bold text-[#fff2c2]">
                  {formatClock(victorySnapshot.clearTime)}
                </div>
                <div className="font-mono-num text-[10px] text-[#64748b]">
                  Best {formatClock(victorySnapshot.bestTime)}
                </div>
              </div>
              <div className="bg-[#0d121a] border border-white/15 p-3">
                <div className="text-[10px] font-display uppercase tracking-wider text-[#94a3b8]">Relic</div>
                <div className="font-pixel-body text-sm font-semibold text-[#f6d179] mt-1">
                  {victorySnapshot.relicCollected
                    ? victorySnapshot.relicFloorless
                      ? 'Floorless'
                      : 'Claimed'
                    : 'Missed'}
                </div>
              </div>
              <div className="bg-[#0d121a] border border-white/15 p-3">
                <div className="text-[10px] font-display uppercase tracking-wider text-[#94a3b8]">Rewinds</div>
                <div className="font-mono-num text-base font-bold text-[#eef0f3]">
                  {victorySnapshot.deaths}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                data-start="true"
                onClick={() =>
                  startChamber(
                    victorySnapshot.isFinalChamber ? 0 : victorySnapshot.chamberIndex + 1
                  )
                }
                className="title-cta pixel-btn-gold w-full py-2.5 bg-[#e2b14d] border-2 border-[#fff2c2]/80 text-[#11151d] font-display text-xs tracking-wider hover:bg-[#f0c563] cursor-pointer"
              >
                {victorySnapshot.isFinalChamber ? 'Play Again' : 'Next Chamber'}
              </button>
              <button
                type="button"
                onClick={() => startChamber(victorySnapshot.chamberIndex)}
                className="title-cta pixel-btn-dark w-full py-2.5 bg-[#1c2533] text-[#eef0f3] font-display text-xs border-2 border-white/20 hover:border-[#d9a441] cursor-pointer"
              >
                Replay Chamber
              </button>
              <button
                type="button"
                onClick={handleReturnTitle}
                className="title-cta w-full py-2 text-[#94a3b8] font-pixel-body text-sm hover:text-[#eef0f3] cursor-pointer"
              >
                Return to Title
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
