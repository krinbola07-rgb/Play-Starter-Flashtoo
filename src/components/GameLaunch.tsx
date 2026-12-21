import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Gamepad2, X } from 'lucide-react';
import { unlockAudio } from '../lib/psAudio';
import { getGameControlProfile } from '../lib/gameControls';
import { injectSafeUgcCsp, sanitizeCssImageUrl } from '../lib/securityHelpers';
import type { TileItem } from '../types/ps';
import { getBgStyleForGame } from './WaveCanvas';

interface GameLaunchProps {
  launchOpen: boolean;
  playOpen: boolean;
  playClosing: boolean;
  game: TileItem | null;
  progressReady: boolean;
  emptyNotice: boolean;
  onExitPlay: () => void;
  onBackLaunch: () => void;
  launchRef: React.RefObject<HTMLDivElement | null>;
}

function buildRuffleSrcdoc(swfUrl: string): string {
  let resolvedSwf = swfUrl;
  try {
    resolvedSwf = new URL(swfUrl, window.location.href).href;
  } catch {
    // keep original path
  }
  const safeSwf = JSON.stringify(resolvedSwf);
  return `<!DOCTYPE html><html><body style="margin:0;background:#000;overflow:hidden"><script src="https://unpkg.com/@ruffle-rs/ruffle"><\/script><script>addEventListener("DOMContentLoaded",function(){var r=window.RufflePlayer.newest(),p=r.createPlayer();p.style.cssText="width:100vw;height:100vh;display:block";document.body.appendChild(p);p.load(${safeSwf})})<\/script></body></html>`;
}

function buildEmulatorSrcdoc(romUrl: string, core: string, gameName: string): string {
  let resolvedRom = romUrl;
  try {
    resolvedRom = new URL(romUrl, window.location.href).href;
  } catch {
    // keep original path
  }
  const safeRom = JSON.stringify(resolvedRom);
  const safeCore = JSON.stringify(core);
  const safeName = JSON.stringify(gameName || 'ROM');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><style>html,body,#game{margin:0;padding:0;width:100vw;height:100vh;background:#000;overflow:hidden}</style></head><body><div id="game"></div><script>EJS_player="#game";EJS_core=${safeCore};EJS_gameUrl=${safeRom};EJS_gameName=${safeName};EJS_pathtodata="https://cdn.emulatorjs.org/stable/data/";EJS_language="pt-BR";EJS_color="#2b7de9";EJS_startOnLoaded=true;<\/script><script src="https://cdn.emulatorjs.org/stable/data/loader.js"><\/script></body></html>`;
}

function getMaxPullPx(): number {
  if (typeof window === 'undefined') return 150;
  return Math.round(Math.min(180, Math.max(115, window.innerHeight * 0.27)));
}

