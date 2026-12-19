import React, { useRef, useState } from 'react';
import { Star } from 'lucide-react';
import type { AppMode, RectBox, TileItem } from '../types/ps';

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

const SYS_ICONS: Record<'web' | 'per' | 'cfg' | 'prof' | 'news' | 'lib', React.ReactNode> = {
  lib: (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="10" y="10" width="18" height="18" fill="rgba(255,255,255,0.14)" stroke="currentColor" strokeWidth="4.2" />
      <rect x="36" y="10" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="4.2" />
      <rect x="10" y="36" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="4.2" />
      <rect x="36" y="36" width="18" height="18" fill="rgba(255,255,255,0.14)" stroke="currentColor" strokeWidth="4.2" />
    </svg>
  ),
  news: (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path
        d="M11 26c0-5.4 2.1-10.4 5.6-14M53 26c0-5.4-2.1-10.4-5.6-14"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.8"
        strokeLinecap="round"
        opacity="0.72"
      />
      <path
        d="M32 10c-8.8 0-15 6.4-15 16v10.2l-4.6 7.4A1.8 1.8 0 0 0 14 46h36a1.8 1.8 0 0 0 1.6-2.4L47 36.2V26c0-9.6-6.2-16-15-16z"
        fill="rgba(255,255,255,0.12)"
        stroke="currentColor"
        strokeWidth="4.4"
        strokeLinejoin="round"
      />
      <path
        d="M25.5 46.5c1.1 4.2 3.5 6.5 6.5 6.5s5.4-2.3 6.5-6.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="4.4"
        strokeLinecap="round"
      />
    </svg>
  ),
  prof: (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="25" cy="24" r="9" fill="none" stroke="currentColor" strokeWidth="5" />
      <path
        d="M10 50c0-8 7-13 15-13s15 5 15 13"
        fill="none"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="square"
      />
      <circle cx="45" cy="26" r="6" fill="none" stroke="currentColor" strokeWidth="4.5" />
      <path
        d="M42 38c6 1 11 5 12 12"
        fill="none"
        stroke="currentColor"
        strokeWidth="4.5"
        strokeLinecap="square"
      />
    </svg>
  ),
  per: (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path
        d="M32 8C18 8 8 18 8 31s10 25 22 25c5 0 6-3 4-6-2-3 0-6 4-6h8c7 0 10-4 10-9C56 17 46 8 32 8z"
        fill="none"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <circle cx="21" cy="30" r="3.4" fill="currentColor" />
      <circle cx="30" cy="20" r="3.4" fill="currentColor" />
      <circle cx="42" cy="22" r="3.4" fill="currentColor" />
    </svg>
  ),
  web: (
    <svg viewBox="0 0 64 40" aria-hidden="true">
      <text
        x="32"
        y="29"
        textAnchor="middle"
        fontSize="26"
        fontWeight="900"
        fill="currentColor"
        fontFamily="Arial,sans-serif"
      >
        www
      </text>
    </svg>
  ),
  cfg: (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="8" y="22" width="48" height="30" rx="4" fill="none" stroke="currentColor" strokeWidth="5" />
      <path d="M22 22v-6h20v6M8 36h48" fill="none" stroke="currentColor" strokeWidth="5" />
    </svg>
  ),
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

  return (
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
                    className="art sysart"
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
                    {showCoverImg ? (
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
                    {it.favorite && !isSel && (
                      <span className="ps-tile-fav" aria-label="Favorito" title="Favorito">
                        <Star aria-hidden="true" fill="currentColor" />
                      </span>
                    )}
                    {it.badge && <span className="ps-tile-badge">{it.badge}</span>}
                  </div>
                )}
                <div className="start">{it.sys || it.kind === 'folder' ? 'Abrir' : 'Iniciar'}</div>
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
  );
};
