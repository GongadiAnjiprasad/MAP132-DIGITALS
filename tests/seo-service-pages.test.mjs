import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const base = 'https://map132-digitals.anji-gongadi.workers.dev';
const sitemap = readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8');
const serviceSlugs = ['cinematic-trailers','wedding-birthday-films','advertisements','ai-services','instagram-reels','youtube-content'];

test('sitemap lists only canonical homepage, Anji profile and service URLs', () => {
  const expected = ['/', '/about/anji-gongadi', ...serviceSlugs.map(slug => '/services/' + slug)];
  for (const path of expected) assert.ok(sitemap.includes('<loc>' + base + path + '</loc>'), 'missing sitemap URL: ' + path);
  assert.equal((sitemap.match(/<loc>/g)||[]).length, 8);
  assert.doesNotMatch(sitemap, /\.html<\/loc>/);
});

test('Anji Gongadi profile connects the person identity to MAP132 DIGITALS', () => {
  const html = readFileSync(new URL('../public/about/anji-gongadi.html', import.meta.url), 'utf8');
  assert.match(html, /<title>Anji Gongadi \| Creator of MAP132 DIGITALS<\/title>/);
  assert.match(html, /<meta name="robots" content="index, follow/);
  assert.ok(html.includes('<link rel="canonical" href="' + base + '/about/anji-gongadi">'));
  assert.match(html, /<meta name="description" content="[^"]{70,160}">/);
  assert.match(html, /<meta property="og:url" content="[^"]+\/about\/anji-gongadi">/);
  const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(match, 'profile must contain structured data');
  const graph = JSON.parse(match[1]);
  const person = graph['@graph'].find(node => node['@type'] === 'Person');
  const organization = graph['@graph'].find(node => node['@type'] === 'Organization');
  assert.equal(person.name, 'Anji Gongadi');
  assert.ok(person.alternateName.includes('anji.gongadi'));
  assert.ok(person.alternateName.includes('Anji.gongadi'));
  assert.match(html, /Anji Gongadi \(also written as Anji\.gongadi\)/);
  assert.equal(person.url, base + '/about/anji-gongadi');
  assert.equal(person.worksFor['@id'], organization['@id']);
  assert.equal(organization.name, 'MAP132 DIGITALS');
  const visible = html.match(/<article>[\s\S]*?<\/article>/)?.[0] || '';
  assert.ok(visible.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length >= 120, 'profile page should contain useful descriptive copy');
});

test('each SEO service page has unique indexable metadata, self-canonical URL and useful content', () => {
  const titles = new Set();
  for (const slug of serviceSlugs) {
    const html = readFileSync(new URL('../public/services/' + slug + '.html', import.meta.url), 'utf8');
    const url = base + '/services/' + slug;
    assert.match(html, /<meta name="robots" content="index, follow/);
    const description = html.match(/<meta name="description" content="([^"]+)">/)?.[1];
    assert.ok(description && description.length >= 70 && description.length <= 160, 'description should be 70–160 characters: ' + slug);
    assert.ok(html.includes('<link rel="canonical" href="' + url + '">'), 'canonical should use the non-redirecting URL: ' + slug);
    assert.ok(html.includes('<meta property="og:url" content="' + url + '">'), 'Open Graph URL should match canonical: ' + slug);
    assert.ok(html.includes('<meta property="og:description" content="' + description + '">'));
    assert.ok(html.includes('<meta name="twitter:description" content="' + description + '">'));
    const jsonLd = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
    assert.ok(jsonLd, 'structured data should exist: ' + slug);
    const service = JSON.parse(jsonLd);
    assert.equal(service.url, url);
    assert.equal(service.description, description);
    assert.match(html, /View portfolio &amp; contact/);
    for (const linkedSlug of serviceSlugs) {
      assert.ok(html.includes('href="/services/' + linkedSlug + '"'), slug + ' should link to ' + linkedSlug);
    }
    assert.ok(!html.includes('Logo.webp') && !html.includes('Logo.png'), slug + ' should not use the discontinued logo');

    const title = html.match(/<title>(.*?)<\/title>/)?.[1];
    assert.ok(title && !titles.has(title), 'title must be unique');
    titles.add(title);
    const main = html.match(/<main>[\s\S]*?<\/main>/)?.[0] || '';
    assert.ok(main.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length >= 140, 'service page should contain useful descriptive copy: ' + slug);
  }
});
