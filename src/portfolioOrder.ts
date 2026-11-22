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
