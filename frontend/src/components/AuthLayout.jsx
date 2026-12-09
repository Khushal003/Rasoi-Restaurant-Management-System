import Logo from './Logo.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import { CurryBowl, Sprig } from './Art.jsx';

// Shared sign-in / password screens for every role (restaurant staff, Master Admin).
// Mobile: compact welcome header with a food illustration above the form.
// Tablet: centred two-part card. Desktop: full-height split screen with the brand panel on the left.
export default function AuthLayout({ title = 'Restaurant process management', children }) {
  return (
    <div className="auth">
      <ThemeToggle className="auth-theme" />
      <aside className="auth-art" aria-hidden="false">
        <Sprig className="auth-sprig auth-sprig-a" />
        <Sprig className="auth-sprig auth-sprig-b" tone="orange" />
        <div className="auth-art-copy">
          <Logo size="lg" />
          <p className="auth-sub">{title}</p>
          <p className="auth-tag">Better Food. <span>Better Operations.</span></p>
        </div>
        <CurryBowl />
      </aside>
      <section className="auth-panel">{children}</section>
    </div>
  );
}
