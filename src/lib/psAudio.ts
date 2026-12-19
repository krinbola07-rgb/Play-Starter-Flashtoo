type SoundKey =
  | 'move'
  | 'ok'
  | 'startGame'
  | 'back'
  | 'login'
  | 'menuOpen'
  | 'notify'
  | 'error'
  | 'exitGame'
  | 'tick';

const BASE_URL = (import.meta.env.BASE_URL || './').replace(/\/?$/, '/');

const SOUND_URLS: Record<SoundKey, string> = {
  move: `${BASE_URL}assets/aistudio/Hover_game_Play_Stat__2-1797635494991_cb935abe.mp3`,
  ok: `${BASE_URL}assets/aistudio/Sharp__short_click_s__4-1797635597254_180b34cc.mp3`,
  startGame: `${BASE_URL}assets/aistudio/Start_Game_Sound__Fa__4-1797635549039_5984f44c.mp3`,
  back: `${BASE_URL}assets/aistudio/soft_descending_Play__3-1797642192355_0c559a78.mp3`,
  login: `${BASE_URL}assets/aistudio/warm_futuristic_cons__3-1797642237285_8e19f0cd.mp3`,
  menuOpen: `${BASE_URL}assets/aistudio/soft_airy_UI_panel_o__3-1797642278940_2ce631cb.mp3`,
  notify: `${BASE_URL}assets/aistudio/clean_minimal_consol__1-1797642338732_6ce9d226.mp3`,
  error: `${BASE_URL}assets/aistudio/subtle_muted_low_dou__1-1797642378843_da4eaa3b.mp3`,
  exitGame: `${BASE_URL}assets/aistudio/soft_gentle_descendi__1-1797642419451_fada14d8.mp3`,
  tick: `${BASE_URL}assets/aistudio/tiny_crisp_minimal_U__1-1797642505360_101da732.mp3`,
};

const SOUND_GAINS: Record<SoundKey, number> = {
  move: 0.72,
  ok: 0.85,
  startGame: 0.95,
  back: 0.8,
  login: 0.9,
  menuOpen: 0.8,
  notify: 0.82,
  error: 0.82,
  exitGame: 0.85,
  tick: 0.68,
};

const SOUND_COOLDOWNS_MS: Partial<Record<SoundKey, number>> = {
  tick: 55,
  notify: 140,
  error: 140,
};

let audioCtx: AudioContext | null = null;
let soundEnabled = true;
let soundVolume = 70;
let preloadStarted = false;

const rawBuffers = new Map<SoundKey, ArrayBuffer>();
const decodedBuffers = new Map<SoundKey, AudioBuffer>();
const decodingKeys = new Set<SoundKey>();
const lastPlayedAt = new Map<SoundKey, number>();

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  return audioCtx;
}

function decodePendingBuffer(key: SoundKey): void {
  const ctx = getAudioContext();
  const raw = rawBuffers.get(key);
  if (!ctx || !raw || decodedBuffers.has(key) || decodingKeys.has(key)) return;
  decodingKeys.add(key);
  const copy = raw.slice(0);
  ctx
    .decodeAudioData(copy)
    .then((buf) => {
      decodedBuffers.set(key, buf);
    })
    .catch(() => {
      // ignore decode errors; fallback audio element can still play
    })
    .finally(() => {
      decodingKeys.delete(key);
    });
}

function preloadSounds(): void {
  if (preloadStarted || typeof window === 'undefined' || typeof fetch === 'undefined') return;
  preloadStarted = true;
  (Object.keys(SOUND_URLS) as SoundKey[]).forEach((key) => {
    void fetch(SOUND_URLS[key])
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((buf) => {
        if (!buf) return;
        rawBuffers.set(key, buf);
        decodePendingBuffer(key);
      })
      .catch(() => {
        // ignore fetch errors
      });
  });
}

if (typeof window !== 'undefined') {
  preloadSounds();
}

export function configureAudio(enabled: boolean, volume: number): void {
  soundEnabled = enabled;
  soundVolume = Math.max(0, Math.min(100, volume));
}

export function unlockAudio(): void {
  preloadSounds();
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  (Object.keys(SOUND_URLS) as SoundKey[]).forEach((key) => {
    decodePendingBuffer(key);
  });
}

function playSoundAsset(key: SoundKey, volumeOverride?: number): void {
  if (!soundEnabled || typeof window === 'undefined') return;
  const effectiveVol = volumeOverride !== undefined ? Math.max(0, Math.min(100, volumeOverride)) : soundVolume;
  if (effectiveVol <= 0) return;

  const cooldown = SOUND_COOLDOWNS_MS[key];
  if (cooldown) {
    const now = performance.now();
    const prev = lastPlayedAt.get(key) ?? 0;
    if (now - prev < cooldown) return;
    lastPlayedAt.set(key, now);
  }

  const vol = Math.max(0, Math.min(1, (effectiveVol / 100) * SOUND_GAINS[key]));
  if (vol <= 0) return;

  preloadSounds();
  const ctx = getAudioContext();
  const buffer = decodedBuffers.get(key);

  if (ctx && buffer) {
    try {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = buffer;
      gain.gain.value = vol;
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(0);
      return;
    } catch {
      // fall through to HTMLAudioElement
    }
  }

  if (ctx && rawBuffers.has(key)) {
    decodePendingBuffer(key);
  }

  try {
    const el = new Audio(SOUND_URLS[key]);
    el.volume = vol;
    void el.play().catch(() => {
      // ignore autoplay blocks prior to user gesture
    });
  } catch {
    // ignore audio playback errors
  }
}

export const playMoveSound = (): void => playSoundAsset('move');
export const playOkSound = (): void => playSoundAsset('ok');
export const playStartGameSound = (): void => playSoundAsset('startGame');
export const playBackSound = (): void => playSoundAsset('back');
export const playLoginSound = (): void => playSoundAsset('login');
export const playMenuOpenSound = (): void => playSoundAsset('menuOpen');
export const playNotifySound = (): void => playSoundAsset('notify');
export const playErrorSound = (): void => playSoundAsset('error');
export const playExitGameSound = (): void => playSoundAsset('exitGame');
export const playTickSound = (volumeOverride?: number): void => playSoundAsset('tick', volumeOverride);
