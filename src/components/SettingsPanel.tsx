import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, DoorOpen, Shield, SlidersHorizontal } from 'lucide-react';
import { playOkSound, unlockAudio } from '../lib/psAudio';
import type { PanelItem, SettingsState } from '../types/ps';
import {
  Ps4CircleGlyph,
  Ps4CrossGlyph,
  Ps4RowIcon,
  Ps4SettingsToolboxIcon,
  Ps4ThemesBrushIcon,
} from './Ps4Icons';

export interface SettingsSidebarTab {
  id: string;
  label: string;
  desc?: string;
  icon: 'general' | 'security';
}

interface SettingsPanelProps {
  id: 'set' | 'per';
  title: string;
  open: boolean;
  items: PanelItem[];
  selectedIndex: number;
  settings: SettingsState;
  editing: boolean;
  sidebarTabs?: SettingsSidebarTab[];
  activeSidebarTab?: string;
  onSelectSidebarTab?: (tabId: string) => void;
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
  if (it.type === 'bool') {
    const active = it.boolVal ? it.boolVal() : Boolean(settings[it.k as keyof SettingsState]);
    return active ? 'Ligado' : 'Desligado';
  }
  const val = settings[it.k as keyof SettingsState];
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
  sidebarTabs,
  activeSidebarTab,
  onSelectSidebarTab,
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
                return raw === 'Colar link ›' || raw === 'Digitar nome ou link ›' ? '' : raw;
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
    <div id={id} ref={panelRef} className={`lay ps4-panel-screen${open ? ' on' : ''}`}>
      <div className="ps4-panel-shell">
        <header className="ps4-panel-head">
          <div className="ps4-panel-head-left">
            <button
              type="button"
              className="ps4p-back"
              id={`${id}back`}
              onClick={() => {
                unlockAudio();
                onBack();
              }}
            >
              <ArrowLeft className="ps4p-ico-btn" aria-hidden="true" />
              <span>Voltar</span>
            </button>
            <div className="ps4-panel-title-wrap">
              <div className="ps4-panel-emblem" aria-hidden="true">
                {id === 'set' ? <Ps4SettingsToolboxIcon /> : <Ps4ThemesBrushIcon />}
              </div>
              <div>
                <h1 className="ph">{title}</h1>
                <span className="ps4-panel-sub">
                  {id === 'set'
                    ? activeSidebarTab === 'security'
                      ? 'Privacidade, visibilidade do perfil e proteção da conta'
                      : 'Áudio, conta, tela e preferências do console'
                    : 'Papel de parede, fontes importadas, cores e perfil'}
                </span>
              </div>
            </div>
          </div>
          <span className="ps4-panel-count">{items.length} opções</span>
        </header>

        <div className={sidebarTabs && sidebarTabs.length > 0 ? 'ps4-set-layout' : 'ps4-set-single'}>
          {sidebarTabs && sidebarTabs.length > 0 && (
            <nav className="ps4-set-nav" aria-label="Categorias de configurações">
              {sidebarTabs.map((tab) => {
                const isActive = activeSidebarTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    className={`ps4-set-nav-btn${isActive ? ' on' : ''}`}
                    onClick={() => {
                      unlockAudio();
                      onSelectSidebarTab?.(tab.id);
                    }}
                  >
                    <span className="ps4-set-nav-ico" aria-hidden="true">
                      {tab.icon === 'security' ? <Shield /> : <SlidersHorizontal />}
                    </span>
                    <span className="ps4-set-nav-copy">
                      <strong>{tab.label}</strong>
                      {tab.desc && <em>{tab.desc}</em>}
                    </span>
                  </button>
                );
              })}
            </nav>
          )}

          <div className="plist" ref={listRef}>
          {items.map((it, i) => {
            const isFocused = i === selectedIndex;
            const isEditingThis = editing && isFocused && (it.type === 'text' || it.type === 'url');
            const boolOn =
              it.type === 'bool'
                ? it.boolVal
                  ? it.boolVal()
                  : Boolean(settings[it.k as keyof SettingsState])
                : false;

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
                    <span className="qi-ico danger" aria-hidden="true">
                      {it.icon === 'door-open' ? (
                        <DoorOpen />
                      ) : (
                        <Ps4RowIcon name={it.k} />
                      )}
                    </span>
                    <span className="qi-danger-copy">
                      <span className="qi-danger-text">{it.label}</span>
                      {it.desc && <em className="qi-danger-desc">{it.desc}</em>}
                    </span>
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
                  if ((it.type === 'text' || it.type === 'url') && !it.readOnly) {
                    onSetEditing(true);
                  } else {
                    onActivate(i);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !editing) {
                    e.preventDefault();
                    onHover(i);
                    if ((it.type === 'text' || it.type === 'url') && !it.readOnly) {
                      onSetEditing(true);
                    } else {
                      onActivate(i);
                    }
                  }
                }}
              >
                <span className="qi-ico" aria-hidden="true">
                  <Ps4RowIcon name={it.k} />
                </span>
                <span className="qi-copy">
                  <span className="qi-label">{it.label}</span>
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
                  ) : it.type === 'bool' ? (
                    <span className={`ps4-switch${boolOn ? ' on' : ''}`}>
                      <span className="ps4-switch-txt">{boolOn ? 'Ligado' : 'Desligado'}</span>
                      <i className="ps4-switch-track" aria-hidden="true">
                        <b className="ps4-switch-knob" />
                      </i>
                    </span>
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
                    <span className="qi-val-text">{formatPanelValue(it, settings)}</span>
                  )}
                </b>
              </div>
            );
          })}
          </div>
        </div>

        <footer className="ps4-panel-hints" aria-hidden="true">
          <span className="ps4-hint-item">
            <Ps4CrossGlyph className="ps4-hint-glyph" />
            <span>Selecionar / Alterar</span>
          </span>
          <span className="ps4-hint-item">
            <Ps4CircleGlyph className="ps4-hint-glyph" />
            <span>Voltar</span>
          </span>
        </footer>
      </div>
    </div>
  );
};
