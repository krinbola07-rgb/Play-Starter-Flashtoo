import type { GameEntry } from '../types/ps';
import type { StorageLike } from './accountStorage';
import type { PlayStatsMap } from './playerData';

export const UGC_CATEGORIES = ['Arcade', 'Ação', 'Puzzle', 'Retrô', 'Aventura', 'Outro'] as const;
export type UgcCategory = (typeof UGC_CATEGORIES)[number];

export const UGC_COLOR_PRESETS: readonly { id: string; label: string; c1: string; c2: string }[] = [
  { id: 'cyber', label: 'Azul PS', c1: '#1d5bc4', c2: '#081b4b' },
  { id: 'flame', label: 'Laranja', c1: '#e06319', c2: '#4d1405' },
  { id: 'crimson', label: 'Rubi', c1: '#c41d46', c2: '#3b0718' },
  { id: 'emerald', label: 'Esmeralda', c1: '#178a5b', c2: '#062c1e' },
  { id: 'violet', label: 'Violeta', c1: '#7334e0', c2: '#220b52' },
  { id: 'gold', label: 'Dourado', c1: '#bf8313', c2: '#3d2504' },
];

export const MAX_UGC_HTML_BYTES = 260_000;
export const MIN_UGC_HTML_BYTES = 20;
export const INSTALLED_UGC_KEY = 'ps_installed_ugc';
export const MAX_INSTALLED_UGC = 12;

export interface GlobalGameStatRecord {
  gameId: string;
  gameName: string;
  sourceKind: 'builtin' | 'ugc' | 'rom';
  totalPlayMs: number;
  playCount: number;
  downloadCount: number;
  likesCount: number;
  updatedAtMs: number;
}

