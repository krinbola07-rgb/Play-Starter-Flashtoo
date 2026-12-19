import React, { useRef, useState } from 'react';
import type { AppMode, RectBox, TileItem } from '../types/ps';
import { FolderCoverMosaic } from './FolderCoverMosaic';
import {
  Ps4BrowserGlobeIcon,
  Ps4CrossGlyph,
  Ps4FriendsProfileIcon,
  Ps4LibraryIcon,
  Ps4SettingsToolboxIcon,
  Ps4StoreIcon,
  Ps4ThemesBrushIcon,
  Ps4TriangleGlyph,
  Ps4WhatsNewIcon,
} from './Ps4Icons';

interface TileRowProps {
  items: TileItem[];
  selectedIndex: number;
  unitPx: number;
  tileScale: number;
  mode: AppMode;
  onSelect: (index: number) => void;
  onActivate: (item: TileItem, index: number) => void;
  artRefs: React.MutableRefObject<Array<HTMLDivElement | null>>;
}

const SYS_ICONS: Record<'web' | 'per' | 'cfg' | 'prof' | 'news' | 'lib' | 'store', React.ReactNode> = {
  store: <Ps4StoreIcon />,
  lib: <Ps4LibraryIcon />,
  news: <Ps4WhatsNewIcon />,
  prof: <Ps4FriendsProfileIcon />,
  per: <Ps4ThemesBrushIcon />,
  web: <Ps4BrowserGlobeIcon />,
  cfg: <Ps4SettingsToolboxIcon />,
};

export function getRectFromElement(el: HTMLElement | null): RectBox | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
}

export const TileRow: React.FC<TileRowProps> = ({
  items,
  selectedIndex,
  unitPx,
  tileScale,
  mode,
  onSelect,
  onActivate,
  artRefs,
}) => {
  const touchStartRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const swipedRef = useRef(false);
  const slideLockUntilRef = useRef(0);
  const [brokenCovers, setBrokenCovers] = useState<Record<string, boolean>>({});

  const T = 15 * unitPx * tileScale;
  const G = 1.3 * unitPx;
  const pos = 8 * unitPx + Math.min(selectedIndex, 2) * (T + G);
  const translateX = pos - selectedIndex * (T + G);

  const selectWithLock = (idx: number) => {
    slideLockUntilRef.current = Date.now() + 380;
    onSelect(idx);
  };

  const selectedItem = items[selectedIndex];
  const selectedVerb = selectedItem?.sys || selectedItem?.kind === 'folder' ? 'Abrir' : 'Iniciar';

  return (
    <>
      <div
        id="rowwrap"
        onTouchStart={(e) => {
          const t = e.touches[0];
          touchStartRef.current = { x: t.clientX, y: t.clientY, active: true };
          swipedRef.current = false;
        }}
        onTouchEnd={(e) => {
          if (!touchStartRef.current.active) return;
          touchStartRef.current.active = false;
          const t = e.changedTouches[0];
          const dx = t.clientX - touchStartRef.current.x;
          const dy = t.clientY - touchStartRef.current.y;
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
            swipedRef.current = true;
            setTimeout(() => {
              swipedRef.current = false;
            }, 350);
            if (mode === 'home') {
              selectWithLock(dx < 0 ? selectedIndex + 1 : selectedIndex - 1);
            }
          }
        }}
      >
        <div id="row" data-testid="tile-row" style={{ transform: `translateX(${translateX}px)` }}>
          {items.map((it, i) => {
            const isSel = i === selectedIndex;
            const initials = it.name
              .replace(/[^A-Za-z0-9À-ú ]/g, '')
              .split(' ')
              .filter(Boolean)
              .map((s) => s[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();

            const isFolder = it.kind === 'folder';
            const showCoverImg = Boolean(it.cover && !brokenCovers[it.id]);
            const fallbackBg = `linear-gradient(150deg,${it.c1 || '#1f5bc4'},${it.c2 || '#123a8c'})`;

            return (
              <div
                key={it.id}
                className={`tile-wrap${isSel ? ' sel' : ''}`}
                style={{ '--i': i } as React.CSSProperties}
                onPointerEnter={(e) => {
                  if (e.pointerType !== 'mouse' || mode !== 'home' || selectedIndex === i) return;
                  if (Date.now() < slideLockUntilRef.current) return;
                  selectWithLock(i);
                }}
              >
                <button
                  type="button"
                  className={`tile${isSel ? ' sel' : ''}`}
                  data-i={i}
                  aria-label={it.name}
                  aria-pressed={isSel}
                  onClick={() => {
                    if (swipedRef.current || mode !== 'home') return;
                    if (selectedIndex === i) {
                      onActivate(it, i);
                    } else {
                      selectWithLock(i);
                    }
                  }}
                >
                  {it.sys && it.icon ? (
                    <div
                      className={`art sysart sys-${it.icon}${it.icon === 'store' ? ' store-art' : ''}`}
                      ref={(el) => {
                        artRefs.current[i] = el;
                      }}
                    >
                      {SYS_ICONS[it.icon]}
                      {it.badge && <span className="ps-tile-badge">{it.badge}</span>}
                    </div>
                  ) : (
                    <div
                      className="art"
                      ref={(el) => {
                        artRefs.current[i] = el;
                      }}
                      style={{ background: fallbackBg }}
                    >
                      {isFolder ? (
                        <FolderCoverMosaic
                          games={it.folderGames || []}
                          c1={it.c1}
                          c2={it.c2}
                        />
                      ) : showCoverImg ? (
                        <img
                          src={it.cover}
                          alt={it.name}
                          className="art-img"
                          referrerPolicy="no-referrer"
                          draggable={false}
                          onError={() => setBrokenCovers((prev) => ({ ...prev, [it.id]: true }))}
                        />
                      ) : (
                        <span className="ini">{initials || 'PS'}</span>
                      )}
                      {it.badge && <span className="ps-tile-badge">{it.badge}</span>}
                    </div>
                  )}
                  <div className="start">{it.sys || isFolder ? 'Abrir' : 'Iniciar'}</div>
                  <div className="cap">
                    <h2>{it.name}</h2>
                    <p>{it.desc}</p>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {mode === 'home' && (
        <div className="ps4-home-hints" aria-hidden="true">
          <span className="ps4-hint-item">
            <Ps4CrossGlyph className="ps4-hint-glyph" />
            <span>{selectedVerb}</span>
          </span>
          <span className="ps4-hint-item">
            <Ps4TriangleGlyph className="ps4-hint-glyph" />
            <span>Opções</span>
          </span>
          <span className="ps4-hint-item ps4-hint-key">
            <b>Tab</b>
            <span>Menu Rápido</span>
          </span>
        </div>
      )}
    </>
  );
};
