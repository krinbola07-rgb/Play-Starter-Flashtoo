import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ExternalLink, Search, X } from 'lucide-react';
import { playMoveSound, playOkSound, unlockAudio } from '../lib/psAudio';
import {
  enc,
  fetchAllSearch,
  fetchImagesPage,
  fetchKnowledgeCard,
  fetchSuggestions,
  isLikelyUrl,
  normalizeUrl,
  toWikiItem,
  wikiSearchUrl,
  type ImageSearchItem,
  type KnowledgeCard,
  type WikiSearchItem,
} from '../lib/psSearch';

interface WebBrowserProps {
  open: boolean;
  onClose: () => void;
  webRef: React.RefObject<HTMLDivElement | null>;
  resetToken: number;
}

const SHORTCUTS = [
  { n: 'Wikipédia', u: 'https://pt.wikipedia.org' },
  { n: 'Ruffle (Flash)', u: 'https://ruffle.rs' },
  { n: 'Internet Archive', u: 'https://archive.org' },
];

export const WebBrowser: React.FC<WebBrowserProps> = ({
  open,
  onClose,
  webRef,
  resetToken,
}) => {
  const [view, setView] = useState<'home' | 'results' | 'view'>('home');
  const [tab, setTab] = useState<'all' | 'img'>('all');
  const [barValue, setBarValue] = useState('');
  const [homeValue, setHomeValue] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentUrl, setCurrentUrl] = useState('');

  const [loadingBar, setLoadingBar] = useState<'idle' | 'loading' | 'done'>('idle');
  const [allLoading, setAllLoading] = useState(false);
  const [allError, setAllError] = useState('');
  const [allItems, setAllItems] = useState<WikiSearchItem[]>([]);
  const [totalHits, setTotalHits] = useState(0);
  const [suggestion, setSuggestion] = useState('');
  const [knowledgeCard, setKnowledgeCard] = useState<KnowledgeCard | null>(null);
  const [previewImages, setPreviewImages] = useState<ImageSearchItem[]>([]);

  const [imgItems, setImgItems] = useState<ImageSearchItem[]>([]);
  const [imgLoading, setImgLoading] = useState(false);
  const [imgEmptyMsg, setImgEmptyMsg] = useState('');
  const [imgHasMore, setImgHasMore] = useState(false);
  const imgPageRef = useRef(1);
  const imgOffRef = useRef(0);

  const [lightbox, setLightbox] = useState<ImageSearchItem | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [sugPos, setSugPos] = useState<{ left: number; top: number; width: number } | null>(null);

  const tokenRef = useRef(0);
  const loadedRef = useRef<{ all: string; img: string }>({ all: '', img: '' });
  const sugTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setView('home');
    setTab('all');
    setBarValue('');
    setHomeValue('');
    setSearchQuery('');
    setCurrentUrl('');
    setAllItems([]);
    setImgItems([]);
    setKnowledgeCard(null);
    setPreviewImages([]);
    setLightbox(null);
    setSuggestions([]);
    loadedRef.current = { all: '', img: '' };
    tokenRef.current++;
  }, [resetToken]);

  const startLoadBar = () => {
    setLoadingBar('idle');
    requestAnimationFrame(() => requestAnimationFrame(() => setLoadingBar('loading')));
  };

  const finishLoadBar = () => {
    setLoadingBar('done');
    setTimeout(() => setLoadingBar('idle'), 400);
  };

  const openUrl = (u: string) => {
    setCurrentUrl(u);
    setBarValue(u);
    setView('view');
    setSuggestions([]);
    setLightbox(null);
    startLoadBar();
  };

  const runAllSearch = async (q: string, tok: number) => {
    setAllLoading(true);
    setAllError('');
    setAllItems([]);
    setKnowledgeCard(null);
    setPreviewImages([]);
    setSuggestion('');
    startLoadBar();

    try {
      const res = await fetchAllSearch(q);
      if (tok !== tokenRef.current) return;
      setAllItems(res.items);
      setTotalHits(res.total);
      setSuggestion(res.suggestion);
      setPreviewImages(res.previewImages);
      setAllLoading(false);
      finishLoadBar();

      if (res.items.length > 0) {
        const card = await fetchKnowledgeCard(res.items[0]);
        if (tok === tokenRef.current && card) {
          setKnowledgeCard(card);
        }
      }
    } catch {
      if (tok !== tokenRef.current) return;
      setAllLoading(false);
      setAllError('Não foi possível pesquisar agora. Verifique sua internet e tente de novo.');
      finishLoadBar();
    }
  };

  const runImgSearch = async (q: string, tok: number, reset: boolean) => {
    if (reset) {
      setImgItems([]);
      imgPageRef.current = 1;
      imgOffRef.current = 0;
      setImgEmptyMsg('Carregando imagens…');
      setImgHasMore(false);
    }
    setImgLoading(true);
    startLoadBar();

    const res = await fetchImagesPage(q, imgPageRef.current, imgOffRef.current);
    if (tok !== tokenRef.current) return;

    imgOffRef.current = res.nextOffset;
    imgPageRef.current += 1;

    setImgItems((prev) => {
      const next = reset ? res.items : [...prev, ...res.items];
      if (next.length === 0) {
        setImgEmptyMsg(
          res.failedAll
            ? 'Não foi possível carregar imagens agora. Verifique sua internet.'
            : `Nenhuma imagem encontrada para "${q}".`
        );
      } else {
        setImgEmptyMsg('');
      }
      return next;
    });
    setImgHasMore(res.items.length > 0);
    setImgLoading(false);
    finishLoadBar();
  };

  const triggerTabLoad = (q: string, targetTab: 'all' | 'img') => {
    if (loadedRef.current[targetTab] === q) return;
    loadedRef.current[targetTab] = q;
    const tok = ++tokenRef.current;
    if (targetTab === 'all') {
      runAllSearch(q, tok);
    } else {
      runImgSearch(q, tok, true);
    }
  };

  const executeSearch = (raw: string, targetTab?: 'all' | 'img') => {
    const q = raw.trim();
    if (!q) return;
    setSuggestions([]);
    if (isLikelyUrl(q)) {
      openUrl(normalizeUrl(q));
      return;
    }
    const nextTab = targetTab || tab;
    setSearchQuery(q);
    loadedRef.current = { all: '', img: '' };
    setBarValue(q);
    setHomeValue(q);
    setView('results');
    setTab(nextTab);
    triggerTabLoad(q, nextTab);
  };

  const handleLucky = async (raw: string) => {
    const q = raw.trim();
    if (!q) return;
    if (isLikelyUrl(q)) {
      openUrl(normalizeUrl(q));
      return;
    }
    try {
      const res = await fetch(wikiSearchUrl('pt', q, 1));
      const d = await res.json();
      const first = d?.query?.search?.[0];
      if (first) {
        openUrl(toWikiItem('pt', first).url);
        return;
      }
    } catch {
      // fallback to normal search
    }
    executeSearch(q);
  };

  const requestSuggestions = (val: string, el: HTMLInputElement) => {
    clearTimeout(sugTimerRef.current);
    const trimmed = val.trim();
    if (trimmed.length < 2 || isLikelyUrl(trimmed)) {
      setSuggestions([]);
      return;
    }
    sugTimerRef.current = setTimeout(async () => {
      const list = await fetchSuggestions(trimmed);
      if (el.value.trim() !== trimmed || list.length === 0 || !webRef.current) {
        setSuggestions([]);
        return;
      }
      const r = el.getBoundingClientRect();
      const b = webRef.current.getBoundingClientRect();
      setSugPos({ left: r.left - b.left, top: r.bottom - b.top - 2, width: r.width });
      setSuggestions(list);
    }, 180);
  };

  const handleBack = () => {
    if (suggestions.length > 0) {
      setSuggestions([]);
      return;
    }
    if (lightbox) {
      setLightbox(null);
      return;
    }
    if (view === 'view') {
      setCurrentUrl('');
      if (searchQuery) {
        setView('results');
        setBarValue(searchQuery);
      } else {
        setView('home');
        setBarValue('');
        setHomeValue('');
      }
      return;
    }
    if (view === 'results') {
      setView('home');
      setBarValue('');
      setHomeValue('');
      setSearchQuery('');
      return;
    }
    onClose();
  };

  const openGoogleOut = () => {
    if (!searchQuery) return;
    const url =
      'https://www.google.com/search?q=' +
      enc(searchQuery) +
      (tab === 'img' ? '&tbm=isch' : '');
    window.open(url, '_blank', 'noopener');
  };

  return (
    <div id="web" ref={webRef} className={`lay${open ? ' on' : ''}`} data-v={view}>
      <div className="wbar">
        <button
          type="button"
          id="wback"
          className="wbar-ico"
          title="Voltar"
          aria-label="Voltar"
          onClick={() => {
            unlockAudio();
            handleBack();
          }}
        >
          <ArrowLeft aria-hidden="true" />
        </button>
        <div className="wfield">
          <input
            id="wurl"
            type="text"
            inputMode="search"
            autoCapitalize="off"
            autoComplete="off"
            spellCheck={false}
            placeholder="Pesquise ou digite um endereço"
            value={barValue}
            onChange={(e) => {
              setBarValue(e.target.value);
              requestSuggestions(e.target.value, e.currentTarget);
            }}
            onFocus={(e) => e.currentTarget.select()}
            onBlur={() => setTimeout(() => setSuggestions([]), 150)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                unlockAudio();
                playOkSound();
                e.currentTarget.blur();
                executeSearch(barValue);
              }
            }}
          />
          <button
            type="button"
            id="wclr"
            title="Limpar"
            aria-label="Limpar endereço"
            onClick={() => {
              unlockAudio();
              setBarValue('');
            }}
          >
            <X aria-hidden="true" />
          </button>
        </div>
        <button
          type="button"
          id="wgo"
          className="wbar-ico"
          title="Pesquisar"
          aria-label="Pesquisar"
          onClick={() => {
            unlockAudio();
            playOkSound();
            executeSearch(barValue);
          }}
        >
          <Search aria-hidden="true" />
        </button>
        <button
          type="button"
          id="wext"
          className="wbar-ico"
          title="Abrir em nova aba"
          aria-label="Abrir em nova aba"
          onClick={() => {
            unlockAudio();
            if (view === 'view' && currentUrl) window.open(currentUrl, '_blank', 'noopener');
            else openGoogleOut();
          }}
        >
          <ExternalLink aria-hidden="true" />
        </button>
      </div>

      <div className="wbody">
        <div
          id="wload"
          style={{
            opacity: loadingBar === 'idle' ? 0 : 1,
            width: loadingBar === 'loading' ? '80%' : loadingBar === 'done' ? '100%' : '0',
            transition:
              loadingBar === 'loading'
                ? 'width 2.4s ease'
                : loadingBar === 'done'
                ? 'width .25s ease, opacity .4s'
                : 'none',
          }}
        />

        {view === 'home' && (
          <div id="whome">
            <div className="hl">
              <b>PS</b>
              <span>Busca</span>
            </div>
            <div className="hbox">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M15.5 14h-.8l-.3-.3A6.5 6.5 0 1 0 14 15.5l.3.3v.8l5 5 1.5-1.5zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
                  fill="#9aa0a6"
                />
              </svg>
              <input
                id="wq"
                type="text"
                inputMode="search"
                autoCapitalize="off"
                autoComplete="off"
                spellCheck={false}
                placeholder="Pesquisar na PS Busca"
                value={homeValue}
                onChange={(e) => {
                  setHomeValue(e.target.value);
                  requestSuggestions(e.target.value, e.currentTarget);
                }}
                onBlur={() => setTimeout(() => setSuggestions([]), 150)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    unlockAudio();
                    playOkSound();
                    e.currentTarget.blur();
                    executeSearch(homeValue);
                  }
                }}
              />
            </div>
            <div className="hbtns">
              <button
                type="button"
                id="hs"
                onClick={() => {
                  unlockAudio();
                  playOkSound();
                  executeSearch(homeValue);
                }}
              >
                Pesquisar
              </button>
              <button
                type="button"
                id="hl2"
                onClick={() => {
                  unlockAudio();
                  playOkSound();
                  handleLucky(homeValue);
                }}
              >
                Estou com sorte
              </button>
            </div>
            <div className="hchips" id="hchips">
              {SHORTCUTS.map((s) => (
                <button
                  key={s.n}
                  type="button"
                  className="chip"
                  onClick={() => {
                    unlockAudio();
                    playOkSound();
                    openUrl(s.u);
                  }}
                >
                  {s.n}
                </button>
              ))}
            </div>
          </div>
        )}

        {view === 'results' && (
          <div id="wres" style={{ display: 'flex' }}>
            <div className="rtabs">
              <button
                type="button"
                className={tab === 'all' ? 'on' : ''}
                onClick={() => {
                  unlockAudio();
                  playMoveSound();
                  setTab('all');
                  if (scrollRef.current) scrollRef.current.scrollTop = 0;
                  triggerTabLoad(searchQuery, 'all');
                }}
              >
                Tudo
              </button>
              <button
                type="button"
                className={tab === 'img' ? 'on' : ''}
                onClick={() => {
                  unlockAudio();
                  playMoveSound();
                  setTab('img');
                  if (scrollRef.current) scrollRef.current.scrollTop = 0;
                  triggerTabLoad(searchQuery, 'img');
                }}
              >
                Imagens
              </button>
              <a
                id="rgoogle"
                href="#google"
                onClick={(e) => {
                  e.preventDefault();
                  unlockAudio();
                  openGoogleOut();
                }}
              >
                Ver no Google ↗
              </a>
            </div>
            <div id="rscroll" ref={scrollRef}>
              {tab === 'all' ? (
                <div id="rall">
                  {!allLoading && !allError && allItems.length > 0 && (
                    <div id="rstat">Cerca de {totalHits.toLocaleString('pt-BR')} resultados</div>
                  )}
                  {suggestion && (
                    <div id="rsug">
                      Você quis dizer:{' '}
                      <a
                        href="#sug"
                        onClick={(e) => {
                          e.preventDefault();
                          unlockAudio();
                          executeSearch(suggestion);
                        }}
                      >
                        {suggestion}
                      </a>
                    </div>
                  )}
                  {knowledgeCard && (
                    <button
                      type="button"
                      className="kc"
                      onClick={() => {
                        unlockAudio();
                        playOkSound();
                        openUrl(knowledgeCard.url);
                      }}
                    >
                      {knowledgeCard.thumb && (
                        <img
                          src={knowledgeCard.thumb}
                          alt={knowledgeCard.title}
                          referrerPolicy="no-referrer"
                        />
                      )}
                      <div>
                        <h3>{knowledgeCard.title}</h3>
                        <p>{knowledgeCard.extract}</p>
                        <small>Fonte: Wikipédia</small>
                      </div>
                    </button>
                  )}
                  {previewImages.length > 0 && (
                    <div id="rimgs">
                      {previewImages.map((o, idx) => (
                        <img
                          key={o.full + idx}
                          src={o.th}
                          alt={o.title}
                          referrerPolicy="no-referrer"
                          onClick={() => {
                            unlockAudio();
                            playOkSound();
                            setLightbox(o);
                          }}
                        />
                      ))}
                      <button
                        type="button"
                        className="imoretab"
                        onClick={() => {
                          unlockAudio();
                          playOkSound();
                          setTab('img');
                          triggerTabLoad(searchQuery, 'img');
                        }}
                      >
                        Mais imagens ›
                      </button>
                    </div>
                  )}
                  <div id="rlist">
                    {allLoading ? (
                      <>
                        <div className="sk" />
                        <div className="sk" />
                        <div className="sk" />
                        <div className="sk" />
                      </>
                    ) : allError ? (
                      <div className="rerr">{allError}</div>
                    ) : allItems.length === 0 ? (
                      <div className="rerr">
                        Nenhum resultado para <b>{searchQuery}</b>. Tente outras palavras ou veja as
                        imagens.
                      </div>
                    ) : (
                      allItems.map((it, k) => (
                        <div
                          key={it.url}
                          className="r"
                          style={{ '--k': k } as React.CSSProperties}
                        >
                          <div className="ru">
                            <span className="fav">{it.h === 'en' ? 'E' : 'W'}</span>
                            <span>{it.src}</span>
                          </div>
                          <a
                            className="rt"
                            href={it.url}
                            onClick={(e) => {
                              e.preventDefault();
                              unlockAudio();
                              playOkSound();
                              openUrl(it.url);
                            }}
                          >
                            {it.title}
                          </a>
                          <div className="rs">{it.snip}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : (
                <div id="rimg">
                  <div id="igrid">
                    {imgItems.map((o, k) => (
                      <div
                        key={o.full + k}
                        className="ii"
                        style={{ animationDelay: `${k * 35}ms` }}
                        onClick={() => {
                          unlockAudio();
                          playOkSound();
                          setLightbox(o);
                        }}
                      >
                        <img src={o.th} loading="lazy" referrerPolicy="no-referrer" alt={o.title} />
                        <span>{o.title}</span>
                      </div>
                    ))}
                  </div>
                  {imgEmptyMsg && <div id="iempty">{imgEmptyMsg}</div>}
                  {imgHasMore && (
                    <button
                      type="button"
                      id="imore"
                      disabled={imgLoading}
                      onClick={() => {
                        unlockAudio();
                        playMoveSound();
                        runImgSearch(searchQuery, tokenRef.current, false);
                      }}
                    >
                      Ver mais imagens
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {view === 'view' && (
          <>
            <iframe
              id="wframe"
              title="Navegador PS"
              src={currentUrl || 'about:blank'}
              referrerPolicy="no-referrer"
              allow="fullscreen; autoplay"
              style={{ display: 'block' }}
              onLoad={finishLoadBar}
            />
            <div id="wnote" style={{ display: 'block' }}>
              Se a página ficar em branco, o site não permite abrir aqui dentro. Use o botão ↗ para
              abrir em uma nova aba.
            </div>
          </>
        )}

        {lightbox && (
          <div
            id="wlight"
            style={{ display: 'flex' }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setLightbox(null);
            }}
          >
            <img src={lightbox.full} alt={lightbox.title} referrerPolicy="no-referrer" />
            <div className="lt">
              <b>{lightbox.title}</b>
              <span>
                {[lightbox.by && `Por ${lightbox.by}`, lightbox.lic, lightbox.src]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>
            <div className="lb">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  unlockAudio();
                  window.open(lightbox.page, '_blank', 'noopener');
                }}
              >
                Abrir página ↗
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  unlockAudio();
                  window.open(lightbox.full, '_blank', 'noopener');
                }}
              >
                Imagem original ↗
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  unlockAudio();
                  setLightbox(null);
                }}
              >
                Fechar
              </button>
            </div>
          </div>
        )}
      </div>

      {suggestions.length > 0 && sugPos && (
        <div
          id="wsug"
          style={{
            left: sugPos.left,
            top: sugPos.top,
            width: sugPos.width,
          }}
        >
          {suggestions.map((t) => (
            <div
              key={t}
              onPointerDown={(e) => {
                e.preventDefault();
                unlockAudio();
                playOkSound();
                executeSearch(t);
              }}
            >
              {t}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
