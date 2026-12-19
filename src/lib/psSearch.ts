export interface WikiSearchItem {
  title: string;
  h: 'pt' | 'en';
  url: string;
  snip: string;
  src: string;
}

export interface KnowledgeCard {
  title: string;
  extract: string;
  thumb?: string;
  url: string;
}

export interface ImageSearchItem {
  th: string;
  full: string;
  title: string;
  by: string;
  page: string;
  lic: string;
  src: string;
}

export const enc = encodeURIComponent;

export function plainHtml(html: string): string {
  return new DOMParser().parseFromString(html || '', 'text/html').body.textContent || '';
}

export function isLikelyUrl(v: string): boolean {
  const s = v.trim();
  return /^https?:\/\//i.test(s) || (!/\s/.test(s) && /\.[a-z]{2,}(\/|$|\?|#)/i.test(s));
}

export function normalizeUrl(v: string): string {
  const s = v.trim();
  return /^https?:\/\//i.test(s) ? s : 'https://' + s;
}

async function getJson<T = unknown>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(String(res.status));
  return res.json() as Promise<T>;
}

export const wikiSearchUrl = (h: 'pt' | 'en', q: string, n: number): string =>
  `https://${h}.wikipedia.org/w/api.php?format=json&origin=*&utf8=1&action=query&list=search&srlimit=${n}&srinfo=totalhits%7Csuggestion&srsearch=${enc(q)}`;

export function toWikiItem(
  h: 'pt' | 'en',
  x: { title: string; snippet?: string }
): WikiSearchItem {
  const slug = x.title.replace(/ /g, '_');
  return {
    title: x.title,
    h,
    url: `https://${h}.wikipedia.org/wiki/${enc(slug)}`,
    snip: plainHtml(x.snippet || ''),
    src: `${h}.wikipedia.org › wiki › ${slug}`,
  };
}

interface OpenverseResult {
  thumbnail?: string;
  url: string;
  title?: string;
  creator?: string;
  foreign_landing_url?: string;
  license?: string;
  license_version?: string;
  source?: string;
}

export function toOpenverseItem(r: OpenverseResult): ImageSearchItem {
  return {
    th: r.thumbnail || r.url,
    full: r.url,
    title: r.title || 'Imagem sem título',
    by: r.creator || '',
    page: r.foreign_landing_url || r.url,
    lic: r.license ? r.license.toUpperCase() + (r.license_version ? ' ' + r.license_version : '') : '',
    src: r.source || 'Openverse',
  };
}

interface CommonsPage {
  index?: number;
  title: string;
  imageinfo?: Array<{
    url: string;
    thumburl?: string;
    mime?: string;
    descriptionurl?: string;
    extmetadata?: {
      Artist?: { value: string };
      LicenseShortName?: { value: string };
    };
  }>;
}

