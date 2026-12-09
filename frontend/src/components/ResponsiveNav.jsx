import { NavLink } from 'react-router-dom';

// One navigation model rendered as three independent compositions. Which one is visible is decided
// only by CSS (layout-tablet.css / layout-desktop.css / base mobile rules):
//   mobile  → floating bottom bar   (.bnav)
//   tablet  → compact icon rail     (.rail)
//   desktop → full sidebar          (.side) with brand and account footer
export default function ResponsiveNav({ items, label = 'Main', hideBottom = false, brand, footer }) {
  const links = (cls, size) =>
    items.map(({ to, label: text, icon: Icon, end }) => (
      <NavLink key={to} to={to} end={end} className={cls}>
        <span className="nav-ico"><Icon size={size} strokeWidth={2.1} /></span>
        <span className="nav-txt">{text}</span>
      </NavLink>
    ));

  return (
    <>
      <aside className="side" aria-label={`${label} sidebar`}>
        <div className="side-brand">{brand}</div>
        <nav className="side-nav" aria-label={`${label} (desktop)`}>{links('side-item', 20)}</nav>
        <div className="side-foot">{footer}</div>
      </aside>
      <nav className="rail" aria-label={`${label} (tablet)`}>{links('rail-item', 22)}</nav>
      {!hideBottom && <nav className="bnav" aria-label={label}>{links('bnav-item', 20)}</nav>}
    </>
  );
}
