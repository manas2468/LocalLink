'use client';

// ============================================================
// Snap Shopp — AI Custom Module Studio Creator
// Lets merchants describe any missing business feature in plain
// English and generates a working module + saves it to their store.
// ============================================================

import React, { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CustomModuleBlueprint } from '@/lib/modules/custom-builder';
import { toast } from '@/stores/toastStore';
import { Sparkles, Wand2 } from 'lucide-react';

interface AiCustomModuleCreatorProps {
  tenantId: string;
  businessName: string;
  businessCategory: string;
  onCreated: (moduleId: string, blueprint: CustomModuleBlueprint) => Promise<void> | void;
}

const EXAMPLE_PROMPTS = [
  {
    label: 'Staff Attendance',
    prompt: 'Daily staff attendance tracker to mark Present, Half Day, Absent, shift timing, date and notes.',
  },
  {
    label: 'Salary & Payroll',
    prompt: 'Monthly staff salary calculator with base salary, bonus, advance deductions, net pay and Paid/Pending toggle.',
  },
  {
    label: 'Expense Ledger',
    prompt: 'Daily shop expense and vendor khata tracker with amount, category, date and Paid/Unpaid status.',
  },
  {
    label: 'Customer Repair Form',
    prompt: 'Public storefront form where customers submit repair or warranty claim requests with phone, device and issue.',
  },
];

export function AiCustomModuleCreator({
  tenantId,
  businessName,
  businessCategory,
  onCreated,
}: AiCustomModuleCreatorProps) {
  const [prompt, setPrompt] = useState('');
  const [generating, setGenerating] = useState(false);

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = prompt.trim();
    if (cleaned.length < 4) {
      toast.error('Please describe the feature or module you want AI to build');
      return;
    }

    setGenerating(true);
    try {
      const res = await fetch('/api/ai/create-module', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: cleaned,
          tenantId,
          businessName,
          businessCategory,
          saveToStore: true,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.blueprint) {
        throw new Error(data.error || 'Could not generate custom module');
      }

      setPrompt('');
      toast.success(
        `${data.blueprint.name} created${data.usedAi ? ' with Gemini AI' : ''}! Opening workspace...`
      );
      await onCreated(data.moduleId, data.blueprint);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to generate custom module');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <form
      onSubmit={handleGenerate}
      className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-4 sm:p-5 flex flex-col gap-3"
    >
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#D9D2FF] border-[1.5px] border-[#0F0F0F] flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-[#0F0F0F]" />
          </div>
          <div>
            <h3 className="font-display font-bold text-sm text-[#0F0F0F]">
              Create Your Own Module with AI
            </h3>
            <p className="text-[11px] text-[#5E5C56] mt-0.5">
              Need <b>Staff Attendance</b>, <b>Monthly Salary Calculator</b>, <b>Expense Tracker</b>, or a <b>Custom Storefront Form</b>? Describe it below and AI creates the interactive module for your portal.
            </p>
          </div>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-[#C8F53C] border border-[#0F0F0F] text-[10px] font-bold text-[#0F0F0F] uppercase">
          AI Module Builder
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {EXAMPLE_PROMPTS.map((ex) => (
          <button
            key={ex.label}
            type="button"
            onClick={() => setPrompt(ex.prompt)}
            className="px-3 py-1 rounded-full bg-[#F5F3EE] hover:bg-[#C8F53C] border-[1.5px] border-[#0F0F0F]/30 hover:border-[#0F0F0F] text-[11px] font-semibold text-[#0F0F0F] transition-colors"
          >
            + {ex.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={2}
          placeholder="Example: Make a staff attendance & shift tracker where I mark Present, Half Day, or Absent..."
          className="flex-1 px-3.5 py-2.5 rounded-2xl border-[1.5px] border-[#0F0F0F]/25 focus:border-[#0F0F0F] text-xs font-medium text-[#0F0F0F] outline-none resize-none bg-[#F5F3EE] focus:bg-white"
        />
        <Button
          type="submit"
          size="md"
          variant="primary"
          isLoading={generating}
          className="sm:self-end shrink-0"
        >
          <Wand2 className="w-3.5 h-3.5 mr-1.5" />
          <span>{generating ? 'Building...' : 'Create Module'}</span>
        </Button>
      </div>
    </form>
  );
}
