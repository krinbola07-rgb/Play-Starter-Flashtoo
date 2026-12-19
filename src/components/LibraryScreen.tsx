import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  FolderInput,
  FolderOpen,
  FolderPlus,
  LayoutGrid,
  List as ListIcon,
  Play,
  Search,
  X,
} from 'lucide-react';
import {
  EMULATOR_CORE_OPTIONS,
  getFileExtension,
  isAmbiguousRomFile,
  ROM_ACCEPT_ATTR,
} from '../lib/emulatorCores';
import { formatPlayTimePt, type PlayStatsMap } from '../lib/playerData';
import type { GameEntry } from '../types/ps';
import { FolderCoverMosaic } from './FolderCoverMosaic';
import { Ps4LibraryIcon } from './Ps4Icons';

type LibraryTab = 'all' | 'recent';
type LibraryViewMode = 'grid' | 'list';

interface LibraryScreenProps {
  open: boolean;
  games: GameEntry[];
  playStats: PlayStatsMap;
  onLaunchGame: (game: GameEntry) => void;
  onOpenLocalRom: (file: File, coreOverride?: string) => void;
  onCreateFolder: () => void;
  onMoveToFolder: (game: GameEntry) => void;
  onClose: () => void;
  libraryRef: React.RefObject<HTMLDivElement | null>;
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

function getGamePlatformLabel(g: GameEntry): string {
  return (
    g.platformLabel ||
    (g.kind === 'folder' ? 'Pasta' : g.kind === 'swf' ? 'Flash' : g.kind === 'rom' ? 'Emulador' : 'Web')
  );
}

export const LibraryScreen: React.FC<LibraryScreenProps> = ({
  open,
  games,
  playStats,
  onLaunchGame,
  onOpenLocalRom,
  onCreateFolder,
  onMoveToFolder,
  onClose,
  libraryRef,
}) => {
  const [tab, setTab] = useState<LibraryTab>('all');
  const [viewMode, setViewMode] = useState<LibraryViewMode>('grid');
  const [query, setQuery] = useState('');
  const [brokenCovers, setBrokenCovers] = useState<Record<string, boolean>>({});
  const [pendingRom, setPendingRom] = useState<File | null>(null);
  const [pendingCore, setPendingCore] = useState<string>('psx');
  const romInputRef = useRef<HTMLInputElement | null>(null);

  const coreChooserOptions = useMemo(
    () => EMULATOR_CORE_OPTIONS.filter((opt) => opt.core !== 'auto'),
    []
  );

  const handleRomFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (isAmbiguousRomFile(file.name)) {
      const ext = getFileExtension(file.name);
      setPendingCore(ext === '.iso' ? 'psx' : 'arcade');
      setPendingRom(file);
      return;
    }
    onOpenLocalRom(file);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = [...games];
    if (tab === 'recent') {
      list = list
        .filter((g) => (playStats[g.id]?.lastPlayedAt || 0) > 0)
        .sort(
          (a, b) =>
            (playStats[b.id]?.lastPlayedAt || 0) - (playStats[a.id]?.lastPlayedAt || 0)
        );
    } else {
      list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    }
    if (!q) return list;
    return list.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        g.desc.toLowerCase().includes(q) ||
        getGamePlatformLabel(g).toLowerCase().includes(q)
    );
  }, [games, playStats, query, tab]);

  const recentCount = useMemo(
    () => games.filter((g) => (playStats[g.id]?.lastPlayedAt || 0) > 0).length,
    [games, playStats]
  );

  const renderCoverThumb = (g: GameEntry, className: string, iniClassName: string, compact = false) => {
    if (g.kind === 'folder') {
      return (
        <div className={className} style={{ background: `linear-gradient(150deg, ${g.c1 || '#1f5bc4'}, ${g.c2 || '#123a8c'})` }}>
          <FolderCoverMosaic games={g.folderGames || []} c1={g.c1} c2={g.c2} compact={compact} />
        </div>
      );
    }
    const hasImg = Boolean(g.cover && !brokenCovers[g.id]);
    const fallbackBg = `linear-gradient(150deg, ${g.c1 || '#1f5bc4'}, ${g.c2 || '#123a8c'})`;
    return (
      <div className={className} style={{ background: fallbackBg }}>
        {hasImg ? (
          <img
            src={g.cover}
            alt={g.name}
            className="psl-cover-img"
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setBrokenCovers((prev) => ({ ...prev, [g.id]: true }))}
          />
        ) : (
          <span className={iniClassName}>{getGameInitials(g.name)}</span>
        )}
      </div>
    );
  };

  return (
    <div id="library" ref={libraryRef} className={open ? 'lay on' : 'lay'}>
      <div className="psl-shell">
        <header className="psl-head">
          <div className="psl-head-left">
            <button type="button" className="ps4p-back" onClick={onClose}>
              <ArrowLeft className="ps4p-ico-btn" aria-hidden="true" />
              <span>Voltar</span>
            </button>
            <div className="ps4-panel-emblem" aria-hidden="true">
              <Ps4LibraryIcon />
            </div>
            <div className="psl-title-block">
              <h1>Biblioteca</h1>
              <span className="psl-count">
                {games.length} {games.length === 1 ? 'jogo' : 'jogos'}
              </span>
            </div>
          </div>

          <div className="psl-head-actions">
            <input
              ref={romInputRef}
              type="file"
              accept={ROM_ACCEPT_ATTR}
              hidden
              onChange={handleRomFilePicked}
            />
            <button
              type="button"
              className="ps4p-btn ghost psl-rom-btn"
              onClick={onCreateFolder}
            >
              <FolderPlus className="ps4p-ico-btn" aria-hidden="true" />
              <span>Nova pasta</span>
            </button>
            <button
              type="button"
              className="ps4p-btn primary psl-rom-btn"
              onClick={() => romInputRef.current?.click()}
            >
              <FolderOpen className="ps4p-ico-btn" aria-hidden="true" />
              <span>Abrir ROM</span>
            </button>

            <div className="psl-search">
              <Search aria-hidden="true" className="psl-search-ico" />
              <input
                type="text"
                placeholder="Buscar jogo..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Buscar jogo na biblioteca"
              />
              {query && (
                <button
                  type="button"
                  className="psl-search-clear"
                  onClick={() => setQuery('')}
                  aria-label="Limpar busca"
                >
                  <X aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </header>

        <div className="psl-toolbar">
          <nav className="psl-tabs" aria-label="Filtros da biblioteca">
            <button
              type="button"
              className={`psl-tab${tab === 'all' ? ' on' : ''}`}
              onClick={() => setTab('all')}
            >
              Todos <b>{games.length}</b>
            </button>
            <button
              type="button"
              className={`psl-tab${tab === 'recent' ? ' on' : ''}`}
              onClick={() => setTab('recent')}
            >
              <Clock aria-hidden="true" className="psl-tab-ico" />
              Recentes <b>{recentCount}</b>
            </button>
          </nav>

          <div className="psl-view-toggle" role="group" aria-label="Modo de visualização">
            <button
              type="button"
              className={`psl-view-btn${viewMode === 'grid' ? ' on' : ''}`}
              aria-pressed={viewMode === 'grid'}
              onClick={() => setViewMode('grid')}
            >
              <LayoutGrid aria-hidden="true" className="ps4p-ico-sm" />
              <span>Grade</span>
            </button>
            <button
              type="button"
              className={`psl-view-btn${viewMode === 'list' ? ' on' : ''}`}
              aria-pressed={viewMode === 'list'}
              onClick={() => setViewMode('list')}
            >
              <ListIcon aria-hidden="true" className="ps4p-ico-sm" />
              <span>Lista</span>
            </button>
          </div>
        </div>

        <div className="psl-scroll">
          {filtered.length === 0 ? (
            <div className="psl-empty">
              <p>
                {tab === 'recent'
                  ? 'Você ainda não abriu nenhum jogo nesta conta.'
                  : query
                  ? `Nenhum jogo encontrado para "${query}".`
                  : 'Nenhum jogo na pasta jogos/ no momento.'}
              </p>
              {tab !== 'all' && games.length > 0 && (
                <button
                  type="button"
                  className="ps4p-btn ghost sm"
                  onClick={() => setTab('all')}
                >
                  Ver todos os jogos
                </button>
              )}
            </div>
          ) : viewMode === 'list' ? (
            <div className="psl-list" data-testid="library-list">
              {filtered.map((g) => {
                const isFolder = g.kind === 'folder';
                const platform = getGamePlatformLabel(g);

                return (
                  <article key={g.id} className="psl-list-row">
                    <button
                      type="button"
                      className="psl-list-launch"
                      aria-label={`Abrir ${g.name}`}
                      onClick={() => onLaunchGame(g)}
                    >
                      {renderCoverThumb(g, 'psl-list-cover', 'psl-ini sm', true)}
                      <div className="psl-list-body">
                        <h3 className="psl-list-name" title={g.name}>
                          {g.name}
                        </h3>
                        <p className="psl-list-desc" title={g.desc || platform}>
                          {g.desc || platform}
                        </p>
                      </div>
                    </button>

                    <div className="psl-list-actions">
                      {!isFolder && (
                        <button
                          type="button"
                          className="psl-list-play-btn"
                          aria-label={`Mover ${g.name} para pasta`}
                          title="Mover para pasta"
                          onClick={() => onMoveToFolder(g)}
                        >
                          <FolderInput aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        className="psl-list-play-btn"
                        aria-label={isFolder ? `Abrir ${g.name}` : `Jogar ${g.name}`}
                        title={isFolder ? `Abrir ${g.name}` : `Jogar ${g.name}`}
                        onClick={() => onLaunchGame(g)}
                      >
                        {isFolder ? (
                          <FolderOpen aria-hidden="true" />
                        ) : (
                          <Play aria-hidden="true" fill="currentColor" />
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="psl-grid" data-testid="library-grid">
              {filtered.map((g) => {
                const isFolder = g.kind === 'folder';
                const stat = playStats[g.id];
                const metaText =
                  stat && stat.lastPlayedAt > 0
                    ? `${getGamePlatformLabel(g)} · ${formatPlayTimePt(stat.totalMs)}`
                    : getGamePlatformLabel(g);

                return (
                  <article key={g.id} className="psl-card">
                    <button
                      type="button"
                      className="psl-cover-btn"
                      aria-label={isFolder ? `Abrir ${g.name}` : `Jogar ${g.name}`}
                      onClick={() => onLaunchGame(g)}
                    >
                      {renderCoverThumb(g, 'psl-cover', 'psl-ini')}
                    </button>

                    <div className="psl-info">
                      <h3 title={g.name}>{g.name}</h3>
                      <p title={metaText}>{metaText}</p>
                    </div>

                    <div className="psl-card-actions">
                      <button
                        type="button"
                        className="ps4p-btn primary sm psl-play-btn"
                        aria-label={isFolder ? `Abrir ${g.name}` : `Jogar ${g.name}`}
                        onClick={() => onLaunchGame(g)}
                      >
                        {isFolder ? (
                          <FolderOpen aria-hidden="true" />
                        ) : (
                          <Play aria-hidden="true" fill="currentColor" />
                        )}
                        <span>{isFolder ? 'Abrir' : 'Jogar'}</span>
                      </button>
                      {!isFolder && (
                        <button
                          type="button"
                          className="ps4p-btn ghost sm psl-move-btn"
                          aria-label={`Mover ${g.name} para pasta`}
                          title="Mover para pasta"
                          onClick={() => onMoveToFolder(g)}
                        >
                          <FolderInput aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {pendingRom && (
        <div
          className="psl-core-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Escolher console para a ROM"
          onClick={() => setPendingRom(null)}
        >
          <div className="psl-core-modal" onClick={(e) => e.stopPropagation()}>
            <div className="psl-core-head">
              <h2>Qual console é esse arquivo?</h2>
              <p title={pendingRom.name}>{pendingRom.name}</p>
            </div>
            <div className="psl-core-grid">
              {coreChooserOptions.map((opt) => (
                <button
                  key={opt.core}
                  type="button"
                  className={`ps4p-btn sm psl-core-opt${pendingCore === opt.core ? ' primary' : ' ghost'}`}
                  onClick={() => setPendingCore(opt.core)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="psl-core-foot">
              <button
                type="button"
                className="ps4p-btn ghost"
                onClick={() => setPendingRom(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="ps4p-btn primary"
                onClick={() => {
                  const file = pendingRom;
                  const core = pendingCore;
                  setPendingRom(null);
                  onOpenLocalRom(file, core);
                }}
              >
                Jogar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
