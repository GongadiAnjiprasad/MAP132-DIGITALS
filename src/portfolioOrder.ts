export function sortPortfolioItemsByCategory<T extends { category: string }>(items: T[], categoryPatterns: RegExp[]): T[] {
  return items
    .map((item, index) => ({
      item,
      index,
      priority: categoryPatterns.findIndex(pattern => pattern.test(item.category))
    }))
    .sort((a, b) => {
      const priorityA = a.priority < 0 ? categoryPatterns.length : a.priority;
      const priorityB = b.priority < 0 ? categoryPatterns.length : b.priority;
      return priorityA - priorityB || a.index - b.index;
    })
    .map(entry => entry.item);
}

const TITLE_OVERRIDES: Record<string, string> = {
  'sequence 01': 'Cinematic Cut 01',
  'finalreel': 'Featured Reel',
  'motiongraphic': 'Motion Graphics Reel',
  'add2': 'Brand Ad Film 02',
  'mouunamsong01': 'Mouunam — Song 01',
  'mouunam song2': 'Mouunam — Song 02',
  'mouunam tt': 'Mouunam — Title Teaser',
  'magadheera recreate (2)': 'Magadheera — Recreate II',
  'magadheera recreate': 'Magadheera — Recreate',
};

const KNOWN_BLANK_OPENING_IDS = new Set([
  '1XuMy3ptXNMaeH3f9B5YtWa2PqOGGlvEx',
  '1_cyhigMZm4RLioYp3_VA_ud4OuW25M6Z',
  '1fUiYEYGP8VtaZ31PYIhpIKdtYBKCnpdz',
]);

export function formatProjectDisplayTitle(rawTitle: string): string {
  const clean = String(rawTitle || '').trim();
  if (!clean) return 'Untitled Project';
  const mapped = TITLE_OVERRIDES[clean.toLowerCase()];
  if (mapped) return mapped;
  // Clean up common raw filename patterns like "MyProject01" or "final_reel"
  return clean
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([A-Za-z])(\d)/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
}

export function prioritizeVisualHeroVideos<T extends { driveFileId?: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const aBlank = a.driveFileId && KNOWN_BLANK_OPENING_IDS.has(a.driveFileId) ? 1 : 0;
    const bBlank = b.driveFileId && KNOWN_BLANK_OPENING_IDS.has(b.driveFileId) ? 1 : 0;
    return aBlank - bBlank;
  });
}
