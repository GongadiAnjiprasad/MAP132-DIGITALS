import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sitemap = readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8');
const serviceSlugs = ['cinematic-trailers','wedding-birthday-films','advertisements','ai-services','instagram-reels','youtube-content'];

test('sitemap lists homepage and all SEO service landing pages', () => {
  assert.match(sitemap, /<loc>https:\/\/map132-digitals\.anji-gongadi\.workers\.dev\/</loc>/);
  for (const slug of serviceSlugs) assert.ok(sitemap.includes('/services/' + slug + '.html'), 'missing sitemap URL: ' + slug);
  assert.equal((sitemap.match(/<loc>/g)||[]).length, 7);
});

test('each SEO landing page has unique indexable metadata and canonical URL', () => {
  const titles = new Set();
  for (const slug of serviceSlugs) {
    const html = readFileSync(new URL('../public/services/' + slug + '.html', import.meta.url), 'utf8');
    assert.match(html, /<meta name="robots" content="index, follow/);
    assert.match(html, /<meta name="description" content="[^"]{50,}"/);
    assert.match(html, /<link rel="canonical" href="https:\/\/map132-digitals\.anji-gongadi\.workers\.dev\/services\//);
    assert.match(html, /application\/ld\+json/);
    assert.match(html, /View portfolio &amp; contact/);
    const title = html.match(/<title>(.*?)<\/title>/)?.[1];
    assert.ok(title && !titles.has(title), 'title must be unique');
    titles.add(title);
  }
});
