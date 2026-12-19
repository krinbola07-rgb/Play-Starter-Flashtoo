import React, { useState } from 'react';
import { FolderOpen } from 'lucide-react';
import type { GameEntry } from '../types/ps';

interface FolderCoverMosaicProps {
  games?: GameEntry[];
  c1?: string;
  c2?: string;
  compact?: boolean;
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

export const FolderCoverMosaic: React.FC<FolderCoverMosaicProps> = ({
  games = [],
  c1 = '#1f5bc4',
  c2 = '#123a8c',
  compact = false,
}) => {
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});
  const count = games.length;

  if (count === 0) {
    return (
      <div
        className={`ps-fm-empty${compact ? ' compact' : ''}`}
        style={{ background: `linear-gradient(150deg, ${c1}, ${c2})` }}
      >
        <FolderOpen aria-hidden="true" className="ps-fm-empty-ico" />
      </div>
    );
  }

  // Cap grid to 9 or 16 icons max if someone puts dozens, otherwise show ALL game icons
  const maxVisible = count <= 16 ? count : 16;
  const visibleGames = games.slice(0, maxVisible);
  const cols = visibleGames.length === 1 ? 1 : visibleGames.length <= 4 ? 2 : visibleGames.length <= 9 ? 3 : 4;
  const rows = Math.ceil(visibleGames.length / cols);

  return (
    <div
      className={`ps-fm-grid cols-${cols}${compact ? ' compact' : ''}`}
      style={{
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        background: `linear-gradient(150deg, ${c1}, ${c2})`,
      }}
      data-testid="folder-mosaic"
    >
      {visibleGames.map((g, idx) => {
        const hasCover = Boolean(g.cover && !brokenIds[g.id]);
        const isOverflowCell = count > maxVisible && idx === maxVisible - 1;
        return (
          <div
            key={g.id}
            className="ps-fm-cell"
            title={g.name}
            style={{
              background: `linear-gradient(150deg, ${g.c1 || '#1f5bc4'}, ${g.c2 || '#123a8c'})`,
            }}
          >
            {hasCover ? (
              <img
                src={g.cover}
                alt={g.name}
                className="ps-fm-img"
                referrerPolicy="no-referrer"
                draggable={false}
                onError={() => setBrokenIds((prev) => ({ ...prev, [g.id]: true }))}
              />
            ) : (
              <span className="ps-fm-ini">{getGameInitials(g.name)}</span>
            )}
            {isOverflowCell && (
              <span className="ps-fm-more">+{count - maxVisible + 1}</span>
            )}
          </div>
        );
      })}
      <span className="ps-fm-badge" aria-hidden="true">
        <FolderOpen className="ps-fm-badge-ico" />
        <b>{count}</b>
      </span>
    </div>
  );
};
