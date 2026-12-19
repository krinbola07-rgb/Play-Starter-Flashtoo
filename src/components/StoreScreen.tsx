import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  Clock,
  Download,
  Flame,
  Heart,
  LogIn,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  deleteUgcGame,
  incrementStoreDownload,
  loadGlobalGameStats,
  loadMyUgcLikes,
  loadUgcGames,
  publishUgcGame,
  toggleUgcLike,
} from '../firebase';
import { formatPlayTimePt, type PlayStatsMap } from '../lib/playerData';
import {
  buildStoreCatalog,
  type GlobalGameStatRecord,
  MAX_UGC_HTML_BYTES,
  sanitizeHtmlDownloadFilename,
  sortHotGames,
  sortMostPlayedGlobal,
  type StoreCatalogItem,
  UGC_CATEGORIES,
  UGC_COLOR_PRESETS,
  type UgcGameRecord,
  ugcRecordToGameEntry,
} from '../lib/playStoreHelpers';
import type { GameEntry } from '../types/ps';
import { Ps4StoreIcon } from './Ps4Icons';

type StoreTab = 'hot' | 'global' | 'ugc';

interface StoreScreenProps {
  open: boolean;
  authUser: User | null;
  playerName: string;
  builtinGames: GameEntry[];
  localPlayStats: PlayStatsMap;
  installedUgcIds: string[];
  onLaunchGame: (game: GameEntry) => void;
  onInstallUgc: (ugc: UgcGameRecord) => void;
  onUninstallUgc: (gameId: string) => void;
  onConnectEmail: () => void;
  onShowToast: (msg: string, ms?: number) => void;
  onClose: () => void;
  storeRef: React.RefObject<HTMLDivElement | null>;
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

function triggerHtmlBlobDownload(filename: string, html: string) {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export const StoreScreen: React.FC<StoreScreenProps> = ({
  open,
  authUser,
  playerName,
  builtinGames,
  localPlayStats,
  installedUgcIds,
  onLaunchGame,
  onInstallUgc,
  onUninstallUgc,
  onConnectEmail,
  onShowToast,
  onClose,
  storeRef,
}) => {
  const [tab, setTab] = useState<StoreTab>('hot');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('Todos');
  const [loading, setLoading] = useState(false);
  const [globalStats, setGlobalStats] = useState<Record<string, GlobalGameStatRecord>>({});
  const [ugcGames, setUgcGames] = useState<UgcGameRecord[]>([]);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [brokenCovers, setBrokenCovers] = useState<Record<string, boolean>>({});
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [pendingDownloadItem, setPendingDownloadItem] = useState<StoreCatalogItem | null>(null);

  // Publish modal state
  const [publishOpen, setPublishOpen] = useState(false);
  const [pubTitle, setPubTitle] = useState('');
  const [pubDesc, setPubDesc] = useState('');
  const [pubCategory, setPubCategory] = useState<string>(UGC_CATEGORIES[0]);
  const [pubPresetIdx, setPubPresetIdx] = useState(0);
  const [pubHtml, setPubHtml] = useState('');
  const [pubFileName, setPubFileName] = useState('');
  const [pubBusy, setPubBusy] = useState(false);
  const [pubError, setPubError] = useState('');
  const htmlFileInputRef = useRef<HTMLInputElement | null>(null);

  const installedSet = useMemo(() => new Set(installedUgcIds), [installedUgcIds]);

  const refreshStore = useCallback(async () => {
    setLoading(true);
    try {
      const [stats, ugc, myLikes] = await Promise.all([
        loadGlobalGameStats(),
        loadUgcGames(),
        authUser ? loadMyUgcLikes(authUser.uid) : Promise.resolve([]),
      ]);
      setGlobalStats(stats);
      setUgcGames(ugc);
      setLikedIds(new Set(myLikes));
    } finally {
      setLoading(false);
    }
  }, [authUser]);

  useEffect(() => {
    if (open) {
      void refreshStore();
      setConfirmDeleteId(null);
    }
  }, [open, refreshStore]);

  const catalog = useMemo(
    () =>
      buildStoreCatalog({
        builtinGames,
        globalStats,
        ugcGames,
        localPlayStats,
      }),
    [builtinGames, globalStats, localPlayStats, ugcGames]
  );

  const filteredCatalog = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = catalog;
    if (tab === 'ugc') {
      list = list.filter((item) => item.isUgc);
      if (categoryFilter !== 'Todos') {
        list = list.filter((item) => item.category === categoryFilter);
      }
      list = [...list].sort((a, b) => b.createdAtMs - a.createdAtMs);
    } else if (tab === 'global') {
      list = sortMostPlayedGlobal(list);
    } else {
      list = sortHotGames(list);
    }
    if (!q) return list;
    return list.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.desc.toLowerCase().includes(q) ||
        item.authorName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [catalog, categoryFilter, query, tab]);

  const handlePlayItem = (item: StoreCatalogItem) => {
    if (item.isUgc && item.ugcGame) {
      onLaunchGame(ugcRecordToGameEntry(item.ugcGame));
      return;
    }
    if (item.builtinGame) {
      onLaunchGame(item.builtinGame);
    }
  };

  const performDownloadItem = async (item: StoreCatalogItem) => {
    const filename = sanitizeHtmlDownloadFilename(item.title);
    if (item.isUgc && item.ugcGame) {
      triggerHtmlBlobDownload(filename, item.ugcGame.htmlContent);
      onShowToast(`Baixando ${filename}`);
      if (authUser) {
        void incrementStoreDownload({
          user: authUser,
          gameId: item.id,
          gameName: item.title,
          sourceKind: 'ugc',
          isUgc: true,
        });
      }
      setUgcGames((prev) =>
        prev.map((g) => (g.id === item.id ? { ...g, downloadCount: g.downloadCount + 1 } : g))
      );
      return;
    }

    if (item.builtinGame?.url && !item.builtinGame.url.endsWith('/index.html')) {
      try {
        const res = await fetch(item.builtinGame.url);
        if (!res.ok) throw new Error('fetch failed');
        const html = await res.text();
        triggerHtmlBlobDownload(filename, html);
        onShowToast(`Baixando ${filename}`);
        if (authUser) {
          void incrementStoreDownload({
            user: authUser,
            gameId: item.id,
            gameName: item.title,
            sourceKind: item.sourceKind,
            isUgc: false,
          });
        }
      } catch {
        onShowToast('Não foi possível baixar o arquivo HTML deste jogo.');
      }
    }
  };

  const handleDownloadItem = (item: StoreCatalogItem) => {
    if (item.isUgc) {
      setPendingDownloadItem(item);
      return;
    }
    void performDownloadItem(item);
  };

  const handleToggleLike = async (item: StoreCatalogItem) => {
    if (!item.isUgc || !item.ugcGame) return;
    if (!authUser) {
      onShowToast('Entre com seu e-mail para curtir jogos da comunidade.');
      return;
    }
    setBusyActionId(item.id);
    try {
      const likedNow = await toggleUgcLike(authUser, item.ugcGame);
      setLikedIds((prev) => {
        const next = new Set(prev);
        if (likedNow) next.add(item.id);
        else next.delete(item.id);
        return next;
      });
      setUgcGames((prev) =>
        prev.map((g) =>
          g.id === item.id
            ? { ...g, likesCount: Math.max(0, g.likesCount + (likedNow ? 1 : -1)) }
            : g
        )
      );
    } catch {
      onShowToast('Não foi possível registrar a curtida.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleDeleteUgc = async (item: StoreCatalogItem) => {
    if (!authUser || !item.ugcGame) return;
    setBusyActionId(item.id);
    try {
      await deleteUgcGame(authUser, item.id);
      setUgcGames((prev) => prev.filter((g) => g.id !== item.id));
      setConfirmDeleteId(null);
      if (installedSet.has(item.id)) {
        onUninstallUgc(item.id);
      }
      onShowToast('Jogo removido da Play Store');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Erro ao excluir jogo.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handlePickHtmlFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_UGC_HTML_BYTES) {
      setPubError(`Arquivo muito grande (${Math.round(file.size / 1000)} KB). Limite: ${Math.round(MAX_UGC_HTML_BYTES / 1000)} KB.`);
      return;
    }
    try {
      const text = await file.text();
      setPubHtml(text);
      setPubFileName(file.name);
      if (!pubTitle.trim()) {
        setPubTitle(file.name.replace(/\.(html?|txt)$/i, '').replace(/[_-]+/g, ' ').slice(0, 60));
      }
      setPubError('');
    } catch {
      setPubError('Não foi possível ler o arquivo selecionado.');
    }
  };

  const handleSubmitPublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser) {
      setPubError('Conecte uma conta de e-mail para publicar seu jogo.');
      return;
    }
    setPubBusy(true);
    setPubError('');
    try {
      const preset = UGC_COLOR_PRESETS[pubPresetIdx] || UGC_COLOR_PRESETS[0];
      const created = await publishUgcGame({
        user: authUser,
        authorName: playerName,
        title: pubTitle,
        desc: pubDesc,
        category: pubCategory,
        c1: preset.c1,
        c2: preset.c2,
        htmlContent: pubHtml,
      });
      setUgcGames((prev) => [created, ...prev]);
      setPublishOpen(false);
      setPubTitle('');
      setPubDesc('');
      setPubHtml('');
      setPubFileName('');
      setTab('ugc');
      onShowToast(`"${created.title}" publicado na Play Store!`);
    } catch (err) {
      setPubError(err instanceof Error ? err.message : 'Não foi possível publicar agora.');
    } finally {
      setPubBusy(false);
    }
  };

  return (
    <div id="store" ref={storeRef} className={open ? 'lay on' : 'lay'}>
      <div className="pss-shell">
        <header className="pss-head">
          <div className="pss-head-left">
            <button type="button" className="ps4p-back" onClick={onClose}>
              <ArrowLeft className="ps4p-ico-btn" aria-hidden="true" />
              <span>Voltar</span>
            </button>
            <div className="ps4-panel-emblem" aria-hidden="true">
              <Ps4StoreIcon />
            </div>
            <div className="pss-title-block">
              <h1>Play Store</h1>
              <span className="psl-count">
                Hot · Ranking Global · Comunidade HTML
              </span>
            </div>
          </div>

          <div className="pss-head-actions">
            <button
              type="button"
              className="ps4p-btn primary"
              onClick={() => {
                setPubError('');
                setPublishOpen(true);
              }}
            >
              <Upload className="ps4p-ico-btn" aria-hidden="true" />
              <span>Publicar HTML</span>
            </button>

            <button
              type="button"
              className="ps4p-btn ghost"
              aria-label="Atualizar loja"
              title="Atualizar loja"
              disabled={loading}
              onClick={() => void refreshStore()}
            >
              <RefreshCw
                className={`ps4p-ico-btn${loading ? ' pss-spin' : ''}`}
                aria-hidden="true"
              />
            </button>

            <div className="psl-search">
              <Search aria-hidden="true" className="psl-search-ico" />
              <input
                type="text"
                placeholder="Buscar na loja..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Buscar jogo na Play Store"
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

        <div className="pss-toolbar">
          <nav className="psl-tabs" aria-label="Seções da Play Store">
            <button
              type="button"
              className={`psl-tab${tab === 'hot' ? ' on' : ''}`}
              onClick={() => setTab('hot')}
            >
              <Flame aria-hidden="true" className="psl-tab-ico" />
              Hot &amp; Popular
            </button>
            <button
              type="button"
              className={`psl-tab${tab === 'global' ? ' on' : ''}`}
              onClick={() => setTab('global')}
            >
              <Clock aria-hidden="true" className="psl-tab-ico" />
              Mais Tempo Jogado (Global)
            </button>
            <button
              type="button"
              className={`psl-tab${tab === 'ugc' ? ' on' : ''}`}
              onClick={() => setTab('ugc')}
            >
              <Sparkles aria-hidden="true" className="psl-tab-ico" />
              Comunidade (UGC) <b>{ugcGames.length}</b>
            </button>
          </nav>

          {tab === 'ugc' && (
            <div className="pss-cat-row" role="group" aria-label="Filtrar por categoria">
              {['Todos', ...UGC_CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`pss-cat-btn${categoryFilter === cat ? ' on' : ''}`}
                  onClick={() => setCategoryFilter(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="psl-scroll">
          {filteredCatalog.length === 0 ? (
            <div className="psl-empty">
              <p>
                {tab === 'ugc'
                  ? query || categoryFilter !== 'Todos'
                    ? 'Nenhum jogo da comunidade encontrado nesse filtro.'
                    : 'Nenhum jogo HTML publicado pela comunidade ainda. Seja o primeiro!'
                  : 'Nenhum jogo encontrado na busca.'}
              </p>
              {tab === 'ugc' && (
                <button
                  type="button"
                  className="ps4p-btn primary"
                  onClick={() => setPublishOpen(true)}
                >
                  <Plus className="ps4p-ico-btn" aria-hidden="true" />
                  <span>Publicar meu jogo HTML</span>
                </button>
              )}
            </div>
          ) : tab === 'global' ? (
            <div className="pss-rank-list" data-testid="store-global-list">
              {filteredCatalog.map((item, idx) => {
                const hasCover = Boolean(item.cover && !brokenCovers[item.id]);
                const bg = `linear-gradient(150deg, ${item.c1}, ${item.c2})`;
                const canDownload =
                  item.isUgc ||
                  Boolean(
                    item.builtinGame?.url && !item.builtinGame.url.endsWith('/index.html')
                  );
                const isInstalled = installedSet.has(item.id);
                return (
                  <article key={item.id} className="pss-rank-row">
                    <div className={`pss-rank-pos${idx < 3 ? ` top-${idx + 1}` : ''}`}>
                      #{idx + 1}
                    </div>
                    <div className="pss-rank-cover" style={{ background: bg }}>
                      {hasCover ? (
                        <img
                          src={item.cover}
                          alt={item.title}
                          className="psl-cover-img"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenCovers((prev) => ({ ...prev, [item.id]: true }))
                          }
                        />
                      ) : (
                        <span className="psl-ini sm">{getGameInitials(item.title)}</span>
                      )}
                    </div>
                    <div className="pss-rank-body">
                      <div className="pss-rank-title-row">
                        <h3>{item.title}</h3>
                        <span className="pss-tag">{item.isUgc ? 'UGC HTML' : item.category}</span>
                      </div>
                      <p>{item.desc}</p>
                      <div className="pss-metrics">
                        <span>
                          <strong>{formatPlayTimePt(item.totalPlayMs)}</strong> jogados no mundo
                        </span>
                        <span>· {item.playCount} partidas</span>
                        {item.isUgc && <span>· {item.downloadCount} downloads</span>}
                        {item.isUgc && <span>· por {item.authorName}</span>}
                      </div>
                    </div>
                    <div className="pss-rank-actions">
                      <button
                        type="button"
                        className="ps4p-btn primary sm"
                        onClick={() => handlePlayItem(item)}
                      >
                        <Play aria-hidden="true" fill="currentColor" />
                        <span>Jogar</span>
                      </button>
                      {canDownload && (
                        <button
                          type="button"
                          className="ps4p-btn ghost sm"
                          title="Baixar arquivo .html"
                          aria-label={`Baixar ${item.title} em HTML`}
                          onClick={() => void handleDownloadItem(item)}
                        >
                          <Download aria-hidden="true" />
                          <span>.html</span>
                        </button>
                      )}
                      {item.isUgc && item.ugcGame && (
                        <button
                          type="button"
                          className={`ps4p-btn sm ${isInstalled ? 'ghost' : 'primary'}`}
                          onClick={() =>
                            isInstalled
                              ? onUninstallUgc(item.id)
                              : onInstallUgc(item.ugcGame!)
                          }
                        >
                          {isInstalled ? (
                            <>
                              <Check aria-hidden="true" />
                              <span>No Menu</span>
                            </>
                          ) : (
                            <>
                              <Plus aria-hidden="true" />
                              <span>Instalar</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="pss-grid" data-testid={`store-${tab}-grid`}>
              {filteredCatalog.map((item) => {
                const hasCover = Boolean(item.cover && !brokenCovers[item.id]);
                const bg = `linear-gradient(150deg, ${item.c1}, ${item.c2})`;
                const isInstalled = installedSet.has(item.id);
                const isLiked = likedIds.has(item.id);
                const isAuthor = Boolean(authUser && item.authorUid === authUser.uid);
                const canDownload =
                  item.isUgc ||
                  Boolean(
                    item.builtinGame?.url && !item.builtinGame.url.endsWith('/index.html')
                  );

                return (
                  <article key={item.id} className="pss-card">
                    <button
                      type="button"
                      className="pss-card-cover-btn"
                      aria-label={`Jogar ${item.title}`}
                      onClick={() => handlePlayItem(item)}
                    >
                      <div className="pss-card-cover" style={{ background: bg }}>
                        {hasCover ? (
                          <img
                            src={item.cover}
                            alt={item.title}
                            className="psl-cover-img"
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            onError={() =>
                              setBrokenCovers((prev) => ({ ...prev, [item.id]: true }))
                            }
                          />
                        ) : (
                          <span className="psl-ini">{getGameInitials(item.title)}</span>
                        )}
                        <span className="pss-card-badge">
                          {item.isUgc ? `UGC · ${item.category}` : item.category}
                        </span>
                      </div>
                    </button>

                    <div className="pss-card-body">
                      <h3 title={item.title}>{item.title}</h3>
                      <p className="pss-card-desc" title={item.desc}>
                        {item.desc}
                      </p>
                      <div className="pss-card-meta">
                        <span>por {item.authorName}</span>
                        <span>
                          {formatPlayTimePt(item.totalPlayMs)} · {item.playCount}x
                        </span>
                      </div>
                    </div>

                    <div className="pss-card-actions">
                      <button
                        type="button"
                        className="ps4p-btn primary sm pss-btn-main"
                        onClick={() => handlePlayItem(item)}
                      >
                        <Play aria-hidden="true" fill="currentColor" />
                        <span>Jogar</span>
                      </button>

                      {item.isUgc && item.ugcGame && (
                        <button
                          type="button"
                          className="ps4p-btn ghost sm"
                          title={isInstalled ? 'Remover do menu' : 'Instalar no meu menu'}
                          aria-label={isInstalled ? `Remover ${item.title} do menu` : `Instalar ${item.title} no menu`}
                          onClick={() =>
                            isInstalled
                              ? onUninstallUgc(item.id)
                              : onInstallUgc(item.ugcGame!)
                          }
                        >
                          {isInstalled ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
                          <span>{isInstalled ? 'No Menu' : 'Instalar'}</span>
                        </button>
                      )}

                      {canDownload && (
                        <button
                          type="button"
                          className="ps4p-btn ghost sm"
                          title="Baixar arquivo .html"
                          aria-label={`Baixar ${item.title} (.html)`}
                          onClick={() => void handleDownloadItem(item)}
                        >
                          <Download aria-hidden="true" />
                          <span>.html</span>
                        </button>
                      )}

                      {item.isUgc && (
                        <button
                          type="button"
                          className={`ps4p-btn ghost sm pss-like-btn${isLiked ? ' liked' : ''}`}
                          disabled={busyActionId === item.id}
                          aria-label={`Curtir ${item.title}`}
                          aria-pressed={isLiked}
                          onClick={() => void handleToggleLike(item)}
                        >
                          <Heart aria-hidden="true" fill={isLiked ? 'currentColor' : 'none'} />
                          <span>{item.likesCount}</span>
                        </button>
                      )}

                      {isAuthor && (
                        confirmDeleteId === item.id ? (
                          <button
                            type="button"
                            className="ps4p-btn danger sm"
                            disabled={busyActionId === item.id}
                            onClick={() => void handleDeleteUgc(item)}
                          >
                            <Trash2 aria-hidden="true" />
                            <span>Confirmar</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="ps4p-btn ghost sm"
                            aria-label={`Excluir ${item.title}`}
                            title="Excluir publicação"
                            onClick={() => setConfirmDeleteId(item.id)}
                          >
                            <Trash2 aria-hidden="true" />
                          </button>
                        )
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {publishOpen && (
        <div
          className="psl-core-backdrop"
          style={{ zIndex: 45 }}
          role="dialog"
          aria-modal="true"
          aria-label="Publicar jogo HTML na Play Store"
          onClick={() => !pubBusy && setPublishOpen(false)}
        >
          <form
            className="pss-pub-modal"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmitPublish}
          >
            <div className="ps-fm-modal-head">
              <div>
                <h2>Publicar seu jogo HTML</h2>
                <p>Envie um arquivo .html ou cole o código para outras pessoas jogarem e baixarem.</p>
              </div>
              <button
                type="button"
                className="ps-crop-close"
                aria-label="Fechar"
                disabled={pubBusy}
                onClick={() => setPublishOpen(false)}
              >
                <X aria-hidden="true" />
              </button>
            </div>

            {!authUser && (
              <div className="pss-pub-auth-warn">
                <span>Para publicar jogos na loja global, conecte sua conta de e-mail.</span>
                <button
                  type="button"
                  className="ps4p-btn primary sm"
                  onClick={onConnectEmail}
                >
                  <LogIn className="ps4p-ico-btn" aria-hidden="true" />
                  <span>Conectar conta</span>
                </button>
              </div>
            )}

            <div className="pss-pub-grid">
              <label className="ps-fm-field">
                <span>Título do jogo</span>
                <input
                  type="text"
                  className="ps4p-input sm"
                  placeholder="Ex: Batalha Espacial HTML"
                  maxLength={60}
                  value={pubTitle}
                  onChange={(e) => setPubTitle(e.target.value)}
                />
              </label>

              <label className="ps-fm-field">
                <span>Categoria</span>
                <select
                  className="ps4p-input sm pss-select"
                  value={pubCategory}
                  onChange={(e) => setPubCategory(e.target.value)}
                >
                  {UGC_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="ps-fm-field">
              <span>Descrição curta</span>
              <input
                type="text"
                className="ps4p-input sm"
                placeholder="Explique rapidamente como jogar e qual é o objetivo..."
                maxLength={240}
                value={pubDesc}
                onChange={(e) => setPubDesc(e.target.value)}
              />
            </label>

            <div className="ps-fm-field">
              <span>Cor da capa na loja</span>
              <div className="ps4p-swatches">
                {UGC_COLOR_PRESETS.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`ps4p-swatch${pubPresetIdx === idx ? ' on' : ''}`}
                    style={{ '--sw': p.c1 } as React.CSSProperties}
                    title={p.label}
                    aria-label={`Cor ${p.label}`}
                    onClick={() => setPubPresetIdx(idx)}
                  />
                ))}
              </div>
            </div>

            <div className="ps-fm-field">
              <div className="pss-html-head">
                <span>Arquivo ou código HTML (máx. {Math.round(MAX_UGC_HTML_BYTES / 1000)} KB)</span>
                <input
                  ref={htmlFileInputRef}
                  type="file"
                  accept=".html,.htm,text/html"
                  hidden
                  onChange={handlePickHtmlFile}
                />
                <button
                  type="button"
                  className="ps4p-btn ghost sm"
                  onClick={() => htmlFileInputRef.current?.click()}
                >
                  <Upload className="ps4p-ico-btn" aria-hidden="true" />
                  <span>{pubFileName || 'Selecionar arquivo .html'}</span>
                </button>
              </div>
              <textarea
                className="ps4p-textarea pss-html-area"
                rows={6}
                placeholder="<!DOCTYPE html><html><body><canvas id='game'></canvas><script>...</script></body></html>"
                value={pubHtml}
                onChange={(e) => setPubHtml(e.target.value)}
              />
            </div>

            <p className="pss-sandbox-note">
              Jogos da comunidade rodam em janela isolada (sandbox) e podem ser baixados como .html por qualquer jogador.
            </p>

            {pubError && <p className="ps-crop-err">{pubError}</p>}

            <div className="ps-fm-modal-foot">
              <button
                type="button"
                className="ps4p-btn ghost"
                disabled={pubBusy}
                onClick={() => setPublishOpen(false)}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="ps4p-btn primary"
                disabled={pubBusy || !authUser}
              >
                <Sparkles className="ps4p-ico-btn" aria-hidden="true" />
                <span>{pubBusy ? 'Publicando...' : 'Publicar na loja'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {pendingDownloadItem && (
        <div
          className="psl-core-backdrop"
          style={{ zIndex: 48 }}
          role="dialog"
          aria-modal="true"
          aria-label="Aviso antes de baixar arquivo HTML"
          onClick={() => setPendingDownloadItem(null)}
        >
          <div
            className="pss-pub-modal"
            style={{ maxWidth: '460px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ps-fm-modal-head">
              <div>
                <h2>Baixar jogo da comunidade?</h2>
                <p>
                  &ldquo;{pendingDownloadItem.title}&rdquo; foi enviado por{' '}
                  <strong>{pendingDownloadItem.authorName}</strong>.
                </p>
              </div>
              <button
                type="button"
                className="ps-crop-close"
                aria-label="Fechar aviso"
                onClick={() => setPendingDownloadItem(null)}
              >
                <X aria-hidden="true" />
              </button>
            </div>
            <p className="pss-sandbox-note">
              Aqui no PS ele roda em janela isolada, mas se você abrir o arquivo{' '}
              <strong>.html</strong> direto no navegador do seu aparelho ele roda sem esse
              isolamento. Só baixe se confiar no criador.
            </p>
            <div className="ps-fm-modal-foot">
              <button
                type="button"
                className="ps4p-btn ghost"
                onClick={() => setPendingDownloadItem(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="ps4p-btn primary"
                onClick={() => {
                  const chosen = pendingDownloadItem;
                  setPendingDownloadItem(null);
                  void performDownloadItem(chosen);
                }}
              >
                <Download className="ps4p-ico-btn" aria-hidden="true" />
                <span>Baixar mesmo assim</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
