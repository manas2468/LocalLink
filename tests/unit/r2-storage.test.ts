import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ALLOWED_MEDIA_MIME_TYPES,
  buildR2ObjectKey,
  createR2PresignedUpload,
  extractB2RegionFromEndpoint,
  isB2Configured,
  isR2Configured,
  isSafeObjectKey,
  isVideoAssetUrl,
  isVideoContentType,
  resolveR2PublicUrl,
} from '@/lib/services/r2';

const TRACKED_KEYS = [
  'B2_ENDPOINT',
  'B2_KEY_ID',
  'B2_APPLICATION_KEY',
  'B2_BUCKET',
  'B2_REGION',
  'B2_PUBLIC_URL',
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_BUCKET',
  'R2_PUBLIC_URL',
  'R2_ENDPOINT',
] as const;

const ORIGINAL_ENV: Record<string, string | undefined> = Object.fromEntries(
  TRACKED_KEYS.map((k) => [k, process.env[k]])
);

beforeEach(() => {
  for (const k of TRACKED_KEYS) delete process.env[k];
});

afterEach(() => {
  for (const k of TRACKED_KEYS) {
    const val = ORIGINAL_ENV[k];
    if (val === undefined) delete process.env[k];
    else process.env[k] = val;
  }
});

describe('Cloudflare R2 Storage Service', () => {
  it('detects R2 configuration and generates safe object keys', () => {
    process.env.R2_ACCOUNT_ID = '';
    expect(isR2Configured()).toBe(false);

    process.env.R2_ACCOUNT_ID = 'acct_test_123';
    process.env.R2_ACCESS_KEY_ID = 'key_test_123';
    process.env.R2_SECRET_ACCESS_KEY = 'secret_test_123';
    process.env.R2_BUCKET = 'locallink-assets';
    expect(isR2Configured()).toBe(true);

    const key = buildR2ObjectKey('tenants/abc/covers', 'My Shop Banner (2026)!.PNG');
    expect(key).toMatch(/^tenants\/abc\/covers\/\d+-[a-z0-9]+-my-shop-banner-2026-\.png$/);
    expect(isSafeObjectKey(key)).toBe(true);
    expect(isSafeObjectKey('../etc/passwd')).toBe(false);
    expect(isSafeObjectKey('/leading-slash')).toBe(false);
  });

  it('resolves proxy URL when R2_PUBLIC_URL is placeholder and custom CDN URL when provided', () => {
    const key = 'tenants/t1/products/item.jpg';
    process.env.R2_PUBLIC_URL = 'https://assets.locallink.in';
    expect(resolveR2PublicUrl(key)).toBe('/api/storage/object?key=tenants%2Ft1%2Fproducts%2Fitem.jpg');

    process.env.R2_PUBLIC_URL = 'https://cdn.myr2domain.com/';
    expect(resolveR2PublicUrl(key)).toBe('https://cdn.myr2domain.com/tenants/t1/products/item.jpg');
  });

  it('generates real AWS SigV4 presigned PUT URL for Cloudflare R2 endpoint', async () => {
    process.env.R2_ACCOUNT_ID = 'cf9988776655';
    process.env.R2_ACCESS_KEY_ID = 'AKIAEXAMPLE1234';
    process.env.R2_SECRET_ACCESS_KEY = 'secret-example-key-987654321';
    process.env.R2_BUCKET = 'locallink-assets';
    process.env.R2_PUBLIC_URL = 'https://pub-demo.r2.dev';

    const signed = await createR2PresignedUpload({
      filename: 'cone.jpg',
      contentType: 'image/jpeg',
      folder: 'tenants/demo/products',
    });

    expect(signed.storageProvider).toBe('cloudflare_r2');
    expect(signed.uploadUrl).toContain('https://cf9988776655.r2.cloudflarestorage.com');
    expect(signed.uploadUrl).toContain('X-Amz-Signature=');
    expect(signed.publicUrl.startsWith('https://pub-demo.r2.dev/tenants/demo/products/')).toBe(true);
  });

  it('supports image and video MIME types, URL detection, and presigned R2 video uploads', async () => {
    expect(ALLOWED_MEDIA_MIME_TYPES.has('video/mp4')).toBe(true);
    expect(ALLOWED_MEDIA_MIME_TYPES.has('video/webm')).toBe(true);
    expect(ALLOWED_MEDIA_MIME_TYPES.has('video/quicktime')).toBe(true);
    expect(isVideoContentType('video/mp4')).toBe(true);
    expect(isVideoContentType('image/jpeg')).toBe(false);
    expect(isVideoAssetUrl('https://cdn.example.com/promo-reel.mp4?v=1')).toBe(true);
    expect(isVideoAssetUrl('https://cdn.example.com/banner.jpg')).toBe(false);

    process.env.R2_ACCOUNT_ID = 'cf9988776655';
    process.env.R2_ACCESS_KEY_ID = 'AKIAEXAMPLE1234';
    process.env.R2_SECRET_ACCESS_KEY = 'secret-example-key-987654321';
    process.env.R2_BUCKET = 'locallink-assets';
    process.env.R2_PUBLIC_URL = '';

    const videoSigned = await createR2PresignedUpload({
      filename: 'shop-tour.mp4',
      contentType: 'video/mp4',
      folder: 'tenants/t1/portfolio',
    });
    expect(videoSigned.uploadUrl).toContain('X-Amz-Signature=');
    expect(videoSigned.publicUrl.startsWith('/api/storage/object?key=')).toBe(true);
  });

  it('supports Backblaze B2 S3 credentials, region extraction, and private proxy URLs', async () => {
    expect(extractB2RegionFromEndpoint('https://s3.us-west-004.backblazeb2.com')).toBe('us-west-004');
    expect(extractB2RegionFromEndpoint('s3.eu-central-003.backblazeb2.com')).toBe('eu-central-003');

    process.env.B2_ENDPOINT = 'https://s3.us-west-004.backblazeb2.com';
    process.env.B2_KEY_ID = '00499887766550000000001';
    process.env.B2_APPLICATION_KEY = 'K004exampleSecretApplicationKey123';
    process.env.B2_BUCKET = 'locallink-assets';
    process.env.B2_PUBLIC_URL = '';

    expect(isB2Configured()).toBe(true);
    expect(isR2Configured()).toBe(true);

    const signed = await createR2PresignedUpload({
      filename: 'promo.mp4',
      contentType: 'video/mp4',
      folder: 'tenants/b2demo/covers',
    });

    expect(signed.storageProvider).toBe('backblaze_b2');
    expect(signed.uploadUrl).toContain('https://s3.us-west-004.backblazeb2.com');
    expect(signed.uploadUrl).toContain('X-Amz-Signature=');
    expect(signed.publicUrl.startsWith('/api/storage/object?key=')).toBe(true);
  });
});
