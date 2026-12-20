// ============================================================
// LocalLink — API: Gemini AI Smart Local Finder
// POST /api/ai/search
// Flow: Query -> Gemini extracts filters -> DB retrieves real
// businesses -> Gemini explains grounded matches (with deterministic fallback).
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { listTenantsFromSource } from '@/lib/services/supabase';
import {
  AiMatchedBusiness,
  ExtractedSearchFilters,
  extractFiltersDeterministically,
  matchAndRankBusinesses,
  normalizeTenantToDiscovery,
} from '@/lib/services/discovery';

const searchSchema = z.object({
  query: z.string().min(2, 'Please describe what you are looking for'),
});

async function extractFiltersWithGemini(
  query: string,
  apiKey: string,
  model: string
): Promise<ExtractedSearchFilters | null> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const systemPrompt = `You extract structured search filters from a local business discovery query.
Never invent business names. Return ONLY valid JSON with these keys:
- categoryKey: one of "studio", "health", "fitness", "service", "property", "salon", "grocery", "food", or null
- area: lowercase neighborhood/area string mentioned (e.g., "indiranagar", "koramangala", "hsr", "mg road", "ghatkopar") or null
- maxPriceInr: integer max price in INR if budget/price is mentioned (for "budget-friendly" use 600, for "free" use 0), or null
- openNow: boolean (true if user asks for open today/now/24x7/emergency)
- keywords: array of short lowercase search keywords (max 6)`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [{ text: `${systemPrompt}\n\nCustomer query: "${query}"` }],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) return null;
  const json = await res.json();
  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) return null;

  const parsed = JSON.parse(rawText);
  return {
    categoryKey: typeof parsed.categoryKey === 'string' ? parsed.categoryKey : null,
    area: typeof parsed.area === 'string' ? parsed.area.toLowerCase() : null,
    maxPriceInr: typeof parsed.maxPriceInr === 'number' ? parsed.maxPriceInr : null,
    openNow: Boolean(parsed.openNow),
    keywords: Array.isArray(parsed.keywords)
      ? parsed.keywords.filter((k: unknown): k is string => typeof k === 'string')
      : [],
  };
}

async function generateGroundedSummaryWithGemini(
  query: string,
  matches: AiMatchedBusiness[],
  apiKey: string,
  model: string
): Promise<{ summary: string; reasonsBySlug: Record<string, string[]> } | null> {
  if (matches.length === 0) return null;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const dbSnapshot = matches.map((m) => ({
    slug: m.slug,
    name: m.name,
    category: m.category,
    address: m.address,
    priceStarting: m.priceStarting,
    openStatus: m.openStatus,
    rating: m.rating,
    highlights: m.highlights,
  }));

  const prompt = `You are Snap Shopp AI Finder. Based ONLY on the verified database records below, summarize why these businesses match the user's query. Do NOT invent any prices, ratings, hours, or businesses not in the JSON.
Return ONLY valid JSON:
{
  "summary": "1-2 concise sentences summarizing the best real database matches",
  "reasonsBySlug": { "<slug>": ["reason 1", "reason 2"] }
}

User Query: "${query}"
Database Records: ${JSON.stringify(dbSnapshot)}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) return null;
  const json = await res.json();
  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) return null;
  const parsed = JSON.parse(rawText);
  return {
    summary: typeof parsed.summary === 'string' ? parsed.summary : '',
    reasonsBySlug:
      parsed.reasonsBySlug && typeof parsed.reasonsBySlug === 'object'
        ? parsed.reasonsBySlug
        : {},
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = searchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid search query' },
        { status: 400 }
      );
    }

    const query = parsed.data.query.trim();
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    const geminiModel = process.env.GEMINI_MODEL?.trim() || 'gemini-3.1-flash-lite';

    let aiMode: 'gemini' | 'fallback' = 'fallback';
    let filters: ExtractedSearchFilters | null = null;

    if (geminiKey) {
      try {
        filters = await extractFiltersWithGemini(query, geminiKey, geminiModel);
        if (filters) aiMode = 'gemini';
      } catch {
        filters = null;
      }
    }

    if (!filters) {
      filters = extractFiltersDeterministically(query);
    }

    // Retrieve ONLY approved real businesses from DB / Demo store
    const { tenants, source } = await listTenantsFromSource({ includeUnapproved: false });
    const allBusinesses = tenants.map(normalizeTenantToDiscovery);
    let matches = matchAndRankBusinesses(allBusinesses, filters, query);

    let summary =
      matches.length > 0
        ? `Found ${matches.length} verified local ${matches.length === 1 ? 'business' : 'businesses'} matching "${query}".`
        : `No exact verified matches found for "${query}". Try adjusting your budget, area, or category.`;

    if (geminiKey && aiMode === 'gemini' && matches.length > 0) {
      try {
        const explanation = await generateGroundedSummaryWithGemini(
          query,
          matches,
          geminiKey,
          geminiModel
        );
        if (explanation) {
          if (explanation.summary) summary = explanation.summary;
          matches = matches.map((m) => ({
            ...m,
            matchReasons:
              Array.isArray(explanation.reasonsBySlug[m.slug]) &&
              explanation.reasonsBySlug[m.slug].length > 0
                ? explanation.reasonsBySlug[m.slug]
                : m.matchReasons,
          }));
        }
      } catch {
        // Keep deterministic grounded reasons
      }
    }

    return NextResponse.json({
      query,
      aiMode,
      dataSource: source,
      geminiConfigured: Boolean(geminiKey),
      filters,
      summary,
      totalScanned: allBusinesses.length,
      matches,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to process AI search' }, { status: 500 });
  }
}
