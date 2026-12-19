import React, { useState } from 'react';
import { ArrowLeft, FolderOpen, Play } from 'lucide-react';
import type { GameEntry } from '../types/ps';

interface FolderScreenProps {
  open: boolean;
  folder: GameEntry | null;
  onLaunchGame: (game: GameEntry) => void;
  onClose: () => void;
  folderRef: React.RefObject<HTMLDivElement | null>;
}

function getGameInitials(name: string): string {
  return (
    name
      .replace(/[^A-Za-z0-9À-ú ]/g, '')
      .split(' ')
      .filter(Boolean)
      .map((s) => s[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'PS'
  );
}

export const FolderScreen: React.FC<FolderScreenProps> = ({
  open,
  folder,
  onLaunchGame,
  onClose,
  folderRef,
}) => {
  const [brokenCovers, setBrokenCovers] = useState<Record<string, boolean>>({});
  const folderGames = folder?.folderGames ?? [];

  return (
    <div id="folder" ref={folderRef} className={open ? 'lay on' : 'lay'}>
      <div className="psf-shell">
        <header className="psf-head">
          <button type="button" className="ps4p-back" onClick={onClose}>
            <ArrowLeft className="ps4p-ico-btn" aria-hidden="true" />
            <span>Voltar</span>
          </button>

          {folder && (
            <div className="psf-head-main">
              <div
                className="psf-head-cover"
                style={{
                  background: `linear-gradient(150deg, ${folder.c1 || '#1f5bc4'}, ${folder.c2 || '#123a8c'})`,
                }}
              >
                {folder.cover && !brokenCovers[folder.id] ? (
                  <img
                    src={folder.cover}
                    alt={folder.name}
                    className="psl-cover-img"
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setBrokenCovers((prev) => ({ ...prev, [folder.id]: true }))
                    }
                  />
                ) : (
                  <FolderOpen aria-hidden="true" className="psf-head-ico" />
                )}
              </div>

              <div className="psf-head-info">
                <div className="psf-head-title-row">
                  <h1>{folder.name}</h1>
                  <span className="psf-count">
                    {folderGames.length}{' '}
                    {folderGames.length === 1 ? 'jogo' : 'jogos'}
                  </span>
                </div>
                {folder.desc && <p className="psf-head-desc">{folder.desc}</p>}
              </div>
            </div>
          )}
        </header>

        <div className="psf-scroll">
          {folderGames.length === 0 ? (
            <div className="psf-empty">
              <p>Nenhum jogo encontrado nesta pasta.</p>
            </div>
          ) : (
            <div className="psf-list" data-testid="folder-list">
              {folderGames.map((g) => {
                const hasImg = Boolean(g.cover && !brokenCovers[g.id]);
                const fallbackBg = `linear-gradient(150deg, ${g.c1 || '#1f5bc4'}, ${g.c2 || '#123a8c'})`;
                const subtitle =
                  g.desc ||
                  g.platformLabel ||
                  (g.kind === 'swf' ? 'Flash' : g.kind === 'rom' ? 'Emulador' : 'Web');

                return (
                  <article key={g.id} className="psf-row">
                    <button
                      type="button"
                      className="psf-launch"
                      aria-label={`Jogar ${g.name}`}
                      onClick={() => onLaunchGame(g)}
                    >
                      <div className="psf-cover" style={{ background: fallbackBg }}>
                        {hasImg ? (
                          <img
                            src={g.cover}
                            alt={g.name}
                            className="psl-cover-img"
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            onError={() =>
                              setBrokenCovers((prev) => ({ ...prev, [g.id]: true }))
                            }
                          />
                        ) : (
                          <span className="psl-ini sm">{getGameInitials(g.name)}</span>
                        )}
                      </div>

                      <div className="psf-body">
                        <h3 className="psf-name" title={g.name}>
                          {g.name}
                        </h3>
                        <p className="psf-desc" title={subtitle}>
                          {subtitle}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      className="psf-play-btn"
                      aria-label={`Iniciar ${g.name}`}
                      title={`Jogar ${g.name}`}
                      onClick={() => onLaunchGame(g)}
                    >
                      <Play aria-hidden="true" fill="currentColor" />
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
