import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildChatId,
  buildNotificationVersionKey,
  findFreshNotification,
  formatBadgeCount,
  formatProfileViewHeadline,
  formatRelativeTimePt,
  groupNotifications,
  type NotificationItem,
} from './socialHelpers';

test('formats unread notification badge counts as empty, 1..9, or 9+', () => {
  assert.equal(formatBadgeCount(0), '');
  assert.equal(formatBadgeCount(-2), '');
  assert.equal(formatBadgeCount(1), '1');
  assert.equal(formatBadgeCount(9), '9');
  assert.equal(formatBadgeCount(10), '9+');
  assert.equal(formatBadgeCount(42), '9+');
});

test('builds deterministic chat IDs regardless of argument order', () => {
  assert.equal(buildChatId('alice', 'bob'), 'alice_bob');
  assert.equal(buildChatId('bob', 'alice'), 'alice_bob');
});

test('groups profile_view notifications and formats readable Portuguese headlines', () => {
  assert.equal(formatProfileViewHeadline(['Krin']), 'Krin analisou seu perfil');
  assert.equal(formatProfileViewHeadline(['Krin', 'Ana']), 'Krin e mais 1 analisaram seu perfil');
  assert.equal(
    formatProfileViewHeadline(['Krin', 'Ana', 'Beto', 'Caio']),
    'Krin e mais 3 analisaram seu perfil'
  );
  assert.equal(
    formatProfileViewHeadline(['Krin', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J']),
    'Krin e mais 9+ analisaram seu perfil'
  );

  const items: NotificationItem[] = [
    {
      id: 'pv_me_krin',
      recipientUid: 'me',
      actorUid: 'krin',
      actorName: 'Krin',
      type: 'profile_view',
      messagePreview: '',
      chatId: '',
      read: false,
      createdAtMs: 200,
      updatedAtMs: 500,
    },
    {
      id: 'pv_me_ana',
      recipientUid: 'me',
      actorUid: 'ana',
      actorName: 'Ana',
      type: 'profile_view',
      messagePreview: '',
      chatId: '',
      read: true,
      createdAtMs: 100,
      updatedAtMs: 300,
    },
    {
      id: 'msg_1',
      recipientUid: 'me',
      actorUid: 'krin',
      actorName: 'Krin',
      type: 'message',
      messagePreview: 'Bora jogar!',
      chatId: 'krin_me',
      read: false,
      createdAtMs: 600,
      updatedAtMs: 600,
    },
  ];

  const grouped = groupNotifications(items);
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].type, 'message');
  assert.equal(grouped[0].title, 'Seu amigo Krin te mandou uma mensagem');
  assert.equal(grouped[1].type, 'profile_view');
  assert.equal(grouped[1].title, 'Krin e mais 1 analisaram seu perfil');
  assert.equal(grouped[1].read, false);
  assert.equal(grouped[1].ids.length, 2);
});

test('formats relative Portuguese timestamps cleanly', () => {
  const now = 1_000_000;
  assert.equal(formatRelativeTimePt(now - 20_000, now), 'Agora');
  assert.equal(formatRelativeTimePt(now - 5 * 60_000, now), '5 min');
  assert.equal(formatRelativeTimePt(now - 3 * 3600_000, now), '3 h');
  assert.equal(formatRelativeTimePt(now - 2 * 86400_000, now), '2 d');
});

test('groups multiple message notifications from the same sender as 1 item with preview list', () => {
  const items: NotificationItem[] = [
    {
      id: 'm1',
      recipientUid: 'me',
      actorUid: 'krin',
      actorName: 'Krin',
      type: 'message',
      messagePreview: 'E aí?',
      chatId: 'krin_me',
      read: true,
      createdAtMs: 100,
      updatedAtMs: 100,
    },
    {
      id: 'm2',
      recipientUid: 'me',
      actorUid: 'krin',
      actorName: 'Krin',
      type: 'message',
      messagePreview: 'Bora jogar Solara?',
      chatId: 'krin_me',
      read: false,
      createdAtMs: 200,
      updatedAtMs: 200,
    },
    {
      id: 'msg_me_ana',
      recipientUid: 'me',
      actorUid: 'ana',
      actorName: 'Ana',
      type: 'message',
      messagePreview: 'Oi!',
      recentMessages: ['Cheguei!', 'Oi!'],
      chatId: 'ana_me',
      read: false,
      createdAtMs: 300,
      updatedAtMs: 300,
    },
  ];

  const grouped = groupNotifications(items);
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].actorName, 'Ana');
  assert.deepEqual(grouped[0].recentMessages, ['Cheguei!', 'Oi!']);
  assert.equal(grouped[1].actorName, 'Krin');
  assert.equal(grouped[1].read, false);
  assert.deepEqual(grouped[1].ids, ['m2', 'm1']);
  assert.deepEqual(grouped[1].recentMessages, ['Bora jogar Solara?', 'E aí?']);
});

test('findFreshNotification detects updates on deterministic message and profile_view IDs', () => {
  const seen = new Map<string, string>();
  const msg1: NotificationItem = {
    id: 'msg_me_ana',
    recipientUid: 'me',
    actorUid: 'ana',
    actorName: 'Ana',
    type: 'message',
    messagePreview: 'Oi!',
    recentMessages: ['Oi!'],
    chatId: 'ana_me',
    read: false,
    createdAtMs: 100,
    updatedAtMs: 100,
  };
  seen.set(msg1.id, buildNotificationVersionKey(msg1));

  assert.equal(findFreshNotification([msg1], seen), null);

  const msg2: NotificationItem = {
    ...msg1,
    messagePreview: 'Vamos jogar?',
    recentMessages: ['Vamos jogar?', 'Oi!'],
    updatedAtMs: 200,
  };
  const fresh = findFreshNotification([msg2], seen);
  assert.equal(fresh?.id, 'msg_me_ana');
  assert.equal(fresh?.messagePreview, 'Vamos jogar?');

  seen.set(msg2.id, buildNotificationVersionKey(msg2));
  assert.equal(findFreshNotification([msg2], seen), null);

  const pv: NotificationItem = {
    id: 'pv_me_krin',
    recipientUid: 'me',
    actorUid: 'krin',
    actorName: 'Krin',
    type: 'profile_view',
    messagePreview: '',
    chatId: '',
    read: false,
    createdAtMs: 300,
    updatedAtMs: 300,
  };
  assert.equal(findFreshNotification([msg2, pv], seen)?.type, 'profile_view');
});
