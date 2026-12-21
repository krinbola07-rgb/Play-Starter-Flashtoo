import React, { useEffect, useRef, useState } from 'react';
import { Bell, Download, Sparkles, ThumbsUp, X } from 'lucide-react';
import { playMoveSound, playOkSound, unlockAudio } from '../lib/psAudio';
import { FAKE_DOWNLOAD_LOGS, FAKE_TUTORIAL_STEPS } from '../lib/secretTutorialEasterEgg';

interface SecretTutorialModalProps {
  open: boolean;
  alreadyUnlocked: boolean;
  onUnlockTheme: (notify?: boolean) => void;
  onClose: () => void;
}

export const SecretTutorialModal: React.FC<SecretTutorialModalProps> = ({
  open,
  alreadyUnlocked,
  onUnlockTheme,
  onClose,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [liked, setLiked] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [progress, setProgress] = useState(0);
  const [logIdx, setLogIdx] = useState(0);
  const [displayedText, setDisplayedText] = useState('');
  const unlockTriggeredRef = useRef(false);
  const wasAlreadyUnlockedRef = useRef(alreadyUnlocked);

  useEffect(() => {
    if (!open) return;
    wasAlreadyUnlockedRef.current = alreadyUnlocked;
    setStepIdx(0);
    setLiked(false);
    setSubscribed(false);
    setProgress(0);
    setLogIdx(0);
    unlockTriggeredRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const currentStep = FAKE_TUTORIAL_STEPS[stepIdx] || FAKE_TUTORIAL_STEPS[0];

  // Classic 2012 slow Notepad typing effect (user can click anywhere on notepad to skip ahead)
  useEffect(() => {
    if (!open) return;
    const full = currentStep.notepadText;
    setDisplayedText('');
    let pos = 0;
    const timer = window.setInterval(() => {
      pos += 2;
      if (pos >= full.length) {
        setDisplayedText(full);
        window.clearInterval(timer);
      } else {
        setDisplayedText(full.slice(0, pos));
      }
    }, 18);
    return () => window.clearInterval(timer);
  }, [open, stepIdx, currentStep.notepadText]);

  // Fake 99% download stall animation on step 2 ('download')
  useEffect(() => {
    if (!open || currentStep.id !== 'download') return;
    setProgress(12);
    setLogIdx(0);
    let pct = 12;
    let tick = 0;
    const timer = window.setInterval(() => {
      tick += 1;
      if (pct < 99) {
        pct = Math.min(99, pct + (pct < 75 ? 19 : pct < 95 ? 7 : 1));
        setProgress(pct);
      }
      if (tick % 3 === 0) {
        setLogIdx((prev) => Math.min(FAKE_DOWNLOAD_LOGS.length - 1, prev + 1));
      }
      if (tick >= 14) {
        window.clearInterval(timer);
        setProgress(100);
        unlockAudio();
        playOkSound();
        setStepIdx(3);
        if (!unlockTriggeredRef.current) {
          unlockTriggeredRef.current = true;
          onUnlockTheme(false);
        }
      }
    }, 260);
    return () => window.clearInterval(timer);
  }, [open, currentStep.id, onUnlockTheme]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  if (!open) return null;

  const advance = () => {
    unlockAudio();
    if (stepIdx === 0) {
      setLiked(true);
      setSubscribed(true);
      playMoveSound();
      setStepIdx(1);
    } else if (stepIdx === 1) {
      playOkSound();
      setStepIdx(2);
    } else if (stepIdx === 3) {
      playOkSound();
      onUnlockTheme(true);
      onClose();
    }
  };

  return (
    <div
      className="ps4ee-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Tutorial Secreto 2012"
      onClick={onClose}
    >
      <div className="ps4ee-watermark" aria-hidden="true">
        Unregistered HyperCam 2
      </div>

      <div className="ps4ee-window" onClick={(e) => e.stopPropagation()}>
        <header className="ps4ee-titlebar">
          <div className="ps4ee-titlebar-left">
            <span className="ps4ee-doc-icon" aria-hidden="true">TXT</span>
            <span className="ps4ee-title-text">
              tutorial_tema_secreto_FUNCIONAL_2012.txt - Bloco de Notas
            </span>
          </div>
          <button
            type="button"
            className="ps4ee-win-close"
            aria-label="Fechar janela secreta"
            onClick={onClose}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </header>

        <div className="ps4ee-menubar" aria-hidden="true">
          <span>Arquivo</span>
          <span>Editar</span>
          <span>Formatar</span>
          <span>Exibir</span>
          <span>Ajuda</span>
        </div>

        <div
          className="ps4ee-notepad"
          onClick={() => setDisplayedText(currentStep.notepadText)}
          title="Clique para acelerar a digitação"
        >
          <pre className="ps4ee-pre">
            {displayedText}
            <span className="ps4ee-caret">_</span>
          </pre>
        </div>

        <div className="ps4ee-stage">
          <div className="ps4ee-yt-strip">
            <div className="ps4ee-yt-meta">
              <strong>Como liberar o TEMA DOURADO SECRETO (100% Real No Fake)</strong>
              <span>{currentStep.helper}</span>
            </div>
            <div className="ps4ee-yt-stats">
              <button
                type="button"
                className={`ps4ee-yt-btn${liked ? ' on' : ''}`}
                onClick={() => {
                  unlockAudio();
                  playMoveSound();
                  setLiked(true);
                }}
              >
                <ThumbsUp size={13} aria-hidden="true" />
                <span>{liked ? '42.070' : '42.069'}</span>
              </button>
              <button
                type="button"
                className={`ps4ee-sub-btn${subscribed ? ' on' : ''}`}
                onClick={() => {
                  unlockAudio();
                  playMoveSound();
                  setSubscribed(true);
                }}
              >
                <Bell size={13} aria-hidden="true" />
                <span>{subscribed ? 'Inscrito ✓' : 'Inscrever-se'}</span>
              </button>
            </div>
          </div>

          {currentStep.id === 'download' && (
            <div className="ps4ee-dl-box">
              <div className="ps4ee-dl-top">
                <strong>gerador_tema_gold_FINAL_v3.exe</strong>
                <span>{progress}%</span>
              </div>
              <div className="ps4ee-dl-bar">
                <i style={{ width: `${progress}%` }} />
              </div>
              <span className="ps4ee-dl-log">{FAKE_DOWNLOAD_LOGS[logIdx]}</span>
            </div>
          )}

          {currentStep.id === 'done' && (
            <div className="ps4ee-reward-card">
              <div className="ps4ee-reward-swatch" aria-hidden="true">
                <Sparkles size={20} />
              </div>
              <div className="ps4ee-reward-copy">
                <strong>Tema Secreto: HyperCam Dourado ★</strong>
                <span>
                  {wasAlreadyUnlockedRef.current
                    ? 'Já estava desbloqueado — reativado na sua coleção Personalizar!'
                    : 'Liberado permanentemente em Personalizar → Cor das ondas!'}
                </span>
              </div>
            </div>
          )}

          <footer className="ps4ee-actions">
            {currentStep.id === 'download' ? (
              <span className="ps4ee-waiting">Aguarde o "download" de 2012 terminar...</span>
            ) : (
              <button type="button" className="ps4ee-cta" onClick={advance}>
                {currentStep.id === 'done' ? (
                  <Sparkles size={15} aria-hidden="true" />
                ) : currentStep.id === 'subscribe' ? (
                  <Download size={15} aria-hidden="true" />
                ) : (
                  <ThumbsUp size={15} aria-hidden="true" />
                )}
                <span>{currentStep.actionLabel}</span>
              </button>
            )}
          </footer>
        </div>
      </div>
    </div>
  );
};
