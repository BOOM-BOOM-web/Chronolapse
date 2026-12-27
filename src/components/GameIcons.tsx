import React from 'react';

export function ChronolapseLogo({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 600 112"
      className={className}
      role="img"
      aria-label="Chronolapse"
      shapeRendering="crispEdges"
    >
      {/* Crisp pixel-art brass astrolabe + hourglass crest left of wordmark */}
      <g transform="translate(12, 16)">
        <rect x="20" y="0" width="40" height="80" fill="#d9a441" />
        <rect x="12" y="8" width="56" height="64" fill="#d9a441" />
        <rect x="4" y="16" width="72" height="48" fill="#d9a441" />
        <rect x="0" y="24" width="80" height="32" fill="#d9a441" />

        <rect x="20" y="4" width="40" height="72" fill="#0f1520" />
        <rect x="12" y="12" width="56" height="56" fill="#0f1520" />
        <rect x="8" y="20" width="64" height="40" fill="#0f1520" />

        {/* Dual-era split tint (Past gold / Future jade) */}
        <rect x="12" y="16" width="28" height="48" fill="#2e2310" />
        <rect x="40" y="16" width="28" height="48" fill="#102b22" />

        {/* Pixel hourglass */}
        <rect x="22" y="16" width="36" height="6" fill="#fff0b8" />
        <rect x="26" y="22" width="28" height="6" fill="#f6d179" />
        <rect x="30" y="28" width="20" height="6" fill="#d9a441" />
        <rect x="36" y="34" width="8" height="12" fill="#fff0b8" />
        <rect x="30" y="46" width="20" height="6" fill="#d9a441" />
        <rect x="26" y="52" width="28" height="6" fill="#f6d179" />
        <rect x="22" y="58" width="36" height="6" fill="#fff0b8" />
        {/* Brass frame caps */}
        <rect x="18" y="14" width="44" height="4" fill="#a77424" />
        <rect x="18" y="62" width="44" height="4" fill="#a77424" />
      </g>

      {/* Bold pixel wordmark */}
      <text
        x="108"
        y="69"
        fontFamily="Silkscreen, monospace"
        fontSize="41"
        fontWeight="700"
        letterSpacing="1"
        fill="#fff5dc"
        stroke="#090d14"
        strokeWidth="6"
        style={{ paintOrder: 'stroke fill' }}
      >
        Chronolapse
      </text>

      {/* Stepped pixel gold rule beneath wordmark */}
      <rect x="110" y="84" width="468" height="4" fill="#d9a441" />
      <rect x="110" y="84" width="468" height="2" fill="#fff0b8" />
      <rect x="340" y="80" width="8" height="12" fill="#f6d179" />
      <rect x="342" y="82" width="4" height="8" fill="#ffffff" />
    </svg>
  );
}

export function LensSunIcon({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="5" y="1" width="6" height="14" fill={active ? '#f6d179' : '#d9a441'} />
      <rect x="1" y="5" width="14" height="6" fill={active ? '#f6d179' : '#d9a441'} />
      <rect x="3" y="3" width="10" height="10" fill={active ? '#d9a441' : '#5e4315'} />
      <rect x="5" y="5" width="6" height="6" fill={active ? '#fff6cf' : '#d9a441'} />
    </svg>
  );
}

export function LensLeafIcon({ active, locked }: { active: boolean; locked: boolean }) {
  if (locked) {
    return (
      <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" shapeRendering="crispEdges" aria-hidden="true">
        <rect x="5" y="2" width="6" height="2" fill="#64748b" />
        <rect x="4" y="4" width="2" height="4" fill="#64748b" />
        <rect x="10" y="4" width="2" height="4" fill="#64748b" />
        <rect x="3" y="7" width="10" height="7" fill="#475569" />
        <rect x="7" y="9" width="2" height="3" fill="#0e141e" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="6" y="2" width="7" height="3" fill={active ? '#c8ffea' : '#54d19f'} />
      <rect x="4" y="5" width="9" height="4" fill={active ? '#7cf7c3' : '#32a878'} />
      <rect x="3" y="9" width="8" height="3" fill={active ? '#54d19f' : '#247555'} />
      <rect x="2" y="12" width="3" height="2" fill={active ? '#c8ffea' : '#54d19f'} />
    </svg>
  );
}

export function BubbleSocketIcon({ filled, era }: { filled: boolean; era?: 'past' | 'future' }) {
  const rim = !filled ? '#4f5d70' : era === 'future' ? '#7cf7c3' : '#f6d179';
  const core = !filled ? '#111824' : era === 'future' ? '#2c996f' : '#c48d31';
  return (
    <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="5" y="1" width="6" height="14" fill={rim} />
      <rect x="1" y="5" width="14" height="6" fill={rim} />
      <rect x="3" y="3" width="10" height="10" fill={rim} />
      <rect x="4" y="4" width="8" height="8" fill={core} />
      {filled && <rect x="5" y="5" width="2" height="2" fill="#ffffff" />}
    </svg>
  );
}

export function RelicIcon({ collected }: { collected: boolean }) {
  const frame = collected ? '#fff2c2' : '#7b8a9e';
  const sand = collected ? '#f6d179' : '#323e4f';
  return (
    <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="3" y="1" width="10" height="2" fill={frame} />
      <rect x="3" y="13" width="10" height="2" fill={frame} />
      <rect x="4" y="3" width="8" height="3" fill={sand} />
      <rect x="6" y="6" width="4" height="4" fill={frame} />
      <rect x="4" y="10" width="8" height="3" fill={sand} />
    </svg>
  );
}

export function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" shapeRendering="crispEdges" fill="currentColor" aria-hidden="true">
      <rect x="2" y="6" width="3" height="4" />
      <rect x="5" y="4" width="2" height="8" />
      <rect x="7" y="2" width="2" height="12" />
      {muted ? (
        <>
          <rect x="10" y="5" width="2" height="2" />
          <rect x="12" y="7" width="2" height="2" />
          <rect x="10" y="9" width="2" height="2" />
          <rect x="14" y="5" width="2" height="2" />
          <rect x="14" y="9" width="2" height="2" />
        </>
      ) : (
        <>
          <rect x="11" y="5" width="2" height="6" />
          <rect x="14" y="3" width="2" height="10" />
        </>
      )}
    </svg>
  );
}

export function PauseIcon() {
  return (
    <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" shapeRendering="crispEdges" fill="currentColor" aria-hidden="true">
      <rect x="3" y="2" width="4" height="12" />
      <rect x="9" y="2" width="4" height="12" />
    </svg>
  );
}

export function RestartIcon() {
  return (
    <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" shapeRendering="crispEdges" fill="currentColor" aria-hidden="true">
      <rect x="4" y="2" width="8" height="2" />
      <rect x="2" y="4" width="2" height="8" />
      <rect x="4" y="12" width="8" height="2" />
      <rect x="12" y="6" width="2" height="6" />
      <rect x="2" y="2" width="4" height="2" />
      <rect x="2" y="4" width="4" height="2" />
    </svg>
  );
}