export function toCommonsItem(p: CommonsPage): ImageSearchItem | null {
  const ii = p.imageinfo && p.imageinfo[0];
  if (!ii || !/^image\//.test(ii.mime || '')) return null;
  const m = ii.extmetadata || {};
  return {
    th: ii.thumburl || ii.url,
    full: ii.url,
    title: p.title
      .replace(/^File:/, '')
      .replace(/\.[a-z0-9]+$/i, '')
      .replace(/_/g, ' '),
    by: plainHtml(m.Artist?.value || '').trim(),
    page: ii.descriptionurl || ii.url,
    lic: m.LicenseShortName ? plainHtml(m.LicenseShortName.value) : '',
    src: 'Wikimedia Commons',
  };
}

export async function fetchAllSearch(query: string): Promise<{
  items: WikiSearchItem[];
  total: number;
  suggestion: string;
  previewImages: ImageSearchItem[];
}> {
  const imgPromise = getJson<{ results?: OpenverseResult[] }>(
    'https://api.openverse.org/v1/images/?page_size=8&q=' + enc(query)
  ).catch(() => null);

  interface WikiResponse {
    query: {
      search: Array<{ title: string; snippet?: string }>;
      searchinfo?: { totalhits?: number; suggestion?: string };
    };
  }

  const d = await getJson<WikiResponse>(wikiSearchUrl('pt', query, 12));
  const items: WikiSearchItem[] = d.query.search.map((x) => toWikiItem('pt', x));
  const si = d.query.searchinfo || {};
  let total = si.totalhits || items.length;
  const suggestion = si.suggestion || '';

  if (items.length < 5) {
    try {
      const e = await getJson<WikiResponse>(wikiSearchUrl('en', query, 8));
      const seen = new Set(items.map((i) => i.title));
      e.query.search.forEach((x) => {
        if (!seen.has(x.title)) items.push(toWikiItem('en', x));
      });
      total += e.query.searchinfo?.totalhits || 0;
    } catch {
      // ignore fallback language error
    }
  }

  const imgData = await imgPromise;
  const previewImages = imgData?.results ? imgData.results.slice(0, 8).map(toOpenverseItem) : [];

  return { items, total, suggestion, previewImages };
}

export async function fetchKnowledgeCard(item: WikiSearchItem): Promise<KnowledgeCard | null> {
  try {
    const d = await getJson<{
      query: {
        pages: Record<
          string,
          { title: string; extract?: string; thumbnail?: { source: string } }
        >;
      };
    }>(
      `https://${item.h}.wikipedia.org/w/api.php?format=json&origin=*&utf8=1&action=query&redirects=1&prop=extracts%7Cpageimages&exintro=1&explaintext=1&exsentences=4&piprop=thumbnail&pithumbsize=360&titles=${enc(item.title)}`
    );
    const p = Object.values(d.query.pages)[0];
    if (!p || !p.extract) return null;
    return {
      title: p.title,
      extract: p.extract,
      thumb: p.thumbnail?.source,
      url: item.url,
    };
  } catch {
    return null;
  }
}

export async function fetchImagesPage(
  query: string,
  page: number,
  offset: number
): Promise<{
  items: ImageSearchItem[];
  nextOffset: number;
  failedAll: boolean;
}> {
  const cu = `https://commons.wikimedia.org/w/api.php?format=json&origin=*&action=query&generator=search&gsrnamespace=6&gsrlimit=20&gsroffset=${offset}&gsrsearch=${enc(query)}&prop=imageinfo&iiprop=url%7Cmime%7Cextmetadata&iiurlwidth=360`;

  const [a, b] = await Promise.allSettled([
    getJson<{ results?: OpenverseResult[] }>(
      `https://api.openverse.org/v1/images/?page_size=20&page=${page}&q=${enc(query)}`
    ),
    getJson<{ query?: { pages: Record<string, CommonsPage> }; continue?: { gsroffset?: number } }>(
      cu
    ),
  ]);

  const A = a.status === 'fulfilled' && a.value.results ? a.value.results.map(toOpenverseItem) : [];
  let B: ImageSearchItem[] = [];
  let nextOffset = offset + 20;

  if (b.status === 'fulfilled' && b.value.query) {
    B = Object.values(b.value.query.pages)
      .sort((x, y) => (x.index ?? 0) - (y.index ?? 0))
      .map(toCommonsItem)
      .filter((x): x is ImageSearchItem => Boolean(x));
    if (b.value.continue?.gsroffset != null) {
      nextOffset = b.value.continue.gsroffset;
    }
  }

  const combined: ImageSearchItem[] = [];
  for (let i = 0; i < Math.max(A.length, B.length); i++) {
    if (A[i]) combined.push(A[i]);
    if (B[i]) combined.push(B[i]);
  }

  return {
    items: combined,
    nextOffset,
    failedAll: a.status === 'rejected' && b.status === 'rejected',
  };
}

export async function fetchSuggestions(query: string): Promise<string[]> {
  try {
    const d = await getJson<[string, string[]]>(
      'https://pt.wikipedia.org/w/api.php?action=opensearch&format=json&origin=*&limit=6&search=' +
        enc(query)
    );
    return Array.isArray(d[1]) ? d[1] : [];
  } catch {
    return [];
  }
}
