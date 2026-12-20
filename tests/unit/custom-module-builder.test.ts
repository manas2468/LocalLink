import { describe, expect, it } from 'vitest';
import {
  buildFallbackCustomBlueprint,
  computeModuleSummaryMetrics,
  computeRowMetric,
  isCustomModuleConfig,
  isCustomModuleId,
  normalizeCustomModuleBlueprint,
} from '@/lib/modules/custom-builder';

describe('AI Custom Module Blueprint Builder', () => {
  it('builds interactive Staff Attendance Tracker for attendance prompts', () => {
    const bp = buildFallbackCustomBlueprint('track daily staff attendance and shifts', 'Aura Salon');
    expect(isCustomModuleId(bp.id)).toBe(true);
    expect(isCustomModuleConfig(bp)).toBe(true);
    expect(bp.visibility).toBe('admin_only');
    expect(bp.quickActions.some((a) => a.newValue === 'Present')).toBe(true);
    expect(bp.quickActions.some((a) => a.newValue === 'Absent')).toBe(true);

    const kpis = computeModuleSummaryMetrics(bp);
    expect(kpis.find((k) => k.label === 'Present')?.value).toBe('2');
  });

  it('builds Monthly Staff Salary module with safe computed Net Salary arithmetic', () => {
    const bp = buildFallbackCustomBlueprint('staff salary payroll with bonus and advance deduction');
    expect(bp.visibility).toBe('admin_only');
    expect(bp.computedColumn).toBeDefined();

    const row = { baseSalary: 20000, bonus: 2500, deductions: 1000 };
    expect(computeRowMetric(row, bp.computedColumn)).toBe(21500);

    const kpis = computeModuleSummaryMetrics(bp);
    // Starter rows: (18000+1500-0) + (12000+500-1000) = 19500 + 11500 = 31000
    expect(kpis.find((k) => k.label === 'Net Payroll')?.value).toBe('₹31,000');
  });

  it('builds public storefront_form modules for customer request prompts', () => {
    const bp = buildFallbackCustomBlueprint('custom repair warranty claim form for customers');
    expect(bp.visibility).toBe('storefront_form');
    expect(bp.fields.some((f) => f.key === 'customerName')).toBe(true);
  });

  it('normalizes malformed AI output safely into valid schema', () => {
    const normalized = normalizeCustomModuleBlueprint(
      {
        name: 'Custom VIP Waitlist',
        visibility: 'storefront_display',
        fields: [
          { key: '123bad key!', label: 'Guest', type: 'weird_type', required: true },
          { key: 'tier', label: 'Tier', type: 'select', options: [] },
        ],
        entries: [{ f_123bad_key_: 'Rohan' }],
      },
      'VIP waitlist'
    );

    expect(normalized.isCustomModule).toBe(true);
    expect(normalized.fields[0].key).toMatch(/^[a-zA-Z_]/);
    expect(normalized.fields[0].type).toBe('text');
    // Select without options degrades safely to text
    expect(normalized.fields[1].type).toBe('text');
  });
});
