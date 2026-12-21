import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProfileGalleryItems,
  filterPresetsBySource,
  isPresetSelected,
  presetIdFromRef,
  type ProfilePresetItem,
  resolveProfileMediaUrl,
  SAGA_AVATAR_META,
  SAGA_BANNER_META,
  toCloudStorableMedia,
  toPresetRef,
} from './profileGallery';

const SAMPLE_SAGAS: ProfilePresetItem[] = [
  {
    id: 'saga-cobalt-knight',
    label: 'Cavaleiro Cobalto',
    saga: 'Guardião PS',
    kind: 'avatar',
    source: 'saga',
    url: './assets/avatar_cobalt_knight.jpg',
  },
  {
    id: 'saga-cobalt-cosmos',
    label: 'Cosmos Cobalto',
    saga: 'Guardião PS',
    kind: 'banner',
    source: 'saga',
    url: './assets/banner_cobalt_cosmos.jpg',
  },
];

const SAMPLE_GAMES = [
  {
    id: 'gtavc',
    name: 'GTA: Vice City',
    kind: 'html',
    cover: './covers/GTA Vice City.png',
    bg: './backgrounds/GTA Vice City.jpg',
  },
  { id: 'sm64', name: 'Super Mario 64', kind: 'html', cover: './covers/sm-64.jpg' },
];

test('saga avatar and banner metadata contain unique IDs and Portuguese labels', () => {
  const avatarIds = new Set(SAGA_AVATAR_META.map((m) => m.id));
  const bannerIds = new Set(SAGA_BANNER_META.map((m) => m.id));
  assert.equal(avatarIds.size, SAGA_AVATAR_META.length);
  assert.equal(bannerIds.size, SAGA_BANNER_META.length);
  assert.ok(SAGA_AVATAR_META.length >= 3);
  assert.ok(SAGA_BANNER_META.length >= 3);
});

test('buildProfileGalleryItems combines safe saga and game covers while skipping folders and unsafe URLs', () => {
  const items = buildProfileGalleryItems('avatar', SAMPLE_SAGAS, [
    { id: 'sm64', name: 'Super Mario 64', kind: 'html', cover: './covers/sm-64.jpg' },
    { id: 'mc', name: 'Minecraft PE', kind: 'html', cover: './covers/Minecraft PE.svg' },
    { id: 'folder', name: 'Pasta', kind: 'folder', cover: './covers/folder.jpg' },
    { id: 'xss', name: 'Bad', kind: 'html', cover: 'javascript:alert(1)' },
    { id: 'dup', name: 'Dup', kind: 'html', cover: './covers/sm-64.jpg' },
  ]);

  assert.equal(items.length, 2);
  assert.equal(items[0].source, 'saga');
  assert.equal(items[1].label, 'Super Mario 64');
  assert.equal(items[1].source, 'game');
});

test('buildProfileGalleryItems prefers background image for banners', () => {
  const items = buildProfileGalleryItems('banner', SAMPLE_SAGAS, SAMPLE_GAMES);
  assert.equal(items.length, 3);
  assert.equal(items[1].url, './backgrounds/GTA Vice City.jpg');
});

test('preset ref helpers round-trip saga and game covers for cloud sharing', () => {
  assert.equal(toPresetRef('saga-cobalt-knight'), 'preset:saga-cobalt-knight');
  assert.equal(presetIdFromRef('preset:saga-cobalt-knight'), 'saga-cobalt-knight');
  assert.equal(presetIdFromRef('https://example.com/a.jpg'), '');

  assert.equal(
    toCloudStorableMedia('./assets/avatar_cobalt_knight.jpg', 'avatar', SAMPLE_SAGAS, SAMPLE_GAMES),
    'preset:saga-cobalt-knight',
  );
  assert.equal(
    toCloudStorableMedia('./backgrounds/GTA Vice City.jpg', 'banner', SAMPLE_SAGAS, SAMPLE_GAMES),
    'preset:game-banner-gtavc',
  );

  assert.equal(
    resolveProfileMediaUrl('preset:saga-cobalt-knight', SAMPLE_SAGAS, SAMPLE_GAMES),
    './assets/avatar_cobalt_knight.jpg',
  );
  assert.equal(
    resolveProfileMediaUrl('preset:game-banner-gtavc', SAMPLE_SAGAS, SAMPLE_GAMES),
    './backgrounds/GTA Vice City.jpg',
  );
  assert.equal(resolveProfileMediaUrl('javascript:alert(1)', SAMPLE_SAGAS, SAMPLE_GAMES), '');
});

test('isPresetSelected matches both canonical preset refs and URLs accurately', () => {
  const candidate = SAMPLE_SAGAS[0];
  assert.equal(isPresetSelected('preset:saga-cobalt-knight', candidate, SAMPLE_SAGAS, SAMPLE_GAMES), true);
  assert.equal(isPresetSelected('./assets/avatar_cobalt_knight.jpg', candidate, SAMPLE_SAGAS, SAMPLE_GAMES), true);
  assert.equal(isPresetSelected('', candidate, SAMPLE_SAGAS, SAMPLE_GAMES), false);
  assert.equal(
    isPresetSelected('javascript:alert(1)', { id: 'bad', url: 'javascript:alert(1)' }),
    false,
  );
});

test('filterPresetsBySource separates saga and game collections', () => {
  const items = buildProfileGalleryItems('avatar', SAMPLE_SAGAS, [
    { id: 'zelda', name: 'Zelda: Ocarina of Time', kind: 'html', cover: './covers/Zelda Ocarina of Time.jpg' },
  ]);

  assert.equal(filterPresetsBySource(items, 'all').length, 2);
  assert.equal(filterPresetsBySource(items, 'saga').length, 1);
  assert.equal(filterPresetsBySource(items, 'game').length, 1);
  assert.equal(filterPresetsBySource(items, 'game')[0].label, 'Zelda: Ocarina of Time');
});
