import type { Era, WorldEvent } from './types';

/**
 * Sample-backed CC0 SFX engine + 3-stem CC0 ambient museum soundtrack.
 * - Music: Three seamless 78s CC0 1.0 stereo ambient loops in /public/music/
 *   (ambient_past.ogg, ambient_present.ogg, ambient_future.ogg) — zero synthetic music fallback.
 * - Raw ArrayBuffers prefetch before user gesture via preloadAssets() so ambient audio
 *   starts nearly instantly when the player taps to activate sound.
 * - SFX: 38 bundled CC0 1.0 Public Domain .ogg foley samples in /public/sfx/
 *   with round-robin take variation, subtle pitch jitter, and short procedural foley fallback.
 */

export const MUSIC_MANIFEST: Record<Era, string> = {
  past: '/music/ambient_past.ogg',
  present: '/music/ambient_present.ogg',
  future: '/music/ambient_future.ogg',
};

export const SFX_MANIFEST = {
  step_stone: ['/sfx/step_stone_0.ogg', '/sfx/step_stone_1.ogg', '/sfx/step_stone_2.ogg'],
  step_past: ['/sfx/step_past_0.ogg', '/sfx/step_past_1.ogg', '/sfx/step_past_2.ogg'],
  step_future: ['/sfx/step_future_0.ogg', '/sfx/step_future_1.ogg', '/sfx/step_future_2.ogg'],
  jump: ['/sfx/jump_0.ogg', '/sfx/jump_1.ogg'],
  land: ['/sfx/land_0.ogg', '/sfx/land_1.ogg'],
  throw: ['/sfx/throw.ogg'],
  recall: ['/sfx/recall.ogg'],
  lens_past: ['/sfx/lens_past.ogg'],
  lens_future: ['/sfx/lens_future.ogg'],
  shift_glass: ['/sfx/shift_glass_0.ogg', '/sfx/shift_glass_1.ogg'],
  shift_bell: ['/sfx/shift_bell.ogg'],
  bounce: ['/sfx/bounce_0.ogg', '/sfx/bounce_1.ogg'],
  bounce_spring: ['/sfx/bounce_spring.ogg'],
  freeze: ['/sfx/freeze.ogg'],
  unfreeze: ['/sfx/unfreeze.ogg'],
  smash: ['/sfx/smash_0.ogg', '/sfx/smash_1.ogg'],
  plate_gate: ['/sfx/plate_gate.ogg'],
  turret_windup: ['/sfx/turret_windup.ogg'],
  turret_fire: ['/sfx/turret_fire.ogg'],
  spore: ['/sfx/spore_0.ogg', '/sfx/spore_1.ogg'],
  relic: ['/sfx/relic_0.ogg'],
  relic_chime: ['/sfx/relic_chime.ogg'],
  death_glass: ['/sfx/death_glass.ogg'],
  death_rewind: ['/sfx/death_rewind.ogg'],
  portal_bell: ['/sfx/portal_bell.ogg'],
  portal_fanfare: ['/sfx/portal_fanfare.ogg'],
} as const;

export type SfxGroup = keyof typeof SFX_MANIFEST;

export interface AudioStatus {
  unlocked: boolean;
  musicFetchedCount: number;
  musicDecodedCount: number;
  musicTotal: number;
  musicReady: boolean;
}

const ERAS: readonly Era[] = ['past', 'present', 'future'];

