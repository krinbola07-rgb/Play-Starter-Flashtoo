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
  const others = sorted.filter((n) => n.type !== 'profile_view');

  const out: GroupedNotificationItem[] = others.map((n) => {
    let title = `${n.actorName} enviou uma novidade`;
    let subtitle = n.messagePreview || '';
    if (n.type === 'message') {
      title = `Seu amigo ${n.actorName} te mandou uma mensagem`;
      subtitle = n.messagePreview ? `"${n.messagePreview}"` : 'Toque para abrir a conversa';
    } else if (n.type === 'friend_accepted') {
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
    };
  });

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
