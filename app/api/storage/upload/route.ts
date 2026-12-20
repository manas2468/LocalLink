// ============================================================
// LocalLink — API: Media Asset Upload (/api/storage/upload)
// Supports images (up to 10 MB) and videos (up to 50 MB) stored
// in Cloudflare R2 (primary) or Supabase Storage / inline fallback.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/services/auth-server';
import {
  ALLOWED_MEDIA_MIME_TYPES,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
  getR2Config,
  isB2Configured,
  isR2Configured,
  isVideoContentType,
  uploadAssetBuffer,
} from '@/lib/services/r2';
import { isSupabaseConfigured } from '@/lib/supabase/client';

export const dynamic = 'force-dynamic';

export async function GET() {
  const cfg = getR2Config();
  const r2Configured = isR2Configured();
  const b2Configured = isB2Configured();
  const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
  const activeProvider = r2Configured
    ? cfg.provider
    : !isDemo && isSupabaseConfigured()
    ? 'supabase_storage'
    : 'inline_fallback';

  return NextResponse.json({
    r2Configured,
    b2Configured,
    activeProvider,
    bucket: cfg.bucket,
    supportsImagesAndVideos: true,
    maxImageMb: 10,
    maxVideoMb: 50,
    publicUrlConfigured:
      Boolean(cfg.publicUrl) &&
      cfg.publicUrl !== 'https://assets.locallink.in' &&
      !cfg.publicUrl.includes('example.com'),
  });
}

export async function POST(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { error: 'Authentication required before uploading media' },
        { status: 401 }
      );
    }

    const reqType = req.headers.get('content-type') || '';
    let buffer: Buffer;
    let filename = 'upload.jpg';
    let contentType = 'image/jpeg';
    let folder = 'uploads';
    let tenantId = '';

    if (reqType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('file');
      if (!(file instanceof File)) {
        return NextResponse.json({ error: 'Missing file field in form data' }, { status: 400 });
      }
      filename = file.name || 'upload.jpg';
      contentType = file.type || 'image/jpeg';
      folder = String(formData.get('folder') || 'uploads');
      tenantId = String(formData.get('tenantId') || '');
      const ab = await file.arrayBuffer();
      buffer = Buffer.from(ab);
    } else {
      const body = await req.json();
      const rawData = String(body.dataUrl || body.base64 || '');
      if (!rawData) {
        return NextResponse.json({ error: 'dataUrl or base64 payload is required' }, { status: 400 });
      }
      let base64Part = rawData;
      const dataUrlMatch = /^data:([^;]+);base64,(.+)$/.exec(rawData);
      if (dataUrlMatch) {
        contentType = dataUrlMatch[1];
        base64Part = dataUrlMatch[2];
      } else if (body.contentType) {
        contentType = String(body.contentType);
      }
      filename = String(body.filename || 'upload.jpg');
      folder = String(body.folder || 'uploads');
      tenantId = String(body.tenantId || '');
      buffer = Buffer.from(base64Part, 'base64');
    }

    const normalizedType = contentType.toLowerCase().split(';')[0].trim();
    if (!ALLOWED_MEDIA_MIME_TYPES.has(normalizedType)) {
      return NextResponse.json(
        {
          error: `Unsupported media type (${contentType}). Upload JPG, PNG, WebP, GIF, SVG, MP4, WebM, MOV, or PDF.`,
        },
        { status: 400 }
      );
    }

    const maxAllowed = isVideoContentType(normalizedType) ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (buffer.byteLength === 0 || buffer.byteLength > maxAllowed) {
      return NextResponse.json(
        {
          error: `File must be between 1 byte and ${Math.round(maxAllowed / (1024 * 1024))} MB`,
        },
        { status: 400 }
      );
    }

    const scopedFolder = tenantId ? `tenants/${tenantId}/${folder}` : folder;
    const result = await uploadAssetBuffer({
      buffer,
      filename,
      contentType: normalizedType,
      folder: scopedFolder,
    });

    return NextResponse.json({
      success: true,
      key: result.key,
      publicUrl: result.publicUrl,
      mediaType: isVideoContentType(normalizedType) ? 'video' : 'image',
      storageProvider: result.storageProvider,
      r2Configured: isR2Configured(),
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Media upload failed' },
      { status: 500 }
    );
  }
}
