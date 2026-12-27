import React, { useEffect, useRef, useState } from 'react';
import {
  ARCHIVIST_ANIMS,
  ARCHIVIST_ATLAS_COLS,
  ARCHIVIST_ATLAS_ROWS,
  ARCHIVIST_CELL_H,
  ARCHIVIST_CELL_W,
  buildArchivistSpriteSheet,
  type ArchivistSpriteSheet,
} from '../game/pixelSprites';
import type { LensEra } from '../game/types';

interface SpriteSheetModalProps {
  onClose: () => void;
}

const ZOOM = 3;

export function SpriteSheetModal({ onClose }: SpriteSheetModalProps) {
  const [lens, setLens] = useState<LensEra>('past');
  const [showGrid, setShowGrid] = useState(true);
  const sheetCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewRefs = useRef<Array<HTMLCanvasElement | null>>([]);
  const builtSheetRef = useRef<ArchivistSpriteSheet | null>(null);

  // Build & render main atlas canvas whenever lens or grid changes
  useEffect(() => {
    const sheet = buildArchivistSpriteSheet(lens);
    builtSheetRef.current = sheet;
    const canvas = sheetCanvasRef.current;
    if (!canvas) return;
    const w = sheet.cols * sheet.cellW * ZOOM;
    const h = sheet.rows * sheet.cellH * ZOOM;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, w, h);

    // Subtle dark checkerboard so transparent cells read clearly
    for (let ry = 0; ry < sheet.rows; ry++) {
      for (let rx = 0; rx < sheet.cols; rx++) {
        const alt = (rx + ry) % 2 === 0;
        ctx.fillStyle = alt ? '#131b26' : '#0f1620';
        ctx.fillRect(
          rx * sheet.cellW * ZOOM,
          ry * sheet.cellH * ZOOM,
          sheet.cellW * ZOOM,
          sheet.cellH * ZOOM
        );
      }
    }

    ctx.drawImage(sheet.canvas, 0, 0, sheet.canvas.width, sheet.canvas.height, 0, 0, w, h);

    if (showGrid) {
      ctx.strokeStyle = 'rgba(226, 177, 77, 0.25)';
      ctx.lineWidth = 1;
      for (let c = 0; c <= sheet.cols; c++) {
        const x = c * sheet.cellW * ZOOM + 0.5;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let r = 0; r <= sheet.rows; r++) {
        const y = r * sheet.cellH * ZOOM + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    }
  }, [lens, showGrid]);

  // Animated live preview strip for each row
  useEffect(() => {
    let raf = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const sheet = builtSheetRef.current;
      const elapsed = (now - start) / 1000;
      if (sheet) {
        ARCHIVIST_ANIMS.forEach((spec, idx) => {
          const canvas = previewRefs.current[idx];
          if (!canvas) return;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.imageSmoothingEnabled = false;
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          const frameIdx = Math.floor(elapsed * spec.fps) % spec.frames;
          ctx.drawImage(
            sheet.canvas,
            frameIdx * sheet.cellW,
            spec.row * sheet.cellH,
            sheet.cellW,
            sheet.cellH,
            0,
            0,
            canvas.width,
            canvas.height
          );
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [lens]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleDownloadPng = () => {
    const sheet = builtSheetRef.current ?? buildArchivistSpriteSheet(lens);
    const link = document.createElement('a');
    link.download = `chronolapse-archivist-${lens}.png`;
    link.href = sheet.canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#070b10]/88 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Archivist Character Sprite Sheet"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-enter pixel-panel w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-[#121923] border-2 border-[#d9a441]/60 p-5 sm:p-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 mb-5 border-b border-[#d9a441]/25">
          <div>
            <h2 className="font-display text-lg sm:text-xl text-[#fff2c2] tracking-wider">
              Archivist Sprite Sheet
            </h2>
            <p className="text-xs text-[#94a3b8] mt-1 font-pixel-body">
              {ARCHIVIST_ATLAS_COLS * ARCHIVIST_CELL_W}×{ARCHIVIST_ATLAS_ROWS * ARCHIVIST_CELL_H} px atlas · {ARCHIVIST_CELL_W}×{ARCHIVIST_CELL_H} px cells · 18 hand-pixelated frames
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLens('past')}
              className={`px-3 py-1.5 text-xs font-display border cursor-pointer ${
                lens === 'past'
                  ? 'pixel-btn-gold bg-[#e2b14d] border-[#fff2c2] text-[#11151d]'
                  : 'pixel-btn-dark bg-[#0d121a] border-[#d9a441]/30 text-[#cbd5e1] hover:border-[#f6d179]'
              }`}
            >
              Past Gold
            </button>
            <button
              type="button"
              onClick={() => setLens('future')}
              className={`px-3 py-1.5 text-xs font-display border cursor-pointer ${
                lens === 'future'
                  ? 'bg-[#46c995] border-[#c8ffea] text-[#0b1f17] pixel-panel'
                  : 'pixel-btn-dark bg-[#0d121a] border-[#54d19f]/30 text-[#cbd5e1] hover:border-[#6ee7b7]'
              }`}
            >
              Future Jade
            </button>
            <button
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              className="pixel-btn-dark px-3 py-1.5 text-xs font-display border bg-[#0d121a] border-white/20 text-[#cbd5e1] hover:border-[#d9a441]/60 cursor-pointer"
            >
              Grid {showGrid ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="pixel-btn-gold px-3 py-1.5 text-xs font-display border bg-[#e2b14d] border-[#fff2c2] text-[#11151d] hover:bg-[#f0c563] cursor-pointer"
            >
              Download PNG
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sprite sheet"
              className="pixel-btn-dark px-3 py-1.5 text-xs font-display border bg-[#1c2533] border-white/20 text-[#eef0f3] hover:border-[#f6d179] cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>

        {/* Main Atlas + Animated Preview Strip */}
        <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-6 items-start">
          {/* Row Labels + Atlas */}
          <div className="flex items-start gap-3 overflow-x-auto pb-2">
            <div className="flex flex-col shrink-0">
              {ARCHIVIST_ANIMS.map((spec) => (
                <div
                  key={spec.name}
                  style={{ height: `${ARCHIVIST_CELL_H * ZOOM}px` }}
                  className="flex flex-col justify-center items-end pr-1"
                >
                  <span className="font-display text-[11px] text-[#f6d179] leading-tight">
                    {spec.label}
                  </span>
                  <span className="font-mono-num text-[10px] text-[#94a3b8]">
                    {spec.frames}f
                  </span>
                </div>
              ))}
            </div>
            <div className="border-2 border-[#d9a441]/50 bg-[#0b1017] shrink-0">
              <canvas
                ref={sheetCanvasRef}
                data-testid="sprite-sheet-canvas"
                className="block pixelated"
              />
            </div>
          </div>

          {/* Live Animated Cycle Previews */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-3">
            {ARCHIVIST_ANIMS.map((spec, idx) => (
              <div
                key={spec.name}
                className="bg-[#0d121a] border border-white/15 p-3 flex items-center gap-3"
              >
                <div className="w-[48px] h-[64px] shrink-0 flex items-center justify-center bg-[#141d29] border border-[#d9a441]/25">
                  <canvas
                    ref={(el) => {
                      previewRefs.current[idx] = el;
                    }}
                    width={ARCHIVIST_CELL_W * 2}
                    height={ARCHIVIST_CELL_H * 2}
                    className="block pixelated"
                  />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-xs text-[#fff2c2] truncate">
                    {spec.label}
                  </div>
                  <div className="font-mono-num text-[10px] text-[#94a3b8] mt-0.5">
                    Row {spec.row} · {spec.frames}f
                  </div>
                  <div className="font-pixel-body text-[11px] text-[#64748b]">
                    {spec.fps} fps
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
