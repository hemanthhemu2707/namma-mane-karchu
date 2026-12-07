import { put, del } from '@vercel/blob';

/** Returns true when Vercel Blob storage token is available. */
export function isBlobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

/** Checks whether a string is a Vercel Blob CDN URL. */
export function isVercelBlobUrl(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  return /^https:\/\/[^/]+\.blob\.vercel-storage\.com\//i.test(value.trim());
}

/** Sanitizes a filename for safe Vercel Blob object pathnames. */
export function sanitizeFilename(name: string, fallback = 'file'): string {
  const cleaned = (name || fallback)
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_{2,}/g, '_')
    .slice(0, 120);
  return cleaned || fallback;
}

/** Uploads a raw Buffer to Vercel Blob and returns its public CDN metadata. */
export async function uploadBufferToBlob(
  buffer: Buffer,
  pathname: string,
  contentType: string
): Promise<{ url: string; downloadUrl: string; pathname: string; contentType: string }> {
  const result = await put(pathname, buffer, {
    access: 'public',
    contentType,
    addRandomSuffix: true
  });
  return {
    url: result.url,
    downloadUrl: result.downloadUrl,
    pathname: result.pathname,
    contentType: result.contentType
  };
}

/**
 * Parses a base64 Data URL (`data:<mime>;base64,...`) and uploads it to Vercel Blob.
 * Returns the original string untouched if it is already a URL or Blob is unconfigured.
 */
export async function uploadDataUrlToBlob(
  dataUrl: string,
  pathnamePrefix: string,
  fallbackName = 'file',
  fallbackMime = 'application/octet-stream'
): Promise<{ url: string; mimeType: string; size: number }> {
  if (isVercelBlobUrl(dataUrl) || /^https?:\/\//i.test(dataUrl)) {
    return { url: dataUrl, mimeType: fallbackMime, size: 0 };
  }

  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/s);
  const mimeType = match ? match[1] : fallbackMime;
  const base64Body = match ? match[2] : dataUrl.replace(/^data:[^,]+,/, '');
  const buffer = Buffer.from(base64Body, 'base64');

  if (!isBlobConfigured()) {
    return { url: dataUrl, mimeType, size: buffer.length };
  }

  const extMap: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'application/pdf': 'pdf'
  };
  const safeBase = sanitizeFilename(fallbackName, 'file');
  const hasExt = /\.[a-z0-9]{2,5}$/i.test(safeBase);
  const ext = extMap[mimeType.toLowerCase()] || 'bin';
  const finalName = hasExt ? safeBase : `${safeBase}.${ext}`;
  const pathname = `${pathnamePrefix.replace(/\/+$/, '')}/${finalName}`;

  const uploaded = await uploadBufferToBlob(buffer, pathname, mimeType);
  return {
    url: uploaded.url,
    mimeType: uploaded.contentType || mimeType,
    size: buffer.length
  };
}

/** Deletes one or more Vercel Blob URLs without throwing on missing blobs. */
export async function deleteBlobUrls(urls: Array<string | null | undefined>): Promise<void> {
  if (!isBlobConfigured()) return;
  const uniqueUrls = Array.from(
    new Set(urls.filter((u): u is string => isVercelBlobUrl(u)).map((u) => u.trim()))
  );
  if (uniqueUrls.length === 0) return;

  try {
    await del(uniqueUrls);
  } catch (err) {
    console.warn('Non-fatal Vercel Blob deletion warning:', err);
  }
}

/** Extracts any Vercel Blob URLs referenced by a Home Vault document row. */
export function collectDocumentBlobUrls(doc: { file_data?: string | null; files?: any }): string[] {
  const urls: string[] = [];
  if (doc?.file_data && isVercelBlobUrl(doc.file_data)) {
    urls.push(doc.file_data);
  }
  const list = Array.isArray(doc?.files) ? doc.files : [];
  for (const item of list) {
    if (isVercelBlobUrl(item?.url)) urls.push(item.url);
    if (isVercelBlobUrl(item?.data)) urls.push(item.data);
  }
  return Array.from(new Set(urls));
}
