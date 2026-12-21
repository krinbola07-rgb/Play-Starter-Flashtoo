import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Move, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { computeCropDrawRect } from '../lib/playerData';

export type CropTargetKind = 'avatar' | 'banner';

interface ImageCropModalProps {
  open: boolean;
  kind: CropTargetKind;
  src: string;
  onCancel: () => void;
  onApply: (dataUrl: string) => void;
}

const CROP_CONFIG: Record<
  CropTargetKind,
  {
    title: string;
    subtitle: string;
    sizeLabel: string;
    aspect: number;
    outW: number;
    outH: number;
    maxBytes: number;
  }
> = {
  avatar: {
    title: 'Recortar foto de perfil',
    subtitle: 'Arraste a imagem, use o zoom ou as setas do teclado para enquadrar.',
    sizeLabel: '224 × 224 px',
    aspect: 1,
    outW: 224,
    outH: 224,
    maxBytes: 56_000,
  },
  banner: {
    title: 'Recortar banner do perfil',
    subtitle: 'Arraste e ajuste o zoom para escolher a faixa exibida no topo.',
    sizeLabel: '768 × 240 px',
    aspect: 16 / 5,
    outW: 768,
    outH: 240,
    maxBytes: 108_000,
  },
};

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  open,
  kind,
  src,
  onCancel,
  onApply,
}) => {
  const cfg = CROP_CONFIG[kind];
  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, pointerId: -1, startX: 0, startY: 0, origX: 0, origY: 0 });

  const [imgSize, setImgSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({
    w: kind === 'banner' ? 560 : 280,
    h: kind === 'banner' ? 175 : 280,
  });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [error, setError] = useState('');
  const [applying, setApplying] = useState(false);

  const latestRef = useRef({ zoom, offset, imgSize, stageSize });
  latestRef.current = { zoom, offset, imgSize, stageSize };

  useEffect(() => {
    if (!open) return;
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setError('');
    setApplying(false);
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0 && el.naturalHeight > 0) {
      setImgSize({ w: el.naturalWidth, h: el.naturalHeight });
    } else {
      setImgSize({ w: 0, h: 0 });
    }
  }, [open, src, kind]);

  useEffect(() => {
    if (!open) return;
    const measure = () => {
      const el = stageRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setStageSize({ w: r.width, h: r.height });
      }
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro && stageRef.current) ro.observe(stageRef.current);
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [open, kind]);

  const applyZoom = useCallback((nextRaw: number) => {
    const { imgSize: curImg, stageSize: curStage, offset: curOff } = latestRef.current;
    const nextZoom = Math.max(1, Math.min(3, Number(nextRaw.toFixed(2))));
    setZoom(nextZoom);
    if (curImg.w && curImg.h) {
      const clamped = computeCropDrawRect({
        imgW: curImg.w,
        imgH: curImg.h,
        cropW: curStage.w,
        cropH: curStage.h,
        zoom: nextZoom,
        offsetX: curOff.x,
        offsetY: curOff.y,
      });
      setOffset({ x: clamped.clampedOffsetX, y: clamped.clampedOffsetY });
    }
  }, []);

  const nudgeOffset = useCallback((dx: number, dy: number) => {
    const { imgSize: curImg, stageSize: curStage, offset: curOff, zoom: curZoom } = latestRef.current;
    if (!curImg.w || !curImg.h) return;
    const clamped = computeCropDrawRect({
      imgW: curImg.w,
      imgH: curImg.h,
      cropW: curStage.w,
      cropH: curStage.h,
      zoom: curZoom,
      offsetX: curOff.x + dx,
      offsetY: curOff.y + dy,
    });
    setOffset({ x: clamped.clampedOffsetX, y: clamped.clampedOffsetY });
  }, []);

  // Non-passive wheel zoom listener (avoids Chromium passive listener console warning)
  useEffect(() => {
    if (!open) return;
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const curZoom = latestRef.current.zoom;
      applyZoom(curZoom + (e.deltaY < 0 ? 0.12 : -0.12));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
    };
  }, [open, applyZoom]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
        return;
      }
      const step = e.shiftKey ? 24 : 8;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        nudgeOffset(step, 0);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        nudgeOffset(-step, 0);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        nudgeOffset(0, step);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        nudgeOffset(0, -step);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onCancel, nudgeOffset]);

  const cropGeom = useMemo(() => {
    if (!imgSize.w || !imgSize.h || !stageSize.w || !stageSize.h) return null;
    return computeCropDrawRect({
      imgW: imgSize.w,
      imgH: imgSize.h,
      cropW: stageSize.w,
      cropH: stageSize.h,
      zoom,
      offsetX: offset.x,
      offsetY: offset.y,
    });
  }, [imgSize.h, imgSize.w, offset.x, offset.y, stageSize.h, stageSize.w, zoom]);

  if (!open || !src) return null;

  const baseScale =
    imgSize.w && imgSize.h ? Math.max(stageSize.w / imgSize.w, stageSize.h / imgSize.h) : 1;
  const renderedW = imgSize.w * baseScale * zoom;
  const renderedH = imgSize.h * baseScale * zoom;
  const dispX = cropGeom ? cropGeom.clampedOffsetX : 0;
  const dispY = cropGeom ? cropGeom.clampedOffsetY : 0;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!imgSize.w || !imgSize.h) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: dispX,
      origY: dispY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (!st.active || st.pointerId !== e.pointerId || !imgSize.w || !imgSize.h) return;
    const rawX = st.origX + (e.clientX - st.startX);
    const rawY = st.origY + (e.clientY - st.startY);
    const clamped = computeCropDrawRect({
      imgW: imgSize.w,
      imgH: imgSize.h,
      cropW: stageSize.w,
      cropH: stageSize.h,
      zoom,
      offsetX: rawX,
      offsetY: rawY,
    });
    setOffset({ x: clamped.clampedOffsetX, y: clamped.clampedOffsetY });
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current.pointerId === e.pointerId) {
      dragRef.current.active = false;
      dragRef.current.pointerId = -1;
    }
  };

  const handleApply = () => {
    const img = imgRef.current;
    if (!img || !cropGeom) {
      setError('Aguarde a imagem carregar.');
      return;
    }
    setApplying(true);
    setError('');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = cfg.outW;
      canvas.height = cfg.outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.fillStyle = '#071a42';
      ctx.fillRect(0, 0, cfg.outW, cfg.outH);
      ctx.drawImage(
        img,
        cropGeom.sx,
        cropGeom.sy,
        cropGeom.sw,
        cropGeom.sh,
        0,
        0,
        cfg.outW,
        cfg.outH
      );

      let out = canvas.toDataURL('image/jpeg', 0.84);
      for (const quality of [0.74, 0.62, 0.5, 0.42]) {
        if (out.length <= cfg.maxBytes) break;
        out = canvas.toDataURL('image/jpeg', quality);
      }
      if (out.length > cfg.maxBytes) {
        const smallCanvas = document.createElement('canvas');
        smallCanvas.width = Math.max(96, Math.round(cfg.outW * 0.72));
        smallCanvas.height = Math.max(96, Math.round(cfg.outH * 0.72));
        const sctx = smallCanvas.getContext('2d');
        if (sctx) {
          sctx.fillStyle = '#071a42';
          sctx.fillRect(0, 0, smallCanvas.width, smallCanvas.height);
          sctx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
          out = smallCanvas.toDataURL('image/jpeg', 0.72);
        }
      }
      onApply(out);
    } catch {
      setError('Não foi possível recortar esta imagem. Tente outro arquivo.');
      setApplying(false);
    }
  };

  return (
    <div
      className="ps-crop-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={cfg.title}
    >
      <div className={`ps-crop-panel ${kind}`}>
        <header className="ps-crop-head">
          <div>
            <h2>{cfg.title}</h2>
            <p>{cfg.subtitle}</p>
          </div>
          <button
            type="button"
            className="ps-crop-close"
            onClick={onCancel}
            aria-label="Fechar recorte"
          >
            <X aria-hidden="true" />
          </button>
        </header>

        <div className="ps-crop-stage-wrap">
          <div
            ref={stageRef}
            className={`ps-crop-stage ${kind}`}
            style={{ aspectRatio: String(cfg.aspect) }}
            tabIndex={0}
            aria-label="Área de ajuste do recorte"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
          >
            <img
              ref={imgRef}
              src={src}
              alt="Pré-visualização do recorte"
              referrerPolicy="no-referrer"
              draggable={false}
              className="ps-crop-img"
              style={
                imgSize.w
                  ? {
                      width: `${renderedW}px`,
                      height: `${renderedH}px`,
                      transform: `translate(calc(-50% + ${dispX}px), calc(-50% + ${dispY}px))`,
                    }
                  : { opacity: 0 }
              }
              onLoad={(e) => {
                const el = e.currentTarget;
                if (el.naturalWidth && el.naturalHeight) {
                  setImgSize({ w: el.naturalWidth, h: el.naturalHeight });
                  setOffset({ x: 0, y: 0 });
                }
              }}
              onError={() => {
                setError('Não foi possível abrir esta imagem.');
              }}
            />
            <div className="ps-crop-grid" aria-hidden="true" />
            {kind === 'avatar' && <div className="ps-crop-circle-guide" aria-hidden="true" />}
            <div className="ps-crop-border" aria-hidden="true" />
          </div>
          <div className="ps-crop-meta">
            <span className="ps-crop-drag-hint">
              <Move aria-hidden="true" />
              <span>Arraste para posicionar</span>
            </span>
            <span className="ps-crop-dim">{cfg.sizeLabel}</span>
          </div>
        </div>

        <div className="ps-crop-controls">
          <button
            type="button"
            className="ps-crop-zoom-btn"
            aria-label="Diminuir zoom"
            onClick={() => applyZoom(zoom - 0.15)}
            disabled={zoom <= 1}
          >
            <ZoomOut aria-hidden="true" />
          </button>
          <input
            type="range"
            className="ps-crop-slider"
            min={1}
            max={3}
            step={0.02}
            value={zoom}
            aria-label="Zoom da imagem"
            onChange={(e) => applyZoom(Number(e.target.value))}
          />
          <button
            type="button"
            className="ps-crop-zoom-btn"
            aria-label="Aumentar zoom"
            onClick={() => applyZoom(zoom + 0.15)}
            disabled={zoom >= 3}
          >
            <ZoomIn aria-hidden="true" />
          </button>
          <span className="ps-crop-zoom-val">{zoom.toFixed(1)}×</span>
          <button
            type="button"
            className="ps-crop-reset"
            onClick={() => {
              setZoom(1);
              setOffset({ x: 0, y: 0 });
            }}
          >
            <RotateCcw aria-hidden="true" />
            <span>Centralizar</span>
          </button>
        </div>

        {error && <p className="ps-crop-err">{error}</p>}

        <footer className="ps-crop-foot">
          <button type="button" className="ps4p-btn ghost" onClick={onCancel} disabled={applying}>
            Cancelar
          </button>
          <button
            type="button"
            className="ps4p-btn primary"
            onClick={handleApply}
            disabled={applying || !cropGeom}
          >
            <Check className="ps4p-ico-btn" aria-hidden="true" />
            <span>{applying ? 'Aplicando...' : 'Aplicar recorte'}</span>
          </button>
        </footer>
      </div>
    </div>
  );
};
