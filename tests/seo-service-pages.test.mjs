import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sitemap = readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8');
const serviceSlugs = ['cinematic-trailers','wedding-birthday-films','advertisements','ai-services','instagram-reels','youtube-content'];

test('sitemap lists homepage, Anji profile and all SEO service landing pages', () => {
  assert.ok(sitemap.includes('<loc>https://map132-digitals.anji-gongadi.workers.dev/</loc>'));
  assert.ok(sitemap.includes('/about/anji-gongadi.html'));
  for (const slug of serviceSlugs) assert.ok(sitemap.includes('/services/' + slug + '.html'), 'missing sitemap URL: ' + slug);
  assert.equal((sitemap.match(/<loc>/g)||[]).length, 8);
});

test('Anji Gongadi profile connects the person identity to MAP132 DIGITALS', () => {
  const html = readFileSync(new URL('../public/about/anji-gongadi.html', import.meta.url), 'utf8');
  assert.match(html, /<title>Anji Gongadi \| Creator of MAP132 DIGITALS<\/title>/);
  assert.match(html, /<meta name="robots" content="index, follow/);
  assert.match(html, /<link rel="canonical" href="https:\/\/map132-digitals\.anji-gongadi\.workers\.dev\/about\/anji-gongadi\.html"/);
  const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(match, 'profile must contain structured data');
  const graph = JSON.parse(match[1]);
  const person = graph['@graph'].find((node) => node['@type'] === 'Person');
  const organization = graph['@graph'].find((node) => node['@type'] === 'Organization');
  assert.equal(person.name, 'Anji Gongadi');
  assert.ok(person.alternateName.includes('anji.gongadi'));
  assert.equal(person.worksFor['@id'], organization['@id']);
  assert.equal(organization.name, 'MAP132 DIGITALS');
});

test('each SEO service landing page has unique indexable metadata and canonical URL', () => {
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