export interface UgcGameRecord {
  id: string;
  title: string;
  desc: string;
  category: UgcCategory;
  authorUid: string;
  authorName: string;
  c1: string;
  c2: string;
  htmlContent: string;
  totalPlayMs: number;
  playCount: number;
  downloadCount: number;
  likesCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface InstalledUgcRecord {
  id: string;
  title: string;
  desc: string;
  category: UgcCategory;
  authorName: string;
  c1: string;
  c2: string;
  htmlContent: string;
  installedAt: number;
}

export interface StoreCatalogItem {
  id: string;
  title: string;
  desc: string;
  category: string;
  authorName: string;
  authorUid?: string;
  c1: string;
  c2: string;
  cover?: string;
  bg?: string;
  sourceKind: 'builtin' | 'ugc' | 'rom';
  isUgc: boolean;
  totalPlayMs: number;
  playCount: number;
  downloadCount: number;
  likesCount: number;
  createdAtMs: number;
  builtinGame?: GameEntry;
  ugcGame?: UgcGameRecord;
}

export interface ValidatedUgcInput {
  ok: boolean;
  error?: string;
  title: string;
  desc: string;
  category: UgcCategory;
  c1: string;
  c2: string;
  htmlContent: string;
}

function isHexColor(v: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(v.trim());
}

export function normalizeGameStatId(rawId: string): string {
  const safe = rawId.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return safe || 'game_unknown';
}

export function validateUgcSubmission(input: {
  title: string;
  desc: string;
  category: string;
  c1: string;
  c2: string;
  htmlContent: string;
}): ValidatedUgcInput {
  const title = input.title.replace(/\s+/g, ' ').trim().slice(0, 60);
  const desc = input.desc.replace(/\s+/g, ' ').trim().slice(0, 240);
  const category: UgcCategory = (UGC_CATEGORIES as readonly string[]).includes(input.category)
    ? (input.category as UgcCategory)
    : 'Arcade';
  const c1 = isHexColor(input.c1) ? input.c1.trim() : UGC_COLOR_PRESETS[0].c1;
  const c2 = isHexColor(input.c2) ? input.c2.trim() : UGC_COLOR_PRESETS[0].c2;
  const htmlContent = input.htmlContent.trim();

  if (title.length < 2) {
    return {
      ok: false,
      error: 'Digite um título com pelo menos 2 caracteres.',
      title,
      desc,
      category,
      c1,
      c2,
      htmlContent,
    };
  }
  if (desc.length < 4) {
    return {
      ok: false,
      error: 'Digite uma descrição curta (mínimo 4 caracteres).',
      title,
      desc,
      category,
      c1,
      c2,
      htmlContent,
    };
  }
  if (htmlContent.length < MIN_UGC_HTML_BYTES || !/<[a-zA-Z][^>]*>/.test(htmlContent)) {
    return {
      ok: false,
      error: 'Cole ou envie um arquivo HTML válido (com tags HTML, ex: <canvas>, <div>, <html>).',
      title,
      desc,
      category,
      c1,
      c2,
      htmlContent,
    };
  }
  const byteSize = new TextEncoder().encode(htmlContent).length;
  if (byteSize > MAX_UGC_HTML_BYTES) {
    return {
      ok: false,
      error: `O arquivo HTML excede o limite de ${Math.round(MAX_UGC_HTML_BYTES / 1000)} KB.`,
      title,
      desc,
      category,
      c1,
      c2,
      htmlContent,
    };
  }

  return {
    ok: true,
    title,
    desc,
    category,
    c1,
    c2,
    htmlContent,
  };
}

export function sanitizeHtmlDownloadFilename(title: string): string {
  const base = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || 'jogo-ps'}.html`;
}

export function computeHotScore(item: Pick<StoreCatalogItem, 'playCount' | 'likesCount' | 'downloadCount' | 'totalPlayMs'>): number {
  const minutes = Math.floor(Math.max(0, item.totalPlayMs) / 60_000);
  return item.playCount * 5 + item.likesCount * 8 + item.downloadCount * 6 + minutes;
}

export function sortHotGames(items: StoreCatalogItem[]): StoreCatalogItem[] {
  return [...items].sort((a, b) => {
    const diff = computeHotScore(b) - computeHotScore(a);
    if (diff !== 0) return diff;
    if (b.totalPlayMs !== a.totalPlayMs) return b.totalPlayMs - a.totalPlayMs;
    if (b.createdAtMs !== a.createdAtMs) return b.createdAtMs - a.createdAtMs;
    return a.title.localeCompare(b.title, 'pt-BR');
  });
}

export function sortMostPlayedGlobal(items: StoreCatalogItem[]): StoreCatalogItem[] {
  return [...items].sort((a, b) => {
    if (b.totalPlayMs !== a.totalPlayMs) return b.totalPlayMs - a.totalPlayMs;
    if (b.playCount !== a.playCount) return b.playCount - a.playCount;
    return a.title.localeCompare(b.title, 'pt-BR');
  });
}

export function buildStoreCatalog(params: {
  builtinGames: GameEntry[];
  globalStats: Record<string, GlobalGameStatRecord>;
  ugcGames: UgcGameRecord[];
  localPlayStats: PlayStatsMap;
}): StoreCatalogItem[] {
  const { builtinGames, globalStats, ugcGames, localPlayStats } = params;
  const flatBuiltins: GameEntry[] = [];
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();

  const sortedBuiltins = [...builtinGames].sort((a, b) =>
    (a.kind === 'folder' ? 1 : 0) - (b.kind === 'folder' ? 1 : 0)
  );

  const pushBuiltin = (g: GameEntry) => {
    if (g.kind === 'folder') {
      (g.folderGames || []).forEach(pushBuiltin);
      return;
    }
    const nameKey = g.name.trim().toLowerCase();
    if (g.isUgc || seenIds.has(g.id) || (nameKey && seenNames.has(nameKey))) return;
    seenIds.add(g.id);
    if (nameKey) seenNames.add(nameKey);
    flatBuiltins.push(g);
  };
  sortedBuiltins.forEach(pushBuiltin);

  const items: StoreCatalogItem[] = [];

  for (const g of flatBuiltins) {
    const statId = normalizeGameStatId(g.id);
    const remote = globalStats[statId];
    const local = localPlayStats[g.id];
    const totalPlayMs = Math.max(remote?.totalPlayMs || 0, local?.totalMs || 0);
    const playCount = Math.max(remote?.playCount || 0, local?.sessions || 0);
    items.push({
      id: g.id,
      title: g.name,
      desc: g.desc,
      category: g.platformLabel || (g.kind === 'rom' ? 'Emulador' : g.kind === 'swf' ? 'Flash' : 'Web'),
      authorName: 'PS Clássicos',
      c1: g.c1,
      c2: g.c2,
      cover: g.cover,
      bg: g.bg,
      sourceKind: g.kind === 'rom' ? 'rom' : 'builtin',
      isUgc: false,
      totalPlayMs,
      playCount,
      downloadCount: remote?.downloadCount || 0,
      likesCount: remote?.likesCount || 0,
      createdAtMs: 0,
      builtinGame: g,
    });
  }

  for (const u of ugcGames) {
    const remote = globalStats[normalizeGameStatId(u.id)];
    const local = localPlayStats[u.id];
    items.push({
      id: u.id,
      title: u.title,
      desc: u.desc,
      category: u.category,
      authorName: u.authorName,
      authorUid: u.authorUid,
      c1: u.c1,
      c2: u.c2,
      sourceKind: 'ugc',
      isUgc: true,
      totalPlayMs: Math.max(u.totalPlayMs, remote?.totalPlayMs || 0, local?.totalMs || 0),
      playCount: Math.max(u.playCount, remote?.playCount || 0, local?.sessions || 0),
      downloadCount: Math.max(u.downloadCount, remote?.downloadCount || 0),
      likesCount: Math.max(u.likesCount, remote?.likesCount || 0),
      createdAtMs: u.createdAtMs,
      ugcGame: u,
    });
  }

  return items;
}

function installedKey(scope: string): string {
  return `${INSTALLED_UGC_KEY}::${scope || 'guest'}`;
}

export function loadInstalledUgc(storage: StorageLike, scope: string): InstalledUgcRecord[] {
  try {
    const raw = storage.getItem(installedKey(scope));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: InstalledUgcRecord[] = [];
    const seen = new Set<string>();
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Partial<InstalledUgcRecord>;
      const id = typeof rec.id === 'string' ? rec.id.trim() : '';
      const title = typeof rec.title === 'string' ? rec.title.trim() : '';
      const htmlContent = typeof rec.htmlContent === 'string' ? rec.htmlContent : '';
      if (!id || !title || !htmlContent || seen.has(id)) continue;
      seen.add(id);
      out.push({
        id,
        title: title.slice(0, 60),
        desc: typeof rec.desc === 'string' ? rec.desc.slice(0, 240) : '',
        category: (UGC_CATEGORIES as readonly string[]).includes(String(rec.category))
          ? (rec.category as UgcCategory)
          : 'Arcade',
        authorName: typeof rec.authorName === 'string' ? rec.authorName.slice(0, 32) : 'Criador',
        c1: isHexColor(String(rec.c1 || '')) ? String(rec.c1) : UGC_COLOR_PRESETS[0].c1,
        c2: isHexColor(String(rec.c2 || '')) ? String(rec.c2) : UGC_COLOR_PRESETS[0].c2,
        htmlContent,
        installedAt: typeof rec.installedAt === 'number' ? rec.installedAt : 0,
      });
      if (out.length >= MAX_INSTALLED_UGC) break;
    }
    return out;
  } catch {
    return [];
  }
}

export function saveInstalledUgc(
  storage: StorageLike,
  scope: string,
  records: InstalledUgcRecord[]
): boolean {
  try {
    storage.setItem(installedKey(scope), JSON.stringify(records.slice(0, MAX_INSTALLED_UGC)));
    return true;
  } catch {
    return false;
  }
}

export function installUgcRecord(
  storage: StorageLike,
  scope: string,
  ugc: UgcGameRecord
): { records: InstalledUgcRecord[]; saved: boolean } {
  const existing = loadInstalledUgc(storage, scope);
  const nextItem: InstalledUgcRecord = {
    id: ugc.id,
    title: ugc.title,
    desc: ugc.desc,
    category: ugc.category,
    authorName: ugc.authorName,
    c1: ugc.c1,
    c2: ugc.c2,
    htmlContent: ugc.htmlContent,
    installedAt: Date.now(),
  };
  const next = [nextItem, ...existing.filter((r) => r.id !== ugc.id)].slice(0, MAX_INSTALLED_UGC);
  const saved = saveInstalledUgc(storage, scope, next);
  return { records: next, saved };
}

export function uninstallUgcRecord(
  storage: StorageLike,
  scope: string,
  gameId: string
): InstalledUgcRecord[] {
  const next = loadInstalledUgc(storage, scope).filter((r) => r.id !== gameId);
  saveInstalledUgc(storage, scope, next);
  return next;
}

export function installedUgcToGameEntries(records: InstalledUgcRecord[]): GameEntry[] {
  return records.map((r) => ({
    id: r.id,
    name: r.title,
    baseName: r.title,
    kind: 'html',
    c1: r.c1,
    c2: r.c2,
    cover: '',
    bg: '',
    url: '',
    swf: '',
    platformLabel: `UGC · ${r.category}`,
    desc: `${r.desc} (por ${r.authorName})`,
    isUgc: true,
    sandboxed: true,
    htmlContent: r.htmlContent,
  }));
}

export function ugcRecordToGameEntry(ugc: UgcGameRecord): GameEntry {
  return {
    id: ugc.id,
    name: ugc.title,
    baseName: ugc.title,
    kind: 'html',
    c1: ugc.c1,
    c2: ugc.c2,
    cover: '',
    bg: '',
    url: '',
    swf: '',
    platformLabel: `UGC · ${ugc.category}`,
    desc: `${ugc.desc} (por ${ugc.authorName})`,
    isUgc: true,
    sandboxed: true,
    htmlContent: ugc.htmlContent,
  };
}