export class ChronolapseAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private stemGains: Record<Era, GainNode> | null = null;
  private muted = false;
  private musicActive = false;
  private currentEra: Era = 'present';
  private started = false;
  private noiseBuffer: AudioBuffer | null = null;
  private lastShiftSfxMs = 0;

  private buffers = new Map<SfxGroup, AudioBuffer[]>();
  private lastTake = new Map<SfxGroup, number>();
  private sfxRawCache = new Map<string, ArrayBuffer>();
  private sfxFetchStarted = false;
  private sfxDecodeStarted = new Set<string>();

  private musicSources: Partial<Record<Era, AudioBufferSourceNode>> = {};
  private musicRawCache: Partial<Record<Era, ArrayBuffer>> = {};
  private musicFetchPromises: Partial<Record<Era, Promise<ArrayBuffer | null>>> = {};
  private musicFetched: Record<Era, boolean> = { past: false, present: false, future: false };
  private musicDecoding: Record<Era, boolean> = { past: false, present: false, future: false };
  private musicLoaded: Record<Era, boolean> = { past: false, present: false, future: false };

  private statusListeners = new Set<(status: AudioStatus) => void>();
  private disposed = false;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  public getStatus(): AudioStatus {
    const musicFetchedCount = ERAS.filter((e) => this.musicFetched[e]).length;
    const musicDecodedCount = ERAS.filter((e) => this.musicLoaded[e]).length;
    return {
      unlocked: this.started,
      musicFetchedCount,
      musicDecodedCount,
      musicTotal: ERAS.length,
      musicReady: musicFetchedCount === ERAS.length,
    };
  }

  public onStatusChange(listener: (status: AudioStatus) => void): () => void {
    this.statusListeners.add(listener);
    listener(this.getStatus());
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  private emitStatus(): void {
    if (this.disposed) return;
    const snapshot = this.getStatus();
    for (const listener of this.statusListeners) {
      listener(snapshot);
    }
  }

  /**
   * Prefetch raw ArrayBuffers without requiring an AudioContext gesture.
   * Calling this on mount ensures ambient music begins almost instantaneously
   * when the player taps to enable audio.
   */
  public preloadAssets(): void {
    if (this.disposed) return;

    for (const era of ERAS) {
      if (this.musicFetchPromises[era] || this.musicLoaded[era]) continue;
      const url = MUSIC_MANIFEST[era];
      this.musicFetchPromises[era] = fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((arr) => {
          if (this.disposed || !arr) return null;
          this.musicFetched[era] = true;
          this.musicRawCache[era] = arr;
          this.emitStatus();
          if (this.ctx) {
            this.decodeAndStartMusicEra(era);
          }
          return arr;
        })
        .catch(() => null);
    }

    if (!this.sfxFetchStarted) {
      this.sfxFetchStarted = true;
      (Object.keys(SFX_MANIFEST) as SfxGroup[]).forEach((group) => {
        for (const url of SFX_MANIFEST[group]) {
          fetch(url)
            .then((res) => (res.ok ? res.arrayBuffer() : null))
            .then((arr) => {
              if (this.disposed || !arr) return;
              if (this.ctx) {
                this.decodeSfxUrl(group, url, arr);
              } else {
                this.sfxRawCache.set(url, arr);
              }
            })
            .catch(() => {
              // Ignore fetch failures; short procedural SFX fallback handles playback
            });
        }
      });
    }
  }

  public unlock(): void {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.preloadAssets();
      for (const era of ERAS) {
        this.decodeAndStartMusicEra(era);
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.56;
    this.masterGain.connect(this.ctx.destination);

    // Separate buses so real foley SFX sit cleanly above the ambient soundtrack
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.85;
    this.musicGain.connect(this.masterGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 1.0;
    this.sfxGain.connect(this.masterGain);

    // Start stem gains at 0 so the ambient soundtrack fades in cleanly with zero pop
    this.stemGains = {
      past: this.ctx.createGain(),
      present: this.ctx.createGain(),
      future: this.ctx.createGain(),
    };
    this.stemGains.past.gain.value = 0;
    this.stemGains.present.gain.value = 0;
    this.stemGains.future.gain.value = 0;

    this.stemGains.past.connect(this.musicGain);
    this.stemGains.present.connect(this.musicGain);
    this.stemGains.future.connect(this.musicGain);

    // Pre-generate short white noise buffer for fallback procedural foley
    const bufLen = Math.floor(this.ctx.sampleRate * 0.4);
    this.noiseBuffer = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this.started = true;
    this.emitStatus();

    // Begin/continue fetching if unlock happened before preloadAssets finished
    this.preloadAssets();

    // Decode all cached ambient music & SFX buffers immediately
    for (const era of ERAS) {
      this.decodeAndStartMusicEra(era);
    }
    this.flushCachedSfx();
  }

  private decodeAndStartMusicEra(era: Era): void {
    if (!this.ctx || !this.stemGains || this.disposed) return;
    if (this.musicLoaded[era] || this.musicDecoding[era]) return;
    const raw = this.musicRawCache[era];
    if (!raw) return;

    // Consume cached buffer so decodeAudioData never sees a detached ArrayBuffer
    delete this.musicRawCache[era];
    this.musicDecoding[era] = true;

    const ctx = this.ctx;
    const stemGains = this.stemGains;

    ctx
      .decodeAudioData(raw)
      .then((decoded) => {
        if (this.disposed || this.musicSources[era]) return;
        const src = ctx.createBufferSource();
        src.buffer = decoded;
        src.loop = true;

        // Slight individual gain trim so all three ambient eras balance naturally
        const trim = ctx.createGain();
        trim.gain.value = era === 'present' ? 0.92 : 0.82;
        src.connect(trim);
        trim.connect(stemGains[era]);
        src.start(0);

        this.musicSources[era] = src;
        this.musicLoaded[era] = true;
        this.emitStatus();

        if (this.musicActive) {
          this.applyEraCrossfade(this.currentEra, 0.45);
        }
      })
      .catch(() => {
        this.musicDecoding[era] = false;
      });
  }

  private flushCachedSfx(): void {
    if (!this.ctx || this.disposed) return;
    (Object.keys(SFX_MANIFEST) as SfxGroup[]).forEach((group) => {
      for (const url of SFX_MANIFEST[group]) {
        const cached = this.sfxRawCache.get(url);
        if (cached) {
          this.sfxRawCache.delete(url);
          this.decodeSfxUrl(group, url, cached);
        }
      }
    });
  }

  private decodeSfxUrl(group: SfxGroup, url: string, raw: ArrayBuffer): void {
    if (!this.ctx || this.disposed || this.sfxDecodeStarted.has(url)) return;
    this.sfxDecodeStarted.add(url);

    let loaded = this.buffers.get(group);
    if (!loaded) {
      loaded = [];
      this.buffers.set(group, loaded);
    }
    const targetList = loaded;

    this.ctx
      .decodeAudioData(raw)
      .then((decoded) => {
        if (decoded && !this.disposed) {
          targetList.push(decoded);
        }
      })
      .catch(() => {
        // Silently ignore decode failures — short procedural foley fallback handles playback
      });
  }

  private playSample(
    group: SfxGroup,
    volume = 0.65,
    rate = 1,
    jitter = 0.06,
    delaySec = 0,
    specificIndex?: number
  ): boolean {
    if (!this.ctx || !this.sfxGain) return false;
    const list = this.buffers.get(group);
    if (!list || list.length === 0) return false;

    let idx = 0;
    if (specificIndex !== undefined) {
      idx = specificIndex % list.length;
    } else if (list.length > 1) {
      const prev = this.lastTake.get(group) ?? -1;
      idx = Math.floor(Math.random() * list.length);
      if (idx === prev) idx = (idx + 1) % list.length;
    }
    this.lastTake.set(group, idx);

    const src = this.ctx.createBufferSource();
    src.buffer = list[idx];
    const randRate = jitter > 0 ? 1 + (Math.random() * 2 - 1) * jitter : 1;
    src.playbackRate.setValueAtTime(Math.max(0.4, Math.min(2.4, rate * randRate)), this.ctx.currentTime + delaySec);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, this.ctx.currentTime + delaySec);

    src.connect(gain);
    gain.connect(this.sfxGain);
    src.start(this.ctx.currentTime + delaySec);
    return true;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      const t = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(t);
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.56, t, 0.05);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playDialogueOpen(era: Era): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const rate = era === 'future' ? 1.18 : era === 'past' ? 1.02 : 0.84;
    if (!this.playSample('shift_bell', 0.34, rate, 0.03)) {
      const f = era === 'future' ? 660 : era === 'past' ? 520 : 380;
      this.toneSweep(this.ctx.currentTime, f, f * 1.12, 0.16, 'sine', 0.06);
    }
  }

  public playDialogueAdvance(era: Era): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const rate = era === 'future' ? 1.32 : era === 'past' ? 1.16 : 0.96;
    if (!this.playSample('shift_bell', 0.18, rate, 0.05)) {
      const f = era === 'future' ? 780 : era === 'past' ? 620 : 460;
      this.toneSweep(this.ctx.currentTime, f, f, 0.06, 'sine', 0.03);
    }
  }

  public setMusicActive(active: boolean): void {
    this.musicActive = active;
    if (this.ctx && this.stemGains) {
      this.applyEraCrossfade(this.currentEra, active ? 0.38 : 0.25);
    }
  }

  public setEra(era: Era): void {
    if (era === this.currentEra) return;
    this.currentEra = era;
    if (this.musicActive) {
      this.applyEraCrossfade(era, 0.28);
    }
  }

  private applyEraCrossfade(era: Era, tau: number): void {
    if (!this.ctx || !this.stemGains) return;
    const t = this.ctx.currentTime;
    const targetPast = this.musicActive ? (era === 'past' ? 0.85 : 0.06) : 0;
    const targetPresent = this.musicActive ? (era === 'present' ? 0.82 : 0.08) : 0;
    const targetFuture = this.musicActive ? (era === 'future' ? 0.84 : 0.05) : 0;
    this.stemGains.past.gain.setTargetAtTime(targetPast, t, tau);
    this.stemGains.present.gain.setTargetAtTime(targetPresent, t, tau);
    this.stemGains.future.gain.setTargetAtTime(targetFuture, t, tau);
  }



  public playEvent(ev: WorldEvent): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;

    switch (ev.type) {
      case 'jump': {
        const ok = this.playSample('jump', 0.42, 1.15, 0.08);
        this.toneSweep(t, 240 * jitter, 420 * jitter, 0.09, 'triangle', ok ? 0.045 : 0.11);
        break;
      }
      case 'land': {
        if (!this.playSample('land', 0.48, 0.98, 0.09)) {
          this.toneSweep(t, 125 * jitter, 62, 0.09, 'sine', 0.13);
        }
        break;
      }
      case 'footstep': {
        const era = ev.era ?? 'present';
        const group: SfxGroup =
          era === 'past' ? 'step_past' : era === 'future' ? 'step_future' : 'step_stone';
        if (!this.playSample(group, era === 'future' ? 0.34 : 0.28, era === 'past' ? 1.14 : 1.0, 0.09)) {
          this.playNoiseBurst(t, era === 'past' ? 1800 : era === 'future' ? 680 : 1150, 0.045, 0.05);
        }
        break;
      }
      case 'object_shift': {
        const nowMs = performance.now();
        if (nowMs - this.lastShiftSfxMs < 95) break;
        this.lastShiftSfxMs = nowMs;
        const rate = ev.era === 'future' ? 1.18 : ev.era === 'past' ? 1.0 : 0.82;
        const glassOk = this.playSample('shift_glass', 0.36, rate, 0.06);
        this.playSample('shift_bell', 0.22, rate, 0.04, 0.02);
        if (!glassOk) {
          const base = ev.era === 'future' ? 659.25 : ev.era === 'past' ? 587.33 : 392.0;
          this.toneSweep(t, base * jitter, base * 1.25 * jitter, 0.22, 'sine', 0.085);
        }
        break;
      }
      case 'throw': {
        const isFuture = ev.era === 'future';
        const ok = this.playSample('throw', 0.44, isFuture ? 1.14 : 0.96, 0.05);
        this.playSample(isFuture ? 'lens_future' : 'lens_past', 0.36, 1.08, 0.04, 0.015);
        if (!ok) {
          const base = isFuture ? 390 : 315;
          this.playNoiseBurst(t, 950, 0.17, 0.09);
          this.toneSweep(t, base * jitter, base * 2.1 * jitter, 0.18, 'sine', 0.13);
        }
        break;
      }
      case 'recall': {
        if (!this.playSample('recall', 0.42, 1.04, 0.05)) {
          this.playNoiseBurst(t, 1400, 0.12, 0.06);
          this.toneSweep(t, 680 * jitter, 290 * jitter, 0.16, 'sine', 0.11);
        }
        break;
      }
      case 'lens': {
        const isFuture = ev.era === 'future';
        if (!this.playSample(isFuture ? 'lens_future' : 'lens_past', 0.48, 1.0, 0.04)) {
          this.toneSweep(t, isFuture ? 520 : 440, isFuture ? 780 : 620, 0.12, 'triangle', 0.09);
        }
        break;
      }
      case 'bounce': {
        const ok1 = this.playSample('bounce', 0.62, 1.08, 0.08);
        const ok2 = this.playSample('bounce_spring', 0.36, 1.02, 0.05);
        if (!ok1 && !ok2) {
          this.toneSweep(t, 190 * jitter, 620 * jitter, 0.22, 'sine', 0.18);
        }
        break;
      }
      case 'freeze': {
        if (!this.playSample('freeze', 0.56, 1.15, 0.03)) {
          this.toneSweep(t, 920, 1280, 0.14, 'sine', 0.09);
        }
        break;
      }
      case 'unfreeze': {
        if (!this.playSample('unfreeze', 0.46, 0.92, 0.05)) {
          this.toneSweep(t, 620, 280, 0.12, 'sine', 0.07);
        }
        break;
      }
      case 'smash': {
        const ok1 = this.playSample('smash', 0.72, 0.92, 0.06, 0, 0);
        const ok2 = this.playSample('smash', 0.58, 0.85, 0.06, 0.02, 1);
        if (!ok1 && !ok2) {
          this.toneSweep(t, 140, 38, 0.34, 'sawtooth', 0.22);
        }
        break;
      }
      case 'plate': {
        if (!this.playSample('plate_gate', 0.52, 1.0, 0.04)) {
          this.toneSweep(t, 330, 495, 0.18, 'triangle', 0.12);
        }
        break;
      }
      case 'turret_windup': {
        if (!this.playSample('turret_windup', 0.38, 1.05, 0.03)) {
          this.toneSweep(t, 280, 960, 0.48, 'sawtooth', 0.045);
        }
        break;
      }
      case 'turret_fire': {
        if (!this.playSample('turret_fire', 0.48, 0.95, 0.06)) {
          this.toneSweep(t, 760, 190, 0.22, 'square', 0.11);
        }
        break;
      }
      case 'spore_burst': {
        if (!this.playSample('spore', 0.38, 0.96, 0.09)) {
          this.toneSweep(t, 170 * jitter, 75, 0.24, 'sawtooth', 0.06);
        }
        break;
      }
      case 'relic': {
        const ok = this.playSample('relic', 0.65, 1.0, 0);
        this.playSample('relic_chime', 0.58, 1.12, 0, 0.04);
        if (!ok) {
          this.toneSweep(t, 587.33, 587.33, 0.18, 'triangle', 0.16);
          this.toneSweep(t + 0.08, 739.99, 739.99, 0.18, 'triangle', 0.16);
          this.toneSweep(t + 0.16, 880.0, 880.0, 0.28, 'triangle', 0.18);
        }
        break;
      }
      case 'death': {
        const ok1 = this.playSample('death_glass', 0.58, 0.92, 0.05);
        const ok2 = this.playSample('death_rewind', 0.5, 0.96, 0.04, 0.03);
        if (!ok1 && !ok2) {
          this.toneSweep(t, 440, 110, 0.32, 'sawtooth', 0.12);
        }
        break;
      }
      case 'portal': {
        const ok1 = this.playSample('portal_bell', 0.62, 1.0, 0);
        const ok2 = this.playSample('portal_fanfare', 0.64, 1.0, 0, 0.08);
        if (!ok1 && !ok2) {
          this.toneSweep(t, 440, 659.25, 0.25, 'triangle', 0.16);
          this.toneSweep(t + 0.1, 587.33, 880, 0.35, 'sine', 0.18);
        }
        break;
      }
      case 'era_shift':
        break;
    }
  }

  private toneSweep(
    t: number,
    f0: number,
    f1: number,
    dur: number,
    type: OscillatorType,
    vol: number
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 !== f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + Math.min(0.015, dur * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private playNoiseBurst(t: number, cutoffHz: number, dur: number, vol: number): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(cutoffHz, t);
    filter.Q.setValueAtTime(1.1, t);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + Math.min(0.015, dur * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  public dispose(): void {
    this.disposed = true;
    this.statusListeners.clear();
    for (const era of ERAS) {
      try {
        this.musicSources[era]?.stop();
      } catch {
        // Ignore if already stopped
      }
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
