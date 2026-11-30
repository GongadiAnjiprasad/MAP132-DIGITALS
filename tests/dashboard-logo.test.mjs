import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const app=await readFile(new URL('../src/App.tsx',import.meta.url),'utf8');
const slider=await readFile(new URL('../src/HomeSlider.tsx',import.meta.url),'utf8');
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
test('public site uses no graphic logo; branding is plain text only',()=>{
 assert.doesNotMatch(app,/<BrandLogo/);
 assert.doesNotMatch(app,/feedback-studio-wordmark/);
 assert.doesNotMatch(app,/<span className="feedback-seal-wax"><b>/);
 assert.ok(slider.includes('<span><b>MAP132</b><small>DIGITALS</small></span>'));
 assert.doesNotMatch(html,/rel="icon"/);
});
test('logo assets are not assigned as favicon or social preview images',()=>{
 assert.doesNotMatch(app,/map132-favicon\.svg/);
 assert.doesNotMatch(app,/item\.logo=\{'@type':'ImageObject'/);
 assert.doesNotMatch(html,/og:image|twitter:image/);
});
