// ============================================================
// LocalLink — AI Catalog Photo Extraction Normalization Helpers
// ============================================================

export interface ExtractedCatalogItem {
  name: string;
  category: string;
  priceInr: number;
  description: string;
}

export interface ExtractedCatalogResult {
  categories: string[];
  items: ExtractedCatalogItem[];
  notes: string;
}

export function normalizeExtractedCatalog(raw: unknown): ExtractedCatalogResult {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawItems = Array.isArray(obj.items) ? obj.items : [];
  const rawCategories = Array.isArray(obj.categories) ? obj.categories : [];

  const items: ExtractedCatalogItem[] = [];
  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const name = typeof rec.name === 'string' ? rec.name.trim() : '';
    if (!name) continue;

    const category =
      typeof rec.category === 'string' && rec.category.trim()
        ? rec.category.trim()
        : 'Menu';

    let priceInr = 0;
    if (typeof rec.priceInr === 'number' && Number.isFinite(rec.priceInr)) {
      priceInr = Math.max(0, Math.round(rec.priceInr));
    } else if (typeof rec.price === 'number' && Number.isFinite(rec.price)) {
      priceInr = Math.max(0, Math.round(rec.price));
    } else if (typeof rec.priceInr === 'string' || typeof rec.price === 'string') {
      const str = String(rec.priceInr ?? rec.price ?? '');
      const numMatch = str.replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
      if (numMatch) {
        priceInr = Math.max(0, Math.round(Number(numMatch[1])));
      }
    }

    const description =
      typeof rec.description === 'string' ? rec.description.trim() : '';

    items.push({ name, category, priceInr, description });
  }

  const categorySet = new Set<string>();
  for (const c of rawCategories) {
    if (typeof c === 'string' && c.trim()) {
      categorySet.add(c.trim());
    }
  }
  for (const item of items) {
    categorySet.add(item.category);
  }
  const categories = Array.from(categorySet);
  if (categories.length === 0) {
    categories.push('Menu');
  }

  const notes =
    typeof obj.notes === 'string' && obj.notes.trim()
      ? obj.notes.trim()
      : `Extracted ${items.length} items across ${categories.length} categories.`;

  return { categories, items, notes };
}
