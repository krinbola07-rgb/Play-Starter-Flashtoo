export function isEmbeddedInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function isStoragePartitionAuthError(error: unknown): boolean {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code || '').toLowerCase()
      : '';
  const msg =
    error instanceof Error
      ? error.message.toLowerCase()
      : error && typeof error === 'object' && 'message' in error
      ? String((error as { message?: unknown }).message || '').toLowerCase()
      : String(error || '').toLowerCase();

  if (
    code === 'auth/internal-error' ||
    code === 'auth/web-storage-unsupported' ||
    code === 'auth/missing-initial-state' ||
    code === 'auth/popup-blocked'
  ) {
    return true;
  }

  return (
    msg.includes('missing initial state') ||
    msg.includes('sessionstorage') ||
    msg.includes('storage-partitioned')
  );
}
