export interface ModerationResult {
  allowed: boolean;
  sanitized: string;
  reason?: string;
}

const MAX_BIO_LENGTH = 180;

const BLOCKED_TERMS: string[] = [
  'caralho',
  'porra',
  'puta',
  'putaria',
  'piranha',
  'vagabunda',
  'vagabundo',
  'arrombado',
  'arrombada',
  'desgraca',
  'desgracado',
  'desgracada',
  'fdp',
  'filhodaputa',
  'filhadaputa',
  'cuzao',
  'cuzona',
  'merda',
  'bosta',
  'cacete',
  'buceta',
  'xoxota',
  'rola',
  'pau no cu',
  'vai tomar no cu',
  'vtnc',
  'pnc',
  'vsf',
  'tnc',
  'viado',
  'bicha',
  'boiola',
  'sapatao',
  'retardado',
  'retardada',
  'mongoloide',
  'macaco',
  'crioulo',
  'nazista',
  'nazi',
  'hitler',
  'estupro',
  'estuprar',
  'pedofilo',
  'pedofilia',
  'se mata',
  'se matar',
  'suicidio',
  'corno',
  'otario',
  'otaria',
  'idiota',
  'imbecil',
  'babaca',
  'escroto',
  'escrota',
  'foda se',
  'fodase',
  'foder',
  'fuder',
  'fudido',
  'punheta',
  'siririca',
  'fuck',
  'fucking',
  'motherfucker',
  'shit',
  'bitch',
  'asshole',
  'bastard',
  'dick',
  'pussy',
  'whore',
  'slut',
  'faggot',
  'nigger',
  'nigga',
  'retard',
  'kys',
  'kill yourself',
  'porn',
  'hentai',
  'xxx',
];

function stripAccents(input: string): string {
  return input.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function normalizeForScan(input: string): string {
  const leetMap: Record<string, string> = {
    '0': 'o',
    '1': 'i',
    '3': 'e',
    '4': 'a',
    '5': 's',
    '7': 't',
    '@': 'a',
    $: 's',
  };
  const noAccents = stripAccents(input.toLowerCase());
  const replaced = noAccents.replace(/[013457@$]/g, (ch) => leetMap[ch] || ch);
  return replaced.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function compactAlnum(input: string): string {
  return normalizeForScan(input).replace(/\s+/g, '');
}

export function moderateBio(rawBio: string): ModerationResult {
  const sanitized = rawBio.replace(/\s+/g, ' ').trim();
  if (!sanitized) {
    return { allowed: true, sanitized: '' };
  }

  if (sanitized.length > MAX_BIO_LENGTH) {
    return {
      allowed: false,
      sanitized: sanitized.slice(0, MAX_BIO_LENGTH),
      reason: `A biografia pode ter no máximo ${MAX_BIO_LENGTH} caracteres.`,
    };
  }

  if (/(https?:\/\/|www\.|discord\.gg|t\.me\/|[a-z0-9-]+\.(com|net|org|br|gg|xyz)\b)/i.test(sanitized)) {
    return {
      allowed: false,
      sanitized,
      reason: 'Links externos e convites não são permitidos na biografia.',
    };
  }

  if (/(\+?\d[\d\s().-]{7,}\d)/.test(sanitized)) {
    return {
      allowed: false,
      sanitized,
      reason: 'Números de telefone não são permitidos na biografia.',
    };
  }

  const normalized = normalizeForScan(sanitized);
  const words = normalized.split(' ');
  const compacted = compactAlnum(sanitized);
  const wildcardSource = stripAccents(sanitized.toLowerCase())
    .replace(/[013457@$]/g, (ch) =>
      ({ '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's' }[ch] || ch)
    )
    .replace(/[\s_.-]+/g, '');

  for (const term of BLOCKED_TERMS) {
    const compactTerm = term.replace(/\s+/g, '');
    if (term.includes(' ')) {
      if (normalized.includes(term) || compacted.includes(compactTerm)) {
        return {
          allowed: false,
          sanitized,
          reason: 'Sua biografia contém termos ofensivos ou proibidos pela moderação.',
        };
      }
    } else if (words.includes(term) || (compactTerm.length >= 4 && compacted.includes(compactTerm))) {
      return {
        allowed: false,
        sanitized,
        reason: 'Sua biografia contém termos ofensivos ou proibidos pela moderação.',
      };
    }

    if (compactTerm.length >= 4 && /[*#]/.test(wildcardSource)) {
      const pattern = compactTerm
        .split('')
        .map((ch) => `[${ch}*#]`)
        .join('');
      if (new RegExp(pattern).test(wildcardSource)) {
        return {
          allowed: false,
          sanitized,
          reason: 'Sua biografia contém termos ofensivos ou proibidos pela moderação.',
        };
      }
    }
  }

  return { allowed: true, sanitized };
}

export { MAX_BIO_LENGTH };
