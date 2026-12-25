import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const robots = readFileSync(new URL('../public/robots.txt', import.meta.url), 'utf8');
const sitemap = readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8');

test('homepage exposes accurate, indexable MAP132 studio metadata', () => {
  assert.match(html, /<title>MAP132 DIGITALS \| Cinematic Video Editing Studio<\/title>/);
  assert.match(html, /<meta name="description" content="MAP132 DIGITALS/);
  assert.match(html, /<meta name="robots" content="index, follow/);
  assert.match(html, /<link rel="canonical" href="https:\/\/map132-digitals\.anji-gongadi\.workers\.dev\/" \/>/);
  assert.match(html, /<meta property="og:image" content="https:\/\/map132-digitals\.anji-gongadi\.workers\.dev\/og-image\.jpg" \/>/);
  assert.match(html, /<meta name="twitter:image" content="https:\/\/map132-digitals\.anji-gongadi\.workers\.dev\/og-image\.jpg" \/>/);
  assert.match(html, /<meta name="twitter:card" content="summary_large_image" \/>/);
});

test('homepage provides crawlable HTML content and links before JavaScript runs', () => {
  assert.ok(html.includes('<h1>MAP132 DIGITALS – Cinematic Video Editing for Trailers, Films, Ads &amp; Social Media</h1>'));
  assert.ok(html.includes('MAP132 DIGITALS is a cinematic video-editing studio founded by Anji Prasad Gongadi, serving clients across Andhra Pradesh and Telangana, including Hyderabad.'));
  for (const path of ['/about/anji-gongadi','/services/cinematic-trailers','/services/wedding-birthday-films','/services/advertisements','/services/ai-services','/services/instagram-reels','/services/youtube-content']) {
    assert.ok(html.includes('href="' + path + '"'), 'homepage should link to ' + path);
  }
});

test('homepage fallback contains useful descriptions for all six services', () => {
  const start = html.indexOf('<main class="seo-fallback"');
  const end = html.indexOf('</main>', start);
  const fallback = start >= 0 && end >= 0 ? html.slice(start, end + 7) : '';
  assert.ok(fallback.length > 1800, 'homepage fallback should contain substantive service information');
  for (const phrase of [
    'Cinematic trailers:',
    'Wedding and birthday films:',
    'Advertisements and brand promotions:',
    'AI-assisted video services:',
    'Instagram Reels:',
    'YouTube content:'
  ]) {
    assert.ok(fallback.includes(phrase), 'homepage should describe ' + phrase);
  }
  assert.ok(fallback.includes('<h2>Video editing services</h2>'));
  assert.ok(fallback.includes('<h2>Explore MAP132 DIGITALS</h2>'));
});

test('structured data describes the actual six video-editing services', () => {
  const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(match, 'JSON-LD script should exist');
  const graph = JSON.parse(match[1])['@graph'];
  const organization = graph.find((entry) => entry['@type'] === 'Organization');
  assert.ok(organization);
  const offers = organization.hasOfferCatalog.itemListElement;
  const names = offers.map((offer) => offer.itemOffered.name);
  assert.deepEqual(names, [
    'Cinematic Trailers',
    'Wedding / B’Day',
    'Advertisements',
    'AI Services',
    'Insta Reels',
    'YouTube Related'
  ]);
  assert.ok(organization.knowsAbout.some((topic) => topic.includes('video editing')));
});

test('robots and sitemap point to the canonical production hostname', () => {
  assert.match(robots, /User-agent: \*\s+Allow: \/[\s\S]*Sitemap: https:\/\/map132-digitals\.anji-gongadi\.workers\.dev\/sitemap\.xml/);
  assert.match(sitemap, /<loc>https:\/\/map132-digitals\.anji-gongadi\.workers\.dev\/<\/loc>/);
});


test('homepage structured data uses one consistent site name and the creator profile URL', () => {
  const marker = '<script type="application/ld+json">';
  const start = html.indexOf(marker);
  const end = html.indexOf('</script>', start + marker.length);
  assert.ok(start >= 0 && end > start, 'JSON-LD script should exist');
  const graph = JSON.parse(html.slice(start + marker.length, end))['@graph'];
  const website = graph.find((entry) => entry['@type'] === 'WebSite');
  const organization = graph.find((entry) => entry['@type'] === 'Organization');
  const person = graph.find((entry) => entry['@type'] === 'Person');
  assert.equal(website.name, 'MAP132 DIGITALS');
  assert.equal(organization.name, 'MAP132 DIGITALS');
  assert.equal(person.url, 'https://map132-digitals.anji-gongadi.workers.dev/about/anji-gongadi');
});
