export type NotificationKind =
  | 'message'
  | 'friend_accepted'
  | 'friend_removed'
  | 'friend_request'
  | 'profile_view';

export interface NotificationItem {
  id: string;
  recipientUid: string;
  actorUid: string;
  actorName: string;
  type: NotificationKind;
  messagePreview: string;
  recentMessages?: string[];
  chatId: string;
  read: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface GroupedNotificationItem {
  key: string;
  type: NotificationKind;
  title: string;
  subtitle: string;
  actorUid: string;
  actorName: string;
  chatId: string;
  read: boolean;
  updatedAtMs: number;
  ids: string[];
  viewerCount: number;
  viewerNames: string[];
  recentMessages: string[];
}

export function formatBadgeCount(count: number): string {
  const safe = Math.floor(Number.isFinite(count) ? count : 0);
  if (safe <= 0) return '';
  if (safe > 9) return '9+';
  return String(safe);
}

export function buildChatId(uidA: string, uidB: string): string {
  const a = uidA.trim();
  const b = uidB.trim();
  return a < b ? `${a}_${b}` : `${b}_${a}`;
}

export function formatProfileViewHeadline(viewerNames: string[]): string {
  const uniqueNames = Array.from(
    new Set(viewerNames.map((n) => n.trim()).filter(Boolean))
  );
  if (uniqueNames.length === 0) return 'Alguém analisou seu perfil';
  if (uniqueNames.length === 1) return `${uniqueNames[0]} analisou seu perfil`;
  const others = uniqueNames.length - 1;
  if (others === 1) return `${uniqueNames[0]} e mais 1 analisaram seu perfil`;
  if (others > 9) return `${uniqueNames[0]} e mais 9+ analisaram seu perfil`;
  return `${uniqueNames[0]} e mais ${others} analisaram seu perfil`;
}

export function groupNotifications(items: NotificationItem[]): GroupedNotificationItem[] {
  const sorted = [...items].sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  const viewItems = sorted.filter((n) => n.type === 'profile_view');
  const messageItems = sorted.filter((n) => n.type === 'message');
  const others = sorted.filter((n) => n.type !== 'profile_view' && n.type !== 'message');

  const out: GroupedNotificationItem[] = others.map((n) => {
    let title = `${n.actorName} enviou uma novidade`;
    let subtitle = n.messagePreview || '';
    if (n.type === 'friend_accepted') {
      title = `${n.actorName} aceitou sua amizade`;
      subtitle = 'Toque para conversar ou ver o perfil';
    } else if (n.type === 'friend_removed') {
      title = `${n.actorName} removeu sua amizade`;
      subtitle = 'Toque para ver o perfil';
    } else if (n.type === 'friend_request') {
      title = `${n.actorName} te enviou um pedido de amizade`;
      subtitle = 'Toque para aceitar ou recusar';
    }
    return {
      key: n.id,
      type: n.type,
      title,
      subtitle,
      actorUid: n.actorUid,
      actorName: n.actorName,
      chatId: n.chatId,
      read: n.read,
      updatedAtMs: n.updatedAtMs,
      ids: [n.id],
      viewerCount: 0,
      viewerNames: [],
      recentMessages: [],
    };
  });

  // Group ALL message notifications strictly by sender (counts as 1 per person)
  const msgBySender = new Map<string, NotificationItem[]>();
  for (const m of messageItems) {
    const key = m.actorUid || m.id;
    const bucket = msgBySender.get(key);
    if (bucket) bucket.push(m);
    else msgBySender.set(key, [m]);
  }
  for (const [senderKey, bucket] of msgBySender.entries()) {
    const newest = bucket[0];
    const unreadExists = bucket.some((m) => !m.read);
    const previews: string[] = [];
    for (const entry of bucket) {
      if (Array.isArray(entry.recentMessages) && entry.recentMessages.length > 0) {
        for (const msg of entry.recentMessages) {
          const clean = String(msg || '').trim().slice(0, 140);
          if (clean && previews.length < 8) previews.push(clean);
        }
      } else {
        const clean = String(entry.messagePreview || '').trim().slice(0, 140);
        if (clean && previews.length < 8) previews.push(clean);
      }
      if (previews.length >= 8) break;
    }
    const msgCount = previews.length;
    const title = `Seu amigo ${newest.actorName} te mandou uma mensagem`;
    const subtitle =
      msgCount > 1
        ? `${msgCount} mensagens recentes — toque na seta para ver`
        : previews[0]
        ? `"${previews[0]}"`
        : 'Toque para abrir a conversa';

    out.push({
      key: `msg_sender_${senderKey}`,
      type: 'message',
      title,
      subtitle,
      actorUid: newest.actorUid,
      actorName: newest.actorName,
      chatId: newest.chatId,
      read: !unreadExists,
      updatedAtMs: newest.updatedAtMs,
      ids: bucket.map((m) => m.id),
      viewerCount: 0,
      viewerNames: [],
      recentMessages: previews,
    });
  }

  if (viewItems.length > 0) {
    const viewerNames = viewItems.map((v) => v.actorName);
    const unreadExists = viewItems.some((v) => !v.read);
    const newest = viewItems[0];
    out.push({
      key: 'group_profile_views',
      type: 'profile_view',
      title: formatProfileViewHeadline(viewerNames),
      subtitle: 'Toque para ver quem analisou seu perfil',
      actorUid: newest.actorUid,
      actorName: newest.actorName,
      chatId: '',
      read: !unreadExists,
      updatedAtMs: newest.updatedAtMs,
      ids: viewItems.map((v) => v.id),
      viewerCount: new Set(viewItems.map((v) => v.actorUid)).size,
      viewerNames: Array.from(new Set(viewerNames)),
      recentMessages: [],
    });
  }

  return out.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
}

export function formatRelativeTimePt(timestampMs: number, nowMs = Date.now()): string {
  if (!timestampMs || !Number.isFinite(timestampMs)) return '';
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 60) return 'Agora';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} h`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return `${diffDay} d`;
  return new Date(timestampMs).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

export function buildNotificationVersionKey(item: NotificationItem): string {
  const ts = item.updatedAtMs || item.createdAtMs || 0;
  return `${ts}|${item.messagePreview || ''}|${item.recentMessages?.length ?? 0}`;
}

export function findFreshNotification(
  items: NotificationItem[],
  seenVersions: Map<string, string>
): NotificationItem | null {
  const sorted = [...items].sort(
    (a, b) => (b.updatedAtMs || b.createdAtMs || 0) - (a.updatedAtMs || a.createdAtMs || 0)
  );
  for (const item of sorted) {
    if (item.read) continue;
    const prev = seenVersions.get(item.id);
    const cur = buildNotificationVersionKey(item);
    if (prev !== cur) {
      return item;
    }
  }
  return null;
}

