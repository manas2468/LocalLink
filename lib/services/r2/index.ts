// ============================================================
// LocalLink — S3 Object Storage Service (lib/services/r2/index.ts)
// Supports Backblaze B2 (primary when B2_* keys set — no card needed for
// private buckets) and Cloudflare R2 (R2_* keys), with automatic Supabase
// Storage / inline fallback when neither S3 provider is configured yet.
// ============================================================

import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { getServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { StorageService } from '@/lib/services/types';
import { isVideoAssetUrl } from '@/lib/utils/media';

export { isVideoAssetUrl };

export const ALLOWED_MEDIA_MIME_TYPES = new Set([
  // Images
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  // Videos
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/ogg',
  // Documents
  'application/pdf',
]);

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB

export function isVideoContentType(contentType: string): boolean {
  return contentType.toLowerCase().startsWith('video/');
}

export type ObjectStorageProvider = 'backblaze_b2' | 'cloudflare_r2';

export interface R2Config {
  provider: ObjectStorageProvider;
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  publicUrl: string;
  endpoint: string;
  region: string;
}

function normalizeS3Endpoint(raw?: string): string {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function extractB2RegionFromEndpoint(endpoint: string): string {
  const m = /s3\.([a-z0-9-]+)\.backblazeb2\.com/i.exec(endpoint);
  return m?.[1] || '';
}

export function isB2Configured(): boolean {
  const keyId = (process.env.B2_KEY_ID || '').trim();
  const appKey = (process.env.B2_APPLICATION_KEY || '').trim();
  const bucket = (process.env.B2_BUCKET || 'locallink-assets').trim();
  const endpoint = normalizeS3Endpoint(process.env.B2_ENDPOINT);
  const region = (process.env.B2_REGION || '').trim() || extractB2RegionFromEndpoint(endpoint);
  return Boolean(keyId && appKey && bucket && (endpoint || region));
}

export function getR2Config(): R2Config {
  if (isB2Configured()) {
    const rawEndpoint = normalizeS3Endpoint(process.env.B2_ENDPOINT);
    const region =
      (process.env.B2_REGION || '').trim() ||
      extractB2RegionFromEndpoint(rawEndpoint) ||
      'us-west-004';
    const endpoint = rawEndpoint || `https://s3.${region}.backblazeb2.com`;
    return {
      provider: 'backblaze_b2',
      accountId: '',
      accessKeyId: (process.env.B2_KEY_ID || '').trim(),
      secretAccessKey: (process.env.B2_APPLICATION_KEY || '').trim(),
      bucket: (process.env.B2_BUCKET || 'locallink-assets').trim() || 'locallink-assets',
      publicUrl: (process.env.B2_PUBLIC_URL || '').trim(),
      endpoint,
      region,
    };
  }

  const accountId = (process.env.R2_ACCOUNT_ID || '').trim();
  const customEndpoint = normalizeS3Endpoint(process.env.R2_ENDPOINT);
  return {
    provider: 'cloudflare_r2',
    accountId,
    accessKeyId: (process.env.R2_ACCESS_KEY_ID || '').trim(),
    secretAccessKey: (process.env.R2_SECRET_ACCESS_KEY || '').trim(),
    bucket: (process.env.R2_BUCKET || 'locallink-assets').trim() || 'locallink-assets',
    publicUrl: (process.env.R2_PUBLIC_URL || '').trim(),
    endpoint: customEndpoint || (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : ''),
    region: (process.env.R2_REGION || 'auto').trim() || 'auto',
  };
}

export function isR2Configured(): boolean {
  if (isB2Configured()) return true;
  const cfg = getR2Config();
  return Boolean(cfg.endpoint && cfg.accessKeyId && cfg.secretAccessKey && cfg.bucket);
}

let cachedClient: S3Client | null = null;
let cachedSignature = '';

export function getR2Client(): S3Client {
  const cfg = getR2Config();
  if (!cfg.endpoint || !cfg.accessKeyId || !cfg.secretAccessKey) {
    throw new Error(
      'Object storage credentials are not configured (set Backblaze B2 keys or Cloudflare R2 keys)'
    );
  }

  const sig = `${cfg.provider}:${cfg.endpoint}:${cfg.region}:${cfg.accessKeyId}:${cfg.secretAccessKey}`;
  if (!cachedClient || cachedSignature !== sig) {
    cachedClient = new S3Client({
      region: cfg.region,
      endpoint: cfg.endpoint,
      credentials: {
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
      },
      forcePathStyle: true,
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
    cachedSignature = sig;
  }

  return cachedClient;
}

export function sanitizeFolderPath(folder?: string): string {
  const cleaned = String(folder || 'uploads')
    .toLowerCase()
    .replace(/[^a-z0-9/_-]/g, '-')
    .replace(/^\/+|\/+$/g, '')
    .replace(/\.\.+/g, '');
  return cleaned || 'uploads';
}

export function buildR2ObjectKey(folder: string | undefined, filename: string): string {
  const safeFolder = sanitizeFolderPath(folder);
  const safeName = String(filename || 'asset')
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `${safeFolder}/${stamp}-${safeName || 'file'}`;
}

export function isSafeObjectKey(key: string): boolean {
  if (!key || typeof key !== 'string') return false;
  if (key.startsWith('/') || key.includes('..') || key.includes('\\')) return false;
  return /^[a-zA-Z0-9/._-]+$/.test(key);
}

/**
 * Resolve public URL for a stored R2 object.
 * Uses R2_PUBLIC_URL only when configured to a real custom domain / r2.dev URL
 * (not the placeholder default), otherwise routes cleanly via /api/storage/object?key=...
 */
export function resolveR2PublicUrl(key: string): string {
  const cfg = getR2Config();
  const isPlaceholder =
    !cfg.publicUrl ||
    cfg.publicUrl === 'https://assets.locallink.in' ||
    cfg.publicUrl.includes('example.com');

  if (!isPlaceholder) {
    return `${cfg.publicUrl.replace(/\/$/, '')}/${key}`;
  }
  return `/api/storage/object?key=${encodeURIComponent(key)}`;
}

export async function createR2PresignedUpload(params: {
  filename: string;
  contentType: string;
  folder?: string;
}): Promise<{ uploadUrl: string; publicUrl: string; key: string; storageProvider: ObjectStorageProvider }> {
  const cfg = getR2Config();
  const client = getR2Client();
  const key = buildR2ObjectKey(params.folder, params.filename);

  const command = new PutObjectCommand({
    Bucket: cfg.bucket,
    Key: key,
    ContentType: params.contentType || 'application/octet-stream',
  });

  const uploadUrl = await getSignedUrl(client, command, { expiresIn: 600 });
  return {
    uploadUrl,
    publicUrl: resolveR2PublicUrl(key),
    key,
    storageProvider: cfg.provider,
  };
}

export type ActiveStorageProvider = ObjectStorageProvider | 'supabase_storage' | 'inline_fallback';

export async function uploadAssetBuffer(params: {
  buffer: Buffer;
  filename: string;
  contentType: string;
  folder?: string;
}): Promise<{
  key: string;
  publicUrl: string;
  storageProvider: ActiveStorageProvider;
}> {
  const key = buildR2ObjectKey(params.folder, params.filename);
  const contentType = params.contentType || 'image/jpeg';

  // 1. Primary: Backblaze B2 / Cloudflare R2 (images, videos, documents)
  if (isR2Configured()) {
    const cfg = getR2Config();
    const client = getR2Client();
    await client.send(
      new PutObjectCommand({
        Bucket: cfg.bucket,
        Key: key,
        Body: params.buffer,
        ContentType: contentType,
        CacheControl: 'public, max-age=31536000, immutable',
      })
    );
    return {
      key,
      publicUrl: resolveR2PublicUrl(key),
      storageProvider: cfg.provider,
    };
  }

  // 2. Fallback: Supabase Storage bucket while R2 env keys are empty
  const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
  if (!isDemo && isSupabaseConfigured()) {
    try {
      const supa = getServiceRoleClient();
      const bucketName = getR2Config().bucket;
      await supa.storage.createBucket(bucketName, { public: true }).catch(() => null);
      const { error } = await supa.storage.from(bucketName).upload(key, params.buffer, {
        contentType,
        upsert: true,
      });
      if (!error) {
        const { data: pub } = supa.storage.from(bucketName).getPublicUrl(key);
        if (pub?.publicUrl) {
          return {
            key,
            publicUrl: pub.publicUrl,
            storageProvider: 'supabase_storage',
          };
        }
      }
    } catch {
      // Fall through to inline data URL fallback
    }
  }

  // 3. Offline fallback (safe for smaller assets when neither R2 nor Supabase is available)
  const b64 = params.buffer.toString('base64');
  return {
    key,
    publicUrl: `data:${contentType};base64,${b64}`,
    storageProvider: 'inline_fallback',
  };
}

export async function readObjectFromR2(
  key: string,
  rangeHeader?: string | null
): Promise<{
  body: Uint8Array;
  contentType: string;
  contentLength: number;
  contentRange?: string;
  totalLength?: number;
  isPartial: boolean;
} | null> {
  if (!isR2Configured() || !isSafeObjectKey(key)) return null;
  try {
    const cfg = getR2Config();
    const client = getR2Client();

    if (rangeHeader && /^bytes=\d*-\d*$/.test(rangeHeader.trim())) {
      const head = await client.send(new HeadObjectCommand({ Bucket: cfg.bucket, Key: key }));
      const total = head.ContentLength || 0;
      const out = await client.send(
        new GetObjectCommand({
          Bucket: cfg.bucket,
          Key: key,
          Range: rangeHeader.trim(),
        })
      );
      if (!out.Body) return null;
      const bytes = await out.Body.transformToByteArray();
      return {
        body: bytes,
        contentType: out.ContentType || head.ContentType || 'application/octet-stream',
        contentLength: bytes.byteLength,
        contentRange: out.ContentRange,
        totalLength: total,
        isPartial: Boolean(out.ContentRange),
      };
    }

    const out = await client.send(
      new GetObjectCommand({
        Bucket: cfg.bucket,
        Key: key,
      })
    );
    if (!out.Body) return null;
    const bytes = await out.Body.transformToByteArray();
    return {
      body: bytes,
      contentType: out.ContentType || 'application/octet-stream',
      contentLength: bytes.byteLength,
      isPartial: false,
    };
  } catch {
    return null;
  }
}

export async function deleteObjectFromR2(key: string): Promise<boolean> {
  if (!isR2Configured() || !isSafeObjectKey(key)) return false;
  try {
    const cfg = getR2Config();
    const client = getR2Client();
    await client.send(
      new DeleteObjectCommand({
        Bucket: cfg.bucket,
        Key: key,
      })
    );
    return true;
  } catch {
    return false;
  }
}

export const r2StorageService: StorageService = {
  async getPresignedUploadUrl(filename: string, contentType: string) {
    if (typeof window !== 'undefined') {
      const res = await fetch('/api/storage/presign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename, contentType }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error || 'Could not generate upload URL');
      }
      const data = await res.json();
      return { uploadUrl: data.uploadUrl, publicUrl: data.publicUrl };
    }

    if (isR2Configured()) {
      const res = await createR2PresignedUpload({ filename, contentType });
      return { uploadUrl: res.uploadUrl, publicUrl: res.publicUrl };
    }

    const key = buildR2ObjectKey('uploads', filename);
    return {
      uploadUrl: '/api/storage/upload',
      publicUrl: resolveR2PublicUrl(key),
    };
  },
};
