import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('empty hero service categories use distinct sourced photography while published Drive videos keep priority', () => {
  const source = read('../src/HomeSlider.tsx');
  const css = read('../src/HomeSlider.css');
  assert.ok(source.includes("driveVideo?.driveFileId ? <video"));
  assert.ok(source.includes('<span className="ms-service-tile-empty" aria-hidden="true" />'));

  const themes = ['cinematic', 'celebrations', 'reels', 'youtube', 'advertising', 'ai'];
  const imageUrls = [];
  for (const theme of themes) {
    const selector = `.ms-service-tile[data-service-theme="${theme}"] .ms-service-tile-empty{`;
    const rule = css.split('\n').find(line => line.startsWith(selector) && line.includes('background-image:'));
    assert.ok(rule, `missing fallback image rule for ${theme}`);

    const urlStart = rule.indexOf('url("https://images.unsplash.com/photo-');
    assert.notEqual(urlStart, -1, `missing Unsplash photo URL for ${theme}`);
    const valueStart = urlStart + 'url("'.length;
    const valueEnd = rule.indexOf('"', valueStart);
    assert.ok(valueEnd > valueStart, `malformed photo URL for ${theme}`);
    imageUrls.push(rule.slice(valueStart, valueEnd));
  }

  assert.equal(new Set(imageUrls).size, themes.length, 'each empty category must use a distinct photo');
});


test('all public pages and service cards have meaningful cinematic photo treatments', () => {
  const css = read('../src/HomeSlider.css');
  const pages = ['ms-home-page', 'ms-work-page', 'ms-services-page', 'ms-studio-page', 'ms-contact-page'];
  for (const page of pages) {
    assert.ok(css.includes(`.map132-slider-site .${page} {`), `missing visual treatment for ${page}`);
    const selector = `.map132-slider-site .${page} {`;
    const starts = [...css.matchAll(new RegExp(selector.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\    const start = css.lastIndexOf(`.map132-slider-site .${page} {`);
    const block = css.slice(start, css.indexOf('}', start) + 1);
    assert.ok(block.includes('background-image:'), `${page} must use a meaningful image layer`);
    assert.ok(block.includes('images.unsplash.com'), `${page} image must use a sourced photo`);'), 'g'))].map(match => match.index);
    const blocks = starts.map(start => css.slice(start, css.indexOf('}', start) + 1));
    assert.ok(blocks.some(block => block.includes('background-image:') && block.includes('images.unsplash.com')), `${page} must use a meaningful sourced image layer`);
  }
  const themes = ['cinematic', 'celebrations', 'reels', 'youtube', 'advertising', 'ai'];
  for (const theme of themes) {
    assert.ok(css.includes(`.ms-service-detail[data-service-theme="${theme}"] .ms-service-detail-image`), `missing service card photo for ${theme}`);
  }
  assert.ok(css.includes('prefers-reduced-motion: reduce'));
});
