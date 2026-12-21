import React, { useEffect, useMemo, useState } from 'react';
import { Check, Image as ImageIcon, Trash2, Upload, X } from 'lucide-react';
import {
  buildProfileGalleryItems,
  filterPresetsBySource,
  isPresetSelected,
  type ProfileGalleryTab,
  type ProfilePresetItem,
} from '../lib/profileGallery';
import { SAGA_AVATAR_PRESETS, SAGA_BANNER_PRESETS } from '../lib/profileGalleryAssets';
import { playOkSound, unlockAudio } from '../lib/psAudio';
import type { GameEntry } from '../types/ps';

interface ProfileGalleryModalProps {
  open: boolean;
  initialTab: ProfileGalleryTab;
  currentAvatar: string;
  currentBanner: string;
  games: GameEntry[];
  onSelectAvatar: (url: string, label: string) => void;
  onSelectBanner: (url: string, label: string) => void;
  onUploadAvatar: () => void;
  onUploadBanner: () => void;
  onRemoveAvatar: () => void;
  onRemoveBanner: () => void;
  onClose: () => void;
}

type SourceFilter = 'all' | 'saga' | 'game';

export const ProfileGalleryModal: React.FC<ProfileGalleryModalProps> = ({
  open,
  initialTab,
  currentAvatar,
  currentBanner,
  games,
  onSelectAvatar,
  onSelectBanner,
  onUploadAvatar,
  onUploadBanner,
  onRemoveAvatar,
  onRemoveBanner,
  onClose,
}) => {
  const [tab, setTab] = useState<ProfileGalleryTab>(initialTab);
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setSourceFilter('all');
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  const avatarItems = useMemo(
    () => buildProfileGalleryItems('avatar', SAGA_AVATAR_PRESETS, games),
    [games],
  );
  const bannerItems = useMemo(
    () => buildProfileGalleryItems('banner', SAGA_BANNER_PRESETS, games),
    [games],
  );

  const activeItems = tab === 'avatars' ? avatarItems : bannerItems;
  const visibleItems = useMemo(
    () => filterPresetsBySource(activeItems, sourceFilter),
    [activeItems, sourceFilter],
  );
  const currentUrl = tab === 'avatars' ? currentAvatar : currentBanner;
  const hasGameItems = activeItems.some((item) => item.source === 'game');

  const allSagaPresets = useMemo(
    () => [...SAGA_AVATAR_PRESETS, ...SAGA_BANNER_PRESETS],
    [],
  );

  if (!open) return null;

  const handlePick = (item: ProfilePresetItem) => {
    unlockAudio();
    playOkSound();
    if (item.kind === 'avatar') {
      onSelectAvatar(item.url, item.label);
    } else {
      onSelectBanner(item.url, item.label);
    }
  };

  return (
    <div
      className="ps4g-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Galeria de fotos e banners"
      onClick={onClose}
    >
      <div className="ps4g-modal" onClick={(e) => e.stopPropagation()}>
        <header className="ps4g-head">
          <div className="ps4g-title-wrap">
            <h2>Galeria de Sagas</h2>
            <span>Fotos de perfil e banners para personalizar sua conta</span>
          </div>
          <button
            type="button"
            className="ps4g-close"
            aria-label="Fechar galeria"
            onClick={() => {
              unlockAudio();
              onClose();
            }}
          >
            <X aria-hidden="true" />
          </button>
        </header>

        <div className="ps4g-toolbar">
          <div className="ps4g-tabs" role="tablist" aria-label="Tipo de imagem">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'avatars'}
              className={`ps4g-tab${tab === 'avatars' ? ' on' : ''}`}
              onClick={() => {
                unlockAudio();
                setTab('avatars');
                setSourceFilter('all');
              }}
            >
              Fotos de perfil ({avatarItems.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'banners'}
              className={`ps4g-tab${tab === 'banners' ? ' on' : ''}`}
              onClick={() => {
                unlockAudio();
                setTab('banners');
                setSourceFilter('all');
              }}
            >
              Banners ({bannerItems.length})
            </button>
          </div>

          {hasGameItems && (
            <div className="ps4g-filters" role="group" aria-label="Filtrar coleção">
              <button
                type="button"
                className={`ps4g-filter${sourceFilter === 'all' ? ' on' : ''}`}
                onClick={() => setSourceFilter('all')}
              >
                Todos
              </button>
              <button
                type="button"
                className={`ps4g-filter${sourceFilter === 'saga' ? ' on' : ''}`}
                onClick={() => setSourceFilter('saga')}
              >
                Sagas
              </button>
              <button
                type="button"
                className={`ps4g-filter${sourceFilter === 'game' ? ' on' : ''}`}
                onClick={() => setSourceFilter('game')}
              >
                Seus jogos
              </button>
            </div>
          )}
        </div>

        <div className="ps4g-body">
          {visibleItems.length === 0 ? (
            <div className="ps4g-empty">
              <ImageIcon aria-hidden="true" />
              <p>Nenhuma arte disponível neste filtro.</p>
            </div>
          ) : (
            <div
              className={
                tab === 'avatars' ? 'ps4g-grid avatars' : 'ps4g-grid banners'
              }
            >
              {visibleItems.map((item) => {
                const selected = isPresetSelected(currentUrl, item, allSagaPresets, games);
                const isBroken = Boolean(brokenIds[item.id]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`ps4g-card${selected ? ' on' : ''}`}
                    aria-pressed={selected}
                    aria-label={`${selected ? 'Selecionado: ' : 'Usar '}${item.label} (${item.saga})`}
                    onClick={() => handlePick(item)}
                  >
                    <div className="ps4g-media">
                      {!isBroken ? (
                        <img
                          src={item.url}
                          alt={item.label}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          onError={() =>
                            setBrokenIds((prev) => ({ ...prev, [item.id]: true }))
                          }
                        />
                      ) : (
                        <div className="ps4g-fallback">
                          <ImageIcon aria-hidden="true" />
                        </div>
                      )}
                      {selected && (
                        <span className="ps4g-selected-mark" aria-hidden="true">
                          <Check />
                        </span>
                      )}
                    </div>
                    <div className="ps4g-meta">
                      <strong>{item.label}</strong>
                      <span>
                        {item.saga}
                        {selected ? ' · Em uso' : ''}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <footer className="ps4g-foot">
          <div className="ps4g-foot-left">
            <button
              type="button"
              className="ps4p-btn ps4-cmd sm"
              onClick={() => {
                unlockAudio();
                onClose();
                if (tab === 'avatars') onUploadAvatar();
                else onUploadBanner();
              }}
            >
              <Upload className="ps4p-ico-btn" aria-hidden="true" />
              <span>
                {tab === 'avatars'
                  ? 'Enviar foto do dispositivo'
                  : 'Enviar banner do dispositivo'}
              </span>
            </button>
            {currentUrl && (
              <button
                type="button"
                className="ps4p-btn ps4-cmd sm danger"
                onClick={() => {
                  unlockAudio();
                  if (tab === 'avatars') onRemoveAvatar();
                  else onRemoveBanner();
                }}
              >
                <Trash2 className="ps4p-ico-btn" aria-hidden="true" />
                <span>{tab === 'avatars' ? 'Remover foto' : 'Remover banner'}</span>
              </button>
            )}
          </div>
          <button
            type="button"
            className="ps4p-btn primary sm"
            onClick={() => {
              unlockAudio();
              onClose();
            }}
          >
            <span>Concluir</span>
          </button>
        </footer>
      </div>
    </div>
  );
};
