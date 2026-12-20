'use client';

// ============================================================
// LocalLink — Reusable Cloudflare R2 Image & Video Uploader
// Supports images (up to 10 MB) and promo/portfolio videos (up to 50 MB).
// ============================================================

import React, { useRef, useState } from 'react';
import { Image as ImageIcon, Loader2, Upload, Video, X } from 'lucide-react';
import { isVideoAssetUrl } from '@/lib/utils/media';
import { toast } from '@/stores/toastStore';

async function optimizeImageFile(file: File): Promise<{ blob: Blob; filename: string; contentType: string }> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml' || file.type === 'image/gif') {
    return { blob: file, filename: file.name, contentType: file.type };
  }

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const maxDim = 1600;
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
          resolve({ blob: file, filename: file.name, contentType: file.type });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (outBlob) => {
            if (!outBlob) {
              resolve({ blob: file, filename: file.name, contentType: file.type });
              return;
            }
            const cleanName = file.name.replace(/\.[^.]+$/, '') + '.jpg';
            resolve({ blob: outBlob, filename: cleanName, contentType: 'image/jpeg' });
          },
          'image/jpeg',
          0.85
        );
      };
      img.onerror = () => resolve({ blob: file, filename: file.name, contentType: file.type });
      img.src = String(reader.result || '');
    };
    reader.onerror = () => resolve({ blob: file, filename: file.name, contentType: file.type });
    reader.readAsDataURL(file);
  });
}

export function ImageUploadField({
  label,
  value,
  onChange,
  folder = 'uploads',
  tenantId,
  compact = false,
  allowVideo = false,
  placeholder,
}: {
  label?: string;
  value: string;
  onChange: (nextUrl: string) => void;
  folder?: string;
  tenantId?: string;
  compact?: boolean;
  allowVideo?: boolean;
  placeholder?: string;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);

    try {
      const isVideo = file.type.startsWith('video/');

      // For videos (>4 MB or R2 presigned direct upload), try R2 presign PUT first
      if (isVideo) {
        try {
          const preRes = await fetch('/api/storage/presign', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              filename: file.name,
              contentType: file.type || 'video/mp4',
              folder,
              tenantId,
            }),
          });
          if (preRes.ok) {
            const preData = await preRes.json();
            const isS3Provider =
              preData.storageProvider === 'backblaze_b2' ||
              preData.storageProvider === 'cloudflare_r2';
            if (isS3Provider && preData.uploadUrl && preData.publicUrl) {
              const putRes = await fetch(preData.uploadUrl, {
                method: 'PUT',
                headers: { 'Content-Type': file.type || 'video/mp4' },
                body: file,
              });
              if (putRes.ok) {
                onChange(preData.publicUrl);
                toast.success('Video uploaded!');
                return;
              }
            }
          }
        } catch {
          // Fall back cleanly to server upload endpoint
        }
      }

      const prepared = isVideo
        ? { blob: file, filename: file.name, contentType: file.type || 'video/mp4' }
        : await optimizeImageFile(file);

      const fd = new FormData();
      fd.append('file', prepared.blob, prepared.filename);
      fd.append('folder', folder);
      if (tenantId) fd.append('tenantId', tenantId);

      const res = await fetch('/api/storage/upload', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.publicUrl) {
        throw new Error(data.error || 'Media upload failed');
      }

      onChange(data.publicUrl);
      toast.success(`${isVideo ? 'Video' : 'Image'} uploaded!`);
    } catch (err: any) {
      toast.error(err?.message || 'Could not upload media');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const isCurrentVideo = isVideoAssetUrl(value);
  const sizeCls = compact ? 'w-10 h-10' : 'w-14 h-14';

  return (
    <div className="flex flex-col gap-1.5">
      {label && <label className="text-xs font-bold text-[#0F0F0F]">{label}</label>}

      <div className="flex items-center gap-2 flex-wrap">
        {value ? (
          <div className="relative shrink-0">
            {isCurrentVideo ? (
              <video
                src={value}
                muted
                playsInline
                className={`${sizeCls} rounded-xl object-cover border-[1.5px] border-[#0F0F0F] bg-[#0F0F0F]`}
              />
            ) : (
              <img
                src={value}
                alt={label || 'Uploaded media'}
                className={`${sizeCls} rounded-xl object-cover border-[1.5px] border-[#0F0F0F] bg-[#EDE9DE]`}
              />
            )}
            <button
              type="button"
              onClick={() => onChange('')}
              className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-600 text-white flex items-center justify-center shadow"
              title="Clear media"
            >
              <X className="w-2.5 h-2.5" />
            </button>
          </div>
        ) : (
          <div
            className={`${sizeCls} rounded-xl border-[1.5px] border-dashed border-[#0F0F0F]/35 bg-[#F5F3EE] flex items-center justify-center text-[#5E5C56] shrink-0`}
          >
            {allowVideo ? <Video className="w-4 h-4" /> : <ImageIcon className="w-4 h-4" />}
          </div>
        )}

        <div className="flex-1 min-w-[160px] flex items-center gap-1.5">
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder || (allowVideo ? 'Image / Video URL or upload' : 'Image URL or upload')}
            className="flex-1 px-3 py-2 rounded-full border-[1.5px] border-[#0F0F0F]/25 bg-white text-xs font-medium outline-none focus:border-[#0F0F0F] min-w-0"
          />

          <input
            ref={fileRef}
            type="file"
            accept={allowVideo ? 'image/*,video/mp4,video/webm,video/quicktime' : 'image/*'}
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] hover:bg-[#D5FF52] text-xs font-bold text-[#0F0F0F] transition-colors shrink-0 disabled:opacity-60"
          >
            {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            <span>{uploading ? 'Uploading...' : allowVideo ? 'Upload Media' : 'Upload'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
