import type { StorageLike } from './accountStorage';

export interface CustomFontRecord {
  name: string;
  source: 'file' | 'url';
  dataUrl?: string;
  stylesheetUrl?: string;
  familyCss: string;
  updatedAt: number;
}

export const CUSTOM_FONT_KEY = 'ps_custom_font';
export const MAX_CUSTOM_FONT_BYTES = 1.5 * 1024 * 1024; // ~1.5 MB for localStorage safety
const ALLOWED_EXTENSIONS = new Set(['.ttf', '.otf', '.woff', '.woff2']);

const GOOGLE_FONTS_HOST = 'fonts.googleapis.com';

export function customFontStorageKey(scope: string): string {
  return `${CUSTOM_FONT_KEY}::${scope || 'guest'}`;
}

export function sanitizeFontFamilyName(raw: string): string {
  const cleaned = raw
    .replace(/["'`;{}<>\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48);
  return cleaned;
}

export function getFontExtension(filename: string): string {
  const match = /\.[a-z0-9]+$/i.exec(filename.trim());
  return match ? match[0].toLowerCase() : '';
}

export function isSupportedFontFile(filename: string): boolean {
  return ALLOWED_EXTENSIONS.has(getFontExtension(filename));
}

export function deriveFontNameFromFilename(filename: string): string {
  const base = filename
    .trim()
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+(regular|medium|bold|semibold|light|italic|variablefont|wght)+/gi, ' ');
  const cleaned = sanitizeFontFamilyName(base);
  return cleaned || 'Fonte Importada';
}

export function buildFontFamilyCss(familyName: string): string {
  const safe = sanitizeFontFamilyName(familyName) || 'Fonte Importada';
  return `"${safe}","SST","Segoe UI","Helvetica Neue",system-ui,-apple-system,sans-serif`;
}

export function parseFontUrlOrName(
  rawInput: string
): { ok: true; name: string; stylesheetUrl: string } | { ok: false; error: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'Digite o nome de uma fonte ou cole um link do Google Fonts.' };
  }

  if (/^https?:\/\//i.test(trimmed)) {
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return { ok: false, error: 'Link inválido. Use um endereço https://fonts.googleapis.com/...' };
    }
    if (parsed.protocol !== 'https:' || parsed.hostname !== GOOGLE_FONTS_HOST) {
      return {
        ok: false,
        error: 'Use um link HTTPS do Google Fonts (fonts.googleapis.com) ou apenas o nome da fonte.',
      };
    }
    const familyParam = parsed.searchParams.get('family') || '';
    const rawFamily = familyParam.split(':')[0].replace(/\+/g, ' ');
    const name = sanitizeFontFamilyName(rawFamily);
    if (!name) {
      return { ok: false, error: 'Não foi possível identificar o nome da fonte neste link.' };
    }
    return { ok: true, name, stylesheetUrl: parsed.toString() };
  }

  if (/[<>]|javascript:/i.test(trimmed)) {
    return { ok: false, error: 'Nome de fonte inválido.' };
  }

  const name = sanitizeFontFamilyName(trimmed);
  if (name.length < 2) {
    return { ok: false, error: 'Digite pelo menos 2 caracteres para o nome da fonte.' };
  }

  const query = encodeURIComponent(name).replace(/%20/g, '+');
  const stylesheetUrl = `https://fonts.googleapis.com/css2?family=${query}:wght@300;400;500;600;700;800&display=swap`;
  return { ok: true, name, stylesheetUrl };
}

export function buildCustomFontFromFile(
  filename: string,
  sizeBytes: number,
  dataUrl: string,
  now = Date.now()
): { ok: true; record: CustomFontRecord } | { ok: false; error: string } {
  if (!isSupportedFontFile(filename)) {
    return {
      ok: false,
      error: 'Formato não suportado. Use arquivos .ttf, .otf, .woff ou .woff2.',
    };
  }
  if (sizeBytes <= 0) {
    return { ok: false, error: 'Arquivo de fonte vazio.' };
  }
  if (sizeBytes > MAX_CUSTOM_FONT_BYTES) {
    return {
      ok: false,
      error: 'Arquivo muito grande (máximo 1,5 MB). Prefira .woff2 ou importe pelo nome.',
    };
  }
  if (!/^data:(font\/|application\/(font|x-font|octet-stream))/i.test(dataUrl)) {
    return { ok: false, error: 'Formato de dados de fonte inválido.' };
  }

  const name = deriveFontNameFromFilename(filename);
  return {
    ok: true,
    record: {
      name,
      source: 'file',
      dataUrl,
      familyCss: buildFontFamilyCss(name),
      updatedAt: now,
    },
  };
}

export function loadCustomFont(storage: StorageLike, scope: string): CustomFontRecord | null {
  try {
    const raw = storage.getItem(customFontStorageKey(scope));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CustomFontRecord>;
    if (!parsed || typeof parsed.name !== 'string' || typeof parsed.familyCss !== 'string') {
      return null;
    }
    if (
      parsed.source === 'file' &&
      typeof parsed.dataUrl === 'string' &&
      /^data:(font\/|application\/(font|x-font|octet-stream))/i.test(parsed.dataUrl)
    ) {
      return {
        name: sanitizeFontFamilyName(parsed.name) || 'Fonte Importada',
        source: 'file',
        dataUrl: parsed.dataUrl,
        familyCss: buildFontFamilyCss(parsed.name),
        updatedAt: Number(parsed.updatedAt) || 0,
      };
    }
    if (
      parsed.source === 'url' &&
      typeof parsed.stylesheetUrl === 'string' &&
      parsed.stylesheetUrl.startsWith(`https://${GOOGLE_FONTS_HOST}/`)
    ) {
      return {
        name: sanitizeFontFamilyName(parsed.name) || 'Fonte Importada',
        source: 'url',
        stylesheetUrl: parsed.stylesheetUrl,
        familyCss: buildFontFamilyCss(parsed.name),
        updatedAt: Number(parsed.updatedAt) || 0,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveCustomFont(
  storage: StorageLike,
  scope: string,
  record: CustomFontRecord | null
): boolean {
  try {
    const key = customFontStorageKey(scope);
    if (!record) {
      storage.removeItem(key);
      return true;
    }
    storage.setItem(key, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}
