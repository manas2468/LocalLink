'use client';

import React, { useRef, useState } from 'react';
import { Camera, CheckCircle2, Loader2, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ExtractedCatalogItem } from '@/lib/services/catalog-ai';
import { toast } from '@/stores/toastStore';

interface AiCatalogScannerProps {
  businessName?: string;
  businessCategory?: string;
  onApply: (payload: {
    categories: string[];
    items: ExtractedCatalogItem[];
    mode: 'append' | 'replace';
  }) => Promise<void> | void;
}

async function compressImageToBase64(file: File): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format'));
      img.onload = () => {
        const maxDim = 1400;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        resolve({ base64: dataUrl, mimeType: 'image/jpeg' });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function AiCatalogScanner({
  businessName,
  businessCategory,
  onApply,
}: AiCatalogScannerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [applying, setApplying] = useState(false);
  const [notes, setNotes] = useState<string | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [items, setItems] = useState<ExtractedCatalogItem[]>([]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsOpen(true);
    setScanning(true);
    setNotes(null);
    setItems([]);

    try {
      const { base64, mimeType } = await compressImageToBase64(file);
      setPreviewUrl(base64);

      const res = await fetch('/api/ai/scan-catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          businessName,
          businessCategory,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not scan menu photo');
      }

      setCategories(data.categories || []);
      setItems(data.items || []);
      setNotes(data.notes || null);
      toast.success(`Gemini AI extracted ${data.items?.length || 0} items from your photo!`);
    } catch (err: any) {
      toast.error(err?.message || 'Error scanning catalog image');
    } finally {
      setScanning(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmApply = async (mode: 'append' | 'replace') => {
    if (items.length === 0) return;
    setApplying(true);
    try {
      const finalCats = Array.from(
        new Set([...categories, ...items.map((i) => i.category).filter(Boolean)])
      );
      await onApply({ categories: finalCats, items, mode });
      setIsOpen(false);
      setPreviewUrl(null);
      setItems([]);
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="bg-[#D9D2FF] border-[1.5px] border-[#0F0F0F] rounded-[24px] p-4 flex flex-col gap-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <div className="text-xs font-bold text-[#0F0F0F] flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#0F0F0F] shrink-0" />
            <span>AI Catalog Scanner (Photo → Live Website Menu)</span>
          </div>
          <p className="text-[11px] text-[#0F0F0F]/75 mt-0.5">
            Upload or snap a photo of your printed menu, rate card, or ice cream board — Gemini Vision extracts every category, item &amp; price automatically.
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        <Button
          type="button"
          size="sm"
          variant="primary"
          onClick={() => fileInputRef.current?.click()}
          isLoading={scanning}
          className="shrink-0"
        >
          <Camera className="w-3.5 h-3.5 mr-1.5" />
          <span>{scanning ? 'Scanning Photo...' : 'Scan Menu Photo'}</span>
        </Button>
      </div>

      {/* Preview & Editable Extraction Review Drawer */}
      {isOpen && (
        <div className="bg-white border-[1.5px] border-[#0F0F0F] rounded-2xl p-3.5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#0F0F0F] flex items-center gap-1.5">
              {scanning ? (
                <>
                  <Loader2 className="w-4 h-4 text-[#0F0F0F] animate-spin" />
                  <span>Gemini Vision is reading categories, items &amp; prices...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 text-[#0F0F0F]" />
                  <span>{notes || `Review ${items.length} Extracted Items`}</span>
                </>
              )}
            </span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 text-[#5E5C56] hover:text-[#0F0F0F]"
              title="Close scanner preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {previewUrl && (
            <div className="flex items-center gap-3 p-2 bg-[#F5F3EE] border border-[#0F0F0F]/20 rounded-xl">
              <img
                src={previewUrl}
                alt="Uploaded catalog"
                className="w-16 h-16 object-cover rounded-xl border border-[#0F0F0F] shrink-0"
              />
              <div className="text-[11px] text-[#5E5C56] flex-1">
                {scanning ? (
                  'Analyzing text, sections, and prices...'
                ) : (
                  <div>
                    <span className="font-bold text-[#0F0F0F]">
                      Detected {categories.length} Categories:
                    </span>{' '}
                    {categories.join(', ')}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-[11px] font-bold text-[#0F0F0F] underline flex items-center gap-1 shrink-0"
              >
                <Upload className="w-3 h-3" /> Another
              </button>
            </div>
          )}

          {!scanning && items.length > 0 && (
            <>
              <div className="max-h-64 overflow-y-auto flex flex-col gap-2 pr-1">
                {items.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-2 bg-[#F5F3EE] border border-[#0F0F0F]/20 rounded-xl grid grid-cols-12 gap-1.5 items-center"
                  >
                    <input
                      value={item.category}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx] = { ...next[idx], category: e.target.value };
                        setItems(next);
                      }}
                      placeholder="Category"
                      className="col-span-3 px-2 py-1 rounded-lg border border-[#0F0F0F]/20 bg-white text-[11px] font-bold text-[#0F0F0F]"
                    />
                    <input
                      value={item.name}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx] = { ...next[idx], name: e.target.value };
                        setItems(next);
                      }}
                      placeholder="Item Name"
                      className="col-span-5 px-2 py-1 rounded-lg border border-[#0F0F0F]/20 bg-white text-[11px] font-bold text-[#0F0F0F]"
                    />
                    <div className="col-span-3 flex items-center bg-white border border-[#0F0F0F]/20 rounded-lg px-1.5 py-1">
                      <span className="text-[10px] text-[#5E5C56] mr-0.5">₹</span>
                      <input
                        type="number"
                        value={item.priceInr}
                        onChange={(e) => {
                          const next = [...items];
                          next[idx] = { ...next[idx], priceInr: Number(e.target.value) || 0 };
                          setItems(next);
                        }}
                        className="w-full text-[11px] font-mono font-bold outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setItems(items.filter((_, i) => i !== idx))}
                      className="col-span-1 flex justify-center text-[#5E5C56] hover:text-red-600"
                      title="Remove extracted item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1 border-t border-[#0F0F0F]/15">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  isLoading={applying}
                  onClick={() => handleConfirmApply('append')}
                >
                  + Add {items.length} Items to Menu
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  isLoading={applying}
                  onClick={() => handleConfirmApply('replace')}
                >
                  Replace Menu with Scanned ({items.length})
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
