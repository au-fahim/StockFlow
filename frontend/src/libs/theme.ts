export type Theme = 'light' | 'dark' | 'system';
export const THEME_KEY = 'stockflow-theme';
const CHANGED = 'stockflow:theme';

/** Runs in <head> before the first paint, so the page never flashes the wrong theme. */
export const themeScript = `(function(){var t=null;try{t=localStorage.getItem('${THEME_KEY}')}catch(e){}var d=t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d)})()`;

export const readTheme = (): Theme => {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  } catch {
    return 'system';
  }
};

const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)');

const applyTheme = () => {
  const theme = readTheme();
  const root = document.documentElement;
  // Without this, every coloured element would fade at its own speed.
  root.classList.add('theme-switching');
  root.classList.toggle('dark', theme === 'dark' || (theme === 'system' && systemDark().matches));
  window.getComputedStyle(root).getPropertyValue('opacity');
  requestAnimationFrame(() => root.classList.remove('theme-switching'));
};

export const saveTheme = (theme: Theme) => {
  try {
    if (theme === 'system') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage can be blocked; there is then nothing to remember.
  }
  window.dispatchEvent(new Event(CHANGED));
};

/** Follows this tab, other tabs and the device setting. */
export const watchTheme = (listener: () => void) => {
  const update = () => {
    applyTheme();
    listener();
  };
  const media = systemDark();
  window.addEventListener(CHANGED, update);
  window.addEventListener('storage', update);
  media.addEventListener('change', update);
  return () => {
    window.removeEventListener(CHANGED, update);
    window.removeEventListener('storage', update);
    media.removeEventListener('change', update);
  };
};
