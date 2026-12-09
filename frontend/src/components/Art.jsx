import { useId } from 'react';

/* Rasoi vector illustrations. Inline SVG only (no external assets), theme-aware via CSS variables
   where it matters, and purely decorative (aria-hidden) so they never replace real content. */

const LEAF = 'M0 0C14-2 30 8 32 26 14 28-2 16 0 0Z';

// Hero food illustration used on the sign-in screens: a bowl of curry with herbs, spices and a naan.
export function CurryBowl({ className = '' }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className={`art art-bowl ${className}`} viewBox="0 0 460 360" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff7ea" /><stop offset="1" stopColor="#f4d9b0" /></linearGradient>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff9a3c" /><stop offset="1" stopColor="#e0560f" /></linearGradient>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#22b46d" /><stop offset="1" stopColor="#0a7442" /></linearGradient>
        <radialGradient id={`${id}s`} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#1a2b20" stopOpacity=".28" /><stop offset="1" stopColor="#1a2b20" stopOpacity="0" /></radialGradient>
      </defs>
      {/* warm sun blob */}
      <circle cx="318" cy="96" r="84" fill="#ffd9a8" opacity=".55" />
      <circle cx="318" cy="96" r="54" fill="#ffc27a" opacity=".6" />
      {/* leaves, back */}
      <g transform="translate(38 196) rotate(-24)"><path d={LEAF} transform="scale(2.4)" fill={`url(#${id}g)`} /><path d="M2 2C30 22 52 44 74 66" stroke="#fff" strokeOpacity=".5" strokeWidth="2" /></g>
      <g transform="translate(70 232) rotate(-62)"><path d={LEAF} transform="scale(2)" fill="#15a05d" /></g>
      <g transform="translate(402 190) rotate(205)"><path d={LEAF} transform="scale(2.3)" fill={`url(#${id}g)`} /></g>
      {/* shadow */}
      <ellipse cx="232" cy="326" rx="170" ry="20" fill={`url(#${id}s)`} />
      {/* naan */}
      <g transform="rotate(-8 372 276)">
        <ellipse cx="372" cy="280" rx="70" ry="30" fill="#e6b873" />
        <ellipse cx="372" cy="274" rx="70" ry="30" fill="#f6d79c" />
        <circle cx="344" cy="268" r="5" fill="#c98a3a" opacity=".7" /><circle cx="378" cy="278" r="6" fill="#c98a3a" opacity=".6" /><circle cx="402" cy="264" r="4" fill="#c98a3a" opacity=".7" /><circle cx="360" cy="286" r="3.5" fill="#c98a3a" opacity=".6" />
      </g>
      {/* bowl */}
      <path d="M62 188h336c0 74-58 128-168 128S62 262 62 188Z" fill={`url(#${id}b)`} />
      <path d="M62 188h336c0 10-1 20-3 29-60 18-270 18-330 0-2-9-3-19-3-29Z" fill="#fff" opacity=".55" />
      <ellipse cx="230" cy="188" rx="168" ry="34" fill="#fff4e0" />
      <ellipse cx="230" cy="190" rx="148" ry="27" fill={`url(#${id}c)`} />
      <ellipse cx="230" cy="186" rx="126" ry="20" fill="#ff8a2a" opacity=".75" />
      {/* paneer / veg pieces */}
      <g>
        <rect x="150" y="172" width="30" height="22" rx="6" fill="#ffe7b8" /><rect x="198" y="164" width="28" height="22" rx="6" fill="#fff0cf" transform="rotate(8 212 175)" />
        <rect x="248" y="174" width="30" height="21" rx="6" fill="#ffe0a6" transform="rotate(-6 263 184)" /><rect x="286" y="168" width="26" height="20" rx="6" fill="#fff0cf" />
        <circle cx="190" cy="196" r="6" fill="#0f9a58" /><circle cx="240" cy="196" r="5" fill="#0f9a58" /><circle cx="302" cy="194" r="6" fill="#0f9a58" />
      </g>
      {/* cream swirl */}
      <path d="M170 186c24-12 44 8 66-2s36-8 60 2" stroke="#fff" strokeOpacity=".85" strokeWidth="5" strokeLinecap="round" />
      {/* coriander on top */}
      <g transform="translate(228 156)"><circle r="9" fill="#12a05f" /><circle cx="-12" cy="6" r="8" fill="#0d8a50" /><circle cx="12" cy="7" r="8" fill="#15b06a" /><circle cx="0" cy="-10" r="7" fill="#0d8a50" /></g>
      {/* steam */}
      <g stroke="#f26a21" strokeOpacity=".45" strokeWidth="5" strokeLinecap="round">
        <path d="M188 132c-14-14 14-24 0-40" /><path d="M232 126c-14-14 14-26 0-44" /><path d="M276 132c-14-14 14-24 0-40" />
      </g>
      {/* spices */}
      <g transform="translate(70 288)"><circle r="22" fill="#fff" opacity=".6" /><path d="M0-16l5 11h12l-9 8 4 12-12-7-12 7 4-12-9-8h12Z" fill="#8a3d12" /></g>
      <g fill="#c0431a"><circle cx="404" cy="330" r="7" /><circle cx="420" cy="320" r="5" /><circle cx="392" cy="318" r="4" /></g>
      <g transform="translate(110 326) rotate(20)"><rect x="-26" y="-4" width="52" height="8" rx="4" fill="#9a5a2a" /><rect x="-26" y="-4" width="10" height="8" rx="4" fill="#6d3a16" /></g>
    </svg>
  );
}

