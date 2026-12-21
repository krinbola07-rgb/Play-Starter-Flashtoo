import type { SimpleStorageLike } from './securityHelpers';

export const SECRET_THEME_HYPERCAM_ID = 'hypercam-gold';
export const SECRET_THEMES_STORAGE_KEY = 'ps_secret_themes_v1';

export interface SecretThemeDef {
  id: string;
  n: string;
  a: string;
  b: string;
  c: string;
  r: [number, number, number];
}

export const SECRET_THEMES: readonly SecretThemeDef[] = [
  {
    id: SECRET_THEME_HYPERCAM_ID,
    n: 'HyperCam Dourado',
    a: '#8c5a08',
    b: '#5c3804',
    c: '#261400',
    r: [255, 204, 64],
  },
];

export const KONAMI_SEQUENCE = [
  'arrowup',
  'arrowup',
  'arrowdown',
  'arrowdown',
  'arrowleft',
  'arrowright',
  'arrowleft',
  'arrowright',
  'b',
  'a',
] as const;

export const SECRET_WORDS = ['hypercam', 'desbloqueia'] as const;

export function matchSecretKeyBuffer(
  buffer: string[],
  nextKey: string,
): { matched: boolean; nextBuffer: string[] } {
  const clean = (nextKey || '').trim().toLowerCase();
  if (!clean) return { matched: false, nextBuffer: buffer };

  const updated = [...buffer, clean].slice(-12);

  if (updated.length >= KONAMI_SEQUENCE.length) {
    const tail = updated.slice(-KONAMI_SEQUENCE.length);
    if (KONAMI_SEQUENCE.every((k, i) => tail[i] === k)) {
      return { matched: true, nextBuffer: [] };
    }
  }

  const typed = updated.filter((k) => k.length === 1).join('');
  if (SECRET_WORDS.some((w) => typed.endsWith(w))) {
    return { matched: true, nextBuffer: [] };
  }

  return { matched: false, nextBuffer: updated };
}

export function loadUnlockedSecretThemes(
  storage: Pick<SimpleStorageLike, 'getItem'> | null | undefined,
): string[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(SECRET_THEMES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const validIds = new Set(SECRET_THEMES.map((t) => t.id));
    return Array.from(
      new Set(parsed.filter((v): v is string => typeof v === 'string' && validIds.has(v))),
    );
  } catch {
    return [];
  }
}

export function unlockSecretTheme(
  storage: SimpleStorageLike | null | undefined,
  themeId: string,
): { unlocked: string[]; newlyUnlocked: boolean } {
  const validIds = new Set(SECRET_THEMES.map((t) => t.id));
  if (!validIds.has(themeId)) {
    return { unlocked: loadUnlockedSecretThemes(storage), newlyUnlocked: false };
  }
  const current = loadUnlockedSecretThemes(storage);
  const newlyUnlocked = !current.includes(themeId);
  const next = newlyUnlocked ? [...current, themeId] : current;
  if (storage && newlyUnlocked) {
    try {
      storage.setItem(SECRET_THEMES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
  return { unlocked: next, newlyUnlocked };
}

export const FAKE_TUTORIAL_STEPS = [
  {
    id: 'intro',
    notepadText:
      'fala galera blz?? hj vo ensina a liberar o TEMA SECRETO DOURADO do PS 100% atualizado 2012 sem virus (CONFIA)!!!\n\nnao esquece de aumenta a qualidade pra 240p e ignora o cachorro latindo no fundo',
    actionLabel: 'Passo 1: Dar Like e se inscrever 👍',
    helper: 'Tutorial verificado por xX_ShadowGamerBR2012_Xx',
  },
  {
    id: 'subscribe',
    notepadText:
      'blz mano ja deixou o like ne?? se n deixar o controle do ps4 vai desligar sozinho na partida\n\nagora clica no link da descriçao ali embaixo pra baixar o gerador_tema_gold_FINAL_v3.exe',
    actionLabel: 'Passo 2: Baixar gerador_tema_gold.exe (CONFIA)',
    helper: 'Servidor: MegaUpload / MediaFire 2012 (link direto)',
  },
  {
    id: 'download',
    notepadText:
      'calma q ta quase terminando de injetar o nitro na memoria RAM de graça...\n\nse aparecer a tela azul e pq ta funcionando blz kkkk',
    actionLabel: 'Passo 3: Esperar os 99%...',
    helper: 'Status: Desviando da polisia da internet...',
  },
  {
    id: 'done',
    notepadText:
      'AEWWWWWW FUNFOU MERMO!!1! liberaçao concluida com sucesso 🚀\n\ntema HYPERCAM DOURADO desbloqueado pra sempre no seu menu Personalizar -> Cor das ondas!',
    actionLabel: 'Aplicar Tema HyperCam Dourado agora',
    helper: 'Desbloqueado para sempre neste navegador',
  },
] as const;

export const FAKE_DOWNLOAD_LOGS = [
  'Baixando memoria_ram_16gb_gratis.dll...',
  'Procurando o Bigfoot no GTA San Andreas...',
  'Consultando o Orkut do desenvolvedor...',
  'Desativando o Baidu Antivírus...',
  'Concluído! Não era vírus (dessa vez) kkkk',
] as const;
