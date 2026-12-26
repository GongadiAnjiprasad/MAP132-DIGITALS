import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('MAP132 intro clip renderer defaults to a 5s 1280x720 30fps MP4', () => {
  const script = read('../scripts/render_map132_intro_clip.py');
  assert.ok(script.includes('parser.add_argument("--width", type=int, default=1280)'));
  assert.ok(script.includes('parser.add_argument("--height", type=int, default=720)'));
  assert.ok(script.includes('parser.add_argument("--fps", type=int, default=30)'));
  assert.ok(script.includes('parser.add_argument("--duration", type=float, default=5.0)'));
  assert.ok(script.includes('artifacts/map132-5s-intro-720p.mp4'));
  assert.ok(script.includes('libx264'));
});
