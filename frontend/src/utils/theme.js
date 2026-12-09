import { useSyncExternalStore } from 'react';

// Light / dark theme. The choice is stored per browser; until the user picks one, the device setting applies.
// Tokens for both themes live in styles/theme.css and switch on <html data-theme="light|dark">.
const KEY = 'rasoi.theme';
const listeners = new Set();
const media = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

const saved = () => {
  try { return localStorage.getItem(KEY); } catch { return null; }
};

export const currentTheme = () => document.documentElement.getAttribute('data-theme') || 'light';

function apply(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#171313' : '#F20D16');
  listeners.forEach((fn) => fn());
}

export function setTheme(theme) {
  try { localStorage.setItem(KEY, theme); } catch { /* storage unavailable: still switch for this session */ }
  apply(theme);
}

export const toggleTheme = () => setTheme(currentTheme() === 'dark' ? 'light' : 'dark');

// Follow device changes only while the user has not chosen a theme explicitly.
if (media) media.addEventListener('change', (e) => { if (!saved()) apply(e.matches ? 'dark' : 'light'); });

const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const useTheme = () => useSyncExternalStore(subscribe, currentTheme, () => 'light');
