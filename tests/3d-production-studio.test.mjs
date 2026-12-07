import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const workspace = readFileSync(new URL('../workspace.html', import.meta.url), 'utf8');
const publicWorkspace = readFileSync(new URL('../public/workspace.html', import.meta.url), 'utf8');
const creator = readFileSync(new URL('../public/3d-studio.html', import.meta.url), 'utf8');

test('3D Video Creator is reachable from the private workspace', () => {
  assert.match(workspace, /href="\/3d-studio\.html"[^>]*>3D Video Creator<\/a>/);
  assert.match(publicWorkspace, /href="\/3d-studio\.html"[^>]*>3D Video Creator<\/a>/);
});

test('workspace source and deployed public mirror remain byte-identical', () => {
  assert.equal(workspace, publicWorkspace);
});

test('creator provides the requested production types and user controls', () => {
  for (const value of ['3D Animated Film', '3D Advertisement', 'Memorial Film', 'Promotional Video']) assert.ok(creator.includes(value));
  for (const value of ['30 seconds', '60 seconds', '90 seconds', '120 seconds', 'Telugu + English', '9:16', 'Photorealistic cinematic 3D']) assert.ok(creator.includes(value));
  assert.match(creator, /id="story"[^>]*required/);
  assert.match(creator, /Prepare production plan/);
});

test('creator prepares a structured shot plan and downloadable project brief', () => {
  assert.match(creator, /function makeShots\(seconds\)/);
  assert.match(creator, /scenePlan:makeShots\(seconds\)/);
  assert.match(creator, /application\/json/);
  assert.match(creator, /\.json/);
});

test('creator clearly discloses that rendering and uploads are not connected', () => {
  assert.match(creator, /Automated 3D modelling, animation rendering and MP4 export are not connected yet/i);
  assert.match(creator, /Files stay in this browser and are not uploaded/i);
  assert.match(creator, /renderedVideo:null/);
  assert.doesNotMatch(creator, /ara3dgen\.com|mesh2motion\.org|ekza\.io|Sheggyb\/AnimStudio/);
});
