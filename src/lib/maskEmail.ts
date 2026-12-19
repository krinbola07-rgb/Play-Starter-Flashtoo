export function maskEmail(email?: string | null): string {
  const raw = (email || '').trim();
  if (!raw) return '';

  const atIndex = raw.indexOf('@');
  if (atIndex === -1) {
    if (raw.length <= 2) return raw[0] + '*';
    return raw.slice(0, 2) + '*'.repeat(raw.length - 2);
  }

  const local = raw.slice(0, atIndex);
  const domain = raw.slice(atIndex);

  if (!local) return raw;
  if (local.length === 1) return `*${domain}`;
  if (local.length === 2) return `${local[0]}*${domain}`;

  const visibleCount = Math.min(2, local.length - 1);
  const stars = '*'.repeat(Math.max(4, local.length - visibleCount));
  return `${local.slice(0, visibleCount)}${stars}${domain}`;
}
