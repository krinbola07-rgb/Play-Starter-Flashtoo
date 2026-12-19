import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Bell,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Eye,
  MessageCircle,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  deleteNotificationIds,
  loadProfileViews,
  markNotificationsRead,
  type ProfileViewRecord,
} from '../firebase';
import { playMoveSound, playOkSound, unlockAudio } from '../lib/psAudio';
import { sanitizePhotoUrl } from '../lib/securityHelpers';
import {
  formatRelativeTimePt,
  type GroupedNotificationItem,
  groupNotifications,
  type NotificationItem,
} from '../lib/socialHelpers';
import { Ps4WhatsNewIcon } from './Ps4Icons';

export interface ProfileNavigationIntent {
  kind: 'chat' | 'profile' | 'requests';
  uid?: string;
  accountName?: string;
  nonce: number;
}

type NewsFilter = 'all' | 'message' | 'friends' | 'profile_view';

interface NewsScreenProps {
  open: boolean;
  authUser: User | null;
  notifications: NotificationItem[];
  onConnectEmail: () => Promise<void>;
  onNavigateProfile: (intent: Omit<ProfileNavigationIntent, 'nonce'>) => void;
  onShowToast: (msg: string) => void;
  onClose: () => void;
  newsRef: React.RefObject<HTMLDivElement | null>;
}

function renderIcon(type: GroupedNotificationItem['type']) {
  if (type === 'message') return <MessageCircle aria-hidden="true" />;
  if (type === 'friend_accepted') return <UserCheck aria-hidden="true" />;
  if (type === 'friend_removed') return <UserMinus aria-hidden="true" />;
  if (type === 'friend_request') return <UserPlus aria-hidden="true" />;
  return <Eye aria-hidden="true" />;
}

function typeLabel(type: GroupedNotificationItem['type']): string {
  if (type === 'message') return 'Mensagem';
  if (type === 'friend_accepted') return 'Amizade';
  if (type === 'friend_removed') return 'Amizade';
  if (type === 'friend_request') return 'Pedido';
  return 'Visita ao perfil';
}