export const GameLaunch: React.FC<GameLaunchProps> = ({
  launchOpen,
  playOpen,
  playClosing,
  game,
  progressReady,
  emptyNotice,
  onExitPlay,
  onBackLaunch,
  launchRef,
}) => {
  const [pullProgress, setPullProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [showTapHint, setShowTapHint] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(false);

  const startYRef = useRef<number | null>(null);
  const maxPullRef = useRef(150);
  const progressRef = useRef(0);
  const exitedRef = useRef(false);
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const frameRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    if (playOpen && !playClosing) {
      exitedRef.current = false;
      progressRef.current = 0;
      setPullProgress(0);
      setDragging(false);
      setShowTapHint(false);
      setControlsOpen(false);
      const isCoarsePointer =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(pointer: coarse)').matches;
      const t = setTimeout(() => {
        if (isCoarsePointer) return;
        try {
          frameRef.current?.focus();
          frameRef.current?.contentWindow?.focus();
        } catch {
          // cross-origin iframes reject contentWindow.focus on some engines
        }
      }, 120);
      return () => {
        clearTimeout(t);
        if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
      };
    }
    return () => {
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    };
  }, [playOpen, playClosing]);

  const triggerExit = useCallback(() => {
    if (exitedRef.current) return;
    exitedRef.current = true;
    startYRef.current = null;
    setDragging(false);
    unlockAudio();
    onExitPlay();
  }, [onExitPlay]);

  const flashHint = useCallback(() => {
    setShowTapHint(true);
    if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    hintTimerRef.current = setTimeout(() => {
      setShowTapHint(false);
    }, 1700);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (playClosing || exitedRef.current) return;
    unlockAudio();
    startYRef.current = e.clientY;
    maxPullRef.current = getMaxPullPx();
    progressRef.current = 0;
    setDragging(true);
    setShowTapHint(false);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture is unsupported
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (startYRef.current === null || exitedRef.current) return;
    const dy = Math.max(0, e.clientY - startYRef.current);
    const p = Math.min(1, dy / maxPullRef.current);
    progressRef.current = p;
    setPullProgress(p);
    if (p >= 0.99) {
      triggerExit();
    }
  };

  const handlePointerEnd = () => {
    if (startYRef.current === null) return;
    const p = progressRef.current;
    startYRef.current = null;
    setDragging(false);

    if (p >= 0.86) {
      setPullProgress(1);
      progressRef.current = 1;
      triggerExit();
      return;
    }

    if (p < 0.08) {
      flashHint();
    }
    progressRef.current = 0;
    setPullProgress(0);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      triggerExit();
    }
  };

  const initials = game
    ? game.name
        .replace(/[^A-Za-z0-9À-ú ]/g, '')
        .split(' ')
        .filter(Boolean)
        .map((s) => s[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : '';

  const safeCover = sanitizeCssImageUrl(game?.cover);
  const artBg = safeCover
    ? `url("${safeCover}") center/cover`
    : `linear-gradient(150deg,${game?.c1 || '#ff8a1f'},${game?.c2 || '#4a0e8f'})`;

  const readyToExit = pullProgress >= 0.86;
  const pullPx = Math.round(pullProgress * maxPullRef.current);
  const controlProfile = game ? getGameControlProfile(game.url, game.name) : null;

  return (
    <>
      <div id="launch" ref={launchRef} className={`lay${launchOpen ? ' on' : ''}`}>
        <div className="lbg" style={game ? { background: getBgStyleForGame(game) } : undefined} />
        <button
          type="button"
          className="ps4p-back launch-back"
          onClick={() => {
            unlockAudio();
            onBackLaunch();
          }}
        >
          <ArrowLeft className="ps4p-ico-btn" aria-hidden="true" />
          <span>Voltar</span>
        </button>
        <div className="art" id="lart" style={{ background: artBg }}>
          {!safeCover && <span className="ini">{initials || 'PS'}</span>}
        </div>
        <h2 id="lname">{game?.name || ''}</h2>
        <div id="lbar">
          <i
            style={{
              transition: progressReady ? 'width 1.4s ease' : 'none',
              width: progressReady ? '100%' : '0',
            }}
          />
        </div>
        {emptyNotice && (
          <div id="lmsg" className="on">
            Nenhum arquivo de jogo encontrado neste slot.
            <br />
            Coloque ROMs (<b>GBA, SNES, N64, NDS, PS1, PSP, Mega Drive, NES</b>), <b>.swf</b> ou{' '}
            <b>.html</b> na pasta <b>jogos/</b> e imagens com o mesmo nome em <b>covers/</b> e{' '}
            <b>backgrounds/</b>.
          </div>
        )}
      </div>

      {playOpen && game && (
        <div id="play" className={`on${playClosing ? ' closing' : ''}`}>
          {game.rom && game.core ? (
            <iframe
              id="frame"
              title={game.name}
              srcDoc={buildEmulatorSrcdoc(game.rom, game.core, game.name)}
              sandbox="allow-scripts allow-same-origin allow-pointer-lock"
              referrerPolicy="no-referrer"
              allow="gamepad; autoplay; accelerometer; gyroscope"
            />
          ) : game.swf ? (
            <iframe
              id="frame"
              title={game.name}
              srcDoc={buildRuffleSrcdoc(game.swf)}
              sandbox="allow-scripts allow-same-origin allow-pointer-lock"
              referrerPolicy="no-referrer"
              allow="gamepad; autoplay; accelerometer; gyroscope"
            />
          ) : game.htmlContent ? (
            <iframe
              id="frame"
              title={game.name}
              srcDoc={injectSafeUgcCsp(game.htmlContent)}
              sandbox="allow-scripts allow-pointer-lock"
              referrerPolicy="no-referrer"
              allow="gamepad"
            />
          ) : (
            <iframe
              ref={frameRef}
              id="frame"
              tabIndex={0}
              title={game.name}
              src={game.url || 'about:blank'}
              sandbox={game.sandboxed ? 'allow-scripts allow-pointer-lock' : undefined}
              referrerPolicy="strict-origin-when-cross-origin"
              allow="gamepad; autoplay; accelerometer; gyroscope; cross-origin-isolated; clipboard-write; screen-wake-lock; pointer-lock"
              onLoad={() => {
                const isCoarse =
                  typeof window !== 'undefined' &&
                  typeof window.matchMedia === 'function' &&
                  window.matchMedia('(pointer: coarse)').matches;
                if (isCoarse) return;
                try {
                  frameRef.current?.focus();
                  frameRef.current?.contentWindow?.focus();
                } catch {
                  // ignore
                }
              }}
            />
          )}

          {dragging && (
            <div
              className="ps-pull-shield"
              aria-hidden="true"
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerEnd}
              onPointerCancel={handlePointerEnd}
            />
          )}

          <div
            className={`ps-pull-wrap${dragging ? ' dragging' : ''}${readyToExit ? ' ready' : ''}`}
            style={{ '--pull': pullProgress } as React.CSSProperties}
          >
            <div
              className="ps-pull-curtain"
              aria-hidden="true"
              style={{ height: `${pullPx}px` }}
            >
              <div className="ps-pull-status">
                <strong>{readyToExit ? 'Solte para sair' : 'Puxe até o fim para sair'}</strong>
                <span>{game.name}</span>
              </div>
              <div className="ps-pull-track">
                <i style={{ width: `${Math.round(pullProgress * 100)}%` }} />
              </div>
            </div>

            <button
              type="button"
              id="psfloat"
              tabIndex={-1}
              className={`ps-pull-tab${showTapHint ? ' hint' : ''}${readyToExit ? ' ready' : ''}`}
              aria-label="Puxe até o fim para sair do jogo"
              style={{ transform: `translate3d(-50%, ${pullPx}px, 0)` }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerEnd}
              onPointerCancel={handlePointerEnd}
              onKeyDown={handleKeyDown}
            >
              <span className="ps-pull-pill">
                <span className="ps-pull-grip" aria-hidden="true" />
                <span className="ps-pull-mini">Sair</span>
              </span>
              {showTapHint && !dragging && (
                <span className="ps-pull-hint">Puxe até embaixo para sair</span>
              )}
            </button>

            <button
              type="button"
              id="psctrlbtn"
              tabIndex={-1}
              className={`ps-ctrl-fab${controlsOpen ? ' on' : ''}`}
              aria-expanded={controlsOpen}
              aria-label="Ver controles do jogo"
              onClick={() => {
                unlockAudio();
                setControlsOpen((prev) => !prev);
              }}
            >
              <Gamepad2 size={14} aria-hidden="true" />
              <span>Controles</span>
            </button>
          </div>

          {controlsOpen && controlProfile && (
            <div
              className="ps-ctrl-backdrop"
              role="dialog"
              aria-modal="true"
              aria-label={`Controles de ${game.name}`}
              onClick={() => setControlsOpen(false)}
            >
              <div className="ps-ctrl-sheet" onClick={(e) => e.stopPropagation()}>
                <div className="ps-ctrl-head">
                  <div className="ps-ctrl-title-wrap">
                    <strong>{game.name}</strong>
                    <span className={`ps-ctrl-mode mode-${controlProfile.mode}`}>
                      {controlProfile.modeLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="ps-ctrl-close"
                    aria-label="Fechar controles"
                    onClick={() => setControlsOpen(false)}
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>

                <p className="ps-ctrl-summary">{controlProfile.summary}</p>

                <div className="ps-ctrl-grid">
                  {controlProfile.bindings.map((b) => (
                    <div key={`${b.input}-${b.action}`} className="ps-ctrl-row">
                      <span className="ps-ctrl-key">{b.input}</span>
                      <span className="ps-ctrl-act">{b.action}</span>
                    </div>
                  ))}
                </div>

                <p className="ps-ctrl-tip">{controlProfile.tip}</p>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
};
