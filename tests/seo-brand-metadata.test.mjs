import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const jsonLdMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i);
assert.ok(jsonLdMatch, 'homepage must contain its JSON-LD graph');
const graph = JSON.parse(jsonLdMatch[1]);
const websiteNodes = graph['@graph'].filter((node) => node['@type'] === 'WebSite');
const organizationNodes = graph['@graph'].filter((node) => node['@type'] === 'Organization');
const expectedAliases = [
  'MAP 132 DIGITALS',
  'MAP132 DIGITALS',
  'MAP132',
  'MAP 132',
  'map132 digitals',
  'map132digitals',
  'MAP132-DIGITALS',
  'MAP132 Digitals',
  'MAP132 ANJI DIGITALS',
  'ANJI MAP132 DIGITALS'
];

test('homepage preserves one canonical MAP132 DIGITALS WebSite identity', () => {
  assert.equal(websiteNodes.length, 1);
  assert.equal(websiteNodes[0].name, 'MAP132 DIGITALS');
  assert.equal(websiteNodes[0].url, 'https://map132-digitals.anji-gongadi.workers.dev/');
  assert.equal(organizationNodes.length, 1);
  assert.equal(organizationNodes[0].name, 'MAP132 DIGITALS');
  assert.deepEqual(organizationNodes[0].sameAs, ['https://youtube.com/@map132digitals']);
});

test('homepage exposes the approved Anji and MAP132 brand aliases', () => {
  for (const node of [...websiteNodes, ...organizationNodes]) {
    assert.deepEqual(node.alternateName, expectedAliases);
  }
});

test('homepage keeps its existing production canonical URL and Google indexing directives', () => {
  assert.match(html, /<link rel="canonical" href="https:\/\/map132-digitals\.anji-gongadi\.workers\.dev\/"\s*\/>/);
  assert.match(html, /<meta name="robots" content="index, follow, max-image-preview:large"/);
});

test('homepage connects Anji Prasad Gongadi to MAP132 DIGITALS through Person structured data', () => {
  const personNodes = graph['@graph'].filter((node) => node['@type'] === 'Person');
  assert.equal(personNodes.length, 1);
  assert.equal(personNodes[0].name, 'Anji Prasad Gongadi');
  assert.deepEqual(personNodes[0].alternateName, ['Anji Gongadi', 'Anji.gongadi', 'anji.gongadi']);
  assert.equal(websiteNodes[0].creator['@id'], personNodes[0]['@id']);
  assert.equal(personNodes[0].url, 'https://map132-digitals.anji-gongadi.workers.dev/about/anji-gongadi');
  assert.deepEqual(personNodes[0].sameAs, ['https://youtube.com/@anjigongadi6877']);
});
