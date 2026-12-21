import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendCoiParamToUrl,
  buildIsolatedLaunchUrl,
  buildNonIsolatedReturnUrl,
  isCoiRequestActive,
  readAutogameParam,
  requiresCrossOriginIsolation,
} from './coiHelpers';

test('requiresCrossOriginIsolation triggers for explicit WebAndreas launches only', () => {
  assert.equal(
    requiresCrossOriginIsolation({
      id: 'gta-san-andreas',
      name: 'GTA: San Andreas',
      url: 'jogos/GTA/GTA%20San%20Andreas.html',
    }),
    false
  );
  assert.equal(
    requiresCrossOriginIsolation({
      id: 'gta-san-andreas-pc',
      name: 'GTA: San Andreas',
      url: 'jogos/GTA/GTA%20San%20Andreas.html?mode=webandreas',
    }),
    true
  );
  assert.equal(
    requiresCrossOriginIsolation({
      id: 'webandreas',
      name: 'WebAndreas',
      url: 'https://webandreas.pages.dev/',
    }),
    true
  );
  assert.equal(
    requiresCrossOriginIsolation({
      id: 'cave-story',
      name: 'Cave Story',
      url: 'jogos/Cave%20Story.html',
    }),
    false
  );
});

test('isCoiRequestActive matches ps_coi=1 in request URL or referer', () => {
  assert.equal(isCoiRequestActive('/?ps_coi=1&autostart=1', undefined), true);
  assert.equal(
    isCoiRequestActive('/jogos/GTA/GTA%20San%20Andreas.html', 'http://localhost:3000/?ps_coi=1'),
    true
  );
  assert.equal(isCoiRequestActive('/?autostart=1', 'http://localhost:3000/'), false);
});

test('buildIsolatedLaunchUrl and buildNonIsolatedReturnUrl roundtrip query flags cleanly', () => {
  const isolated = buildIsolatedLaunchUrl(
    'https://krinbola07-rgb.github.io/Play-Starter-Flashtoo/',
    'GTA: San Andreas'
  );
  assert.equal(
    isolated,
    'https://krinbola07-rgb.github.io/Play-Starter-Flashtoo/?ps_coi=1&autostart=1&autogame=GTA%3A+San+Andreas'
  );
  assert.equal(readAutogameParam(new URL(isolated).search), 'GTA: San Andreas');

  const back = buildNonIsolatedReturnUrl(isolated);
  assert.equal(back, 'https://krinbola07-rgb.github.io/Play-Starter-Flashtoo/?autostart=1');
});

test('appendCoiParamToUrl appends ps_coi=1 without duplicating', () => {
  assert.equal(appendCoiParamToUrl('jogos/GTA/GTA%20San%20Andreas.html'), 'jogos/GTA/GTA%20San%20Andreas.html?ps_coi=1');
  assert.equal(appendCoiParamToUrl('jogos/GTA/GTA%20San%20Andreas.html?ps_coi=1'), 'jogos/GTA/GTA%20San%20Andreas.html?ps_coi=1');
});
