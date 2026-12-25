import test from 'node:test';
import assert from 'node:assert/strict';
import { formatProjectDisplayTitle, prioritizeVisualHeroVideos, sortPortfolioItemsByCategory } from '../src/portfolioOrder.ts';

const patterns = [
  /cinematic|film|trailer|teaser/i,
  /wedding|birthday|bday|celebration|event/i,
  /brand|advert|commercial|product/i,
  /^ai|artificial|futur/i,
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

test('formatProjectDisplayTitle turns raw Drive filenames into polished studio titles', () => {
  assert.equal(formatProjectDisplayTitle('Sequence 01'), 'Cinematic Cut 01');
  assert.equal(formatProjectDisplayTitle('Add2'), 'Brand Ad Film 02');
  assert.equal(formatProjectDisplayTitle('MouunamSong01'), 'Mouunam — Song 01');
  assert.equal(formatProjectDisplayTitle('Magadheera ReCreate (2)'), 'Magadheera — Recreate II');
  assert.equal(formatProjectDisplayTitle('custom_reel02'), 'custom reel 02');
});

test('prioritizeVisualHeroVideos puts real HD poster frames ahead of known blank openings', () => {
  const ordered = prioritizeVisualHeroVideos([
    { id: 'blank', driveFileId: '1XuMy3ptXNMaeH3f9B5YtWa2PqOGGlvEx' },
    { id: 'real', driveFileId: '1JuptcLjoVDy6vnjtVmg9IkKPk8x2ryxW' },
  ]);
  assert.deepEqual(ordered.map(item => item.id), ['real', 'blank']);
});
