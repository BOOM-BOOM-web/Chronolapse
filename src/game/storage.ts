import type { SavedProgress } from './types';

const STORAGE_KEY = 'chronolapse_progress_v1';

export function createDefaultProgress(): SavedProgress {
  return {
    highestUnlocked: 0,
    bestTimes: {},
    relics: {},
    discoveredLore: {},
    muted: false,
  };
}

export function loadProgress(): SavedProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    return {
      highestUnlocked:
        typeof parsed.highestUnlocked === 'number' && parsed.highestUnlocked >= 0
          ? parsed.highestUnlocked
          : 0,
      bestTimes: parsed.bestTimes && typeof parsed.bestTimes === 'object' ? parsed.bestTimes : {},
      relics: parsed.relics && typeof parsed.relics === 'object' ? parsed.relics : {},
      discoveredLore:
        parsed.discoveredLore && typeof parsed.discoveredLore === 'object'
          ? parsed.discoveredLore
          : {},
      muted: Boolean(parsed.muted),
    };
  } catch {
    return createDefaultProgress();
  }
}

export function saveProgress(progress: SavedProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota or sandbox errors
  }
}
