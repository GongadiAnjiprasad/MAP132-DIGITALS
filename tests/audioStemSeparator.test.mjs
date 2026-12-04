import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const workspace=readFileSync(new URL('../workspace.html',import.meta.url),'utf8');
const mirror=readFileSync(new URL('../public/workspace.html',import.meta.url),'utf8');
const script=readFileSync(new URL('../public/audio-stem-separator.js',import.meta.url),'utf8');
test('workspace mirror files are identical',()=>assert.equal(workspace,mirror));
test('removed resource tools and AI agent UI are absent; My Drive remains',()=>{assert.doesNotMatch(workspace,/data-resource-view="(?:sounds|fonts|audio-stems)"/);assert.doesNotMatch(workspace,/data-resource-panel="(?:sounds|fonts|audio-stems)"/);assert.match(workspace,/data-resource-view="my-drive"/);assert.match(workspace,/data-resource-panel="my-drive"/);assert.doesNotMatch(workspace,/aiCommandCenterTab|aiCommandCenterPanel|data-resource-panel="ai-command-center"|agent-health/);assert.doesNotMatch(workspace,/audio-stem-separator\\.js/);assert.doesNotMatch(workspace,/MAP132 single-instance SFX audio/);assert.doesNotMatch(workspace,/MAP132 Cinematic Fonts/)});
test('separator validates local audio and offers downloadable vocal and instrumental stems',()=>{assert.match(script,/web-audio-separation@0\.3\.0/);assert.match(script,/Kim_Vocal_2/);assert.match(script,/engine\.separate\(inputUrl\)/);assert.match(script,/_instrumental\.wav/);assert.match(script,/_vocals\.wav/);assert.match(script,/MAX_BYTES/);assert.match(script,/MAX_SECONDS/)});
