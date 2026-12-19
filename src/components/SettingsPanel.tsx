import React, { useEffect, useRef, useState } from 'react';
import { DoorOpen } from 'lucide-react';
import { playOkSound, unlockAudio } from '../lib/psAudio';
import type { PanelItem, SettingsState } from '../types/ps';

interface SettingsPanelProps {
  id: 'set' | 'per';
  title: string;
  open: boolean;
  items: PanelItem[];
  selectedIndex: number;
  settings: SettingsState;
  editing: boolean;
  onSetEditing: (val: boolean) => void;
  onHover: (index: number) => void;
  onAdjust: (index: number, dir: -1 | 1) => void;
  onSetRange: (index: number, value: number) => void;
  onActivate: (index: number) => void;
  onCommitText: (item: PanelItem, value: string) => void;
  onBack: () => void;
  panelRef: React.RefObject<HTMLDivElement | null>;
}

export function formatPanelValue(it: PanelItem, settings: SettingsState): string {
  const val = settings[it.k as keyof SettingsState];
  if (it.type === 'bool') return val ? 'Ligado' : 'Desligado';
  if (it.type === 'range') {
    const num = Number(val ?? 0);
    return it.fmt ? it.fmt(num) : String(num);
  }
  if (it.type === 'choice' && it.opts) {
    return it.opts[Number(val ?? 0)] ?? '';
  }
  if (it.type === 'text') return String(val ?? '');
  return it.val ? it.val() : '›';
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  id,
  title,
  open,
  items,
  selectedIndex,
  settings,
  editing,
  onSetEditing,
  onHover,
  onAdjust,
  onSetRange,
  onActivate,
  onCommitText,
  onBack,
  panelRef,
}) => {
  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [editValue, setEditValue] = useState('');
  const committedRef = useRef(false);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const child = listRef.current.children[selectedIndex] as HTMLElement | undefined;
    child?.scrollIntoView({ block: 'nearest' });
  }, [open, selectedIndex]);

  useEffect(() => {
    if (editing && open) {
      const it = items[selectedIndex];
      if (it && (it.type === 'text' || it.type === 'url')) {
        const initial =
          it.type === 'text'
            ? String(settings[it.k as keyof SettingsState] ?? '')
            : it.val
            ? (() => {
                const raw = it.val();
                return raw === 'Colar link ›' ? '' : raw;
              })()
            : '';
        setEditValue(initial);
        committedRef.current = false;
        requestAnimationFrame(() => {
          inputRef.current?.focus();
          inputRef.current?.select();
        });
      }
    }
  }, [editing, open, selectedIndex, items, settings]);

  const finishEdit = (saveValue: boolean, it: PanelItem) => {
    if (committedRef.current) return;
    committedRef.current = true;
    onSetEditing(false);
    const trimmed = editValue.trim();
    if (saveValue && trimmed) {
      playOkSound();
      onCommitText(it, trimmed);
    }
  };

  return (
    <div id={id} ref={panelRef} className={`lay${open ? ' on' : ''}`}>
      <button
        type="button"
        className="back"
        id={`${id}back`}
        onClick={() => {
          unlockAudio();
          onBack();
        }}
      >
        ‹ Voltar
      </button>
      <h1 className="ph">{title}</h1>
      <div className="plist" ref={listRef}>
        {items.map((it, i) => {
          const isFocused = i === selectedIndex;
          const isEditingThis = editing && isFocused && (it.type === 'text' || it.type === 'url');

          if (it.variant === 'danger') {
            return (
              <div key={it.k} className="qi-danger-wrap">
                <button
                  type="button"
                  className={`qi-danger${isFocused ? ' foc' : ''}`}
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse' && !editing) onHover(i);
                  }}
                  onClick={() => {
                    if (editing) return;
                    unlockAudio();
                    onHover(i);
                    onActivate(i);
                  }}
                >
                  {it.icon === 'door-open' && (
                    <DoorOpen className="qi-danger-icon" aria-hidden="true" />
                  )}
                  <span className="qi-danger-text">{it.label}</span>
                </button>
              </div>
            );
          }

          const min = it.min ?? 0;
          const max = it.max ?? 100;
          const step = it.step ?? 1;
          const numVal = Number(settings[it.k as keyof SettingsState] ?? min);
          const pct = Math.max(0, Math.min(100, ((numVal - min) / Math.max(1, max - min)) * 100));

          return (
            <div
              key={it.k}
              className={`qi${isFocused ? ' foc' : ''}`}
              role="button"
              tabIndex={0}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse' && !editing) onHover(i);
              }}
              onClick={() => {
                if (editing) return;
                unlockAudio();
                onHover(i);
                if (it.type === 'text' || it.type === 'url') {
                  onSetEditing(true);
                } else {
                  onActivate(i);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !editing) {
                  e.preventDefault();
                  onHover(i);
                  if (it.type === 'text' || it.type === 'url') {
                    onSetEditing(true);
                  } else {
                    onActivate(i);
                  }
                }
              }}
            >
              <span>
                {it.label}
                {it.desc && <em>{it.desc}</em>}
              </span>
              <b className="val">
                {isEditingThis ? (
                  <input
                    ref={inputRef}
                    type="text"
                    className="ninp"
                    maxLength={it.type === 'url' ? 500 : 32}
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === 'Enter') finishEdit(true, it);
                      else if (e.key === 'Escape') finishEdit(false, it);
                    }}
                    onBlur={() => finishEdit(true, it)}
                  />
                ) : it.type === 'range' ? (
                  <div className="val-range" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="range"
                      className="ps-slider"
                      aria-label={it.label}
                      min={min}
                      max={max}
                      step={step}
                      value={numVal}
                      style={{ '--pct': `${pct}%` } as React.CSSProperties}
                      onChange={(e) => {
                        unlockAudio();
                        onSetRange(i, Number(e.target.value));
                      }}
                    />
                    <span className="ps-slider-val">
                      {it.fmt ? it.fmt(numVal) : String(numVal)}
                    </span>
                  </div>
                ) : it.type === 'choice' ? (
                  <>
                    <i
                      role="button"
                      aria-label={`Diminuir ${it.label}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        unlockAudio();
                        onAdjust(i, -1);
                      }}
                    >
                      ‹
                    </i>
                    <span>{formatPanelValue(it, settings)}</span>
                    <i
                      role="button"
                      aria-label={`Aumentar ${it.label}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        unlockAudio();
                        onAdjust(i, 1);
                      }}
                    >
                      ›
                    </i>
                  </>
                ) : (
                  formatPanelValue(it, settings)
                )}
              </b>
            </div>
          );
        })}
      </div>
    </div>
  );
};
