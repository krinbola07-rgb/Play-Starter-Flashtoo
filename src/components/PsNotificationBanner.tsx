import React from 'react';
import { Bell, Eye, MessageCircle, Star, UserCheck, UserMinus, UserPlus, X } from 'lucide-react';

export type PsBannerKind =
  | 'message'
  | 'friend_request'
  | 'friend_accepted'
  | 'friend_removed'
  | 'profile_view'
  | 'favorite'
  | 'info';

export interface PsBannerItem {
  id: string;
  kind: PsBannerKind;
  title: string;
  body: string;
  onClick?: () => void;
}

interface PsNotificationBannerProps {
  item: PsBannerItem | null;
  visible: boolean;
  onDismiss: () => void;
}

function renderBannerIcon(kind: PsBannerKind) {
  switch (kind) {
    case 'message':
      return <MessageCircle aria-hidden="true" />;
    case 'friend_request':
      return <UserPlus aria-hidden="true" />;
    case 'friend_accepted':
      return <UserCheck aria-hidden="true" />;
    case 'friend_removed':
      return <UserMinus aria-hidden="true" />;
    case 'profile_view':
      return <Eye aria-hidden="true" />;
    case 'favorite':
      return <Star aria-hidden="true" fill="currentColor" />;
    default:
      return <Bell aria-hidden="true" />;
  }
}

export const PsNotificationBanner: React.FC<PsNotificationBannerProps> = ({
  item,
  visible,
  onDismiss,
}) => {
  if (!item) return null;

  return (
    <div
      className={`ps-nbanner${visible ? ' on' : ''}${item.onClick ? ' clickable' : ''}`}
      role="status"
      aria-live="polite"
      onClick={() => {
        if (item.onClick) {
          item.onClick();
          onDismiss();
        }
      }}
    >
      <div className={`ps-nbanner-ico k-${item.kind}`}>{renderBannerIcon(item.kind)}</div>
      <div className="ps-nbanner-copy">
        <strong>{item.title}</strong>
        <span>{item.body}</span>
      </div>
      <button
        type="button"
        className="ps-nbanner-x"
        aria-label="Fechar aviso"
        onClick={(e) => {
          e.stopPropagation();
          onDismiss();
        }}
      >
        <X aria-hidden="true" />
      </button>
    </div>
  );
};
