import React, { useEffect, useRef, useState } from 'react';
import { loreKey, NPC_LORE, resolveNpcEraRecord, type NpcId } from '../game/lore';
import { getNpcSpriteAtlas } from '../game/npcSprites';
import type { Era } from '../game/types';

interface DialogueBoxProps {
  npcId: NpcId;
  era: Era;
  discoveredLore: Record<string, true>;
  onAdvanceAudio?: (era: Era) => void;
  onClose: () => void;
}

export function DialogueBox({
  npcId,
  era,
  discoveredLore,
  onAdvanceAudio,
  onClose,
}: DialogueBoxProps) {
  const { resolvedEra, record } = resolveNpcEraRecord(npcId, era);
  const def = NPC_LORE[npcId];
  const [lineIndex, setLineIndex] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const portraitCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const line = record.lines[lineIndex] ?? record.lines[0];
  const fullText = line.text;
  const isTyping = charCount < fullText.length;

  // Reset cursor when switching NPC or era
  useEffect(() => {
    setLineIndex(0);
    setCharCount(0);
  }, [npcId, resolvedEra]);

  // Render crisp 24x24 pixel portrait onto canvas
  useEffect(() => {
    const canvas = portraitCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const atlas = getNpcSpriteAtlas();
    const portrait = atlas[npcId][resolvedEra].portrait;
    ctx.drawImage(portrait, 0, 0, portrait.width, portrait.height, 0, 0, canvas.width, canvas.height);
  }, [npcId, resolvedEra]);

  // Gentle typewriter reveal
  useEffect(() => {
    if (charCount >= fullText.length) return;
    const id = window.setTimeout(() => {
      setCharCount((c) => Math.min(fullText.length, c + 2));
    }, 22);
    return () => window.clearTimeout(id);
  }, [charCount, fullText.length]);

  const handleAdvance = () => {
    if (isTyping) {
      setCharCount(fullText.length);
      return;
    }
    if (lineIndex + 1 < record.lines.length) {
      onAdvanceAudio?.(resolvedEra);
      setLineIndex((i) => i + 1);
      setCharCount(0);
    } else {
      onClose();
    }
  };

  // Expose keyboard advance handler cleanly via window listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        handleAdvance();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  });

  const borderColor =
    resolvedEra === 'past'
      ? 'border-[#f6d179]'
      : resolvedEra === 'future'
        ? 'border-[#6ee7b7]'
        : 'border-[#94a3b8]';
  const accentText =
    resolvedEra === 'past'
      ? 'text-[#f6d179]'
      : resolvedEra === 'future'
        ? 'text-[#7cf7c3]'
        : 'text-[#e2e8f0]';
  const eraLabel =
    resolvedEra === 'past' ? 'Past' : resolvedEra === 'future' ? 'Future' : 'Present';

  const discoveredForNpc = def.availableEras.filter(
    (e) => discoveredLore[loreKey(npcId, e)]
  ).length;

  return (
    <div
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-30 w-[min(760px,calc(100vw-28px))] pointer-events-auto"
      data-dialogue-open="true"
      data-dialogue-npc={npcId}
      data-dialogue-era={resolvedEra}
    >
      <div
        onClick={handleAdvance}
        className={`modal-enter pixel-panel bg-[#0c121c]/96 border-2 ${borderColor} p-3.5 sm:p-4 flex gap-3.5 sm:gap-4 items-stretch cursor-pointer select-none`}
      >
        {/* Crisp pixel-art speaker portrait */}
        <div className="shrink-0 w-[76px] h-[76px] sm:w-[88px] sm:h-[88px] bg-[#080d14] flex items-center justify-center">
          <canvas
            ref={portraitCanvasRef}
            width={24}
            height={24}
            className="w-full h-full pixelated"
            aria-label={`${record.displayName} portrait`}
          />
        </div>

        {/* Text column */}
        <div className="flex-1 min-w-0 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className={`font-display text-xs sm:text-sm tracking-wide truncate ${accentText}`}>
                  {record.displayName}
                </span>
                <span className="text-[10px] font-display uppercase tracking-wider px-1.5 py-0.5 bg-[#162030] text-[#cbd5e1] border border-white/15">
                  {eraLabel}
                </span>
              </div>
              <span className="font-mono-num text-[10px] text-[#94a3b8] shrink-0">
                Memory {discoveredForNpc}/{def.availableEras.length}
              </span>
            </div>

            <p className="font-pixel-body text-[15px] sm:text-[16px] leading-snug text-[#f1f5f9] min-h-[42px]">
              {fullText.slice(0, charCount)}
              {isTyping && <span className={`inline-block w-2 h-3.5 ml-0.5 align-middle bg-current ${accentText}`} />}
            </p>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2 mt-1 border-t border-white/10">
            <span className="font-pixel-body text-[11px] text-[#94a3b8] truncate">
              {record.role}
            </span>
            <span className={`font-display text-[10px] uppercase tracking-wider shrink-0 ${accentText}`}>
              {isTyping
                ? 'E · Reveal'
                : lineIndex + 1 < record.lines.length
                  ? `E · Next (${lineIndex + 1}/${record.lines.length})`
                  : 'E · Close'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
