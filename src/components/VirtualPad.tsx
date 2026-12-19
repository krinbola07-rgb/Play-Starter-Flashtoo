import React, { useRef } from 'react';
import { unlockAudio } from '../lib/psAudio';
import type { ControllerAction } from '../types/ps';

interface VirtualPadProps {
  onAction: (action: ControllerAction) => void;
}

const FACE_SVGS: Record<'triangle' | 'circle' | 'cross' | 'square', React.ReactNode> = {
  cross: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.8" fill="none" strokeLinecap="round" />
    </svg>
  ),
  circle: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="6.5" stroke="currentColor" strokeWidth="2.8" fill="none" />
    </svg>
  ),
  square: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="5.5" y="5.5" width="13" height="13" rx="1" stroke="currentColor" strokeWidth="2.8" fill="none" />
    </svg>
  ),
  triangle: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 4.5L20 18.5H4z" stroke="currentColor" strokeWidth="2.6" fill="none" strokeLinejoin="round" />
    </svg>
  ),
};

export const VirtualPad: React.FC<VirtualPadProps> = ({ onAction }) => {
  const timersRef = useRef<{ t1?: ReturnType<typeof setTimeout>; t2?: ReturnType<typeof setInterval> }>({});

  const stopRepeat = (el: HTMLButtonElement) => {
    clearTimeout(timersRef.current.t1);
    clearInterval(timersRef.current.t2);
    el.classList.remove('dn');
  };

  const makeHandlers = (action: ControllerAction, repeat?: boolean) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      const el = e.currentTarget;
      el.classList.add('dn');
      unlockAudio();
      onAction(action);
      if (navigator.vibrate) navigator.vibrate(8);
      if (repeat) {
        timersRef.current.t1 = setTimeout(() => {
          timersRef.current.t2 = setInterval(() => onAction(action), 130);
        }, 380);
      }
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => stopRepeat(e.currentTarget),
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => stopRepeat(e.currentTarget),
    onPointerLeave: (e: React.PointerEvent<HTMLButtonElement>) => stopRepeat(e.currentTarget),
  });

  return (
    <div id="pad">
      <div id="dpad">
        <button type="button" className="u" aria-label="Cima" {...makeHandlers('up', true)}>
          ▲
        </button>
        <button type="button" className="l" aria-label="Esquerda" {...makeHandlers('left', true)}>
          ◀
        </button>
        <i />
        <button type="button" className="r" aria-label="Direita" {...makeHandlers('right', true)}>
          ▶
        </button>
        <button type="button" className="d" aria-label="Baixo" {...makeHandlers('down', true)}>
          ▼
        </button>
      </div>
      <button type="button" id="psbtn" aria-label="Botão PS" {...makeHandlers('ps')}>
        PS
      </button>
      <div id="face">
        <button type="button" className="t c-triangle" aria-label="Triângulo" {...makeHandlers('triangle')}>
          {FACE_SVGS.triangle}
        </button>
        <button type="button" className="c c-circle" aria-label="Círculo" {...makeHandlers('circle')}>
          {FACE_SVGS.circle}
        </button>
        <button type="button" className="x c-cross" aria-label="Cruz" {...makeHandlers('cross')}>
          {FACE_SVGS.cross}
        </button>
        <button type="button" className="s c-square" aria-label="Quadrado" {...makeHandlers('square')}>
          {FACE_SVGS.square}
        </button>
      </div>
    </div>
  );
};
