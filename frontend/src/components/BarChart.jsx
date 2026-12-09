import { useId } from 'react';
import { compactMoney } from '../utils/format.js';

// Small SVG bar chart for sales. series: [{ label, amount }]
export default function BarChart({ series, height = 120, fmt = compactMoney, empty = 'No sales in this period yet' }) {
  const gid = useId().replace(/:/g, '');
  const max = Math.max(1, ...series.map((s) => s.amount));
  const W = 320;
  const pad = 4;
  const bw = Math.max(4, Math.min(26, (W - pad * 2) / series.length - 4));
  const gap = (W - pad * 2 - bw * series.length) / Math.max(1, series.length - 1 || 1);
  const every = Math.ceil(series.length / 8);
  const total = series.reduce((s, x) => s + x.amount, 0);
  if (!series.length || !total) return <div className="chart-empty">{empty}</div>;
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${height + 22}`} role="img" aria-label="Sales chart">
      <defs>
        <linearGradient id={`${gid}t`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="grad-top-a" /><stop offset="1" className="grad-top-b" /></linearGradient>
        <linearGradient id={`${gid}r`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="grad-bar-a" /><stop offset="1" className="grad-bar-b" /></linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((f) => <line key={f} x1="0" x2={W} y1={height - f * (height - 14)} y2={height - f * (height - 14)} className="chart-grid" />)}
      {series.map((s, i) => {
        const h = Math.max(s.amount ? 3 : 0, (s.amount / max) * (height - 14));
        const x = series.length === 1 ? W / 2 - bw / 2 : pad + i * (bw + gap);
        return (
          <g key={`${s.label}-${i}`}>
            <rect x={x} y={height - h} width={bw} height={h} rx="5" className={`bar ${s.amount === max ? 'top' : ''}`} style={{ fill: `url(#${gid}${s.amount === max ? 't' : 'r'})` }}>
              <title>{`${s.label}: ${fmt(s.amount)}`}</title>
            </rect>
            {s.amount === max && <text x={x + bw / 2} y={height - h - 4} textAnchor="middle" className="bar-val">{fmt(s.amount)}</text>}
            {i % every === 0 && <text x={x + bw / 2} y={height + 14} textAnchor="middle" className="bar-lbl">{s.label}</text>}
          </g>
        );
      })}
    </svg>
  );
}
