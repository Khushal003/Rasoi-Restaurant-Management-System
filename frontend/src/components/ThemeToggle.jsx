import { Moon, Sun } from 'lucide-react';
import { toggleTheme, useTheme } from '../utils/theme.js';

// variant "icon": round header button. variant "menu": row inside the profile popover.
export default function ThemeToggle({ variant = 'icon', className = '', onDone }) {
  const theme = useTheme();
  const dark = theme === 'dark';
  const Icon = dark ? Sun : Moon;
  const label = dark ? 'Light mode' : 'Dark mode';
  const click = () => { toggleTheme(); onDone?.(); };

  if (variant === 'menu') {
    return <button className="pop-item" onClick={click}><Icon size={16} /> {label}</button>;
  }
  return (
    <button type="button" className={`icon-btn theme-toggle ${className}`} onClick={click} aria-label={`Switch to ${label.toLowerCase()}`} title={label}>
      <Icon size={17} />
    </button>
  );
}
