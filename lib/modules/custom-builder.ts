// ============================================================
// LocalLink — AI Custom Module Blueprint Engine
// Converts plain-English merchant descriptions (e.g. Staff Attendance,
// Monthly Salary & Payroll, Repair Intake, Expense Ledger) into typed,
// interactive, JSONB-persisted operational & storefront modules.
// ============================================================

export type CustomFieldType =
  | 'text'
  | 'number'
  | 'currency'
  | 'date'
  | 'select'
  | 'checkbox'
  | 'textarea';

export interface CustomModuleField {
  key: string;
  label: string;
  type: CustomFieldType;
  required?: boolean;
  options?: string[];
  placeholder?: string;
}

export interface CustomModuleAction {
  id: string;
  label: string;
  fieldKey: string;
  newValue: string | boolean | number;
  tone?: 'emerald' | 'indigo' | 'red' | 'slate';
}

export interface CustomModuleSummaryMetric {
  label: string;
  aggregation: 'count' | 'sum' | 'count_where' | 'sum_computed';
  fieldKey?: string;
  equalsValue?: string | boolean;
  prefix?: string;
}

export interface CustomModuleComputedColumn {
  label: string;
  addFields: string[];
  subtractFields?: string[];
  prefix?: string;
}

export type CustomModuleVisibility = 'admin_only' | 'storefront_display' | 'storefront_form';

export interface CustomModuleBlueprint {
  isCustomModule: true;
  id: string;
  name: string;
  description: string;
  visibility: CustomModuleVisibility;
  category: 'operations' | 'finance' | 'customer' | 'scheduling';
  itemLabel: string;
  ctaLabel?: string;
  fields: CustomModuleField[];
  quickActions: CustomModuleAction[];
  summaryMetrics: CustomModuleSummaryMetric[];
  computedColumn?: CustomModuleComputedColumn;
  entries: Record<string, any>[];
  createdAt: string;
}

const VALID_FIELD_TYPES = new Set<CustomFieldType>([
  'text',
  'number',
  'currency',
  'date',
  'select',
  'checkbox',
  'textarea',
]);

const VALID_VISIBILITIES = new Set<CustomModuleVisibility>([
  'admin_only',
  'storefront_display',
  'storefront_form',
]);

const VALID_CATEGORIES = new Set<CustomModuleBlueprint['category']>([
  'operations',
  'finance',
  'customer',
  'scheduling',
]);

export function isCustomModuleId(moduleId: string | undefined | null): boolean {
  return typeof moduleId === 'string' && moduleId.startsWith('custom_');
}

export function isCustomModuleConfig(config: unknown): config is CustomModuleBlueprint {
  return Boolean(
    config &&
      typeof config === 'object' &&
      (config as CustomModuleBlueprint).isCustomModule === true &&
      Array.isArray((config as CustomModuleBlueprint).fields)
  );
}

export function sanitizeFieldKey(raw: string, fallbackIndex: number): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  if (!cleaned) return `field_${fallbackIndex + 1}`;
  if (/^\d/.test(cleaned)) return `f_${cleaned}`;
  return cleaned.slice(0, 40);
}

export function generateCustomModuleId(name: string): string {
  const slug = String(name || 'module')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28);
  const rand = Math.random().toString(36).slice(2, 6);
  return `custom_${slug || 'feature'}_${rand}`;
}

export function computeRowMetric(
  row: Record<string, any>,
  computed?: CustomModuleComputedColumn
): number {
  if (!computed || !Array.isArray(computed.addFields)) return 0;
  let total = 0;
  for (const key of computed.addFields) {
    const val = Number(row?.[key] ?? 0);
    if (Number.isFinite(val)) total += val;
  }
  for (const key of computed.subtractFields || []) {
    const val = Number(row?.[key] ?? 0);
    if (Number.isFinite(val)) total -= val;
  }
  return Math.round(total * 100) / 100;
}

