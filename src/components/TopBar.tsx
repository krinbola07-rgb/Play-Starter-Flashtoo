import React, { useEffect, useState } from 'react';
import { maskEmail } from '../lib/maskEmail';
import { unlockAudio, playOkSound } from '../lib/psAudio';
import { sanitizeCssImageUrl } from '../lib/securityHelpers';
import { formatBadgeCount } from '../lib/socialHelpers';
import {
  Ps4BrowserGlobeIcon,
  Ps4LibraryIcon,
  Ps4SettingsToolboxIcon,
  Ps4StoreIcon,
  Ps4ThemesBrushIcon,
  Ps4WhatsNewIcon,
} from './Ps4Icons';

interface TopBarProps {
  playerName: string;
  userEmail: string;
  avatar: string;
  showClock: boolean;
  statusColor?: string;
  statusLabel?: string;
  statusNote?: string;
  unreadCount?: number;
  onUserClick: () => void;
  onOpenStore?: () => void;
  onOpenNews?: () => void;
  onOpenLibrary?: () => void;
  onOpenWeb?: () => void;
  onOpenPersonalize?: () => void;
  onOpenSettings?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  playerName,
  userEmail,
  avatar,
  showClock,
  statusColor,
  statusLabel,
  statusNote,
  unreadCount = 0,
  onUserClick,
  onOpenStore,
  onOpenNews,
  onOpenLibrary,
  onOpenWeb,
  onOpenPersonalize,
  onOpenSettings,
}) => {
  const [logoOpen, setLogoOpen] = useState(false);
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  );

  useEffect(() => {
    const update = () =>
      setClockText(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
    update();
    const timer = setInterval(update, 10000);
    return () => clearInterval(timer);
  }, []);

  const maskedEmail = maskEmail(userEmail);
  const subtitle = statusNote
    ? statusNote
    : maskedEmail || statusLabel || 'Sem e-mail conectado';
  const newsBadge = formatBadgeCount(unreadCount);

  return (
    <header id="top">
      <button
        type="button"
        id="logo"
        className={logoOpen ? 'open' : ''}
        title="Player Starter"
        onClick={() => {
          unlockAudio();
          setLogoOpen((prev) => !prev);
        }}
      >
        <span className="ps">PS</span>
        <span className="full">Player Starter</span>
      </button>

      <nav className="ps4-func-bar" aria-label="Área de funções do sistema">
        {onOpenStore && (
          <button
            type="button"
            className="ps4-func-btn"
            title="Play Store"
            aria-label="Play Store"
            onClick={() => {
              unlockAudio();
              playOkSound();
              onOpenStore();
            }}
          >
            <Ps4StoreIcon />
          </button>
        )}
        {onOpenNews && (
          <button
            type="button"
            className="ps4-func-btn"
            title="Novidades"
            aria-label="Novidades"
            onClick={() => {
              unlockAudio();
              playOkSound();
              onOpenNews();
            }}
          >
            <Ps4WhatsNewIcon />
            {newsBadge && <span className="ps4-func-badge">{newsBadge}</span>}
          </button>
        )}
        {onOpenLibrary && (
          <button
            type="button"
            className="ps4-func-btn"
            title="Biblioteca"
            aria-label="Biblioteca"
            onClick={() => {
              unlockAudio();
              playOkSound();
              onOpenLibrary();
            }}
          >
            <Ps4LibraryIcon />
          </button>
        )}
        {onOpenWeb && (
          <button
            type="button"
            className="ps4-func-btn"
            title="Navegador de Internet"
            aria-label="Navegador de Internet"
            onClick={() => {
              unlockAudio();
              playOkSound();
              onOpenWeb();
            }}
          >
            <Ps4BrowserGlobeIcon />
          </button>
        )}
        {onOpenPersonalize && (
          <button
            type="button"
            className="ps4-func-btn"
            title="Temas e Personalizar"
            aria-label="Temas e Personalizar"
            onClick={() => {
              unlockAudio();
              playOkSound();
              onOpenPersonalize();
            }}
          >
            <Ps4ThemesBrushIcon />
          </button>
        )}
        {onOpenSettings && (
          <button
            type="button"
            className="ps4-func-btn"
            title="Configurações"
            aria-label="Configurações"
            onClick={() => {
              unlockAudio();
              playOkSound();
              onOpenSettings();
            }}
          >
            <Ps4SettingsToolboxIcon />
          </button>
        )}
      </nav>

      <div id="user">
        <button
          type="button"
          className="user-badge"
          onClick={() => {
            unlockAudio();
            onUserClick();
          }}
          title={
            maskedEmail
              ? `${playerName} (${maskedEmail})`
              : statusLabel
              ? `${playerName} — ${statusLabel}`
              : 'Perfil e Amigos'
          }
        >
          <div className="av-wrap">
            {(() => {
              const safeAvatar = sanitizeCssImageUrl(avatar);
              return (
                <div
                  className="av"
                  id="avatar"
                  style={safeAvatar ? { background: `url("${safeAvatar}") center/cover` } : undefined}
                >
                  {safeAvatar ? '' : (playerName[0] || 'P').toUpperCase()}
                </div>
              );
            })()}
            {statusColor && (
              <i
                className="av-dot"
                style={{ background: statusColor }}
                title={statusLabel}
                aria-hidden="true"
              />
            )}
          </div>
          <div className="user-info">
            <span id="uname">{playerName}</span>
            <span id="uemail">{subtitle}</span>
          </div>
        </button>
        {showClock && <span id="clock">{clockText}</span>}
      </div>
    </header>
  );
};
