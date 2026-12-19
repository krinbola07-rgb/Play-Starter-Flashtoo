import React, { useEffect, useState } from 'react';
import { maskEmail } from '../lib/maskEmail';
import { unlockAudio } from '../lib/psAudio';

interface TopBarProps {
  playerName: string;
  userEmail: string;
  avatar: string;
  showClock: boolean;
  statusColor?: string;
  statusLabel?: string;
  statusNote?: string;
  onUserClick: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  playerName,
  userEmail,
  avatar,
  showClock,
  statusColor,
  statusLabel,
  statusNote,
  onUserClick,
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

  return (
    <header id="top">
      <button
        type="button"
        id="logo"
        className={logoOpen ? 'open' : ''}
        title="Player Star ter"
        onClick={() => {
          unlockAudio();
          setLogoOpen((prev) => !prev);
        }}
      >
        <span className="ps">PS</span>
        <span className="full">Player Star ter</span>
      </button>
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
            <div
              className="av"
              id="avatar"
              style={avatar ? { background: `url("${avatar}") center/cover` } : undefined}
            >
              {avatar ? '' : (playerName[0] || 'P').toUpperCase()}
            </div>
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