export function computeModuleSummaryMetrics(
  blueprint: CustomModuleBlueprint
): { label: string; value: string }[] {
  const entries = Array.isArray(blueprint.entries) ? blueprint.entries : [];
  const metrics = Array.isArray(blueprint.summaryMetrics) ? blueprint.summaryMetrics : [];

  return metrics.slice(0, 4).map((m) => {
    const prefix = m.prefix || '';
    if (m.aggregation === 'count') {
      return { label: m.label, value: `${prefix}${entries.length}` };
    }
    if (m.aggregation === 'count_where' && m.fieldKey) {
      const target = String(m.equalsValue ?? '').toLowerCase();
      const count = entries.filter(
        (r) => String(r?.[m.fieldKey!] ?? '').toLowerCase() === target
      ).length;
      return { label: m.label, value: `${prefix}${count}` };
    }
    if (m.aggregation === 'sum' && m.fieldKey) {
      const sum = entries.reduce((acc, r) => {
        const n = Number(r?.[m.fieldKey!] ?? 0);
        return acc + (Number.isFinite(n) ? n : 0);
      }, 0);
      return { label: m.label, value: `${prefix}${sum.toLocaleString('en-IN')}` };
    }
    if (m.aggregation === 'sum_computed' && blueprint.computedColumn) {
      const sum = entries.reduce((acc, r) => acc + computeRowMetric(r, blueprint.computedColumn), 0);
      return { label: m.label, value: `${prefix}${sum.toLocaleString('en-IN')}` };
    }
    return { label: m.label, value: `${prefix}${entries.length}` };
  });
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function normalizeCustomModuleBlueprint(
  raw: any,
  fallbackPrompt: string,
  fixedId?: string
): CustomModuleBlueprint {
  const cleanName =
    typeof raw?.name === 'string' && raw.name.trim()
      ? raw.name.trim().slice(0, 60)
      : fallbackPrompt.trim().slice(0, 50) || 'Custom Business Module';

  const id = fixedId && isCustomModuleId(fixedId) ? fixedId : generateCustomModuleId(cleanName);

  const rawFields: any[] = Array.isArray(raw?.fields) ? raw.fields : [];
  const usedKeys = new Set<string>();
  const fields: CustomModuleField[] = [];

  for (let i = 0; i < Math.min(rawFields.length, 10); i++) {
    const f = rawFields[i];
    if (!f || typeof f !== 'object') continue;
    let key = sanitizeFieldKey(f.key || f.label || `field_${i + 1}`, i);
    while (usedKeys.has(key)) {
      key = `${key}_${i + 1}`;
    }
    usedKeys.add(key);

    const type: CustomFieldType = VALID_FIELD_TYPES.has(f.type) ? f.type : 'text';
    const label =
      typeof f.label === 'string' && f.label.trim() ? f.label.trim().slice(0, 50) : key;
    const options =
      type === 'select' && Array.isArray(f.options)
        ? f.options.map((o: unknown) => String(o).trim()).filter(Boolean).slice(0, 12)
        : undefined;

    fields.push({
      key,
      label,
      type: type === 'select' && (!options || options.length === 0) ? 'text' : type,
      required: Boolean(f.required),
      options: options && options.length > 0 ? options : undefined,
      placeholder: typeof f.placeholder === 'string' ? f.placeholder.slice(0, 60) : undefined,
    });
  }

  if (fields.length === 0) {
    fields.push(
      { key: 'title', label: 'Title / Name', type: 'text', required: true },
      { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Done', 'Pending'] },
      { key: 'notes', label: 'Notes', type: 'text' }
    );
  }

  const fieldKeySet = new Set(fields.map((f) => f.key));

  const visibility: CustomModuleVisibility = VALID_VISIBILITIES.has(raw?.visibility)
    ? raw.visibility
    : 'admin_only';

  const category: CustomModuleBlueprint['category'] = VALID_CATEGORIES.has(raw?.category)
    ? raw.category
    : 'operations';

  const quickActions: CustomModuleAction[] = (Array.isArray(raw?.quickActions) ? raw.quickActions : [])
    .filter((a: any) => a && typeof a.label === 'string' && fieldKeySet.has(a.fieldKey))
    .slice(0, 4)
    .map((a: any, idx: number) => ({
      id: sanitizeFieldKey(a.id || a.label || `action_${idx}`, idx),
      label: String(a.label).trim().slice(0, 28),
      fieldKey: String(a.fieldKey),
      newValue:
        typeof a.newValue === 'boolean' || typeof a.newValue === 'number'
          ? a.newValue
          : String(a.newValue ?? '').slice(0, 40),
      tone: ['emerald', 'indigo', 'red', 'slate'].includes(a.tone) ? a.tone : 'indigo',
    }));

  const summaryMetrics: CustomModuleSummaryMetric[] = (
    Array.isArray(raw?.summaryMetrics) ? raw.summaryMetrics : []
  )
    .filter((m: any) => m && typeof m.label === 'string')
    .slice(0, 4)
    .map((m: any) => ({
      label: String(m.label).trim().slice(0, 36),
      aggregation: ['count', 'sum', 'count_where', 'sum_computed'].includes(m.aggregation)
        ? m.aggregation
        : 'count',
      fieldKey: typeof m.fieldKey === 'string' && fieldKeySet.has(m.fieldKey) ? m.fieldKey : undefined,
      equalsValue: m.equalsValue,
      prefix: typeof m.prefix === 'string' ? m.prefix.slice(0, 4) : '',
    }));

  if (summaryMetrics.length === 0) {
    summaryMetrics.push({ label: `Total ${raw?.itemLabel || 'Entries'}`, aggregation: 'count' });
  }

  let computedColumn: CustomModuleComputedColumn | undefined;
  if (raw?.computedColumn && Array.isArray(raw.computedColumn.addFields)) {
    const addFields = raw.computedColumn.addFields.filter((k: unknown) =>
      fieldKeySet.has(String(k))
    );
    const subtractFields = (raw.computedColumn.subtractFields || []).filter((k: unknown) =>
      fieldKeySet.has(String(k))
    );
    if (addFields.length > 0) {
      computedColumn = {
        label: String(raw.computedColumn.label || 'Net Total').slice(0, 32),
        addFields,
        subtractFields,
        prefix: typeof raw.computedColumn.prefix === 'string' ? raw.computedColumn.prefix.slice(0, 4) : '₹',
      };
    }
  }

  const entries: Record<string, any>[] = (Array.isArray(raw?.entries) ? raw.entries : [])
    .filter((e: any) => e && typeof e === 'object')
    .slice(0, 25)
    .map((e: any, idx: number) => {
      const cleanRow: Record<string, any> = {
        id: typeof e.id === 'string' && e.id ? e.id : `entry-${Date.now()}-${idx}`,
      };
      for (const f of fields) {
        if (e[f.key] !== undefined) {
          cleanRow[f.key] = e[f.key];
        } else if (f.type === 'number' || f.type === 'currency') {
          cleanRow[f.key] = 0;
        } else if (f.type === 'checkbox') {
          cleanRow[f.key] = false;
        } else if (f.type === 'date') {
          cleanRow[f.key] = todayIsoDate();
        } else if (f.type === 'select' && f.options?.[0]) {
          cleanRow[f.key] = f.options[0];
        } else {
          cleanRow[f.key] = '';
        }
      }
      return cleanRow;
    });

  return {
    isCustomModule: true,
    id,
    name: cleanName,
    description:
      typeof raw?.description === 'string' && raw.description.trim()
        ? raw.description.trim().slice(0, 180)
        : `Custom AI module created for: ${fallbackPrompt.slice(0, 100)}`,
    visibility,
    category,
    itemLabel:
      typeof raw?.itemLabel === 'string' && raw.itemLabel.trim()
        ? raw.itemLabel.trim().slice(0, 30)
        : 'Entry',
    ctaLabel: typeof raw?.ctaLabel === 'string' ? raw.ctaLabel.trim().slice(0, 30) : undefined,
    fields,
    quickActions,
    summaryMetrics,
    computedColumn,
    entries,
    createdAt: typeof raw?.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
  };
}

/**
 * Deterministic fallback blueprint builder for common SMB workflows when AI is
 * rate-limited or offline (Staff Attendance, Salary/Payroll, Expenses, Custom Forms, etc.).
 */
export function buildFallbackCustomBlueprint(
  prompt: string,
  businessName?: string
): CustomModuleBlueprint {
  const lower = prompt.toLowerCase();
  const today = todayIsoDate();
  const monthLabel = new Date().toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });

  if (/\b(attend|attendance|checkin|check-in|present|absent|roster|shift)\b/.test(lower)) {
    return normalizeCustomModuleBlueprint(
      {
        name: 'Staff Attendance Tracker',
        description: `Mark daily attendance, shifts, and half-days for your team at ${businessName || 'your store'}.`,
        visibility: 'admin_only',
        category: 'operations',
        itemLabel: 'Staff Record',
        fields: [
          { key: 'staffName', label: 'Staff Name', type: 'text', required: true, placeholder: 'Aarav Sharma' },
          { key: 'role', label: 'Role', type: 'text', placeholder: 'Stylist / Cashier' },
          { key: 'shift', label: 'Shift', type: 'select', options: ['Morning (9 AM - 5 PM)', 'Evening (1 PM - 9 PM)', 'Full Day'] },
          { key: 'date', label: 'Date', type: 'date', required: true },
          { key: 'status', label: 'Attendance', type: 'select', options: ['Present', 'Half Day', 'Absent', 'Leave'], required: true },
          { key: 'notes', label: 'Check-In / Notes', type: 'text', placeholder: 'On time at 9:05 AM' },
        ],
        quickActions: [
          { id: 'present', label: 'Present', fieldKey: 'status', newValue: 'Present', tone: 'emerald' },
          { id: 'half', label: 'Half Day', fieldKey: 'status', newValue: 'Half Day', tone: 'indigo' },
          { id: 'absent', label: 'Absent', fieldKey: 'status', newValue: 'Absent', tone: 'red' },
        ],
        summaryMetrics: [
          { label: 'Total Staff', aggregation: 'count' },
          { label: 'Present', aggregation: 'count_where', fieldKey: 'status', equalsValue: 'Present' },
          { label: 'Half Day', aggregation: 'count_where', fieldKey: 'status', equalsValue: 'Half Day' },
          { label: 'Absent', aggregation: 'count_where', fieldKey: 'status', equalsValue: 'Absent' },
        ],
        entries: [
          {
            id: 'att-1',
            staffName: 'Riya Patel',
            role: 'Lead Specialist',
            shift: 'Morning (9 AM - 5 PM)',
            date: today,
            status: 'Present',
            notes: 'Checked in at 9:00 AM',
          },
          {
            id: 'att-2',
            staffName: 'Karan Verma',
            role: 'Store Assistant',
            shift: 'Full Day',
            date: today,
            status: 'Present',
            notes: 'Front desk',
          },
        ],
      },
      prompt
    );
  }

  if (/\b(salary|payroll|wage|payout|bonus|deduction|advance|payslip)\b/.test(lower)) {
    return normalizeCustomModuleBlueprint(
      {
        name: 'Staff Salary & Payroll',
        description: `Calculate monthly base salary, bonuses, advances/deductions, and track payout status.`,
        visibility: 'admin_only',
        category: 'finance',
        itemLabel: 'Payslip',
        fields: [
          { key: 'employeeName', label: 'Employee Name', type: 'text', required: true, placeholder: 'Neha Singh' },
          { key: 'role', label: 'Role', type: 'text', placeholder: 'Manager' },
          { key: 'month', label: 'Pay Month', type: 'text', placeholder: monthLabel },
          { key: 'baseSalary', label: 'Base Salary', type: 'currency', required: true },
          { key: 'bonus', label: 'Bonus / Overtime', type: 'currency' },
          { key: 'deductions', label: 'Advance / Deductions', type: 'currency' },
          { key: 'paymentStatus', label: 'Payout Status', type: 'select', options: ['Pending', 'Paid'], required: true },
          { key: 'paidDate', label: 'Paid Date', type: 'date' },
        ],
        quickActions: [
          { id: 'paid', label: 'Mark Paid', fieldKey: 'paymentStatus', newValue: 'Paid', tone: 'emerald' },
          { id: 'pending', label: 'Set Pending', fieldKey: 'paymentStatus', newValue: 'Pending', tone: 'slate' },
        ],
        computedColumn: {
          label: 'Net Salary',
          addFields: ['baseSalary', 'bonus'],
          subtractFields: ['deductions'],
          prefix: '₹',
        },
        summaryMetrics: [
          { label: 'Total Staff', aggregation: 'count' },
          { label: 'Net Payroll', aggregation: 'sum_computed', prefix: '₹' },
          { label: 'Paid', aggregation: 'count_where', fieldKey: 'paymentStatus', equalsValue: 'Paid' },
          { label: 'Pending', aggregation: 'count_where', fieldKey: 'paymentStatus', equalsValue: 'Pending' },
        ],
        entries: [
          {
            id: 'sal-1',
            employeeName: 'Riya Patel',
            role: 'Lead Specialist',
            month: monthLabel,
            baseSalary: 18000,
            bonus: 1500,
            deductions: 0,
            paymentStatus: 'Pending',
            paidDate: today,
          },
          {
            id: 'sal-2',
            employeeName: 'Karan Verma',
            role: 'Store Assistant',
            month: monthLabel,
            baseSalary: 12000,
            bonus: 500,
            deductions: 1000,
            paymentStatus: 'Paid',
            paidDate: today,
          },
        ],
      },
      prompt
    );
  }

  if (/\b(expense|ledger|khata|bill|vendor|purchase|spend|rent|utility)\b/.test(lower)) {
    return normalizeCustomModuleBlueprint(
      {
        name: 'Daily Expense & Khata Ledger',
        description: 'Track shop supplies, rent, utility bills, and vendor payouts cleanly.',
        visibility: 'admin_only',
        category: 'finance',
        itemLabel: 'Expense',
        fields: [
          { key: 'title', label: 'Expense Title', type: 'text', required: true, placeholder: 'Milk & Packaging' },
          { key: 'category', label: 'Category', type: 'select', options: ['Supplies', 'Rent & Utilities', 'Marketing', 'Maintenance', 'Other'] },
          { key: 'amount', label: 'Amount', type: 'currency', required: true },
          { key: 'date', label: 'Date', type: 'date', required: true },
          { key: 'status', label: 'Status', type: 'select', options: ['Paid', 'Unpaid'] },
        ],
        quickActions: [
          { id: 'paid', label: 'Mark Paid', fieldKey: 'status', newValue: 'Paid', tone: 'emerald' },
          { id: 'unpaid', label: 'Mark Unpaid', fieldKey: 'status', newValue: 'Unpaid', tone: 'red' },
        ],
        summaryMetrics: [
          { label: 'Entries', aggregation: 'count' },
          { label: 'Total Spend', aggregation: 'sum', fieldKey: 'amount', prefix: '₹' },
          { label: 'Unpaid', aggregation: 'count_where', fieldKey: 'status', equalsValue: 'Unpaid' },
        ],
        entries: [
          {
            id: 'exp-1',
            title: 'Monthly Supplies Stock',
            category: 'Supplies',
            amount: 2450,
            date: today,
            status: 'Paid',
          },
        ],
      },
      prompt
    );
  }

  if (/\b(warranty|repair|claim|complaint|request|form|submit|customer|feedback)\b/.test(lower)) {
    return normalizeCustomModuleBlueprint(
      {
        name: 'Customer Service & Claim Form',
        description: 'Let storefront customers submit requests directly to your admin dashboard.',
        visibility: 'storefront_form',
        category: 'customer',
        itemLabel: 'Submission',
        ctaLabel: 'Submit Request',
        fields: [
          { key: 'customerName', label: 'Your Name', type: 'text', required: true, placeholder: 'Enter your name' },
          { key: 'phone', label: 'Mobile Number', type: 'text', required: true, placeholder: '10-digit phone' },
          { key: 'subject', label: 'Item / Request Type', type: 'text', required: true, placeholder: 'Device / Order #123' },
          { key: 'details', label: 'Details', type: 'textarea', required: true, placeholder: 'Describe what you need' },
          { key: 'status', label: 'Status', type: 'select', options: ['New', 'In Review', 'Resolved'] },
        ],
        quickActions: [
          { id: 'review', label: 'In Review', fieldKey: 'status', newValue: 'In Review', tone: 'indigo' },
          { id: 'resolved', label: 'Resolved', fieldKey: 'status', newValue: 'Resolved', tone: 'emerald' },
        ],
        summaryMetrics: [
          { label: 'Requests', aggregation: 'count' },
          { label: 'New', aggregation: 'count_where', fieldKey: 'status', equalsValue: 'New' },
          { label: 'Resolved', aggregation: 'count_where', fieldKey: 'status', equalsValue: 'Resolved' },
        ],
        entries: [],
      },
      prompt
    );
  }

  // Generic operational tracker
  const words = prompt
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 4)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1));
  const title = words.length > 0 ? `${words.join(' ')} Module` : 'Custom Business Tracker';

  return normalizeCustomModuleBlueprint(
    {
      name: title,
      description: `Custom feature generated from: "${prompt.slice(0, 120)}"`,
      visibility: 'admin_only',
      category: 'operations',
      itemLabel: 'Record',
      fields: [
        { key: 'name', label: 'Title / Item', type: 'text', required: true, placeholder: 'Enter title' },
        { key: 'date', label: 'Date', type: 'date' },
        { key: 'status', label: 'Status', type: 'select', options: ['Pending', 'Active', 'Done'] },
        { key: 'notes', label: 'Details / Notes', type: 'text', placeholder: 'Optional details' },
      ],
      quickActions: [
        { id: 'active', label: 'Set Active', fieldKey: 'status', newValue: 'Active', tone: 'indigo' },
        { id: 'done', label: 'Mark Done', fieldKey: 'status', newValue: 'Done', tone: 'emerald' },
      ],
      summaryMetrics: [
        { label: 'Total Records', aggregation: 'count' },
        { label: 'Done', aggregation: 'count_where', fieldKey: 'status', equalsValue: 'Done' },
      ],
      entries: [
        {
          id: 'rec-1',
          name: 'Sample Record 1',
          date: today,
          status: 'Active',
          notes: 'Edit or add your own records above',
        },
      ],
    },
    prompt
  );
}
