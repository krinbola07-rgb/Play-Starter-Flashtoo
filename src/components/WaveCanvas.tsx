import React, { useEffect, useRef, useState } from 'react';
import { COLORS, type PsThemeEntry, THEMES } from '../lib/psConstants';
import { sanitizeCssImageUrl } from '../lib/securityHelpers';
import type { SettingsState, TileItem } from '../types/ps';

interface WaveCanvasProps {
  settings: SettingsState;
  photo: string;
  selectedItem: TileItem | undefined;
  paused?: boolean;
  themes?: readonly PsThemeEntry[];
}

export function getBgStyleForGame(item: TileItem): string {
  const safeBg = sanitizeCssImageUrl(item.bg);
  if (safeBg) {
    return `linear-gradient(90deg,rgba(0,0,0,.55),rgba(0,0,0,.05) 60%),url("${safeBg}") center/cover`;
  }
  const c1 = item.c1 || '#0f3f9a';
  const c2 = item.c2 || '#061a4d';
  return `radial-gradient(90% 80% at 75% 35%,${c1}dd,transparent 62%),radial-gradient(70% 60% at 20% 95%,${c2}bb,transparent 65%),linear-gradient(160deg,${c2},#05060f)`;
}

export const WaveCanvas: React.FC<WaveCanvasProps> = ({
  settings,
  photo,
  selectedItem,
  paused = false,
  themes = THEMES,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgModeRef = useRef(settings.bgMode);
  const themeRef = useRef(settings.theme);
  const themesRef = useRef(themes);
  const pausedRef = useRef(paused);

  bgModeRef.current = settings.bgMode;
  themeRef.current = settings.theme;
  themesRef.current = themes;
  pausedRef.current = paused;

  const [layerState, setLayerState] = useState<{
    active: 0 | 1;
    aOn: boolean;
    bOn: boolean;
    aStyle: string;
    bStyle: string;
    aLabel: string;
    bLabel: string;
  }>({
    active: 0,
    aOn: false,
    bOn: false,
    aStyle: '',
    bStyle: '',
    aLabel: '',
    bLabel: '',
  });

  const lastKeyRef = useRef('');

  useEffect(() => {
    const isGameBg = Boolean(selectedItem?.game && settings.gamebg);
    const key = isGameBg && selectedItem ? `${selectedItem.id}::${selectedItem.bg || ''}` : 'sys';
    if (key === lastKeyRef.current) return;
    lastKeyRef.current = key;

    if (isGameBg && selectedItem) {
      const style = getBgStyleForGame(selectedItem);
      const label = selectedItem.bg ? '' : selectedItem.name;
      setLayerState((prev) => {
        const nextActive: 0 | 1 = prev.active === 0 ? 1 : 0;
        if (nextActive === 0) {
          return { ...prev, active: 0, aOn: true, bOn: false, aStyle: style, aLabel: label };
        }
        return { ...prev, active: 1, aOn: false, bOn: true, bStyle: style, bLabel: label };
      });
    } else {
      setLayerState((prev) => ({ ...prev, aOn: false, bOn: false }));
    }
  }, [selectedItem, settings.gamebg]);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const cx = cv.getContext('2d');
    if (!cx) return;

    const resize = () => {
      cv.width = Math.ceil(window.innerWidth / 3);
      cv.height = Math.ceil(window.innerHeight / 3);
    };
    resize();
    window.addEventListener('resize', resize);

    if (settings.bgMode !== 0 || paused) {
      return () => {
        window.removeEventListener('resize', resize);
      };
    }

    let rafId = 0;
    let timerId: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const draw = (t: number) => {
      if (stopped) return;
      const list = themesRef.current;
      const T = list[themeRef.current] || list[0] || THEMES[0];
      const w = cv.width;
      const h = cv.height;
      const g = cx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, T.a);
      g.addColorStop(0.55, T.b);
      g.addColorStop(1, T.c);
      cx.fillStyle = g;
      cx.fillRect(0, 0, w, h);

      for (let k = 0; k < 4; k++) {
        cx.beginPath();
        cx.moveTo(0, h);
        for (let x = 0; x <= w; x += 6) {
          const y =
            h * (0.55 + k * 0.1) +
            Math.sin((x / w) * 3 + (t / 4200) * (1 + k * 0.3) + k * 1.7) * h * 0.09 +
            Math.sin((x / w) * 7 - t / 3100 + k) * h * 0.03;
          cx.lineTo(x, y);
        }
        cx.lineTo(w, h);
        cx.closePath();
        cx.fillStyle = `rgba(${T.r[0] + k * 10},${T.r[1] + k * 10},${T.r[2]},${0.07 + k * 0.02})`;
        cx.fill();
      }
      timerId = setTimeout(() => {
        if (!stopped) rafId = requestAnimationFrame(draw);
      }, 45);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      stopped = true;
      clearTimeout(timerId);
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [settings.bgMode, paused]);

  const C1 = COLORS[settings.c1] || COLORS[0];
  const C2 = COLORS[settings.c2] || COLORS[1];
  const T = themes[settings.theme] || themes[0] || THEMES[0];

  const cbgStyle: React.CSSProperties = {
    display: settings.bgMode === 0 ? 'none' : 'block',
    filter: 'none',
    transform: 'none',
  };

  if (settings.bgMode === 1) {
    cbgStyle.background = C1.c;
  } else if (settings.bgMode === 2) {
    cbgStyle.background = `linear-gradient(160deg,${C1.c},${C2.c})`;
  } else if (settings.bgMode === 3) {
    const safePhoto = sanitizeCssImageUrl(photo);
    if (safePhoto) {
      cbgStyle.background = `#000 url("${safePhoto}") center/cover no-repeat`;
      cbgStyle.filter = `blur(${settings.blur * 2}px)`;
      cbgStyle.transform = settings.blur ? 'scale(1.12)' : 'none';
    } else {
      cbgStyle.background = `linear-gradient(160deg,${T.b},${T.c})`;
    }
  }

  const showDim = settings.bgMode === 3 && Boolean(photo) && settings.dim > 0;

  return (
    <>
      <canvas
        id="waves"
        ref={canvasRef}
        style={{ display: settings.bgMode === 0 ? 'block' : 'none' }}
      />
      <div id="cbg" style={cbgStyle} />
      <div
        id="cdim"
        style={{
          display: showDim ? 'block' : 'none',
          background: `rgba(0,0,0,${settings.dim / 100})`,
        }}
      />
      <div
        className={`bg${layerState.aOn ? ' on' : ''}`}
        id="bgA"
        style={layerState.aStyle ? { background: layerState.aStyle } : undefined}
      >
        <b>{layerState.aLabel}</b>
      </div>
      <div
        className={`bg${layerState.bOn ? ' on' : ''}`}
        id="bgB"
        style={layerState.bStyle ? { background: layerState.bStyle } : undefined}
      >
        <b>{layerState.bLabel}</b>
      </div>
      <div id="shade" />
    </>
  );
};
