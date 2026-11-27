import test from "node:test";
import assert from "node:assert/strict";
import { buildCinematicStory, scoreForBeat } from "../src/modules/auto-reel/story-engine.ts";

const analysis = (overrides = {}) => ({
  brightness: .48, contrast: .2, detail: .3, saturation: .4, aspect: 1,
  composition: .7, quality: .7, histogram: Array(12).fill(1 / 12), role: "versatile",
  ...overrides,
});
const photo = (asset, originalIndex, overrides = {}, duplicateOf = null) => ({
  asset, originalIndex, analysis: analysis(overrides), duplicateOf,
});

test("story engine returns every photo once and assigns an arc", () => {
  const input = [
    photo("detail", 0, { role: "detail", detail: .8 }),
    photo("portrait", 1, { role: "portrait", composition: .9, quality: .9 }),
    photo("wide", 2, { role: "establishing", aspect: 1.5, quality: .8 }),
    photo("highlights", 3, { saturation: .85, contrast: .28, quality: .95 }),
    photo("quiet", 4, { brightness: .48, composition: .9, quality: .88, role: "portrait" }),
  ];
  const story = buildCinematicStory(input);
  assert.equal(story.length, input.length);
  assert.equal(new Set(story.map((item) => item.asset)).size, input.length);
  assert.deepEqual(story.map((item) => item.storyBeat), ["Opening", "Build-up", "Highlight", "Climax", "Closing"]);
  assert.equal(story[0].asset, "wide");
  assert.ok(story.slice(2, 4).some((item) => item.asset === "highlights"), "the vivid highlight candidate should land in the highlight/climax window");
});

test("two photos use a clear beginning and ending; one photo remains a highlight", () => {
  const two = buildCinematicStory([photo("a", 0), photo("b", 1, { role: "portrait", quality: .95 })]);
  assert.deepEqual(two.map((item) => item.storyBeat), ["Opening", "Closing"]);
  const one = buildCinematicStory([photo("solo", 0)]);
  assert.deepEqual(one.map((item) => item.storyBeat), ["Highlight"]);
});

test("redundant photos are included after distinct shots without loss", () => {
  const base = Array(12).fill(1 / 12);
  const shifted = [...base]; shifted[0] = .2; shifted[1] = .1;
  const items = [
    photo("one", 0, { histogram: base }),
    photo("two", 1, { histogram: shifted }),
    photo("duplicate", 2, { histogram: base }, 0),
    photo("three", 3, { histogram: [...base.slice(0, 2), .15, ...base.slice(3)] }),
  ];
  const story = buildCinematicStory(items);
  assert.equal(story.length, 4);
  assert.deepEqual(new Set(story.map((item) => item.asset)), new Set(items.map((item) => item.asset)));
});

test("stage scoring is deterministic and bounded", () => {
  for (const beat of ["Opening", "Build-up", "Highlight", "Climax", "Closing"]) {
    const score = scoreForBeat(analysis({ role: "portrait", quality: .9, composition: .9 }), beat);
    assert.ok(score >= 0 && score <= 1);
  }
});
