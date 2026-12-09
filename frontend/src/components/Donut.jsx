// Compact donut for table status. segments: [{ value, tone: 'green' | 'orange' | 'amber', label }].
// Pure SVG; colours come from CSS classes so both themes work.
export default function Donut({ segments, center, caption, size = 132, stroke = 16 }) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="donut" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={segments.map((s) => `${s.value} ${s.label}`).join(', ')}>
        <circle className="donut-track" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} />
        {total > 0 && segments.map((s) => {
          if (!s.value) return null;
          const len = (s.value / total) * c;
          const gap = segments.filter((x) => x.value).length > 1 ? 3 : 0;
          const el = (
            <circle
              key={s.label}
              className={`donut-seg seg-${s.tone}`}
              cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
              strokeDasharray={`${Math.max(0, len - gap)} ${c - Math.max(0, len - gap)}`}
              strokeDashoffset={-offset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          );
          offset += len;
          return el;
        })}
      </svg>
      <div className="donut-center"><b>{center}</b><span>{caption}</span></div>
    </div>
  );
}
