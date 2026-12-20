// ============================================================
// LocalLink — API: AI Custom Module Builder (/api/ai/create-module)
// Converts any merchant plain-English description (e.g. Staff Attendance,
// Monthly Staff Salary & Advance, Warranty Claim Form) into a typed
// interactive CustomModuleBlueprint via Gemini (with smart fallback), and
// saves it straight into tenant_modules for immediate use.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { getDemoDatabase } from '@/lib/services/demo';
import { listTenantsFromSource } from '@/lib/services/supabase';
import { getSessionFromRequest, isTenantOwnedBySession } from '@/lib/services/auth-server';
import {
  CustomModuleBlueprint,
  buildFallbackCustomBlueprint,
  normalizeCustomModuleBlueprint,
} from '@/lib/modules/custom-builder';

export const dynamic = 'force-dynamic';

const createModuleSchema = z.object({
  prompt: z.string().min(4, 'Describe the feature or module you want to create').max(600),
  tenantId: z.string().optional(),
  businessName: z.string().optional(),
  businessCategory: z.string().optional(),
  saveToStore: z.boolean().default(true),
});

async function generateBlueprintWithGemini(params: {
  prompt: string;
  businessName?: string;
  businessCategory?: string;
}): Promise<{ blueprint: CustomModuleBlueprint; usedAi: boolean }> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const geminiModel = process.env.GEMINI_MODEL?.trim() || 'gemini-3.1-flash-lite';

  if (!geminiKey) {
    return {
      blueprint: buildFallbackCustomBlueprint(params.prompt, params.businessName),
      usedAi: false,
    };
  }

  const businessContext = params.businessName
    ? `Business: "${params.businessName}" (${params.businessCategory || 'Local Business'}).`
    : 'Business: Local SMB storefront.';

  const systemPrompt = `You are Snap Shopp AI Module Architect.
A local business owner wants to create a custom interactive software module for their business platform.
${businessContext}
User Request: "${params.prompt}"

Design a complete, practical interactive module JSON schema matching this exact structure:
{
  "name": "Short clear module title (2-5 words, e.g. Staff Attendance Tracker)",
  "description": "1 concise sentence explaining what this feature does.",
  "visibility": "admin_only" | "storefront_display" | "storefront_form",
  "category": "operations" | "finance" | "customer" | "scheduling",
  "itemLabel": "Singular entry label (e.g. Staff Member, Payslip, Expense, Request)",
  "ctaLabel": "Submit button text if storefront_form (optional)",
  "fields": [
    {
      "key": "camelCaseKey",
      "label": "Field Label",
      "type": "text" | "number" | "currency" | "date" | "select" | "checkbox" | "textarea",
      "required": true,
      "options": ["Only when type is select"],
      "placeholder": "Short helpful hint"
    }
  ],
  "quickActions": [
    {
      "id": "mark_done",
      "label": "Short Button Text",
      "fieldKey": "must match one of fields[].key",
      "newValue": "exact string/boolean value to set on click",
      "tone": "emerald" | "indigo" | "red" | "slate"
    }
  ],
  "computedColumn": {
    "label": "Optional calculated column (e.g. Net Salary)",
    "addFields": ["must match numeric/currency field keys"],
    "subtractFields": ["optional numeric/currency field keys to subtract"],
    "prefix": "₹"
  },
  "summaryMetrics": [
    {
      "label": "KPI Title",
      "aggregation": "count" | "sum" | "count_where" | "sum_computed",
      "fieldKey": "required for sum or count_where",
      "equalsValue": "required for count_where",
      "prefix": "₹ or empty"
    }
  ],
  "entries": [
    { "matching_keys": "1-2 helpful starter example rows (only if not storefront_form)" }
  ]
}

Critical Rules:
1. Choose "visibility": "admin_only" for internal business/HR/back-office tools like Staff Attendance, Salary/Payroll, Inventory Cost, Vendor Khata, or Expenses.
2. Choose "visibility": "storefront_form" when the owner asks for a customer-facing request/booking/warranty/enquiry form on their public site.
3. Choose "visibility": "storefront_display" when displaying public schedules, rate tables, daily specials, or notices to storefront visitors.
4. Keep fields between 3 and 7 practical inputs. For monetary values in India, use type "currency". For statuses like Present/Absent/Paid/Pending, use type "select" with options AND matching quickActions so the owner can update rows in 1 click!
5. Include "computedColumn" only when arithmetic makes sense (e.g. baseSalary + bonus - deductions for Salary, or qty * unitPrice isn't addition so omit for multiplication).
6. Return ONLY valid JSON — no markdown, no code fences, no explanation.`;

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      geminiModel
    )}:generateContent?key=${encodeURIComponent(geminiKey)}`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: systemPrompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      return {
        blueprint: buildFallbackCustomBlueprint(params.prompt, params.businessName),
        usedAi: false,
      };
    }

    const json = await res.json();
    const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    if (!cleaned) {
      return {
        blueprint: buildFallbackCustomBlueprint(params.prompt, params.businessName),
        usedAi: false,
      };
    }

    const parsedJson = JSON.parse(cleaned);
    return {
      blueprint: normalizeCustomModuleBlueprint(parsedJson, params.prompt),
      usedAi: true,
    };
  } catch {
    return {
      blueprint: buildFallbackCustomBlueprint(params.prompt, params.businessName),
      usedAi: false,
    };
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { error: 'Please sign in as a merchant before creating custom modules' },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = createModuleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid module description' },
        { status: 400 }
      );
    }

    const { prompt, tenantId, businessName, businessCategory, saveToStore } = parsed.data;

    let resolvedTenantName = businessName;
    let resolvedCategory = businessCategory;

    if (tenantId) {
      const { tenants } = await listTenantsFromSource({ includeUnapproved: true });
      const target = tenants.find((t) => t.id === tenantId);
      if (!target || !isTenantOwnedBySession(target, session)) {
        return NextResponse.json(
          { error: 'Forbidden: you do not own this business' },
          { status: 403 }
        );
      }
      resolvedTenantName = target.name;
      resolvedCategory = target.category;
    }

    const { blueprint, usedAi } = await generateBlueprintWithGemini({
      prompt,
      businessName: resolvedTenantName,
      businessCategory: resolvedCategory,
    });

    let savedToStore = false;
    if (saveToStore && tenantId) {
      const demoDb = getDemoDatabase();
      const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
      const useSupabase = !isDemo && isSupabaseConfigured();

      if (useSupabase) {
        const client = getServiceRoleClient();
        const { error } = await client.from('tenant_modules').upsert(
          {
            tenant_id: tenantId,
            module_id: blueprint.id,
            enabled: true,
            config: blueprint,
            sort_order: 100,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'tenant_id,module_id' }
        );
        if (error) throw error;
      }

      const list = demoDb.tenantModules[tenantId] || [];
      list.push({
        id: `tm-${tenantId}-${blueprint.id}`,
        tenant_id: tenantId,
        module_id: blueprint.id,
        enabled: true,
        config: blueprint,
        sort_order: list.length + 1,
      });
      demoDb.tenantModules[tenantId] = list;
      savedToStore = true;
    }

    return NextResponse.json({
      success: true,
      moduleId: blueprint.id,
      blueprint,
      usedAi,
      savedToStore,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to build custom module' },
      { status: 500 }
    );
  }
}
