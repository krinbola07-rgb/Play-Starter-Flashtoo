export function normalizePlayerName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').slice(0, 32);
}

export function toNameLookupKey(name: string): string {
  return normalizePlayerName(name).toLowerCase();
}
