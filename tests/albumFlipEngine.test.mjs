import test from "node:test";
import assert from "node:assert/strict";
import { flipStripGeometry, pageTurnTimes } from "../src/modules/auto-reel/album-flip.ts";

test("page strips begin aligned to the original page and turn across the fold", () => {
  const width = 800;
  const count = 40;
  const start = flipStripGeometry(10, count, 0, width);
  const middle = flipStripGeometry(10, count, .5, width);
  const end = flipStripGeometry(10, count, 1, width);
  assert.ok(Math.abs(start.x - ((10.5 / count) * width - width)) < 1e-6);
  assert.ok(Math.abs(start.scaleX - 1) < 1e-6);
  assert.ok(Math.abs(middle.scaleX) < 1e-6);
  assert.equal(middle.backside, false);
  assert.equal(end.backside, true);
  assert.ok(Math.abs(end.scaleX + 1) < 1e-6);
  assert.ok(Number.isFinite(middle.curveY));
});

test("flip geometry clamps progress and bounds curved lift", () => {
  const before = flipStripGeometry(4, 20, -1, 600);
  const after = flipStripGeometry(4, 20, 2, 600);
  assert.equal(before.scaleX, 1);
  assert.equal(after.scaleX, -1);
  assert.ok(Math.abs(before.curveY) < 1e-8);
  assert.ok(Math.abs(after.curveY) < 1e-8);
});

test("page turn audio cue times include opening, photo turns and closing within duration", () => {
  const times = pageTurnTimes([{ start: 0 }, { start: 4 }, { start: 8 }, { start: 12 }], 16);
  assert.deepEqual(times, [.34, 4, 8, 12, 14.65]);
  assert.ok(times.every((time) => time > 0 && time < 16));
});
