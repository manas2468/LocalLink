import { describe, it, expect } from 'vitest';
import { normalizeExtractedCatalog } from '@/lib/services/catalog-ai';

describe('AI Catalog Extraction Normalization', () => {
  it('parses categories, items, and string/numeric prices cleanly', () => {
    const result = normalizeExtractedCatalog({
      categories: ['Cones', 'Cups'],
      items: [
        { name: 'Belgian Choco Cone', category: 'Cones', priceInr: '₹140/-', description: 'Dark choco' },
        { name: 'Mango Cup', category: 'Cups', priceInr: 95, description: '' },
        { name: 'Sundae Bowl', category: 'Sundaes', price: 180 },
      ],
    });

    expect(result.categories).toEqual(['Cones', 'Cups', 'Sundaes']);
    expect(result.items).toHaveLength(3);
    expect(result.items[0].priceInr).toBe(140);
    expect(result.items[1].priceInr).toBe(95);
    expect(result.items[2].priceInr).toBe(180);
  });
});