// Small round "plate with cloche" badge for the restaurant hero card.
export function PlateBadge({ size = 56 }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className="art art-badge" width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}p`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#ffe6c6" /></linearGradient>
        <linearGradient id={`${id}d`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffa24a" /><stop offset="1" stopColor="#e05a10" /></linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill="rgba(255,255,255,.18)" />
      <ellipse cx="32" cy="46" rx="25" ry="6" fill={`url(#${id}p)`} />
      <path d="M12 44c0-13 9-23 20-23s20 10 20 23Z" fill={`url(#${id}d)`} />
      <path d="M17 41c1-8 6-14 12-16" stroke="#fff" strokeOpacity=".65" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="18" r="3.4" fill="#fff" /><rect x="30.4" y="19" width="3.2" height="4" fill="#fff" />
      <path d="M46 12l1.4 3.2 3.2 1.4-3.2 1.4L46 21l-1.4-3-3.2-1.4 3.2-1.4Z" fill="#fff" opacity=".85" />
    </svg>
  );
}

// Decorative sparkline drawn on gradient hero widgets (no data: pure ornament, aria-hidden).
export function HeroWave({ className = '' }) {
  return (
    <svg className={`art art-wave ${className}`} viewBox="0 0 240 90" preserveAspectRatio="none" fill="none" aria-hidden="true">
      <path d="M0 70C28 66 36 36 64 40s34 30 62 22 38-46 68-44 34 16 46 6V90H0Z" fill="rgba(255,255,255,.12)" />
      <path d="M0 70C28 66 36 36 64 40s34 30 62 22 38-46 68-44 34 16 46 6" stroke="rgba(255,255,255,.55)" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

// Herb sprig used as a subtle corner ornament.
export function Sprig({ className = '', tone = 'green' }) {
  const fill = tone === 'orange' ? '#f26a21' : '#17a05d';
  return (
    <svg className={`art art-sprig ${className}`} viewBox="0 0 80 80" fill="none" aria-hidden="true">
      <path d="M8 74C24 56 40 40 66 14" stroke={fill} strokeWidth="2.4" strokeLinecap="round" />
      <g fill={fill}>
        <path d="M30 50c-12-2-18-12-16-22 11 0 19 8 16 22Z" /><path d="M44 36c-1-12 6-20 17-22 3 12-3 20-17 22Z" />
        <path d="M22 62c-10 2-17-3-19-12 10-3 18 1 19 12Z" opacity=".75" /><path d="M54 26c2-8 9-12 17-11-1 9-8 13-17 11Z" opacity=".75" />
      </g>
    </svg>
  );
}

// Empty-state illustrations. kind: 'plate' | 'table' | 'clipboard' | 'receipt' | 'sparkle'
export function EmptyArt({ kind = 'plate' }) {
  const id = useId().replace(/:/g, '');
  const defs = (
    <defs>
      <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#22b46d" /><stop offset="1" stopColor="#0a7442" /></linearGradient>
      <linearGradient id={`${id}o`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff9a3c" /><stop offset="1" stopColor="#e0560f" /></linearGradient>
    </defs>
  );
  return (
    <svg className="art art-empty" viewBox="0 0 120 96" fill="none" aria-hidden="true">
      {defs}
      <ellipse cx="60" cy="86" rx="40" ry="6" fill="currentColor" opacity=".08" />
      {kind === 'table' && (
        <>
          <rect x="22" y="40" width="76" height="14" rx="7" fill={`url(#${id}g)`} />
          <rect x="34" y="54" width="7" height="26" rx="3" fill="#0a7442" /><rect x="79" y="54" width="7" height="26" rx="3" fill="#0a7442" />
          <rect x="14" y="52" width="14" height="10" rx="5" fill="#8fdcb2" /><rect x="92" y="52" width="14" height="10" rx="5" fill="#8fdcb2" />
          <circle cx="60" cy="34" r="8" fill={`url(#${id}o)`} /><path d="M56 30c2-3 6-3 8 0" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {kind === 'clipboard' && (
        <>
          <rect x="34" y="14" width="52" height="66" rx="10" fill="#fff" stroke="currentColor" strokeOpacity=".15" strokeWidth="2" />
          <rect x="46" y="8" width="28" height="14" rx="6" fill={`url(#${id}g)`} />
          <g stroke="#cfd6d2" strokeWidth="4" strokeLinecap="round"><path d="M44 36h32" /><path d="M44 48h24" /><path d="M44 60h28" /></g>
          <circle cx="86" cy="70" r="14" fill={`url(#${id}o)`} /><path d="M80 70l4 4 8-9" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {kind === 'receipt' && (
        <>
          <path d="M32 12h56v68l-9-6-9 6-10-6-10 6-9-6-9 6Z" fill="#fff" stroke="currentColor" strokeOpacity=".15" strokeWidth="2" strokeLinejoin="round" />
          <g stroke="#cfd6d2" strokeWidth="4" strokeLinecap="round"><path d="M42 28h36" /><path d="M42 40h24" /></g>
          <rect x="42" y="52" width="36" height="10" rx="5" fill={`url(#${id}g)`} />
          <circle cx="90" cy="24" r="10" fill={`url(#${id}o)`} /><path d="M86 24h8M90 20v8" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
        </>
      )}
      {kind === 'sparkle' && (
        <>
          <circle cx="60" cy="46" r="30" fill="#e8f6ee" />
          <path d="M60 24l5 14 14 5-14 5-5 14-5-14-14-5 14-5Z" fill={`url(#${id}g)`} />
          <path d="M90 22l2.6 6 6 2.6-6 2.6-2.6 6-2.6-6-6-2.6 6-2.6Z" fill={`url(#${id}o)`} />
        </>
      )}
      {kind === 'plate' && (
        <>
          <ellipse cx="60" cy="58" rx="40" ry="12" fill="#fff" stroke="currentColor" strokeOpacity=".15" strokeWidth="2" />
          <path d="M30 56c0-18 13-30 30-30s30 12 30 30Z" fill={`url(#${id}o)`} />
          <path d="M38 52c1-9 7-16 15-18" stroke="#fff" strokeOpacity=".65" strokeWidth="3.4" strokeLinecap="round" />
          <circle cx="60" cy="22" r="4.4" fill={`url(#${id}g)`} />
        </>
      )}
    </svg>
  );
}
