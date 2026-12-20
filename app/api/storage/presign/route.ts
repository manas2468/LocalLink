// ============================================================
// LocalLink — API: Cloudflare R2 Presigned Upload (/api/storage/presign)
// Validates image/video MIME types & issues direct S3 PUT presigned URL
// to Cloudflare R2 (ideal for large promo videos without server limits).
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionFromRequest } from '@/lib/services/auth-server';
import {
  ALLOWED_MEDIA_MIME_TYPES,
  buildR2ObjectKey,
  createR2PresignedUpload,
  isR2Configured,
  isVideoContentType,
  resolveR2PublicUrl,
} from '@/lib/services/r2';

const presignSchema = z.object({
  filename: z.string().min(1).max(160),
  contentType: z.string().min(3).max(100),
  folder: z.string().optional(),
  tenantId: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await req.json();
    const parsed = presignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid filename or contentType' }, { status: 400 });
    }

    const normalizedType = parsed.data.contentType.toLowerCase().split(';')[0].trim();
    if (!ALLOWED_MEDIA_MIME_TYPES.has(normalizedType)) {
      return NextResponse.json(
        { error: `Unsupported media type (${parsed.data.contentType})` },
        { status: 400 }
      );
    }

    const scopedFolder = parsed.data.tenantId
      ? `tenants/${parsed.data.tenantId}/${parsed.data.folder || 'uploads'}`
      : parsed.data.folder || 'uploads';

    if (isR2Configured()) {
      const signed = await createR2PresignedUpload({
        filename: parsed.data.filename,
        contentType: normalizedType,
        folder: scopedFolder,
      });
      return NextResponse.json({
        success: true,
        ...signed,
        mediaType: isVideoContentType(normalizedType) ? 'video' : 'image',
      });
    }

    const key = buildR2ObjectKey(scopedFolder, parsed.data.filename);
    return NextResponse.json({
      success: true,
      uploadUrl: '/api/storage/upload',
      publicUrl: resolveR2PublicUrl(key),
      key,
      mediaType: isVideoContentType(normalizedType) ? 'video' : 'image',
      storageProvider: 'server_fallback',
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to prepare upload URL' },
      { status: 500 }
    );
  }
}
