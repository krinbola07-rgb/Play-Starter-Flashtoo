import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { DoorOpen, Gamepad2, Pencil, UserPlus, X } from 'lucide-react';
import type { SavedAccountSlot } from '../lib/accountStorage';
import { maskEmail } from '../lib/maskEmail';
import { isEmbeddedInIframe } from '../lib/authHelpers';
import { playMoveSound, playOkSound, unlockAudio } from '../lib/psAudio';
import { formatBadgeCount } from '../lib/socialHelpers';
import { sanitizeCssImageUrl } from '../lib/securityHelpers';

interface IntroScreenProps {
  visible: boolean;
  exiting: boolean;
  authReady: boolean;
  authUser: User | null;
  connectedUids?: string[];
  unreadCounts?: Record<string, number>;
  savedAccountName: string;
  savedAccounts: SavedAccountSlot[];
  accountAvatars: Record<string, string>;
  guestAvatar: string;
  authBusy: boolean;
  authError: string;
  onAddAccount: () => Promise<void>;
  onSelectSavedAccount: (slot: SavedAccountSlot) => Promise<void>;
  onRemoveSavedAccount: (uid: string) => void;
  onSaveNameAndStart: (name: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onContinueGuest: () => Promise<void>;
}

export const IntroScreen: React.FC<IntroScreenProps> = ({
  visible,
  exiting,
  authReady,
  authUser,
  connectedUids = [],
  unreadCounts = {},
  savedAccountName,
  savedAccounts,
  accountAvatars,
  guestAvatar,
  authBusy,
  authError,
  onAddAccount,
  onSelectSavedAccount,
  onRemoveSavedAccount,
  onSaveNameAndStart,
  onSignOut,
  onContinueGuest,
}) => {
  const [nameInput, setNameInput] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(0);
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

  useEffect(() => {
    if (authUser) {
      const initial =
        savedAccountName || authUser.displayName || (authUser.email?.split('@')[0] ?? 'Player');
      setNameInput(initial.slice(0, 32));
      setEditingName(!savedAccountName);
      const idx = savedAccounts.findIndex((a) => a.uid === authUser.uid);
      setSelectedSlot(idx >= 0 ? idx : 0);
    } else {
      setNameInput('');
      setEditingName(false);
      setSelectedSlot(0);
    }
  }, [authUser, savedAccountName, savedAccounts.length]);

  const totalSlots = savedAccounts.length + 2; // saved accounts + Convidado + Adicionar conta
  const guestIdx = savedAccounts.length;
  const addIdx = savedAccounts.length + 1;

  useEffect(() => {
    if (selectedSlot >= totalSlots) {
      setSelectedSlot(Math.max(0, totalSlots - 1));
    }
  }, [selectedSlot, totalSlots]);

  useEffect(() => {
    if (!visible || exiting || !authReady || editingName) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (authBusy) return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        unlockAudio();
        playMoveSound();
        setSelectedSlot((s) => (s - 1 + totalSlots) % totalSlots);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        unlockAudio();
        playMoveSound();
        setSelectedSlot((s) => (s + 1) % totalSlots);
      } else if (e.key === 'Enter' || e.key === ' ') {
        const activeEl = document.activeElement as HTMLElement | null;
        if (activeEl && activeEl.tagName === 'BUTTON') return;
        e.preventDefault();
        unlockAudio();
        playOkSound();
        if (selectedSlot < savedAccounts.length) {
          void onSelectSavedAccount(savedAccounts[selectedSlot]);
        } else if (selectedSlot === guestIdx) {
          void onContinueGuest();
        } else {
          void onAddAccount();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    addIdx,
    authBusy,
    authReady,
    editingName,
    exiting,
    guestIdx,
    onAddAccount,
    onContinueGuest,
    onSelectSavedAccount,
    savedAccounts,
    selectedSlot,
    totalSlots,
    visible,
  ]);

  if (!visible) return null;

  const trimmed = nameInput.trim();
  const previewLetter = (trimmed || authUser?.email || 'P')[0].toUpperCase();
  const activeAvatar =
    (authUser ? accountAvatars[authUser.uid] : '') || authUser?.photoURL || '';

  return (
    <div
      id="intro"
      className={exiting ? 'out' : ''}
      role="dialog"
      aria-modal="true"
      aria-label="Seleção de usuário do PS"
    >
      <header className="ps4-intro-top">
        <div className="ps4-brand">
          <span className="lg">PS</span>
          <span className="ps4-brand-name">PLAYER STARTER</span>
        </div>
        <div className="ps4-intro-clock">{clockText}</div>
      </header>

      <main className="ps4-intro-main">
        {!authReady ? (
          <div className="ps4-loading">
            <h1 className="ps4-heading">Iniciando o PS...</h1>
            <p className="ps4-sub">Verificando perfis salvos</p>
          </div>
        ) : editingName && authUser ? (
          <form
            className="ps4-name-setup"
            onSubmit={(e) => {
              e.preventDefault();
              if (!trimmed || authBusy) return;
              void onSaveNameAndStart(trimmed);
            }}
          >
            <p className="ps4-kicker">Conta conectada: {maskEmail(authUser.email)}</p>
            <h1 className="ps4-heading">Escolha o nome do seu perfil</h1>

            <div className="ps4-profile-editor">
              {(() => {
                const safeActiveAvatar = sanitizeCssImageUrl(activeAvatar);
                return (
                  <div
                    className="ps4-avatar-box ps4-avatar-profile"
                    style={
                      safeActiveAvatar
                        ? { background: `url("${safeActiveAvatar}") center/cover` }
                        : undefined
                    }
                  >
                    {!safeActiveAvatar && <span className="ps4-avatar-letter">{previewLetter}</span>}
                  </div>
                );
              })()}

              <div className="ps4-profile-fields">
                <label htmlFor="intro-account-name" className="ps4-field-label">
                  Nome exibido no console (cada e-mail tem perfil e visual separados)
                </label>
                <input
                  id="intro-account-name"
                  type="text"
                  className="ps4-input"
                  maxLength={32}
                  placeholder="Digite o nome da sua conta"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  autoFocus
                />
                <div className="ps4-form-actions">
                  <button type="submit" className="btn primary" disabled={!trimmed || authBusy}>
                    {authBusy ? 'Salvando...' : 'Salvar nome e entrar'}
                  </button>
                  {savedAccountName ? (
                    <button
                      type="button"
                      className="btn ghost"
                      disabled={authBusy}
                      onClick={() => {
                        unlockAudio();
                        setEditingName(false);
                      }}
                    >
                      Cancelar
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn ghost"
                      disabled={authBusy}
                      onClick={() => {
                        unlockAudio();
                        void onSignOut();
                      }}
                    >
                      Trocar e-mail
                    </button>
                  )}
                </div>
              </div>
            </div>
          </form>
        ) : (
          <>
            <p className="ps4-kicker">Bem-vindo de volta ao PS</p>
            <h1 className="ps4-heading">Quem está usando este PS?</h1>

            <div className="ps4-users" role="list">
              {savedAccounts.map((slot, idx) => {
                const isActive = authUser?.uid === slot.uid;
                const isConnected = connectedUids.includes(slot.uid);
                const badgeText = formatBadgeCount(unreadCounts[slot.uid] || 0);
                const displayAvatar = accountAvatars[slot.uid] || slot.photoUrl || '';
                const letter = (slot.accountName || 'P')[0].toUpperCase();
                return (
                  <div key={slot.uid} className="ps4-user-slot" role="listitem">
                    <button
                      type="button"
                      className={`ps4-user-card${selectedSlot === idx ? ' sel' : ''}`}
                      data-start={isActive ? 'true' : undefined}
                      aria-pressed={selectedSlot === idx}
                      disabled={authBusy}
                      onClick={() => {
                        unlockAudio();
                        if (selectedSlot !== idx) {
                          setSelectedSlot(idx);
                          playMoveSound();
                          return;
                        }
                        playOkSound();
                        void onSelectSavedAccount(slot);
                      }}
                    >
                      {(() => {
                        const safeDisplayAvatar = sanitizeCssImageUrl(displayAvatar);
                        return (
                          <div
                            className="ps4-avatar-box ps4-avatar-profile"
                            style={
                              safeDisplayAvatar
                                ? { background: `url("${safeDisplayAvatar}") center/cover` }
                                : undefined
                            }
                          >
                            {!safeDisplayAvatar && <span className="ps4-avatar-letter">{letter}</span>}
                        {badgeText && (
                          <span
                            className="ps4-avatar-badge"
                            aria-label={`${badgeText} notificações não lidas`}
                          >
                            {badgeText}
                          </span>
                        )}
                            <span className={`ps4-card-pill${isActive ? ' always' : ''}`}>
                              {isActive ? 'Conectada' : isConnected ? 'Trocar' : 'Entrar'}
                            </span>
                          </div>
                        );
                      })()}
                      <span className="ps4-user-title">{slot.accountName}</span>
                      <span className="ps4-user-sub">{maskEmail(slot.emailMasked)}</span>
                    </button>
                    <button
                      type="button"
                      className="ps4-slot-remove"
                      title={`Remover ${slot.accountName} desta tela`}
                      aria-label={`Remover ${slot.accountName} da tela inicial`}
                      disabled={authBusy}
                      onClick={(e) => {
                        e.stopPropagation();
                        unlockAudio();
                        onRemoveSavedAccount(slot.uid);
                      }}
                    >
                      <X aria-hidden="true" />
                    </button>
                  </div>
                );
              })}

              <button
                type="button"
                className={`ps4-user-card${selectedSlot === guestIdx ? ' sel' : ''}`}
                data-start={!authUser ? 'true' : undefined}
                aria-pressed={selectedSlot === guestIdx}
                disabled={authBusy}
                onClick={() => {
                  unlockAudio();
                  if (selectedSlot !== guestIdx) {
                    setSelectedSlot(guestIdx);
                    playMoveSound();
                    return;
                  }
                  playOkSound();
                  void onContinueGuest();
                }}
              >
                {(() => {
                  const safeGuestAvatar = sanitizeCssImageUrl(guestAvatar);
                  return (
                    <div
                      className="ps4-avatar-box ps4-avatar-guest"
                      style={
                        safeGuestAvatar
                          ? { background: `url("${safeGuestAvatar}") center/cover` }
                          : undefined
                      }
                    >
                      {!safeGuestAvatar && <Gamepad2 aria-hidden="true" className="ps4-avatar-icon" />}
                      <span className="ps4-card-pill">Entrar</span>
                    </div>
                  );
                })()}
                <span className="ps4-user-title">Convidado</span>
                <span className="ps4-user-sub">Perfil local separado</span>
              </button>

              <button
                type="button"
                className={`ps4-user-card${selectedSlot === addIdx ? ' sel' : ''}`}
                data-add-account="true"
                aria-pressed={selectedSlot === addIdx}
                disabled={authBusy}
                onClick={() => {
                  unlockAudio();
                  if (selectedSlot !== addIdx) {
                    setSelectedSlot(addIdx);
                    playMoveSound();
                    return;
                  }
                  playOkSound();
                  void onAddAccount();
                }}
              >
                <div className="ps4-avatar-box ps4-avatar-email">
                  <UserPlus aria-hidden="true" className="ps4-avatar-icon" />
                  <span className="ps4-card-pill">
                    {authBusy ? 'Conectando...' : 'Adicionar'}
                  </span>
                </div>
                <span className="ps4-user-title">Adicionar conta</span>
                <span className="ps4-user-sub">Conectar outro e-mail</span>
              </button>
            </div>

            {authUser && (
              <div className="ps4-active-bar">
                <button
                  type="button"
                  className="ps4-active-btn"
                  disabled={authBusy}
                  onClick={() => {
                    unlockAudio();
                    setEditingName(true);
                  }}
                >
                  <Pencil aria-hidden="true" />
                  <span>Mudar nome</span>
                </button>
                <button
                  type="button"
                  className="ps4-active-btn danger"
                  disabled={authBusy}
                  onClick={() => {
                    unlockAudio();
                    void onSignOut();
                  }}
                >
                  <DoorOpen aria-hidden="true" />
                  <span>Sair da conta</span>
                </button>
              </div>
            )}
          </>
        )}

        {authError && (
          <div className="intro-error">
            <span>{authError}</span>
            {isEmbeddedInIframe() && typeof window !== 'undefined' && (
              <a
                href={window.location.href}
                target="_blank"
                rel="noopener noreferrer"
                className="btn ghost"
                style={{
                  marginLeft: 10,
                  padding: '6px 12px',
                  fontSize: 12,
                  textDecoration: 'none',
                  display: 'inline-block',
                }}
              >
                Abrir em nova guia
              </a>
            )}
          </div>
        )}
      </main>

      <footer className="ps4-intro-foot">
        <div className="ps4-hints">
          <span>
            <b>← → / Clique</b> Selecionar usuário
          </span>
          <span>
            <b>2º clique / Enter</b> Entrar
          </span>
        </div>
        <p className="ps4-disclaimer">
          Site independente de jogos Flash e web, inspirado no estilo de menu de console. Sem
          associação com a Sony ou PlayStation.
        </p>
      </footer>
    </div>
  );
};
