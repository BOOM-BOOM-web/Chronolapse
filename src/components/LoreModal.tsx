import React, { useEffect, useRef } from 'react';
import {
  getDiscoveredLoreCount,
  getTotalLoreMemories,
  loreKey,
  NPC_LIST,
  type NpcId,
} from '../game/lore';
import { getNpcSpriteAtlas } from '../game/npcSprites';
import type { Era } from '../game/types';

function PortraitThumb({
  npcId,
  era,
  locked,
}: {
  npcId: NpcId;
  era: Era;
  locked: boolean;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 24, 24);
    if (locked) {
      ctx.fillStyle = '#0f1622';
      ctx.fillRect(0, 0, 24, 24);
      ctx.fillStyle = '#253142';
      ctx.fillRect(9, 6, 6, 6);
      ctx.fillRect(6, 13, 12, 8);
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, 0, 24, 1);
      ctx.fillRect(0, 23, 24, 1);
      ctx.fillRect(0, 0, 1, 24);
      ctx.fillRect(23, 0, 1, 24);
      return;
    }
    const portrait = getNpcSpriteAtlas()[npcId][era].portrait;
    ctx.drawImage(portrait, 0, 0);
  }, [npcId, era, locked]);

  return (
    <canvas
      ref={ref}
      width={24}
      height={24}
      className="w-11 h-11 shrink-0 pixelated"
      aria-hidden="true"
    />
  );
}

interface LoreModalProps {
  discoveredLore: Record<string, true>;
  onClose: () => void;
}

export function LoreModal({ discoveredLore, onClose }: LoreModalProps) {
  const found = getDiscoveredLoreCount(discoveredLore);
  const total = getTotalLoreMemories();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const archiveSummary =
    found >= total
      ? 'Full Record Restored: Orin cracked the First Pendulum to hide the Meridian from the Unraveling. Now both memory and growth step out into morning.'
      : found >= 6
        ? 'Emerging Truth: The museum did not fail by accident. The five Paradox Relics are Anchor-Shards holding a sanctuary of borrowed seconds.'
        : found >= 1
          ? 'Partial Record: Cast your Time-Bubble directly onto museum residents to uncover who they were in the Past—and what they become in the Future.'
          : 'Speak with the five keepers across the museum ([E]) and catch them inside your Time-Bubble to piece together why the Meridian stopped.';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#070b11]/84 p-4"
      onClick={onClose}
      data-lore-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="modal-enter pixel-panel w-full max-w-3xl max-h-[88vh] flex flex-col bg-[#101722] border-2 border-[#d9a441]/70 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-white/15 bg-[#0c121b]">
          <div>
            <h2 className="font-display text-lg text-[#fff2c2] tracking-wider">
              Meridian Archive
            </h2>
            <p className="font-pixel-body text-xs text-[#94a3b8] mt-0.5">
              Memories Recovered · <span className="font-mono-num text-[#f6d179]">{found}/{total}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn-dark px-3.5 py-1.5 bg-[#192332] border-2 border-white/20 text-xs font-display text-[#e2e8f0] hover:border-[#f6d179] cursor-pointer"
          >
            Close
          </button>
        </div>

        {/* Dynamic overarching story synthesis */}
        <div className="px-5 py-3 bg-[#151e2c] border-b border-white/10">
          <p className="font-pixel-body text-sm text-[#e8ecf2] leading-snug">
            {archiveSummary}
          </p>
        </div>

        {/* Resident entries */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 gap-3.5">
          {NPC_LIST.map((npc) => {
            const npcFound = npc.availableEras.filter(
              (era) => discoveredLore[loreKey(npc.id, era)]
            ).length;
            return (
              <div
                key={npc.id}
                className="bg-[#0b1018] border border-white/15 p-3.5"
              >
                <div className="flex items-center justify-between gap-3 mb-2.5">
                  <div>
                    <div className="font-display text-xs text-[#fff2c2] tracking-wide">
                      Chamber {npc.chamberIndex + 1} · {npc.baseName}
                    </div>
                    <div className="font-pixel-body text-xs text-[#94a3b8]">
                      {npc.title}
                    </div>
                  </div>
                  <span className="font-mono-num text-[11px] text-[#f6d179]">
                    {npcFound}/{npc.availableEras.length}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {npc.availableEras.map((era) => {
                    const unlocked = Boolean(discoveredLore[loreKey(npc.id, era)]);
                    const rec = npc.eras[era]!;
                    const eraColor =
                      era === 'past'
                        ? 'text-[#f6d179] border-[#d9a441]/45'
                        : era === 'future'
                          ? 'text-[#7cf7c3] border-[#54d19f]/45'
                          : 'text-[#cbd5e1] border-[#64748b]/45';
                    return (
                      <div
                        key={era}
                        className={`flex gap-2.5 p-2.5 bg-[#121924] border ${unlocked ? eraColor : 'border-white/10 text-[#64748b]'}`}
                      >
                        <PortraitThumb npcId={npc.id} era={era} locked={!unlocked} />
                        <div className="min-w-0">
                          <div className="font-display text-[10px] uppercase tracking-wider mb-1">
                            {era}
                          </div>
                          <p className="font-pixel-body text-xs leading-snug text-[#e2e8f0]">
                            {unlocked
                              ? rec.journalQuote
                              : era === 'present'
                                ? 'Speak in Chamber ' + (npc.chamberIndex + 1)
                                : `Reveal with ${era === 'past' ? 'Past' : 'Future'} bubble`}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
