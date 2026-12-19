# PS — Player Star ter

Launcher independente de jogos Flash (`.swf` via Ruffle) e jogos Web (`.html`), com carregamento automático a partir das 3 pastas do projeto:

- **`jogos/`** — Coloque aqui os seus jogos (`.swf`, `.html` ou uma subpasta com `index.html`).
- **`covers/`** — Coloque aqui a imagem da capa (`.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.svg`) com **o mesmo nome** do arquivo do jogo.
- **`backgrounds/`** — Coloque aqui a imagem de fundo (`.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.svg`) com **o mesmo nome** do arquivo do jogo.

## Exemplo

Se você colocar na pasta `jogos/`:
- `jogos/Super Mario 63.swf`

Então coloque nas outras duas pastas com o mesmo nome:
- `covers/Super Mario 63.png`
- `backgrounds/Super Mario 63.jpg`

O launcher detecta automaticamente os arquivos, associa a capa e o background pelo nome e já abre o jogo no emulador Ruffle (`.swf`) ou direto na tela (`.html`).

*(Opcional)* Você também pode editar `jogos/jogos.json` para definir descrições personalizadas para cada jogo.
