export type Sm64Action =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'jump'
  | 'attack'
  | 'crouch'
  | 'start'
  | 'camUp'
  | 'camDown'
  | 'camLeft'
  | 'camRight';

export interface Sm64KeySpec {
  action: Sm64Action;
  key: string;
  code: string;
  keyCode: number;
  which: number;
  label: string;
}

/**
 * Exact keyboard bindings expected by the embedded Emscripten/SDL2 SM64 port
 * in public/assets/aistudio/sm-64_409eec6f.html:
 * - Arrow keys (37..40): Move Mario
 * - X (88): Jump / Confirm / Read dialogue
 * - C (67): Throw / Grab / Punch / Dive
 * - Spacebar (32): Crouch / Ground Pound (Z trigger)
 * - Enter (13): Start / Pause
 * - WASD (87, 83, 65, 68): Camera controls (C-buttons)
 */
export const SM64_KEY_BINDINGS: Record<Sm64Action, Sm64KeySpec> = {
  up: { action: 'up', key: 'ArrowUp', code: 'ArrowUp', keyCode: 38, which: 38, label: 'Mover cima' },
  down: { action: 'down', key: 'ArrowDown', code: 'ArrowDown', keyCode: 40, which: 40, label: 'Mover baixo' },
  left: { action: 'left', key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37, which: 37, label: 'Mover esquerda' },
  right: { action: 'right', key: 'ArrowRight', code: 'ArrowRight', keyCode: 39, which: 39, label: 'Mover direita' },
  jump: { action: 'jump', key: 'x', code: 'KeyX', keyCode: 88, which: 88, label: 'Pular (X / A)' },
  attack: { action: 'attack', key: 'c', code: 'KeyC', keyCode: 67, which: 67, label: 'Bater / Pegar (C / B)' },
  crouch: { action: 'crouch', key: ' ', code: 'Space', keyCode: 32, which: 32, label: 'Agachar (Espaço / Z)' },
  start: { action: 'start', key: 'Enter', code: 'Enter', keyCode: 13, which: 13, label: 'Start / Pausa' },
  camUp: { action: 'camUp', key: 'w', code: 'KeyW', keyCode: 87, which: 87, label: 'Câmera cima' },
  camDown: { action: 'camDown', key: 's', code: 'KeyS', keyCode: 83, which: 83, label: 'Câmera baixo' },
  camLeft: { action: 'camLeft', key: 'a', code: 'KeyA', keyCode: 65, which: 65, label: 'Câmera esquerda' },
  camRight: { action: 'camRight', key: 'd', code: 'KeyD', keyCode: 68, which: 68, label: 'Câmera direita' },
};

export function getSm64KeySpec(action: Sm64Action): Sm64KeySpec {
  return SM64_KEY_BINDINGS[action];
}

/**
 * Resolves active D-pad directions from a normalized stick vector (-1..1, -1..1).
 * Uses a small deadzone and allows 8-way diagonals cleanly.
 */
export function resolveStickDirections(nx: number, ny: number, deadzone = 0.24): Sm64Action[] {
  const mag = Math.hypot(nx, ny);
  if (mag < deadzone) return [];
  const dirs: Sm64Action[] = [];
  if (ny <= -deadzone) dirs.push('up');
  if (ny >= deadzone) dirs.push('down');
  if (nx <= -deadzone) dirs.push('left');
  if (nx >= deadzone) dirs.push('right');
  return dirs;
}

/**
 * Maps Amazon Fire TV Stick / Android TV remote D-pad and center/select keys
 * into SM64 actions:
 * - Directional pad (Arrow* / DPad* or Android DPAD 19..22) -> move Mario
 * - Center / Select / OK button (Enter, NumpadEnter, Select, Accept, Ok, DPadCenter, 13, 23) -> jump (X)
 * - Remote Play/Pause or Menu -> Start / Pause (Enter)
 * - Remote Rewind / FastForward -> Crouch / Attack
 */
export function resolveFireStickAction(
  key: string,
  keyCode: number,
  code = ''
): Sm64Action | null {
  if (
    key === 'ArrowUp' ||
    key === 'Up' ||
    key === 'DPadUp' ||
    code === 'ArrowUp' ||
    code === 'DPadUp' ||
    keyCode === 38 ||
    keyCode === 19
  ) {
    return 'up';
  }
  if (
    key === 'ArrowDown' ||
    key === 'Down' ||
    key === 'DPadDown' ||
    code === 'ArrowDown' ||
    code === 'DPadDown' ||
    keyCode === 40 ||
    keyCode === 20
  ) {
    return 'down';
  }
  if (
    key === 'ArrowLeft' ||
    key === 'Left' ||
    key === 'DPadLeft' ||
    code === 'ArrowLeft' ||
    code === 'DPadLeft' ||
    keyCode === 37 ||
    keyCode === 21
  ) {
    return 'left';
  }
  if (
    key === 'ArrowRight' ||
    key === 'Right' ||
    key === 'DPadRight' ||
    code === 'ArrowRight' ||
    code === 'DPadRight' ||
    keyCode === 39 ||
    keyCode === 22
  ) {
    return 'right';
  }
  if (
    key === 'Enter' ||
    key === 'NumpadEnter' ||
    key === 'Select' ||
    key === 'Accept' ||
    key === 'Ok' ||
    key === 'OK' ||
    key === 'DPadCenter' ||
    code === 'Enter' ||
    code === 'NumpadEnter' ||
    code === 'Select' ||
    code === 'DPadCenter' ||
    keyCode === 13 ||
    keyCode === 23 ||
    (keyCode === 66 && (key === 'Enter' || key === 'Unidentified' || !key))
  ) {
    return 'jump';
  }
  if (
    key === 'MediaPlayPause' ||
    key === 'MediaPlay' ||
    key === 'MediaPause' ||
    key === 'ContextMenu' ||
    keyCode === 179 ||
    (keyCode === 82 && (key === 'ContextMenu' || key === 'Unidentified' || !key))
  ) {
    return 'start';
  }
  if (key === 'MediaFastForward' || key === 'MediaTrackNext' || keyCode === 90 || keyCode === 228) {
    if (keyCode !== 90 || key !== 'z') return 'attack';
  }
  if (key === 'MediaRewind' || key === 'MediaTrackPrevious' || keyCode === 89 || keyCode === 227) {
    if (keyCode !== 89 || key !== 'y') return 'crouch';
  }
  return null;
}

export function isFireTvUserAgent(ua: string): boolean {
  return /\bAFT|FireTV|Silk|Android\s*TV|GoogleTV|BRAVIA|SmartTV|Tizen|Web0S\b/i.test(ua);
}
