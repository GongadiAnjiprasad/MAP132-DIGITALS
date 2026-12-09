import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const app=await readFile(new URL('../src/App.tsx',import.meta.url),'utf8');
const slider=await readFile(new URL('../src/HomeSlider.tsx',import.meta.url),'utf8');
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
test('public website has no graphic logo in header, feedback or footer',()=>{
 assert.doesNotMatch(app,/<BrandLogo/);
 assert.doesNotMatch(app,/feedback-studio-wordmark/);
 assert.doesNotMatch(app,/<span className="feedback-seal-wax"><b>/);
 assert.ok(slider.includes('<span><b>MAP132</b><small>DIGITALS</small></span>'));
 assert.match(html,/<link rel="icon" type="image\/svg\+xml" href="\/favicon\.svg"/);
});
test('website uses a standalone MAP132 favicon without adding page logo artwork',async()=>{
 const favicon=await readFile(new URL('../public/favicon.svg',import.meta.url),'utf8');
 assert.match(favicon,/<title id="title">MAP132 DIGITALS<\/title>/);
 assert.match(favicon,/viewBox="0 0 64 64"/);
 assert.doesNotMatch(app,/map132-favicon\.svg/);
 assert.doesNotMatch(app,/item\.logo=\{'@type':'ImageObject'/);
 assert.doesNotMatch(html,/og:image|twitter:image/);
});
