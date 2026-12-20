// Pure client & server helper for media URLs stored in Cloudflare R2 / Supabase

export function isVideoAssetUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  const clean = url.split('?')[0].toLowerCase();
  return (
    clean.endsWith('.mp4') ||
    clean.endsWith('.webm') ||
    clean.endsWith('.mov') ||
    clean.endsWith('.ogg') ||
    clean.startsWith('data:video/')
  );
}
