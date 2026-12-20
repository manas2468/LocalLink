// ============================================================
// LocalLink — Offline Preset Matcher (lib/presets/matcher.ts)
// Fast, local keyword & synonym fuzzy matcher with 0 external dependencies.
// ============================================================

import { IndustryPreset, INDUSTRY_PRESETS } from './presets';

export interface MatchScore {
  preset: IndustryPreset;
  score: number;
}

/**
 * Normalizes input text into lowercase alphanumeric tokens
 */
function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);
}

/**
 * Matches user's description against the 40+ presets.
 * Returns the top 3 best matching presets.
 */
export function matchBusinessDescription(input: string): IndustryPreset[] {
  const queryTokens = tokenize(input);

  if (queryTokens.length === 0) {
    // Default top 3 quick picks
    return [
      INDUSTRY_PRESETS[0], // Podcast Studio
      INDUSTRY_PRESETS[1], // Cafe / Restaurant
      INDUSTRY_PRESETS[3], // Salon / Spa
    ];
  }

  const scored: MatchScore[] = INDUSTRY_PRESETS.map((preset) => {
    let score = 0;
    const labelTokens = tokenize(preset.label);
    const descTokens = tokenize(preset.description);
    const keywords = preset.searchKeywords;

    for (const q of queryTokens) {
      // Exact keyword match has highest weight
      if (keywords.includes(q)) {
        score += 10;
      } else if (keywords.some((kw) => kw.includes(q) || q.includes(kw))) {
        score += 5;
      }

      // Title match
      if (labelTokens.includes(q)) {
        score += 8;
      }

      // Description match
      if (descTokens.includes(q)) {
        score += 3;
      }
    }

    return { preset, score };
  });

  // Sort descending by score
  scored.sort((a, b) => b.score - a.score);

  const topMatches = scored.filter((s) => s.score > 0).slice(0, 3).map((s) => s.preset);

  if (topMatches.length === 0) {
    // If nothing matched, suggest Start from scratch and Info-only page
    const scratch = INDUSTRY_PRESETS.find((p) => p.id === 'start_from_scratch')!;
    const infoOnly = INDUSTRY_PRESETS.find((p) => p.id === 'info_only')!;
    return [scratch, infoOnly];
  }

  return topMatches;
}
