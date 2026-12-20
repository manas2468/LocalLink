// ============================================================
// LocalLink — API: AI Scan Catalog Photo (/api/ai/scan-catalog)
// Uses Gemini Vision to extract categories, item names, prices,
// and descriptions from a photo of an existing printed/written catalog.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { normalizeExtractedCatalog } from '@/lib/services/catalog-ai';

const scanSchema = z.object({
  imageBase64: z.string().min(50, 'Valid image data is required'),
  mimeType: z.string().default('image/jpeg'),
  businessName: z.string().optional(),
  businessCategory: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = scanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Please upload a valid catalog photo' },
        { status: 400 }
      );
    }

    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    const geminiModel = process.env.GEMINI_MODEL?.trim() || 'gemini-3.1-flash-lite';

    if (!geminiKey) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY is not configured on the server.' },
        { status: 503 }
      );
    }

    const cleanBase64 = parsed.data.imageBase64.replace(/^data:[^;]+;base64,/, '');
    const safeMime = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(
      parsed.data.mimeType
    )
      ? parsed.data.mimeType
      : 'image/jpeg';

    const contextLine = parsed.data.businessName
      ? `Business: "${parsed.data.businessName}" (${parsed.data.businessCategory || 'Local Business'}).`
      : '';

    const prompt = `You are a menu and catalog digitizer for local businesses. ${contextLine}
Read the attached image of an existing catalog, menu board, rate card, or price list carefully.
Extract EVERY visible category and item with its exact visible name and price.
Rules:
- Do NOT invent items or prices that are not visible in the image.
- Group items into clean categories matching the headings in the image (e.g., "Cones", "Cups", "Sundaes", "Starters", "Main Course", "Beverages"). If no headings exist, pick sensible categories based on the items.
- For "priceInr", output an integer number (strip currency symbols like ₹, Rs., /-, $). If an item has two sizes on one line (e.g. "S 80 / L 120"), create separate items or pick the base price and note sizes in "description".
- Keep "description" concise (flavors, quantity, or ingredients visible, or "" if none).
Return ONLY valid JSON matching this exact structure:
{
  "categories": ["Category 1", "Category 2"],
  "items": [
    {
      "name": "Item Name",
      "category": "Category 1",
      "priceInr": 120,
      "description": "Optional visible details"
    }
  ],
  "notes": "Brief 1-sentence summary of what was scanned"
}`;

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      geminiModel
    )}:generateContent?key=${encodeURIComponent(geminiKey)}`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: safeMime,
                  data: cleanBase64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json(
        { error: `Gemini Vision error (${res.status}): ${errText.slice(0, 180)}` },
        { status: 502 }
      );
    }

    const json = await res.json();
    const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return NextResponse.json(
        { error: 'Gemini did not return structured catalog text. Try a clearer photo.' },
        { status: 422 }
      );
    }

    const parsedJson = JSON.parse(rawText);
    const normalized = normalizeExtractedCatalog(parsedJson);

    if (normalized.items.length === 0) {
      return NextResponse.json(
        { error: 'No menu items or prices could be read from this image. Please try a clearer, well-lit photo.' },
        { status: 422 }
      );
    }

    return NextResponse.json({
      success: true,
      model: geminiModel,
      ...normalized,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to scan catalog photo' },
      { status: 500 }
    );
  }
}
