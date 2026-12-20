// ============================================================
// LocalLink — API: R2 Object Proxy (/api/storage/object?key=...)
// Streams images and videos stored in Cloudflare R2 with HTTP Range
// support (206 Partial Content) for smooth video seeking/playback.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { isSafeObjectKey, readObjectFromR2 } from '@/lib/services/r2';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const key = searchParams.get('key') || '';

  if (!isSafeObjectKey(key)) {
    return NextResponse.json({ error: 'Invalid object key' }, { status: 400 });
  }

  const rangeHeader = req.headers.get('range');
  const obj = await readObjectFromR2(key, rangeHeader);
  if (!obj) {
    return NextResponse.json({ error: 'Object not found' }, { status: 404 });
  }

  const headers: Record<string, string> = {
    'Content-Type': obj.contentType,
    'Content-Length': String(obj.contentLength),
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=31536000, immutable',
  };

  if (obj.isPartial && obj.contentRange) {
    headers['Content-Range'] = obj.contentRange;
    return new NextResponse(Buffer.from(obj.body), {
      status: 206,
      headers,
    });
  }

  return new NextResponse(Buffer.from(obj.body), {
    status: 200,
    headers,
  });
}
