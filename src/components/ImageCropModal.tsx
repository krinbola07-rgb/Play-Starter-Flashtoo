import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  { title: string; subtitle: string; aspect: number; outW: number; outH: number; maxBytes: number }
> = {
  avatar: {
    title: 'Recortar foto de perfil',
    subtitle: 'Arraste a imagem e ajuste o zoom para escolher a parte exata.',
    aspect: 1,
    outW: 256,
    outH: 256,
    maxBytes: 180_000,
  },
  banner: {
    title: 'Recortar banner do perfil',
    subtitle: 'Arraste e dê zoom para enquadrar a faixa que vai aparecer no topo.',
    aspect: 16 / 5,
    outW: 1280,
    outH: 400,
    maxBytes: 420_000,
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

  useEffect(() => {
    if (!open) return;
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setImgSize({ w: 0, h: 0 });
    setError('');
    setApplying(false);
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

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onCancel]);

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

  const updateZoom = (nextRaw: number) => {
    const nextZoom = Math.max(1, Math.min(3, Number(nextRaw.toFixed(2))));
    setZoom(nextZoom);
    if (imgSize.w && imgSize.h) {
      const clamped = computeCropDrawRect({
        imgW: imgSize.w,
        imgH: imgSize.h,
        cropW: stageSize.w,
        cropH: stageSize.h,
        zoom: nextZoom,
        offsetX: offset.x,
        offsetY: offset.y,
      });
      setOffset({ x: clamped.clampedOffsetX, y: clamped.clampedOffsetY });
    }
  };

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
      if (out.length > cfg.maxBytes) {
        out = canvas.toDataURL('image/jpeg', 0.68);
      }
      if (out.length > cfg.maxBytes) {
        out = canvas.toDataURL('image/jpeg', 0.54);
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
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onWheel={(e) => {
              e.preventDefault();
              updateZoom(zoom + (e.deltaY < 0 ? 0.12 : -0.12));
            }}
          >
            <img
              ref={imgRef}
              src={src}
              alt=""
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
            <div className="ps-crop-border" aria-hidden="true" />
          </div>
          <span className="ps-crop-drag-hint">
            <Move aria-hidden="true" />
            <span>Arraste para posicionar</span>
          </span>
        </div>

        <div className="ps-crop-controls">
          <button
            type="button"
            className="ps-crop-zoom-btn"
            aria-label="Diminuir zoom"
            onClick={() => updateZoom(zoom - 0.15)}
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
            onChange={(e) => updateZoom(Number(e.target.value))}
          />
          <button
            type="button"
            className="ps-crop-zoom-btn"
            aria-label="Aumentar zoom"
            onClick={() => updateZoom(zoom + 0.15)}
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
