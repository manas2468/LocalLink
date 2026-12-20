'use client';

// ============================================================
// Snap Shopp — Interactive Custom AI Module Workspace (Admin)
// Renders live KPI summaries, 1-click row actions (Present/Absent,
// Paid/Pending), computed formulas (Net Salary), add/edit/delete
// entries, CSV export, and visibility switcher.
// ============================================================

import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import {
  CustomModuleBlueprint,
  CustomModuleField,
  CustomModuleVisibility,
  computeModuleSummaryMetrics,
  computeRowMetric,
  sanitizeFieldKey,
} from '@/lib/modules/custom-builder';
import { toast } from '@/stores/toastStore';
import {
  Check,
  Download,
  Eye,
  Lock,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';

interface CustomModuleWorkspaceProps {
  tenantSlug: string;
  moduleId: string;
  blueprint: CustomModuleBlueprint;
  onSaveBlueprint: (moduleId: string, nextBlueprint: CustomModuleBlueprint) => Promise<void>;
  onDeleteCustomModule?: (moduleId: string) => Promise<void>;
  onClose?: () => void;
}

function defaultValueForField(field: CustomModuleField): any {
  if (field.type === 'number' || field.type === 'currency') return '';
  if (field.type === 'checkbox') return false;
  if (field.type === 'date') return new Date().toISOString().slice(0, 10);
  if (field.type === 'select' && field.options?.length) return field.options[0];
  return '';
}

function buildEmptyDraft(fields: CustomModuleField[]): Record<string, any> {
  const row: Record<string, any> = {};
  for (const f of fields) {
    row[f.key] = defaultValueForField(f);
  }
  return row;
}

export function CustomModuleWorkspace({
  tenantSlug,
  moduleId,
  blueprint,
  onSaveBlueprint,
  onDeleteCustomModule,
  onClose,
}: CustomModuleWorkspaceProps) {
  const [bp, setBp] = useState<CustomModuleBlueprint>(blueprint);
  const [newRow, setNewRow] = useState<Record<string, any>>(() => buildEmptyDraft(blueprint.fields));
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Record<string, any>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [showAddColumn, setShowAddColumn] = useState(false);
  const [newColLabel, setNewColLabel] = useState('');
  const [newColType, setNewColType] = useState<CustomModuleField['type']>('text');
  const [newColOptions, setNewColOptions] = useState('');

  useEffect(() => {
    setBp(blueprint);
    setNewRow((prev) => {
      const defaults = buildEmptyDraft(blueprint.fields);
      return { ...defaults, ...prev };
    });
  }, [blueprint]);

  const metrics = useMemo(() => computeModuleSummaryMetrics(bp), [bp]);

  const persistBlueprint = async (next: CustomModuleBlueprint, message?: string) => {
    setBp(next);
    setSaving(true);
    try {
      await onSaveBlueprint(moduleId, next);
      if (message) toast.success(message);
    } finally {
      setSaving(false);
    }
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    for (const f of bp.fields) {
      if (f.required && (newRow[f.key] === undefined || String(newRow[f.key]).trim() === '')) {
        toast.error(`Please fill in "${f.label}"`);
        return;
      }
    }

    const row: Record<string, any> = {
      id: `entry-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    for (const f of bp.fields) {
      if (f.type === 'number' || f.type === 'currency') {
        row[f.key] = Number(newRow[f.key] || 0);
      } else if (f.type === 'checkbox') {
        row[f.key] = Boolean(newRow[f.key]);
      } else {
        row[f.key] = newRow[f.key] ?? '';
      }
    }

    const next: CustomModuleBlueprint = {
      ...bp,
      entries: [row, ...(bp.entries || [])],
    };
    setNewRow(buildEmptyDraft(bp.fields));
    await persistBlueprint(next, `${bp.itemLabel || 'Entry'} saved!`);
  };

  const handleQuickAction = async (entryId: string, fieldKey: string, newValue: any) => {
    const nextEntries = (bp.entries || []).map((row) =>
      row.id === entryId ? { ...row, [fieldKey]: newValue } : row
    );
    await persistBlueprint({ ...bp, entries: nextEntries });
  };

  const handleDeleteEntry = async (entryId: string) => {
    const nextEntries = (bp.entries || []).filter((row) => row.id !== entryId);
    await persistBlueprint({ ...bp, entries: nextEntries }, 'Entry deleted');
  };

  const handleSaveEditedEntry = async () => {
    if (!editingEntryId) return;
    const nextEntries = (bp.entries || []).map((row) => {
      if (row.id !== editingEntryId) return row;
      const updated: Record<string, any> = { ...row };
      for (const f of bp.fields) {
        if (f.type === 'number' || f.type === 'currency') {
          updated[f.key] = Number(editDraft[f.key] || 0);
        } else if (f.type === 'checkbox') {
          updated[f.key] = Boolean(editDraft[f.key]);
        } else {
          updated[f.key] = editDraft[f.key] ?? '';
        }
      }
      return updated;
    });
    setEditingEntryId(null);
    await persistBlueprint({ ...bp, entries: nextEntries }, 'Entry updated!');
  };

  const handleVisibilityChange = async (visibility: CustomModuleVisibility) => {
    await persistBlueprint(
      { ...bp, visibility },
      visibility === 'admin_only'
        ? 'Set to Admin Only (hidden from customers)'
        : visibility === 'storefront_form'
        ? 'Published as customer form on your storefront'
        : 'Published as display section on your storefront'
    );
  };

  const handleAddColumn = async () => {
    if (!newColLabel.trim()) return;
    const key = sanitizeFieldKey(newColLabel, bp.fields.length);
    if (bp.fields.some((f) => f.key === key)) {
      toast.error('A column with that name already exists');
      return;
    }
    const field: CustomModuleField = {
      key,
      label: newColLabel.trim().slice(0, 45),
      type: newColType,
      options:
        newColType === 'select'
          ? newColOptions
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined,
    };
    const next: CustomModuleBlueprint = {
      ...bp,
      fields: [...bp.fields, field],
    };
    setNewColLabel('');
    setNewColOptions('');
    setShowAddColumn(false);
    await persistBlueprint(next, `Added "${field.label}" column`);
  };

  const handleExportCsv = () => {
    const headers = [...bp.fields.map((f) => f.label)];
    if (bp.computedColumn) headers.push(bp.computedColumn.label);

    const escapeCsv = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = (bp.entries || []).map((row) => {
      const cols = bp.fields.map((f) => escapeCsv(row[f.key]));
      if (bp.computedColumn) {
        cols.push(escapeCsv(computeRowMetric(row, bp.computedColumn)));
      }
      return cols.join(',');
    });
    const csv = [headers.map(escapeCsv).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${moduleId}-${tenantSlug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('CSV exported cleanly!');
  };

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = Array.isArray(bp.entries) ? bp.entries : [];
    if (!q) return list;
    return list.filter((row) =>
      bp.fields.some((f) => String(row[f.key] ?? '').toLowerCase().includes(q))
    );
  }, [bp.entries, bp.fields, searchQuery]);

  const toneClass = (tone?: string) => {
    if (tone === 'emerald') return 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100';
    if (tone === 'red') return 'bg-red-50 border-red-200 text-red-700 hover:bg-red-100';
    if (tone === 'slate') return 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200';
    return 'bg-[#F5F3EE] border-[#0F0F0F]/30 text-[#0F0F0F] hover:bg-[#C8F53C] hover:border-[#0F0F0F]';
  };

  const renderFieldInput = (
    field: CustomModuleField,
    val: any,
    onChange: (next: any) => void
  ) => {
    const baseCls =
      'w-full px-3.5 py-2 rounded-xl border-[1.5px] border-[#0F0F0F]/25 focus:border-[#0F0F0F] text-xs font-semibold text-[#0F0F0F] bg-white outline-none';

    if (field.type === 'select' && field.options?.length) {
      return (
        <select value={val ?? field.options[0]} onChange={(e) => onChange(e.target.value)} className={baseCls}>
          {field.options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      );
    }

    if (field.type === 'textarea') {
      return (
        <textarea
          value={val ?? ''}
          onChange={(e) => onChange(e.target.value)}
          rows={2}
          placeholder={field.placeholder || field.label}
          className={baseCls}
        />
      );
    }

    if (field.type === 'checkbox') {
      return (
        <label className="inline-flex items-center gap-2 py-2 text-xs font-semibold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(val)}
            onChange={(e) => onChange(e.target.checked)}
            className="w-4 h-4 accent-[#0F0F0F] rounded"
          />
          <span>Yes</span>
        </label>
      );
    }

    return (
      <input
        type={
          field.type === 'date'
            ? 'date'
            : field.type === 'number' || field.type === 'currency'
            ? 'number'
            : 'text'
        }
        value={val ?? ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder={field.placeholder || field.label}
        className={baseCls}
      />
    );
  };

  return (
    <div
      id={`editor-${moduleId}`}
      className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-4 sm:p-5 flex flex-col gap-4"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-[#0F0F0F]/15 pb-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#D9D2FF] border border-[#0F0F0F] text-[10px] font-bold text-[#0F0F0F] uppercase">
              <Sparkles className="w-3 h-3" /> AI Custom Module
            </span>
            <h3 className="font-display font-bold text-sm sm:text-base text-[#0F0F0F]">{bp.name}</h3>
            {saving && <span className="text-[10px] font-bold text-[#0F0F0F]">Saving...</span>}
          </div>
          <p className="text-xs text-[#5E5C56] mt-0.5">{bp.description}</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={bp.visibility}
            onChange={(e) => void handleVisibilityChange(e.target.value as CustomModuleVisibility)}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-[11px] font-bold text-slate-700 bg-slate-50 outline-none"
            title="Control whether this module stays private in Admin or appears on your customer storefront"
          >
            <option value="admin_only">Admin Only (Private)</option>
            <option value="storefront_display">Public Storefront Display</option>
            <option value="storefront_form">Public Storefront Form</option>
          </select>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-700"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>

          {onDeleteCustomModule && (
            <button
              type="button"
              onClick={() => void onDeleteCustomModule(moduleId)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-[11px] font-bold text-red-700"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900"
              aria-label="Close custom module"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Visibility Indicator */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px]">
        <span className="flex items-center gap-1.5 font-semibold text-slate-700">
          {bp.visibility === 'admin_only' ? (
            <>
              <Lock className="w-3.5 h-3.5 text-slate-500" />
              <span>Private Back-Office Workspace (Hidden from storefront customers)</span>
            </>
          ) : (
            <>
              <Eye className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                Visible on your storefront as{' '}
                <b>{bp.visibility === 'storefront_form' ? 'Interactive Customer Form' : 'Public Section'}</b>
              </span>
            </>
          )}
        </span>
        <button
          type="button"
          onClick={() => setShowAddColumn((s) => !s)}
          className="text-[11px] font-bold text-[#0F0F0F] underline shrink-0"
        >
          {showAddColumn ? 'Cancel Column' : '+ Add Field / Column'}
        </button>
      </div>

      {/* Optional Add Column Strip */}
      {showAddColumn && (
        <div className="p-3 bg-[#D9D2FF] border-[1.5px] border-[#0F0F0F] rounded-2xl grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
          <div>
            <label className="text-[10px] font-bold text-[#0F0F0F] uppercase">Column Label</label>
            <input
              value={newColLabel}
              onChange={(e) => setNewColLabel(e.target.value)}
              placeholder="e.g. Overtime Hours"
              className="mt-1 w-full px-3 py-2 rounded-xl border-[1.5px] border-[#0F0F0F] text-xs font-semibold bg-white outline-none"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-[#0F0F0F] uppercase">Field Type</label>
            <select
              value={newColType}
              onChange={(e) => setNewColType(e.target.value as CustomModuleField['type'])}
              className="mt-1 w-full px-3 py-2 rounded-xl border-[1.5px] border-[#0F0F0F] text-xs font-semibold bg-white outline-none"
            >
              <option value="text">Text</option>
              <option value="number">Number</option>
              <option value="currency">Currency (₹)</option>
              <option value="date">Date</option>
              <option value="select">Dropdown Options</option>
              <option value="checkbox">Checkbox</option>
            </select>
          </div>
          {newColType === 'select' && (
            <div>
              <label className="text-[10px] font-bold text-[#0F0F0F] uppercase">Options (comma-separated)</label>
              <input
                value={newColOptions}
                onChange={(e) => setNewColOptions(e.target.value)}
                placeholder="Option A, Option B"
                className="mt-1 w-full px-3 py-2 rounded-xl border-[1.5px] border-[#0F0F0F] text-xs font-semibold bg-white outline-none"
              />
            </div>
          )}
          <Button type="button" size="sm" variant="primary" onClick={() => void handleAddColumn()}>
            Add Column
          </Button>
        </div>
      )}

      {/* Live Summary KPIs */}
      {metrics.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {metrics.map((m) => (
            <div key={m.label} className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="text-[10px] font-bold text-slate-500 uppercase truncate">{m.label}</div>
              <div className="text-base font-extrabold text-slate-900 font-mono mt-0.5">{m.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* Dynamic Add Entry Form */}
      <form
        onSubmit={handleAddEntry}
        className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex flex-col gap-3"
      >
        <div className="text-xs font-bold text-slate-900">+ Add New {bp.itemLabel || 'Entry'}</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {bp.fields.map((field) => (
            <div key={field.key} className={field.type === 'textarea' ? 'sm:col-span-2 lg:col-span-3' : ''}>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">
                {field.label}
                {field.required && <span className="text-red-500 ml-0.5">*</span>}
              </label>
              {renderFieldInput(field, newRow[field.key], (val) =>
                setNewRow((prev) => ({ ...prev, [field.key]: val }))
              )}
            </div>
          ))}
        </div>
        <div className="flex justify-end">
          <Button type="submit" size="sm" variant="primary" isLoading={saving}>
            <Plus className="w-3.5 h-3.5 mr-1" />
            <span>Save {bp.itemLabel || 'Entry'}</span>
          </Button>
        </div>
      </form>

      {/* Search & Entries List */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-bold text-slate-800">
            Records ({filteredEntries.length})
          </span>
          {(bp.entries?.length || 0) > 2 && (
            <div className="relative w-full sm:w-60">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search records..."
                className="w-full pl-8 pr-3 py-1.5 rounded-full border-[1.5px] border-[#0F0F0F]/25 text-xs outline-none focus:border-[#0F0F0F]"
              />
            </div>
          )}
        </div>

        {filteredEntries.length === 0 ? (
          <div className="p-6 bg-[#F5F3EE] border border-dashed border-[#0F0F0F]/30 rounded-2xl text-center text-xs text-[#5E5C56]">
            No records yet. Use the form above to add your first {bp.itemLabel?.toLowerCase() || 'entry'}.
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {filteredEntries.map((row) => {
              const isEditing = editingEntryId === row.id;
              const computedVal = bp.computedColumn ? computeRowMetric(row, bp.computedColumn) : null;

              if (isEditing) {
                return (
                  <div
                    key={row.id}
                    className="p-3.5 bg-[#D9D2FF]/50 border-[1.5px] border-[#0F0F0F] rounded-2xl flex flex-col gap-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {bp.fields.map((field) => (
                        <div key={field.key}>
                          <label className="text-[11px] font-bold text-slate-700 block mb-1">
                            {field.label}
                          </label>
                          {renderFieldInput(field, editDraft[field.key], (val) =>
                            setEditDraft((prev) => ({ ...prev, [field.key]: val }))
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 justify-end">
                      <Button size="sm" variant="primary" isLoading={saving} onClick={() => void handleSaveEditedEntry()}>
                        <Check className="w-3.5 h-3.5 mr-1" /> Save
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setEditingEntryId(null)}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={row.id}
                  className="p-3.5 bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F]/20 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-[#0F0F0F] transition-colors"
                >
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-4 gap-y-1.5 flex-1">
                    {bp.fields.map((field) => {
                      const raw = row[field.key];
                      const display =
                        field.type === 'checkbox'
                          ? raw
                            ? 'Yes'
                            : 'No'
                          : field.type === 'currency'
                          ? `₹${Number(raw || 0).toLocaleString('en-IN')}`
                          : String(raw ?? '—') || '—';

                      return (
                        <div key={field.key} className="min-w-0">
                          <div className="text-[10px] font-bold text-[#5E5C56] uppercase truncate">
                            {field.label}
                          </div>
                          <div className="text-xs font-semibold text-[#0F0F0F] truncate">{display}</div>
                        </div>
                      );
                    })}

                    {bp.computedColumn && computedVal !== null && (
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold text-[#0F0F0F] uppercase truncate">
                          {bp.computedColumn.label}
                        </div>
                        <div className="text-xs font-mono font-extrabold text-[#0F0F0F]">
                          {bp.computedColumn.prefix || '₹'}
                          {computedVal.toLocaleString('en-IN')}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                    {bp.quickActions.map((act) => {
                      const isActive =
                        String(row[act.fieldKey] ?? '').toLowerCase() ===
                        String(act.newValue).toLowerCase();
                      return (
                        <button
                          key={act.id}
                          type="button"
                          onClick={() => void handleQuickAction(row.id, act.fieldKey, act.newValue)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-all ${
                            isActive
                              ? 'bg-slate-900 border-slate-900 text-white'
                              : toneClass(act.tone)
                          }`}
                        >
                          {isActive ? `✓ ${act.label}` : act.label}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => {
                        setEditingEntryId(row.id);
                        setEditDraft({ ...row });
                      }}
                      className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                      title="Edit record"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDeleteEntry(row.id)}
                      className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                      title="Delete record"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
