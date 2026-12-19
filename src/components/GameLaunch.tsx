import React from 'react';
import { unlockAudio } from '../lib/psAudio';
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

  const artBg = game?.cover
    ? `url("${game.cover}") center/cover`
    : `linear-gradient(150deg,${game?.c1 || '#ff8a1f'},${game?.c2 || '#4a0e8f'})`;

  return (
    <>
      <div id="launch" ref={launchRef} className={`lay${launchOpen ? ' on' : ''}`}>
        <div className="lbg" style={game ? { background: getBgStyleForGame(game) } : undefined} />
        <button
          type="button"
          className="back"
          onClick={() => {
            unlockAudio();
            onBackLaunch();
          }}
        >
          ‹ Voltar
        </button>
        <div className="art" id="lart" style={{ background: artBg }}>
          {!game?.cover && <span className="ini">{initials || 'PS'}</span>}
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
            Coloque arquivos <b>.swf</b> ou <b>.html</b> na pasta <b>jogos/</b> e imagens com o mesmo
            nome em <b>covers/</b> e <b>backgrounds/</b>.
          </div>
        )}
      </div>

      {playOpen && game && (
        <div id="play" className={`on${playClosing ? ' closing' : ''}`}>
          {game.swf ? (
            <iframe
              id="frame"
              title={game.name}
              srcDoc={buildRuffleSrcdoc(game.swf)}
              allow="fullscreen; gamepad; autoplay; accelerometer; gyroscope"
            />
          ) : (
            <iframe
              id="frame"
              title={game.name}
              src={game.url || 'about:blank'}
              allow="fullscreen; gamepad; autoplay; accelerometer; gyroscope"
            />
          )}
          <button
            type="button"
            id="psfloat"
            aria-label="Sair do jogo"
            onClick={() => {
              unlockAudio();
              onExitPlay();
            }}
          >
            PS
          </button>
        </div>
      )}
    </>
  );
};
