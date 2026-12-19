import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Edit3,
  FolderPlus,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { GameEntry } from '../types/ps';
import { FolderCoverMosaic } from './FolderCoverMosaic';

interface FolderScreenProps {
  open: boolean;
  folder: GameEntry | null;
  selectableGames: GameEntry[];
  onLaunchGame: (game: GameEntry) => void;
  onToggleGameInFolder: (folderId: string, gameId: string) => void;
  onRenameFolder: (folderId: string, name: string, desc?: string) => void;
  onDeleteFolder: (folderId: string) => void;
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
  selectableGames,
  onLaunchGame,
  onToggleGameInFolder,
  onRenameFolder,
  onDeleteFolder,
  onClose,
  folderRef,
}) => {
  const [brokenCovers, setBrokenCovers] = useState<Record<string, boolean>>({});
  const [pickerOpen, setPickerOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [renameVal, setRenameVal] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const folderGames = folder?.folderGames ?? [];
  const isUserFolder = Boolean(folder?.isUserFolder);

  useEffect(() => {
    setPickerOpen(false);
    setRenaming(false);
    setConfirmDelete(false);
    if (folder) {
      setRenameVal(folder.name);
    }
  }, [folder?.id, open]);

  const memberSet = new Set(folderGames.map((g) => g.id));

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
                <FolderCoverMosaic
                  games={folderGames}
                  c1={folder.c1}
                  c2={folder.c2}
                  compact
                />
              </div>

              <div className="psf-head-info">
                {renaming ? (
                  <form
                    className="psf-rename-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (renameVal.trim()) {
                        onRenameFolder(folder.id, renameVal.trim());
                        setRenaming(false);
                      }
                    }}
                  >
                    <input
                      type="text"
                      className="ps4p-input sm"
                      value={renameVal}
                      maxLength={32}
                      onChange={(e) => setRenameVal(e.target.value)}
                      autoFocus
                    />
                    <button type="submit" className="ps4p-btn primary sm">
                      Salvar
                    </button>
                    <button
                      type="button"
                      className="ps4p-btn ghost sm"
                      onClick={() => {
                        setRenaming(false);
                        setRenameVal(folder.name);
                      }}
                    >
                      Cancelar
                    </button>
                  </form>
                ) : (
                  <div className="psf-head-title-row">
                    <h1>{folder.name}</h1>
                    <span className="psf-count">
                      {folderGames.length}{' '}
                      {folderGames.length === 1 ? 'jogo' : 'jogos'}
                    </span>
                  </div>
                )}
                {folder.desc && !renaming && <p className="psf-head-desc">{folder.desc}</p>}
              </div>

              {isUserFolder && (
                <div className="psf-head-tools">
                  <button
                    type="button"
                    className="ps4p-btn primary sm"
                    onClick={() => setPickerOpen(true)}
                  >
                    <Plus className="ps4p-ico-btn" aria-hidden="true" />
                    <span>Gerenciar jogos</span>
                  </button>
                  <button
                    type="button"
                    className="ps4p-btn ghost sm"
                    onClick={() => {
                      setRenameVal(folder.name);
                      setRenaming(true);
                    }}
                  >
                    <Edit3 className="ps4p-ico-btn" aria-hidden="true" />
                    <span>Renomear</span>
                  </button>
                  {confirmDelete ? (
                    <button
                      type="button"
                      className="ps4p-btn danger sm"
                      onClick={() => {
                        onDeleteFolder(folder.id);
                      }}
                    >
                      <Trash2 className="ps4p-ico-btn" aria-hidden="true" />
                      <span>Confirmar exclusão</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="ps4p-btn ghost sm"
                      onClick={() => setConfirmDelete(true)}
                    >
                      <Trash2 className="ps4p-ico-btn" aria-hidden="true" />
                      <span>Excluir</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </header>

        <div className="psf-scroll">
          {folderGames.length === 0 ? (
            <div className="psf-empty">
              <p>Nenhum jogo encontrado nesta pasta.</p>
              {isUserFolder && (
                <button
                  type="button"
                  className="ps4p-btn primary"
                  onClick={() => setPickerOpen(true)}
                >
                  <FolderPlus className="ps4p-ico-btn" aria-hidden="true" />
                  <span>Adicionar jogos</span>
                </button>
              )}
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

                    <div className="psf-row-actions">
                      {isUserFolder && folder && (
                        <button
                          type="button"
                          className="psf-remove-btn"
                          aria-label={`Remover ${g.name} da pasta`}
                          title={`Remover ${g.name} da pasta`}
                          onClick={() => onToggleGameInFolder(folder.id, g.id)}
                        >
                          <X aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        className="psf-play-btn"
                        aria-label={`Iniciar ${g.name}`}
                        title={`Jogar ${g.name}`}
                        onClick={() => onLaunchGame(g)}
                      >
                        <Play aria-hidden="true" fill="currentColor" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {pickerOpen && folder && isUserFolder && (
        <div
          className="psl-core-backdrop"
          style={{ zIndex: 40 }}
          role="dialog"
          aria-modal="true"
          aria-label={`Selecionar jogos para ${folder.name}`}
          onClick={() => setPickerOpen(false)}
        >
          <div className="ps-fm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ps-fm-modal-head">
              <div>
                <h2>Jogos em {folder.name}</h2>
                <p>Marque os jogos que devem aparecer dentro desta pasta.</p>
              </div>
              <button
                type="button"
                className="ps-crop-close"
                aria-label="Fechar"
                onClick={() => setPickerOpen(false)}
              >
                <X aria-hidden="true" />
              </button>
            </div>

            <div className="ps-fm-pick-list">
              {selectableGames.length === 0 ? (
                <p style={{ opacity: 0.75, padding: '8px 4px' }}>
                  Nenhum jogo disponível para organizar ainda.
                </p>
              ) : (
                selectableGames.map((g) => {
                  const inHere = memberSet.has(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      className={`ps-fm-pick-row${inHere ? ' on' : ''}`}
                      aria-pressed={inHere}
                      onClick={() => onToggleGameInFolder(folder.id, g.id)}
                    >
                      <span className="ps-fm-pick-name">{g.name}</span>
                      <span className="ps-fm-pick-right">
                        <span className="ps-fm-pick-plat">{g.platformLabel || g.kind.toUpperCase()}</span>
                        {inHere && <Check aria-hidden="true" className="ps4p-ico-sm" />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="ps-fm-modal-foot">
              <button
                type="button"
                className="ps4p-btn primary"
                onClick={() => setPickerOpen(false)}
              >
                Concluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
