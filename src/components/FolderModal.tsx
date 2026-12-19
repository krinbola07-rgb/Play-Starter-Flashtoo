import React, { useEffect, useState } from 'react';
import { Check, FolderPlus, X } from 'lucide-react';
import { FOLDER_COLOR_PRESETS, type UserFolderRecord } from '../lib/customFolders';
import type { GameEntry } from '../types/ps';

export type FolderModalState =
  | { kind: 'create'; initialGameId?: string }
  | { kind: 'move'; gameId: string; gameName: string }
  | null;

interface FolderModalProps {
  state: FolderModalState;
  folders: UserFolderRecord[];
  selectableGames: GameEntry[];
  gameToFolderMap: Record<string, string>;
  onCreateFolder: (params: {
    name: string;
    desc: string;
    c1: string;
    c2: string;
    initialGameIds: string[];
  }) => void;
  onAssignGameToFolder: (gameId: string, folderId: string | null) => void;
  onClose: () => void;
}

export const FolderModal: React.FC<FolderModalProps> = ({
  state,
  folders,
  selectableGames,
  gameToFolderMap,
  onCreateFolder,
  onAssignGameToFolder,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [presetIdx, setPresetIdx] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!state) return;
    setError('');
    if (state.kind === 'create') {
      setName('');
      setDesc('');
      setPresetIdx(0);
      setSelectedIds(state.initialGameId ? [state.initialGameId] : []);
    }
  }, [state]);

  if (!state) return null;

  if (state.kind === 'move') {
    const currentFolderId = gameToFolderMap[state.gameId] || null;
    return (
      <div
        className="psl-core-backdrop"
        style={{ zIndex: 135 }}
        role="dialog"
        aria-modal="true"
        aria-label="Mover jogo para pasta"
        onClick={onClose}
      >
        <div className="ps-fm-modal" onClick={(e) => e.stopPropagation()}>
          <div className="ps-fm-modal-head">
            <div>
              <h2>Pasta do jogo</h2>
              <p>{state.gameName}</p>
            </div>
            <button
              type="button"
              className="ps-crop-close"
              aria-label="Fechar"
              onClick={onClose}
            >
              <X aria-hidden="true" />
            </button>
          </div>

          <div className="ps-fm-pick-list">
            <button
              type="button"
              className={`ps-fm-pick-row${currentFolderId === null ? ' on' : ''}`}
              onClick={() => {
                onAssignGameToFolder(state.gameId, null);
                onClose();
              }}
            >
              <span>Fora de pastas (Menu principal)</span>
              {currentFolderId === null && <Check aria-hidden="true" className="ps4p-ico-sm" />}
            </button>

            {folders.map((f) => {
              const active = currentFolderId === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  className={`ps-fm-pick-row${active ? ' on' : ''}`}
                  onClick={() => {
                    onAssignGameToFolder(state.gameId, f.id);
                    onClose();
                  }}
                >
                  <span className="ps-fm-pick-name">
                    <i
                      className="ps-fm-dot"
                      style={{ background: `linear-gradient(150deg, ${f.c1}, ${f.c2})` }}
                    />
                    {f.name} ({f.gameIds.length})
                  </span>
                  {active && <Check aria-hidden="true" className="ps4p-ico-sm" />}
                </button>
              );
            })}
          </div>

          <div className="ps-fm-modal-foot">
            <button type="button" className="ps4p-btn ghost" onClick={onClose}>
              Cancelar
            </button>
          </div>
        </div>
      </div>
    );
  }

  const preset = FOLDER_COLOR_PRESETS[presetIdx] || FOLDER_COLOR_PRESETS[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) {
      setError('Digite o nome da pasta.');
      return;
    }
    onCreateFolder({
      name: clean,
      desc: desc.trim(),
      c1: preset.c1,
      c2: preset.c2,
      initialGameIds: selectedIds,
    });
    onClose();
  };

  return (
    <div
      className="psl-core-backdrop"
      style={{ zIndex: 135 }}
      role="dialog"
      aria-modal="true"
      aria-label="Criar pasta no menu"
      onClick={onClose}
    >
      <form className="ps-fm-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <div className="ps-fm-modal-head">
          <div>
            <h2>Nova pasta no menu</h2>
            <p>Agrupe seus jogos em pastas com todos os ícones na capa.</p>
          </div>
          <button
            type="button"
            className="ps-crop-close"
            aria-label="Fechar"
            onClick={onClose}
          >
            <X aria-hidden="true" />
          </button>
        </div>

        <label className="ps-fm-field">
          <span>Nome da pasta</span>
          <input
            type="text"
            className="ps4p-input"
            placeholder="Ex: Clássicos, Corrida, Arcade..."
            maxLength={32}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError('');
            }}
            autoFocus
          />
        </label>

        <label className="ps-fm-field">
          <span>Descrição (opcional)</span>
          <input
            type="text"
            className="ps4p-input sm"
            placeholder="Ex: Meus jogos retrô em um só lugar"
            maxLength={120}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
          />
        </label>

        <div className="ps-fm-field">
          <span>Cor da pasta</span>
          <div className="ps4p-swatches">
            {FOLDER_COLOR_PRESETS.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                className={`ps4p-swatch${presetIdx === idx ? ' on' : ''}`}
                style={{ '--sw': p.c1 } as React.CSSProperties}
                title={p.label}
                aria-label={`Cor ${p.label}`}
                onClick={() => setPresetIdx(idx)}
              />
            ))}
          </div>
        </div>

        {selectableGames.length > 0 && (
          <div className="ps-fm-field">
            <span>Jogos na pasta ({selectedIds.length} selecionados)</span>
            <div className="ps-fm-pick-list">
              {selectableGames.map((g) => {
                const checked = selectedIds.includes(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    className={`ps-fm-pick-row${checked ? ' on' : ''}`}
                    aria-pressed={checked}
                    onClick={() =>
                      setSelectedIds((prev) =>
                        prev.includes(g.id) ? prev.filter((id) => id !== g.id) : [...prev, g.id]
                      )
                    }
                  >
                    <span className="ps-fm-pick-name">{g.name}</span>
                    <span className="ps-fm-pick-plat">{g.platformLabel || g.kind.toUpperCase()}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {error && <p className="ps-crop-err">{error}</p>}

        <div className="ps-fm-modal-foot">
          <button type="button" className="ps4p-btn ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="ps4p-btn primary">
            <FolderPlus className="ps4p-ico-btn" aria-hidden="true" />
            <span>Criar pasta</span>
          </button>
        </div>
      </form>
    </div>
  );
};
