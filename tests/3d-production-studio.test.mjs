import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const workspace = readFileSync(new URL('../workspace.html', import.meta.url), 'utf8');
const publicWorkspace = readFileSync(new URL('../public/workspace.html', import.meta.url), 'utf8');
const creator = readFileSync(new URL('../public/3d-studio.html', import.meta.url), 'utf8');

test('Video Creator is reachable from the private workspace', () => {
  assert.match(workspace, /href="\/3d-studio\.html"[^>]*>3D Video Creator<\/a>/);
  assert.match(publicWorkspace, /href="\/3d-studio\.html"[^>]*>3D Video Creator<\/a>/);
});

test('workspace source and deployed public mirror remain byte-identical', () => {
  assert.equal(workspace, publicWorkspace);
});

test('creator offers both story-source choices and all core video types', () => {
  for (const value of ['3D Animated Film', '3D Advertisement', 'Memorable Moments Film', 'Promotional Video']) assert.ok(creator.includes(value));
  for (const value of ['Own Script (User)', 'My Selection (AI)', 'trendResearchRequested:!own', 'without asking you to create a storyboard']) assert.ok(creator.includes(value));
});

test('memorable moments flow collects occasion and a person photo with identity-preservation guidance', () => {
  for (const value of ['Marriage / Wedding', 'Birthday', 'Anniversary', 'Family celebration', 'Life journey tribute', 'personPhoto', 'FACIAL IDENTITY PRESERVATION', 'identityPreservation']) assert.ok(creator.includes(value));
  assert.match(creator, /personPhoto.*required/);
  assert.match(creator, /preserve the person's recognizable facial appearance/i);
  assert.match(creator, /identity-preserving animation/i);
});

test('creator supports duration, language, aspect ratio and visual direction', () => {
  for (const value of ['30 seconds', '60 seconds', '90 seconds', '120 seconds', 'Telugu + English', '9:16', 'Photorealistic cinematic 3D']) assert.ok(creator.includes(value));
});

test('creator prepares a structured brief and downloadable JSON without claiming video generation', () => {
  assert.match(creator, /scenePlan:shots\(seconds,memorial/);
  assert.match(creator, /application\/json/);
  assert.match(creator, /creative-brief\.json/);
  assert.match(creator, /3D modelling, identity-preserving animation, cloud rendering and MP4 export are not connected or verified yet/i);
  assert.match(creator, /renderedVideo:null/);
  assert.match(creator, /Files are not uploaded in this preview/i);
  assert.doesNotMatch(creator, /ara3dgen\.com|mesh2motion\.org|ekza\.io|Sheggyb\/AnimStudio/);
});
