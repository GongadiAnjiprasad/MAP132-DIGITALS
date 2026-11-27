import test from "node:test";
import assert from "node:assert/strict";
import { buildTimeline, frameCount, stateAt } from "../src/modules/auto-reel/timeline.ts";

test("timeline solves exact requested duration for any positive photo count", () => {
  for (const count of [1, 2, 15, 100, 125]) {
    const timeline = buildTimeline(count, 30, 0.38);
    assert.equal(timeline.slots.length, count);
    assert.ok(Math.abs(timeline.total - 30) < 1e-8);
  }
});

test("all supported reel durations preserve exact timeline length", () => {
  for (const duration of [30, 60, 90, 120]) {
    for (const count of [1, 2, 15, 100]) {
      const timeline = buildTimeline(count, duration, 0.38);
      assert.equal(timeline.slots.length, count);
      assert.ok(Math.abs(timeline.total - duration) < 1e-8);
      assert.equal(frameCount(duration, 30), duration * 30);
    }
  }
});

test("single-photo reel has no transition and fills the requested duration", () => {
  const timeline = buildTimeline(1, 18, 0.38);
  assert.equal(timeline.transition, 0);
  assert.equal(timeline.slots[0].duration, 18);
  assert.equal(timeline.total, 18);
});

test("transition state identifies outgoing and incoming photos", () => {
  const timeline = buildTimeline(3, 12, 0.5);
  const state = stateAt(timeline.slots[1].start + 0.25, timeline.slots, timeline.transition);
  assert.equal(state.current, 0);
  assert.equal(state.incoming, 1);
  assert.ok(Math.abs(state.blend - 0.5) < 1e-8);
});

test("frame count is deterministic at 30 frames per second", () => {
  assert.equal(frameCount(30, 30), 900);
  assert.equal(frameCount(15, 30), 450);
});

test("invalid counts and durations fail clearly", () => {
  assert.throws(() => buildTimeline(0, 30), /at least one photo/i);
  assert.throws(() => buildTimeline(3, 0), /duration/i);
  assert.throws(() => frameCount(-1, 30), /duration/i);
});
