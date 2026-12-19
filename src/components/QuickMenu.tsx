import React from 'react';
import { unlockAudio } from '../lib/psAudio';
import type { MenuOption } from '../types/ps';

interface QuickMenuProps {
  open: boolean;
  title: string;
  items: MenuOption[];
  selectedIndex: number;
  onHover: (index: number) => void;
  onSelectItem: (index: number) => void;
  onClose: () => void;
}

export const QuickMenu: React.FC<QuickMenuProps> = ({
  open,
  title,
  items,
  selectedIndex,
  onHover,
  onSelectItem,
  onClose,
}) => {
  return (
    <div
      id="opt"
      className={`ov${open ? ' on' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal={open}
      aria-label={title}
    >
      <div id="optp">
        <h3 id="opttitle">{title}</h3>
        <div id="optlist">
          {items.map((it, i) => (
            <button
              key={it.label}
              type="button"
              className={`qi${i === selectedIndex ? ' foc' : ''}`}
              style={{ '--d': i } as React.CSSProperties}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') onHover(i);
              }}
              onClick={() => {
                unlockAudio();
                onSelectItem(i);
              }}
            >
              <span>
                {it.label}
                {it.sub && <em>{it.sub}</em>}
              </span>
              {typeof it.on === 'boolean' && (
                <b className={`cb${it.on ? ' on' : ''}`}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      d="M5 12.5l4.5 4.5L19 7"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </b>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
