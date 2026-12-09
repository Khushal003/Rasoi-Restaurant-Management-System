import { ArrowLeft, Armchair, ClipboardList, LayoutGrid, Minus, Plus, Receipt, Search, SlidersHorizontal, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { initials } from '../utils/format.js';
import { assetUrl } from '../services/api.js';
import { EmptyArt } from './Art.jsx';

// Pick a matching illustration from the icon the screen already passes (no call sites change).
const ART = new Map([[ClipboardList, 'clipboard'], [Receipt, 'receipt'], [Armchair, 'table'], [LayoutGrid, 'table'], [Sparkles, 'sparkle']]);

export const Loader = () => <div className="loader"><span /></div>;

export function Empty({ icon: Icon, title, text, children, art }) {
  return (
    <div className="empty">
      <EmptyArt kind={art || ART.get(Icon) || 'plate'} />
      <b>{title}</b>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}

export const Notice = ({ type = 'info', children }) => <div className={`notice notice-${type}`}>{children}</div>;

// Horizontal pill tabs. items: [{ value, label, count? }]
export function Tabs({ items, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {items.map((it) => (
        <button key={it.value} role="tab" aria-selected={value === it.value} className={`tab ${value === it.value ? 'on' : ''}`} onClick={() => onChange(it.value)}>
          {it.label}
          {it.count !== undefined && <span className="n">{it.count}</span>}
        </button>
      ))}
    </div>
  );
}

export const Field = ({ label, hint, children }) => (
  <label className="field">
    <span>{label}</span>
    {children}
    {hint && <small>{hint}</small>}
  </label>
);

export function Avatar({ name, src, size = 32 }) {
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {src ? <img src={assetUrl(src)} alt="" /> : initials(name)}
    </span>
  );
}

export function StatusPill({ map, status }) {
  const s = map[status] || { label: status, cls: 'grey' };
  return <span className={`pill pill-${s.cls}`}><i />{s.label}</span>;
}

export function SearchBar({ value, onChange, placeholder = 'Search', onFilter, filterActive }) {
  return (
    <div className="searchbar">
      <label className="search">
        <Search size={16} />
        <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
      </label>
      {onFilter && (
        <button className={`btn btn-soft filter-btn ${filterActive ? 'on' : ''}`} onClick={onFilter} aria-label="Filter">
          <SlidersHorizontal size={16} /> Filter
        </button>
      )}
    </div>
  );
}

export const Switch = ({ checked, onChange, label }) => (
  <input type="checkbox" className="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label={label} />
);

export function Stepper({ value, onChange, min = 0, max = 50, size = '' }) {
  return (
    <div className={`qty ${size}`}>
      <button onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="Decrease"><Minus size={14} /></button>
      <span>{value}</span>
      <button className="plus" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="Increase"><Plus size={14} /></button>
    </div>
  );
}

export function PageHead({ title, sub, back, right }) {
  const nav = useNavigate();
  return (
    <div className="pagehead">
      {back && <button className="icon-btn" onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))} aria-label="Back"><ArrowLeft size={18} /></button>}
      <div className="grow">
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export const Section = ({ title, right, children }) => (
  <section className="sect">
    <div className="sect-head"><h3>{title}</h3>{right}</div>
    {children}
  </section>
);

export const VegDot = ({ veg }) => <span className={`veg ${veg ? 'v' : 'n'}`} />;
