import test from 'node:test';
import assert from 'node:assert/strict';
import { sortPortfolioItemsByCategory } from '../src/portfolioOrder.ts';

const patterns = [
  /cinematic|film|trailer|teaser/i,
  /wedding|birthday|bday|celebration|event/i,
  /brand|advert|commercial|product/i,
  /\\bai\\b|artificial|futur/i,
  /reel|short|instagram/i,
  /youtube|podcast|interview|creator|news/i
];

test('All Projects uses the featured category order and preserves order within each category', () => {
  const items = [
    { id: 'ad', category: 'Brand Promotions' },
    { id: 'film-1', category: 'Cinematic Films' },
    { id: 'film-2', category: 'Cinematic Films' },
    { id: 'reel', category: 'Reels & Shorts' },
    { id: 'wedding', category: 'Wedding & Events' },
    { id: 'ai', category: 'AI Video Creation' },
    { id: 'yt', category: 'YouTube Videos' }
  ];
  assert.deepEqual(
    sortPortfolioItemsByCategory(items, patterns).map(item => item.id),
    ['film-1', 'film-2', 'wedding', 'ad', 'ai', 'reel', 'yt']
  );
});

test('unmatched categories remain visible after featured categories in original order', () => {
  const items = [
    { id: 'other-1', category: 'Other Projects' },
    { id: 'ad', category: 'Brand Promotions' },
    { id: 'other-2', category: 'Miscellaneous' }
  ];
  assert.deepEqual(
    sortPortfolioItemsByCategory(items, patterns).map(item => item.id),
    ['ad', 'other-1', 'other-2']
  );
});
