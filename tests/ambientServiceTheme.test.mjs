import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveServiceAccent, SERVICE_THEME_ACCENTS } from '../src/modules/ambient-service-themes/useAmbientServiceTheme.ts';

test('all six service themes use the approved accent colours', () => {
  assert.deepEqual(SERVICE_THEME_ACCENTS, {
    cinematic: '#E8C77A',
    celebrations: '#F0C48C',
    advertising: '#EFE7D3',
    ai: '#A8B8A0',
    reels: '#E9B872',
    youtube: '#D9A441',
  });
});

test('unknown or empty service keys safely fall back to Deep Navy', () => {
  assert.equal(resolveServiceAccent('unknown'), '#080D18');
  assert.equal(resolveServiceAccent(undefined), '#080D18');
});
