export interface CoiGameCandidate {
  id?: string;
  name?: string;
  url?: string;
}

export const COI_QUERY_PARAM = 'ps_coi';
export const AUTOGAME_QUERY_PARAM = 'autogame';

export function requiresCrossOriginIsolation(game: CoiGameCandidate | null | undefined): boolean {
  if (!game) return false;
  const hay = `${game.id || ''} ${game.name || ''} ${game.url || ''}`.toLowerCase();
  return hay.includes('webandreas') || hay.includes('mode=webandreas');
}

export function isCoiRequestActive(url?: string | null, referer?: string | null): boolean {
  const check = (raw?: string | null): boolean => {
    if (!raw) return false;
    return /(?:^|[?&])ps_coi=1(?:&|$)/.test(raw);
  };
  return check(url) || check(referer);
}

export function buildIsolatedLaunchUrl(currentHref: string, gameName: string): string {
  const url = new URL(currentHref);
  url.searchParams.set(COI_QUERY_PARAM, '1');
  url.searchParams.set('autostart', '1');
  url.searchParams.set(AUTOGAME_QUERY_PARAM, gameName);
  return url.toString();
}

export function buildNonIsolatedReturnUrl(currentHref: string): string {
  const url = new URL(currentHref);
  url.searchParams.delete(COI_QUERY_PARAM);
  url.searchParams.delete(AUTOGAME_QUERY_PARAM);
  url.searchParams.set('autostart', '1');
  return url.toString();
}

export function appendCoiParamToUrl(rawUrl: string): string {
  if (!rawUrl || /^(about:|data:|blob:|javascript:)/i.test(rawUrl)) return rawUrl;
  const sep = rawUrl.includes('?') ? '&' : '?';
  if (/(?:^|[?&])ps_coi=1(?:&|$)/.test(rawUrl)) return rawUrl;
  return `${rawUrl}${sep}${COI_QUERY_PARAM}=1`;
}

export function readAutogameParam(search: string): string {
  try {
    return (new URLSearchParams(search).get(AUTOGAME_QUERY_PARAM) || '').trim();
  } catch {
    return '';
  }
}
