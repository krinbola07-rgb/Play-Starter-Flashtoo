import React from 'react';
import { AlertCircle, Bell, CheckCircle2, Gamepad2, LogOut } from 'lucide-react';
import { classifyToastKind, type PsToastKind } from '../lib/toastKind';

interface PsToastProps {
  message: string;
  visible: boolean;
}

function renderToastIcon(kind: PsToastKind) {
  switch (kind) {
    case 'logout':
      return <LogOut aria-hidden="true" />;
    case 'error':
      return <AlertCircle aria-hidden="true" />;
    case 'success':
      return <CheckCircle2 aria-hidden="true" />;
    case 'gamepad':
      return <Gamepad2 aria-hidden="true" />;
    default:
      return <Bell aria-hidden="true" />;
  }
}

export const PsToast: React.FC<PsToastProps> = ({ message, visible }) => {
  const kind = classifyToastKind(message);

  return (
    <div
      id="toast"
      className={`ps-toast k-${kind}${visible ? ' on' : ''}`}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <span className={`ps-toast-ico k-${kind}`}>{renderToastIcon(kind)}</span>
      <span className="ps-toast-text">{message}</span>
    </div>
  );
};
