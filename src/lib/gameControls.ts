export type GameControlMode = 'virtual' | 'native-touch' | 'gamepad-keyboard';

export interface GameControlBinding {
  input: string;
  action: string;
}

export interface GameControlProfile {
  key: string;
  mode: GameControlMode;
  modeLabel: string;
  summary: string;
  tip: string;
  bindings: GameControlBinding[];
}

const DEFAULT_PROFILE: GameControlProfile = {
  key: 'default',
  mode: 'gamepad-keyboard',
  modeLabel: 'Gamepad / Teclado',
  summary: 'Use toque direto no jogo, controle Bluetooth (PS4/Xbox) ou teclado.',
  tip: 'Conecte um controle Bluetooth antes de iniciar para melhor resposta em jogos 3D.',
  bindings: [
    { input: 'Analógico / Setas', action: 'Movimentar' },
    { input: 'Botão principal / Espaço', action: 'Confirmar ou pular' },
    { input: 'ESC / Start', action: 'Menu e pausa' },
  ],
};

const CONTROL_PROFILES: GameControlProfile[] = [
  {
    key: 'sm-64',
    mode: 'virtual',
    modeLabel: 'Controle virtual embutido',
    summary: 'Gamepad completo na tela com D-pad multi-toque, câmera C e suporte ao Fire Stick.',
    tip: 'Use "Controle: Visível" no canto direito para mostrar ou ocultar os botões virtuais.',
    bindings: [
      { input: 'D-pad / Setas', action: 'Mover o Mario' },
      { input: 'A · X (ou botão central)', action: 'Pular / confirmar' },
      { input: 'B · C', action: 'Socar / pegar' },
      { input: 'Z · Espaço', action: 'Agachar / Ground Pound' },
      { input: 'W A S D', action: 'Girar câmera' },
      { input: 'START · Enter', action: 'Iniciar / pausar' },
    ],
  },
  {
    key: 'gta san andreas',
    mode: 'native-touch',
    modeLabel: 'Touch nativo + Gamepad',
    summary: 'Campanha 3D (webandreas) e modo online (SA-MP) rodando direto dentro do site com seletor no topo direito.',
    tip: 'Na campanha, mantenha ASSETS: STREAM e toque em PLAY. Use o seletor Campanha / SA-MP Online no canto direito para alternar.',
    bindings: [
      { input: 'Analógico / W A S D', action: 'Andar ou dirigir' },
      { input: 'JUMP · Espaço / Shift', action: 'Pular / freio de mão' },
      { input: 'ACTION · F / Enter', action: 'Entrar ou sair do carro' },
      { input: 'SPRINT · FIRE', action: 'Correr e atirar' },
      { input: 'Toque / Mouse', action: 'Girar câmera e mirar' },
      { input: 'ESC / Start', action: 'Pausar e menu' },
    ],
  },
  {
    key: 'gta vice city',
    mode: 'native-touch',
    modeLabel: 'Touch nativo no jogo',
    summary: 'Controles virtuais completos de toque ativados automaticamente no celular.',
    tip: 'Toque em JOGAR e aguarde o carregamento; se usar controle Bluetooth, ele é reconhecido direto.',
    bindings: [
      { input: 'Analógico esquerdo', action: 'Andar / dirigir' },
      { input: 'Toque na direita', action: 'Câmera / mirar' },
      { input: 'Ícone carro', action: 'Entrar ou sair do veículo' },
      { input: 'Correr / Pular / Atirar', action: 'Botões na lateral direita' },
      { input: 'Pausa / Rádio', action: 'Ícones no topo da tela' },
    ],
  },
  {
    key: 'zelda ocarina of time',
    mode: 'native-touch',
    modeLabel: 'Touch nativo no jogo',
    summary: 'Analógico virtual e botões de N64 (A, B, Z, L, R, C) embutidos na tela.',
    tip: 'O botão SAIR fica deslocado à esquerda para deixar o START do jogo sempre livre.',
    bindings: [
      { input: 'Analógico / W A S D', action: 'Mover Link' },
      { input: 'A · X', action: 'Ação / rolar / falar' },
      { input: 'B · C', action: 'Espada' },
      { input: 'Z · Z', action: 'Travar mira (Z-Target)' },
      { input: 'C ▲ ▼ ◀ ▶ / Setas', action: 'Itens e câmera' },
      { input: 'START · Espaço', action: 'Inventário / menu' },
    ],
  },
  {
    key: 'the simpsons hit and run',
    mode: 'native-touch',
    modeLabel: 'Touch nativo + Bluetooth',
    summary: 'Botões de direção, aceleração, freio e ação aparecem no modo toque durante a corrida.',
    tip: 'Em telas menores, virar o celular na horizontal deixa todos os botões confortáveis.',
    bindings: [
      { input: '◀ ▶ / A D', action: 'Virar / mover' },
      { input: 'Acelerar / W', action: 'Acelerar carro' },
      { input: 'Freio / S', action: 'Frear ou dar ré' },
      { input: 'Espaço', action: 'Freio de mão / pular' },
      { input: 'E', action: 'Entrar ou sair do carro' },
      { input: 'START', action: 'Pausar jogo' },
    ],
  },
  {
    key: 'minecraft pe',
    mode: 'native-touch',
    modeLabel: 'Touch nativo no jogo',
    summary: 'D-pad clássico e controles de toque do Minecraft PE aparecem assim que você entra no mundo.',
    tip: 'Toque em "Start Game" → "Create new" para criar seu mundo e liberar o direcional.',
    bindings: [
      { input: 'D-pad esquerdo', action: 'Andar' },
      { input: 'Centro do D-pad', action: 'Pular' },
      { input: 'Arrastar na tela', action: 'Olhar ao redor' },
      { input: 'Segurar bloco', action: 'Quebrar / minerar' },
      { input: 'Toque rápido', action: 'Colocar bloco' },
    ],
  },
  {
    key: 'silent hill origins',
    mode: 'native-touch',
    modeLabel: 'Touch PS2/PSP nativo',
    summary: 'Dois analógicos virtuais e botões PlayStation (△ ○ □ ✕, START, SEL) direto na tela.',
    tip: 'Toque no botão "?" dentro do jogo para alternar o guia interno ou em "16:9" para ajustar a tela.',
    bindings: [
      { input: 'Analógico esq. / W A S D', action: 'Mover personagem' },
      { input: 'Analógico dir. / I J K L', action: 'Câmera / esquiva' },
      { input: '✕ · Espaço', action: 'Confirmar / ação' },
      { input: '□ · U', action: 'Ataque leve' },
      { input: '△ · O', action: 'Ataque forte / lanterna' },
      { input: '○ · P', action: 'Correr / voltar' },
      { input: 'L1 / R1 · Q / E', action: 'Mirar / bloquear' },
    ],
  },
  {
    key: 'gta chinatown wars',
    mode: 'native-touch',
    modeLabel: 'Touch PSP nativo',
    summary: 'Emulação PSP com direcional, analógico e botões de ação completos na tela.',
    tip: 'No primeiro carregamento, o jogo baixa os dados automaticamente e já inicia no controle touch.',
    bindings: [
      { input: 'Analógico / D-pad', action: 'Andar ou dirigir' },
      { input: '✕', action: 'Acelerar / confirmar' },
      { input: '□', action: 'Frear / ré / atirar' },
      { input: '△', action: 'Entrar ou sair do carro' },
      { input: '○', action: 'Ação / arma' },
      { input: 'START / SELECT', action: 'Mapa e menu' },
    ],
  },
  {
    key: 'gta 2',
    mode: 'native-touch',
    modeLabel: 'Touch + Gamepad Bluetooth',
    summary: 'Suporte embutido para teclado e controle (botão Controller no próprio jogo).',
    tip: 'Toque em "PLAY NOW" para baixar automaticamente e escolha "Controller" se usar Bluetooth.',
    bindings: [
      { input: 'Setas / W A S D', action: 'Dirigir / andar' },
      { input: 'Ctrl / Espaço', action: 'Atirar / freio de mão' },
      { input: 'Enter / F', action: 'Entrar ou sair do carro' },
      { input: 'Z / X', action: 'Trocar arma' },
      { input: 'Tab', action: 'Buzina / sirene' },
    ],
  },
  {
    key: 'cave story',
    mode: 'native-touch',
    modeLabel: 'Touch nativo no jogo',
    summary: 'Analógico virtual responsivo e botões JUMP, FIRE, ITEM, MAP e ESC integrados.',
    tip: 'Perfeito para celular em modo horizontal — basta tocar nos botões e jogar na hora.',
    bindings: [
      { input: 'Analógico esquerdo', action: 'Mover e mirar (cima/baixo)' },
      { input: 'JUMP', action: 'Pular' },
      { input: 'FIRE', action: 'Atirar' },
      { input: 'ITEM', action: 'Abrir inventário' },
      { input: 'MAP', action: 'Ver mapa' },
      { input: 'ESC', action: 'Menu / pausa' },
    ],
  },
  {
    key: 'need for speed most wanted',
    mode: 'gamepad-keyboard',
    modeLabel: 'Gamepad Bluetooth / Teclado',
    summary: 'Port WebGL 3D em alta velocidade. Melhor experiência com controle Bluetooth ou teclado.',
    tip: 'Conecte um controle PS4/Xbox via Bluetooth antes de jogar ou use as setas no teclado.',
    bindings: [
      { input: 'Setas / W A S D', action: 'Acelerar, frear e virar' },
      { input: 'Espaço', action: 'Freio de mão' },
      { input: 'Alt / N', action: 'Nitro' },
      { input: 'C', action: 'Trocar câmera' },
      { input: 'ESC / Start', action: 'Pausar' },
    ],
  },
];

function normalizeKey(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function getGameControlProfile(baseName?: string, name?: string): GameControlProfile {
  const candidates = [baseName || '', name || ''].map(normalizeKey).filter(Boolean);
  for (const candidate of candidates) {
    const exact = CONTROL_PROFILES.find((p) => normalizeKey(p.key) === candidate);
    if (exact) return exact;
  }
  for (const candidate of candidates) {
    const partial = CONTROL_PROFILES.find((p) => {
      const pk = normalizeKey(p.key);
      return candidate.includes(pk) || pk.includes(candidate);
    });
    if (partial) return partial;
  }
  return DEFAULT_PROFILE;
}
