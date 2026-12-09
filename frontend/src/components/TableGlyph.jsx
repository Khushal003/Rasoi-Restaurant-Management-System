// Top-down table: tabletop plus one chair per seat. Colours come from the status class on the wrapper.
function chairLayout(shape, cap) {
  const n = Math.max(1, Math.min(cap, 12));
  const chairs = [];
  if (shape === 'circle') {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      chairs.push({ x: 50 + Math.cos(a) * 41, y: 50 + Math.sin(a) * 41, rot: (a * 180) / Math.PI + 90, w: 17, h: 10 });
    }
    return { w: 100, chairs };
  }
  if (shape === 'square') {
    const sides = [[], [], [], []];
    for (let i = 0; i < n; i++) sides[[0, 2, 1, 3][i % 4]].push(i);
    const place = (arr, fn) => arr.forEach((_, k) => chairs.push(fn((k + 1) / (arr.length + 1))));
    place(sides[0], (t) => ({ x: 14 + t * 72, y: 8, rot: 0, w: 20, h: 10 }));
    place(sides[2], (t) => ({ x: 14 + t * 72, y: 92, rot: 180, w: 20, h: 10 }));
    place(sides[1], (t) => ({ x: 92, y: 14 + t * 72, rot: 90, w: 20, h: 10 }));
    place(sides[3], (t) => ({ x: 8, y: 14 + t * 72, rot: 270, w: 20, h: 10 }));
    return { w: 100, chairs };
  }
  const ends = n >= 6 ? 2 : 0;
  const longs = n - ends;
  const top = Math.ceil(longs / 2);
  const bottom = longs - top;
  for (let k = 0; k < top; k++) chairs.push({ x: 14 + ((k + 1) / (top + 1)) * 112, y: 8, rot: 0, w: 20, h: 10 });
  for (let k = 0; k < bottom; k++) chairs.push({ x: 14 + ((k + 1) / (bottom + 1)) * 112, y: 92, rot: 180, w: 20, h: 10 });
  if (ends) {
    chairs.push({ x: 6, y: 50, rot: 270, w: 20, h: 10 });
    chairs.push({ x: 134, y: 50, rot: 90, w: 20, h: 10 });
  }
  return { w: 140, chairs };
}

export default function TableGlyph({ shape = 'square', capacity = 4, name, size = 58 }) {
  const { w, chairs } = chairLayout(shape, capacity);
  const cx = w / 2;
  const top =
    shape === 'circle' ? <circle cx={cx} cy="50" r="30" className="tg-top" />
    : shape === 'rect' ? <rect x="20" y="22" width="100" height="56" rx="12" className="tg-top" />
    : <rect x="20" y="20" width="60" height="60" rx="12" className="tg-top" />;
  const fs = String(name).length > 3 ? 19 : 25;
  return (
    <svg className="tg" width={size * (w / 100)} height={size} viewBox={`0 0 ${w} 100`} aria-hidden="true">
      {chairs.map((c, i) => (
        <rect key={i} className="tg-chair" x={c.x - c.w / 2} y={c.y - c.h / 2} width={c.w} height={c.h} rx="4" transform={`rotate(${c.rot} ${c.x} ${c.y})`} />
      ))}
      {top}
      <text x={cx} y={shape === 'rect' ? 52 : 50} className="tg-name" fontSize={fs} textAnchor="middle">{name}</text>
      <text x={cx} y={shape === 'rect' ? 67 : 66} className="tg-cap" fontSize="12" textAnchor="middle">{capacity} seats</text>
    </svg>
  );
}
