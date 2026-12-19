export interface GameEntry {
  id: string;
  name: string;
  baseName: string;
  kind: 'swf' | 'html' | 'rom' | 'folder';
  c1: string;
  c2: string;
  cover: string;
  bg: string;
  url: string;
  swf: string;
  rom?: string;
  core?: string;
  platformLabel?: string;
  desc: string;
  folderGames?: GameEntry[];
  isUserFolder?: boolean;
  isUgc?: boolean;
  sandboxed?: boolean;
  htmlContent?: string;
}

export interface TileItem {
  id: string;
  name: string;
  desc: string;
  game?: boolean;
  kind?: 'swf' | 'html' | 'rom' | 'folder';
  sys?: boolean;
  icon?: 'web' | 'per' | 'cfg' | 'prof' | 'news' | 'lib' | 'store';
  badge?: string;
  c1?: string;
  c2?: string;
  cover?: string;
  bg?: string;
  url?: string;
  swf?: string;
  rom?: string;
  core?: string;
  platformLabel?: string;
  emptySlot?: boolean;
  folderGames?: GameEntry[];
  isUserFolder?: boolean;
  isUgc?: boolean;
  sandboxed?: boolean;
  htmlContent?: string;
}

export interface SettingsState {
  sound: boolean;
  vol: number;
  music: boolean;
  musicVol: number;
  theme: number;
  anim: boolean;
  clock: boolean;
  name: string;
  bgMode: number;
  c1: number;
  c2: number;
  blur: number;
  dim: number;
  accent: number;
  tsize: number;
  font: number;
  gamebg: boolean;
}

export type AppMode =
  | 'off'
  | 'home'
  | 'menu'
  | 'app'
  | 'about'
  | 'profile'
  | 'news'
  | 'library'
  | 'folder'
  | 'store'
  | 'web'
  | 'launch'
  | 'play'
  | 'busy';

export type ControllerAction =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'cross'
  | 'circle'
  | 'square'
  | 'triangle'
  | 'ps';

export interface PanelItem {
  k: string;
  label: string;
  desc: string;
  type: 'bool' | 'range' | 'choice' | 'text' | 'url' | 'action';
  variant?: 'danger';
  icon?: 'door-open';
  min?: number;
  max?: number;
  step?: number;
  fmt?: (v: number) => string;
  opts?: string[];
  val?: () => string;
  boolVal?: () => boolean;
  readOnly?: boolean;
  run?: () => void;
}

export interface MenuOption {
  label: string;
  sub?: string;
  on?: boolean;
  iconName?: string;
  run: (item: MenuOption) => void;
}

export interface RectBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
