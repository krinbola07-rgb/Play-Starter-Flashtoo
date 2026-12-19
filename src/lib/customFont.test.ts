import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCustomFontFromFile,
  deriveFontNameFromFilename,
  loadCustomFont,
  MAX_CUSTOM_FONT_BYTES,
  parseFontUrlOrName,
  saveCustomFont,
} from './customFont';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

test('parseFontUrlOrName supports plain font names and Google Fonts HTTPS URLs', () => {
  const byName = parseFontUrlOrName('Orbitron');
  assert.equal(byName.ok, true);
  if (byName.ok) {
    assert.equal(byName.name, 'Orbitron');
    assert.match(byName.stylesheetUrl, /^https:\/\/fonts\.googleapis\.com\/css2\?family=Orbitron/);
  }

  const byUrl = parseFontUrlOrName(
    'https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap'
  );
  assert.equal(byUrl.ok, true);
  if (byUrl.ok) {
    assert.equal(byUrl.name, 'Press Start 2P');
  }
});

test('parseFontUrlOrName rejects invalid or unsafe URLs', () => {
  assert.equal(parseFontUrlOrName('').ok, false);
  assert.equal(parseFontUrlOrName('https://evil.example/font.css').ok, false);
  assert.equal(parseFontUrlOrName('http://fonts.googleapis.com/css2?family=Roboto').ok, false);
  assert.equal(parseFontUrlOrName('javascript:alert(1)').ok, false);
});

test('buildCustomFontFromFile validates extensions and file size limits', () => {
  assert.equal(deriveFontNameFromFilename('Cinzel_Regular-Bold.woff2'), 'Cinzel');

  const okRes = buildCustomFontFromFile(
    'Meu_Estilo.woff2',
    1024,
    'data:font/woff2;base64,AAAA',
    123
  );
  assert.equal(okRes.ok, true);
  if (okRes.ok) {
    assert.equal(okRes.record.name, 'Meu Estilo');
    assert.equal(okRes.record.source, 'file');
    assert.match(okRes.record.familyCss, /^"Meu Estilo"/);
  }

  assert.equal(
    buildCustomFontFromFile('virus.exe', 500, 'data:application/octet-stream;base64,AA').ok,
    false
  );
  assert.equal(
    buildCustomFontFromFile('huge.ttf', MAX_CUSTOM_FONT_BYTES + 1, 'data:font/ttf;base64,AA').ok,
    false
  );
});

test('saveCustomFont and loadCustomFont persist per account scope', () => {
  const storage = createMemoryStorage();
  const parsed = parseFontUrlOrName('Cinzel');
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const record = {
    name: parsed.name,
    source: 'url' as const,
    stylesheetUrl: parsed.stylesheetUrl,
    familyCss: '"Cinzel", sans-serif',
    updatedAt: 99,
  };

  assert.equal(saveCustomFont(storage, 'u_alice', record), true);
  assert.equal(loadCustomFont(storage, 'guest'), null);
  const loaded = loadCustomFont(storage, 'u_alice');
  assert.equal(loaded?.name, 'Cinzel');
  assert.equal(loaded?.stylesheetUrl, parsed.stylesheetUrl);

  saveCustomFont(storage, 'u_alice', null);
  assert.equal(loadCustomFont(storage, 'u_alice'), null);
});
