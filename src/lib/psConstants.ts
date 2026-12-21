import type { SettingsState } from '../types/ps';
import { SECRET_THEMES } from './secretTutorialEasterEgg';

export const DEF_SETTINGS: SettingsState = {
  sound: true,
  vol: 70,
  music: true,
  musicVol: 45,
  theme: 0,
  anim: true,
  clock: true,
  name: 'Player',
  bgMode: 0,
  c1: 0,
  c2: 1,
  blur: 0,
  dim: 25,
  accent: 0,
  tsize: 1,
  font: 0,
  gamebg: true,
};

export interface PsThemeEntry {
  n: string;
  a: string;
  b: string;
  c: string;
  r: [number, number, number];
  secretId?: string;
}

export const THEMES: PsThemeEntry[] = [
  { n: 'Azul', a: '#0f3f9a', b: '#0a2d78', c: '#061a4d', r: [60, 130, 255] },
  { n: 'Roxo', a: '#4a1a9a', b: '#2e0f78', c: '#17063f', r: [160, 100, 255] },
  { n: 'Verde', a: '#0c6b55', b: '#094d44', c: '#042a29', r: [60, 220, 170] },
  { n: 'Vermelho', a: '#9a1a2a', b: '#6e1020', c: '#3a0710', r: [255, 110, 120] },
  { n: 'Noturno', a: '#1b1d2b', b: '#10121c', c: '#07080e', r: [120, 130, 190] },
];

export function getThemesForUnlocked(unlockedIds: readonly string[]): PsThemeEntry[] {
  const unlockedSet = new Set(unlockedIds);
  const extras = SECRET_THEMES.filter((t) => unlockedSet.has(t.id)).map((t) => ({
    n: `${t.n} ★`,
    a: t.a,
    b: t.b,
    c: t.c,
    r: t.r,
    secretId: t.id,
  }));
  return [...THEMES, ...extras];
}

export const ACCENTS = [
  { n: 'Branco', b: '#ffffff', g: '110,190,255' },
  { n: 'Azul', b: '#9fd0ff', g: '60,140,255' },
  { n: 'Verde', b: '#b6ffd8', g: '40,220,150' },
  { n: 'Rosa', b: '#ffc2e8', g: '255,80,190' },
  { n: 'Laranja', b: '#ffd9a0', g: '255,150,30' },
  { n: 'Roxo', b: '#e0c8ff', g: '160,90,255' },
];

export const COLORS = [
  { n: 'Azul', c: '#0a2d78' },
  { n: 'Roxo', c: '#2e0f78' },
  { n: 'Verde', c: '#094d44' },
  { n: 'Vermelho', c: '#6e1020' },
  { n: 'Preto', c: '#07080e' },
  { n: 'Cinza', c: '#2b2f3a' },
  { n: 'Rosa', c: '#7a1a55' },
  { n: 'Laranja', c: '#7a3a0a' },
];

export const FONTS = [
  { n: 'Padrão', f: '"SST","Segoe UI","Helvetica Neue",system-ui,-apple-system,Roboto,Arial,sans-serif' },
  { n: 'Moderna (Jakarta)', f: '"Plus Jakarta Sans","Segoe UI",system-ui,sans-serif' },
  { n: 'Épica (Cinzel)', f: '"Cinzel",Georgia,"Times New Roman",serif' },
  { n: 'Arredondada', f: '"Trebuchet MS","Nunito",system-ui,sans-serif' },
  { n: 'Serifa', f: 'Georgia,"Times New Roman",serif' },
  { n: 'Máquina', f: '"Courier New",ui-monospace,monospace' },
];

export const TILE_SIZES = [0.82, 1, 1.2];

export function shadeColor(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v * (1 + f))));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function mixWithWhite(hex: string, ratio: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const mix = (v: number) => Math.max(0, Math.min(255, Math.round(v + (255 - v) * ratio)));
  return (
    '#' +
    [mix(r), mix(g), mix(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function loadStoredSettings(): SettingsState {
  try {
    const raw = localStorage.getItem('ps_set');
    if (raw) {
      return { ...DEF_SETTINGS, ...JSON.parse(raw) };
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEF_SETTINGS };
}

export function saveStoredSettings(s: SettingsState): void {
  try {
    localStorage.setItem('ps_set', JSON.stringify(s));
  } catch {
    // ignore storage errors
  }
}

export function readImageDataUrl(file: File, maxDim: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => {
      const im = new Image();
      im.onload = () => {
        const k = Math.min(1, maxDim / Math.max(im.width, im.height));
        const w = Math.max(1, Math.round(im.width * k));
        const h = Math.max(1, Math.round(im.height * k));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(im, 0, 0, w, h);
        resolve(c.toDataURL('image/jpeg', 0.82));
      };
      im.onerror = () => reject(new Error('Invalid image'));
      im.src = String(fr.result || '');
    };
    fr.onerror = () => reject(new Error('Read error'));
    fr.readAsDataURL(file);
  });
}