export const NewsScreen: React.FC<NewsScreenProps> = ({
  open,
  authUser,
  notifications,
  onConnectEmail,
  onNavigateProfile,
  onShowToast,
  onClose,
  newsRef,
}) => {
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<NewsFilter>('all');
  const [showViewers, setShowViewers] = useState(false);
  const [viewers, setViewers] = useState<ProfileViewRecord[]>([]);
  const [loadingViewers, setLoadingViewers] = useState(false);
  const [expandedMsgKeys, setExpandedMsgKeys] = useState<Record<string, boolean>>({});

  const grouped = useMemo(() => groupNotifications(notifications), [notifications]);
  const unreadIds = useMemo(
    () => notifications.filter((n) => !n.read).map((n) => n.id),
    [notifications]
  );

  const filtered = useMemo(() => {
    if (filter === 'all') return grouped;
    if (filter === 'message') return grouped.filter((g) => g.type === 'message');
    if (filter === 'profile_view') return grouped.filter((g) => g.type === 'profile_view');
    return grouped.filter(
      (g) =>
        g.type === 'friend_accepted' ||
        g.type === 'friend_removed' ||
        g.type === 'friend_request'
    );
  }, [grouped, filter]);

  const counts = useMemo(
    () => ({
      all: grouped.length,
      message: grouped.filter((g) => g.type === 'message').length,
      friends: grouped.filter(
        (g) =>
          g.type === 'friend_accepted' ||
          g.type === 'friend_removed' ||
          g.type === 'friend_request'
      ).length,
      profile_view: grouped.filter((g) => g.type === 'profile_view').length,
    }),
    [grouped]
  );

  useEffect(() => {
    if (!open) {
      setShowViewers(false);
      setFilter('all');
      setExpandedMsgKeys({});
      return;
    }
    if (authUser) {
      setLoadingViewers(true);
      void loadProfileViews(authUser.uid)
        .then((rows) => setViewers(rows))
        .finally(() => setLoadingViewers(false));
    } else {
      setViewers([]);
    }
  }, [open, authUser]);

  const handleMarkAllRead = async () => {
    if (!authUser || unreadIds.length === 0 || busy) return;
    unlockAudio();
    playOkSound();
    setBusy(true);
    try {
      await markNotificationsRead(unreadIds);
      onShowToast('Novidades marcadas como lidas');
    } catch {
      onShowToast('Não foi possível atualizar agora');
    } finally {
      setBusy(false);
    }
  };

  const handleClearAll = async () => {
    if (!authUser || notifications.length === 0 || busy) return;
    unlockAudio();
    playOkSound();
    setBusy(true);
    try {
      await deleteNotificationIds(notifications.map((n) => n.id));
      onShowToast('Novidades limpas');
    } catch {
      onShowToast('Não foi possível limpar agora');
    } finally {
      setBusy(false);
    }
  };

  const handleItemClick = async (item: GroupedNotificationItem) => {
    unlockAudio();
    playOkSound();

    if (!item.read) {
      void markNotificationsRead(item.ids).catch(() => {});
    }

    if (item.type === 'profile_view') {
      setShowViewers(true);
      if (authUser) {
        setLoadingViewers(true);
        try {
          setViewers(await loadProfileViews(authUser.uid));
        } finally {
          setLoadingViewers(false);
        }
      }
      return;
    }

    if (item.type === 'message') {
      onNavigateProfile({
        kind: 'chat',
        uid: item.actorUid,
        accountName: item.actorName,
      });
      return;
    }

    if (item.type === 'friend_request') {
      onNavigateProfile({ kind: 'requests' });
      return;
    }

    onNavigateProfile({
      kind: 'profile',
      uid: item.actorUid,
      accountName: item.actorName,
    });
  };

  const switchFilter = (next: NewsFilter) => {
    if (filter === next) return;
    unlockAudio();
    playMoveSound();
    setFilter(next);
  };

  return (
    <div id="news" ref={newsRef} className={open ? 'lay on' : 'lay'}>
      <div className="psn-wrap">
        <div className="psn-topbar">
          <button
            type="button"
            className="ps4p-back"
            onClick={() => {
              if (showViewers) {
                unlockAudio();
                playMoveSound();
                setShowViewers(false);
                return;
              }
              onClose();
            }}
          >
            <ArrowLeft className="ps4p-ico-btn" aria-hidden="true" />
            <span>{showViewers ? 'Voltar às novidades' : 'Voltar'}</span>
          </button>
          <span className="ps4p-screen-label">
            {showViewers ? 'Visitas ao Perfil' : 'Novidades'}
          </span>
        </div>

        <header className="psn-head">
          <div className="psn-head-title">
            <div className="psn-hero-orb" aria-hidden="true">
              {showViewers ? <Eye /> : <Ps4WhatsNewIcon />}
            </div>
            <div>
              <h1>{showViewers ? 'Quem analisou seu perfil' : 'Novidades'}</h1>
              <p>
                {showViewers
                  ? 'Lista pública de jogadores que abriram e viram o seu perfil.'
                  : 'Mensagens de amigos, amizades aceitas, removidas e visitas ao seu perfil.'}
              </p>
            </div>
          </div>

          {authUser && !showViewers && notifications.length > 0 && (
            <div className="psn-actions">
              {unreadIds.length > 0 && (
                <button
                  type="button"
                  className="ps4p-btn ghost sm"
                  disabled={busy}
                  onClick={() => void handleMarkAllRead()}
                >
                  <CheckCheck className="ps4p-ico-btn" aria-hidden="true" />
                  <span>Marcar lidas</span>
                </button>
              )}
              <button
                type="button"
                className="ps4p-btn ghost sm danger-hover"
                disabled={busy}
                onClick={() => void handleClearAll()}
              >
                <Trash2 className="ps4p-ico-btn" aria-hidden="true" />
                <span>Limpar</span>
              </button>
            </div>
          )}
        </header>

        {authUser && !showViewers && grouped.length > 0 && (
          <nav className="psn-tabs" aria-label="Filtrar novidades">
            <button
              type="button"
              className={`psn-tab${filter === 'all' ? ' on' : ''}`}
              onClick={() => switchFilter('all')}
            >
              <Bell className="ps4p-ico-sm" aria-hidden="true" />
              <span>Todas</span>
              <em>{counts.all}</em>
            </button>
            <button
              type="button"
              className={`psn-tab${filter === 'message' ? ' on' : ''}`}
              onClick={() => switchFilter('message')}
            >
              <MessageCircle className="ps4p-ico-sm" aria-hidden="true" />
              <span>Mensagens</span>
              <em>{counts.message}</em>
            </button>
            <button
              type="button"
              className={`psn-tab${filter === 'friends' ? ' on' : ''}`}
              onClick={() => switchFilter('friends')}
            >
              <Users className="ps4p-ico-sm" aria-hidden="true" />
              <span>Amizades</span>
              <em>{counts.friends}</em>
            </button>
            <button
              type="button"
              className={`psn-tab${filter === 'profile_view' ? ' on' : ''}`}
              onClick={() => switchFilter('profile_view')}
            >
              <Eye className="ps4p-ico-sm" aria-hidden="true" />
              <span>Visitas</span>
              <em>{counts.profile_view}</em>
            </button>
          </nav>
        )}

        {!authUser ? (
          <div className="psn-empty">
            <div className="psn-empty-orb" aria-hidden="true">
              <Bell />
            </div>
            <h2>Conecte sua conta para ver Novidades</h2>
            <p>
              Receba avisos quando seus amigos mandarem mensagens, aceitarem pedidos ou analisarem
              o seu perfil.
            </p>
            <button
              type="button"
              className="ps4p-btn primary"
              onClick={() => void onConnectEmail()}
            >
              <UserPlus className="ps4p-ico-btn" aria-hidden="true" />
              <span>Conectar conta</span>
            </button>
          </div>
        ) : showViewers ? (
          <div key="viewers" className="psn-list">
            {loadingViewers ? (
              <div className="psn-empty compact">
                <div className="psn-loader" aria-hidden="true" />
                <p>Carregando quem analisou seu perfil...</p>
              </div>
            ) : viewers.length === 0 ? (
              <div className="psn-empty compact">
                <div className="psn-empty-orb" aria-hidden="true">
                  <Eye />
                </div>
                <h2>Ninguém analisou seu perfil ainda</h2>
                <p>Quando outro jogador abrir seu perfil, ele aparecerá aqui.</p>
              </div>
            ) : (
              viewers.map((v, idx) => (
                <button
                  key={v.id}
                  type="button"
                  className="psn-item"
                  style={{ '--k': Math.min(idx, 12) } as React.CSSProperties}
                  onClick={() => {
                    unlockAudio();
                    playOkSound();
                    onNavigateProfile({
                      kind: 'profile',
                      uid: v.viewerUid,
                      accountName: v.viewerName,
                    });
                  }}
                >
                  <div
                    className="psn-avatar"
                    style={
                      sanitizePhotoUrl(v.viewerPhotoUrl)
                        ? { background: `url("${sanitizePhotoUrl(v.viewerPhotoUrl)}") center/cover` }
                        : undefined
                    }
                  >
                    {!sanitizePhotoUrl(v.viewerPhotoUrl) && <span>{(v.viewerName || 'P')[0].toUpperCase()}</span>}
                  </div>
                  <div className="psn-body">
                    <strong>{v.viewerName}</strong>
                    <span>Analisou seu perfil</span>
                  </div>
                  <span className="psn-time">{formatRelativeTimePt(v.viewedAtMs)}</span>
                  <ChevronRight className="psn-arrow" aria-hidden="true" />
                </button>
              ))
            )}
          </div>
        ) : grouped.length === 0 ? (
          <div className="psn-empty">
            <div className="psn-empty-orb" aria-hidden="true">
              <Bell />
            </div>
            <h2>Nenhuma novidade por enquanto</h2>
            <p>
              Quando um amigo mandar mensagem, aceitar ou remover amizade, ou alguém analisar seu
              perfil, vai aparecer aqui.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="psn-empty compact">
            <div className="psn-empty-orb" aria-hidden="true">
              <Bell />
            </div>
            <h2>Nada nessa categoria ainda</h2>
            <p>Toque em &ldquo;Todas&rdquo; para ver suas outras notificações.</p>
          </div>
        ) : (
          <div key={filter} className="psn-list">
            {filtered.map((item, idx) => {
              const isMessage = item.type === 'message';
              const isExpanded = Boolean(expandedMsgKeys[item.key]);
              const previews = item.recentMessages.length > 0 ? item.recentMessages : [];

              if (isMessage) {
                return (
                  <div
                    key={item.key}
                    className={`psn-msg-group${item.read ? '' : ' unread'}${isExpanded ? ' expanded' : ''}`}
                    style={{ '--k': Math.min(idx, 12) } as React.CSSProperties}
                  >
                    <div className="psn-item psn-item-inner">
                      <button
                        type="button"
                        className="psn-item-main"
                        onClick={() => void handleItemClick(item)}
                      >
                        <div className={`psn-icon kind-${item.type}`}>{renderIcon(item.type)}</div>
                        <div className="psn-body">
                          <strong>{item.title}</strong>
                          <span className="psn-subline">
                            {item.subtitle ? item.subtitle : typeLabel(item.type)}
                          </span>
                        </div>
                        <div className="psn-meta">
                          {!item.read && <i className="psn-dot" aria-label="Não lida" />}
                          <span className="psn-time">{formatRelativeTimePt(item.updatedAtMs)}</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        className="psn-msg-expand"
                        aria-expanded={isExpanded}
                        aria-label={isExpanded ? 'Ocultar mensagens recentes' : 'Ver mensagens recentes'}
                        title={isExpanded ? 'Ocultar mensagens' : 'Ver mensagens'}
                        onClick={(e) => {
                          e.stopPropagation();
                          unlockAudio();
                          playMoveSound();
                          setExpandedMsgKeys((prev) => ({ ...prev, [item.key]: !prev[item.key] }));
                          if (!item.read) {
                            void markNotificationsRead(item.ids).catch(() => {});
                          }
                        }}
                      >
                        {isExpanded ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="psn-msg-list">
                        {previews.length === 0 ? (
                          <div className="psn-msg-preview muted">
                            Sem prévia de texto disponível.
                          </div>
                        ) : (
                          previews.map((text, mIdx) => (
                            <div key={`${item.key}_m_${mIdx}`} className="psn-msg-preview">
                              <MessageCircle className="psn-msg-preview-ico" aria-hidden="true" />
                              <span>{text}</span>
                            </div>
                          ))
                        )}
                        <button
                          type="button"
                          className="psn-msg-open-btn"
                          onClick={() => void handleItemClick(item)}
                        >
                          <span>Abrir conversa com {item.actorName}</span>
                          <ChevronRight aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <button
                  key={item.key}
                  type="button"
                  className={`psn-item${item.read ? '' : ' unread'}`}
                  style={{ '--k': Math.min(idx, 12) } as React.CSSProperties}
                  onClick={() => void handleItemClick(item)}
                >
                  <div className={`psn-icon kind-${item.type}`}>{renderIcon(item.type)}</div>
                  <div className="psn-body">
                    <strong>{item.title}</strong>
                    <span className="psn-subline">
                      {item.subtitle ? item.subtitle : typeLabel(item.type)}
                    </span>
                  </div>
                  <div className="psn-meta">
                    {!item.read && <i className="psn-dot" aria-label="Não lida" />}
                    <span className="psn-time">{formatRelativeTimePt(item.updatedAtMs)}</span>
                  </div>
                  <ChevronRight className="psn-arrow" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
