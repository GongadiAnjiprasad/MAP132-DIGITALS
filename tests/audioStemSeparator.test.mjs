import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const workspace=readFileSync(new URL('../workspace.html',import.meta.url),'utf8');
const mirror=readFileSync(new URL('../public/workspace.html',import.meta.url),'utf8');
const script=readFileSync(new URL('../public/audio-stem-separator.js',import.meta.url),'utf8');
test('workspace mirror files are identical',()=>assert.equal(workspace,mirror));
test('Audio Stem Separator is registered in the resource switcher',()=>{assert.match(workspace,/data-resource-view="audio-stems"/);assert.match(workspace,/data-resource-panel="audio-stems"/);assert.match(workspace,/audio-stem-separator\.js/)});
test('separator validates local audio and offers downloadable vocal and instrumental stems',()=>{assert.match(script,/web-audio-separation@0\.3\.0/);assert.match(script,/Kim_Vocal_2/);assert.match(script,/engine\.separate\(inputUrl\)/);assert.match(script,/_instrumental\.wav/);assert.match(script,/_vocals\.wav/);assert.match(script,/MAX_BYTES/);assert.match(script,/MAX_SECONDS/)});
