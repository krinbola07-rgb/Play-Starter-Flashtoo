import React, { useMemo, useRef, useState } from 'react';
import { ArrowLeft, Clock, FolderOpen, Play, Search, Star, X } from 'lucide-react';
import {
  EMULATOR_CORE_OPTIONS,
  getFileExtension,
  isAmbiguousRomFile,
  ROM_ACCEPT_ATTR,
} from '../lib/emulatorCores';
import { formatPlayTimePt, type PlayStatsMap } from '../lib/playerData';
import { formatRelativeTimePt } from '../lib/socialHelpers';
import type { GameEntry } from '../types/ps';

type LibraryTab = 'all' | 'favorites' | 'recent';

interface LibraryScreenProps {
  open: boolean;
  games: GameEntry[];
  favoriteIds: string[];
  playStats: PlayStatsMap;
  onToggleFavorite: (game: GameEntry) => void;
  onLaunchGame: (game: GameEntry) => void;
  onOpenLocalRom: (file: File, coreOverride?: string) => void;
  onClose: () => void;
  libraryRef: React.RefObject<HTMLDivElement | null>;
}

export const LibraryScreen: React.FC<LibraryScreenProps> = ({
  open,
  games,
  favoriteIds,
  playStats,
  onToggleFavorite,
  onLaunchGame,
  onOpenLocalRom,
  onClose,
  libraryRef,
}) => {
  const [tab, setTab] = useState<LibraryTab>('all');
  const [query, setQuery] = useState('');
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

  const favSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = [...games];
    if (tab === 'favorites') {
      list = list.filter((g) => favSet.has(g.id));
    } else if (tab === 'recent') {
      list = list
        .filter((g) => (playStats[g.id]?.lastPlayedAt || 0) > 0)
        .sort(
          (a, b) =>
            (playStats[b.id]?.lastPlayedAt || 0) - (playStats[a.id]?.lastPlayedAt || 0)
        );
    } else {
      // Keep favorites slightly prioritized in All? Or alphabetical/original order with favs first
      list.sort((a, b) => {
        const af = favSet.has(a.id) ? 0 : 1;
        const bf = favSet.has(b.id) ? 0 : 1;
        if (af !== bf) return af - bf;
        return a.name.localeCompare(b.name, 'pt-BR');
      });
    }
    if (!q) return list;
    return list.filter(
      (g) => g.name.toLowerCase().includes(q) || g.desc.toLowerCase().includes(q)
    );
  }, [favSet, games, playStats, query, tab]);

  const favCount = useMemo(
    () => games.filter((g) => favSet.has(g.id)).length,
    [favSet, games]
  );
  const recentCount = useMemo(
    () => games.filter((g) => (playStats[g.id]?.lastPlayedAt || 0) > 0).length,
    [games, playStats]
  );

  return (
    <div id="library" ref={libraryRef} className={open ? 'lay on' : 'lay'}>
      <div className="psl-shell">
        <header className="psl-head">
          <div className="psl-head-left">
            <button type="button" className="ps4p-back" onClick={onClose}>
              <ArrowLeft className="ps4p-ico-btn" aria-hidden="true" />
              <span>Voltar</span>
            </button>
            <div className="psl-title-block">
              <h1>Biblioteca</h1>
              <span className="psl-count">{games.length} jogos</span>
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
            className={`psl-tab${tab === 'favorites' ? ' on' : ''}`}
            onClick={() => setTab('favorites')}
          >
            <Star aria-hidden="true" className="psl-tab-ico" />
            Favoritos <b>{favCount}</b>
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

        <div className="psl-scroll">
          {filtered.length === 0 ? (
            <div className="psl-empty">
              {tab === 'favorites'
                ? 'Nenhum jogo favorito ainda. Toque na estrela de um jogo para fixá-lo no começo do menu.'
                : tab === 'recent'
                ? 'Você ainda não abriu nenhum jogo nesta conta.'
                : query
                ? `Nenhum jogo encontrado para "${query}".`
                : 'Nenhum jogo na pasta jogos/ no momento.'}
            </div>
          ) : (
            <div className="psl-grid">
              {filtered.map((g) => {
                const isFav = favSet.has(g.id);
                const stat = playStats[g.id];
                const initials = g.name
                  .replace(/[^A-Za-z0-9À-ú ]/g, '')
                  .split(' ')
                  .filter(Boolean)
                  .map((s) => s[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();
                return (
                  <article key={g.id} className={`psl-card${isFav ? ' fav' : ''}`}>
                    <div
                      className="psl-cover"
                      style={{
                        background: g.cover
                          ? `url("${g.cover}") center/cover`
                          : `linear-gradient(150deg, ${g.c1 || '#1f5bc4'}, ${g.c2 || '#123a8c'})`,
                      }}
                      onClick={() => onLaunchGame(g)}
                    >
                      {!g.cover && <span className="psl-ini">{initials || 'PS'}</span>}
                      <button
                        type="button"
                        className={`psl-fav-btn${isFav ? ' on' : ''}`}
                        aria-label={isFav ? `Remover ${g.name} dos favoritos` : `Favoritar ${g.name}`}
                        title={isFav ? 'Remover dos favoritos' : 'Favoritar'}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(g);
                        }}
                      >
                        <Star aria-hidden="true" fill={isFav ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        type="button"
                        className="psl-play-overlay"
                        aria-label={`Iniciar ${g.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onLaunchGame(g);
                        }}
                      >
                        <Play aria-hidden="true" fill="currentColor" />
                        <span>Jogar</span>
                      </button>
                    </div>
                    <div className="psl-info">
                      <h3>{g.name}</h3>
                      <p>
                        {stat && stat.lastPlayedAt > 0
                          ? `${formatPlayTimePt(stat.totalMs)} · ${formatRelativeTimePt(stat.lastPlayedAt)}`
                          : g.platformLabel ||
                            (g.kind === 'swf' ? 'Flash' : g.kind === 'rom' ? 'Emulador' : 'Web')}
                      </p>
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
