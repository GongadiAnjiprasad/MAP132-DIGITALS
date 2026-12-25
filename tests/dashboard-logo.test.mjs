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
 assert.match(html,/rel="icon" type="image\/svg\+xml" href="\/favicon\.svg"/);
});
test('website uses a generic favicon and photographic share image, not discontinued logo files',()=>{
 assert.doesNotMatch(app,/map132-favicon\.svg/);
 assert.doesNotMatch(app,/item\.logo=\{'@type':'ImageObject'/);
 assert.doesNotMatch(html,/resources\/Logo\.(png|webp)/);
 assert.match(html,/property="og:image" content="https:\/\/map132-digitals\.anji-gongadi\.workers\.dev\/og-image\.jpg"/);
});
