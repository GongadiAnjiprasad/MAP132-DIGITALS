import test from "node:test";
import assert from "node:assert/strict";
import { recommendStoryOrder } from "../src/modules/auto-reel/story-analysis.ts";

function visual(role, quality, histogram) {
  return {
    brightness: .5, contrast: .2, detail: .5, saturation: .4, aspect: 1,
    composition: .7, quality, histogram, role,
  };
}

test("story recommendation opens with an establishing frame and closes with a strong portrait", () => {
  const items = [
    { asset: "portrait", analysis: visual("portrait", .92, [1, 0, 0]) },
    { asset: "detail", analysis: visual("detail", .71, [0, 1, 0]) },
    { asset: "wide", analysis: visual("establishing", .78, [0, 0, 1]) },
    { asset: "versatile", analysis: visual("versatile", .75, [.2, .2, .6]) },
  ];
  const ordered = recommendStoryOrder(items);
  assert.equal(ordered[0].asset, "wide");
  assert.equal(ordered.at(-1)?.asset, "portrait");
  assert.deepEqual(ordered.map((item) => item.originalIndex).sort(), [0, 1, 2, 3]);
});

test("near-identical tonal histograms are retained but grouped after distinct shots", () => {
  const items = [
    { asset: "one", analysis: visual("establishing", .8, [1, 0, 0]) },
    { asset: "two", analysis: visual("portrait", .9, [0, 1, 0]) },
    { asset: "three", analysis: visual("detail", .7, [0, 0, 1]) },
    { asset: "duplicate", analysis: visual("versatile", .6, [.99, .01, 0]) },
  ];
  const ordered = recommendStoryOrder(items);
  assert.equal(ordered.at(-1)?.asset, "duplicate");
  assert.equal(ordered.at(-1)?.duplicateOf, 0);
  assert.equal(ordered.length, items.length);
});

test("short collections preserve the uploaded order", () => {
  const items = [
    { asset: "first", analysis: visual("portrait", .8, [1, 0]) },
    { asset: "second", analysis: visual("establishing", .9, [0, 1]) },
  ];
  assert.deepEqual(recommendStoryOrder(items).map((item) => item.asset), ["first", "second"]);
});

test("three visually similar uploads remain exactly three assets", () => {
  const items = [
    { asset: "one", analysis: visual("portrait", .8, [1, 0, 0]) },
    { asset: "two", analysis: visual("portrait", .7, [1, 0, 0]) },
    { asset: "three", analysis: visual("portrait", .6, [1, 0, 0]) },
  ];
  const ordered = recommendStoryOrder(items);
  assert.equal(ordered.length, 3);
  assert.deepEqual(ordered.map((item) => item.asset).sort(), ["one", "three", "two"]);
});
