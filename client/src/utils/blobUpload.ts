import { beginProgress } from '../components/Progress';
import { upload } from '@vercel/blob/client';
import { getStoredToken } from '../api/client';

export type BlobFolder = 'vault' | 'avatars' | 'receipts';

export interface UploadedBlobInfo {
  url: string;
  downloadUrl: string;
  pathname: string;
  contentType: string;
  size: number;
}

function sanitizeFilename(name: string, fallback = 'file'): string {
  const cleaned = (name || fallback)
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_{2,}/g, '_')
    .slice(0, 120);
  return cleaned || fallback;
}

/**
 * Compresses an image File via HTMLCanvas into a lightweight JPEG Blob.
 */
export function compressImageToBlob(
  file: File,
  maxDim = 1200,
  quality = 0.75
): Promise<Blob> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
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
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => resolve(blob || file),
          'image/jpeg',
          quality
        );
      };
      img.onerror = () => resolve(file);
      img.src = event.target?.result as string;
    };
    reader.onerror = () => resolve(file);
    reader.readAsDataURL(file);
  });
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Uploads a File or Blob directly to Vercel Blob free storage via `/api/blob/upload`,
 * returning a public CDN URL so PostgreSQL never stores binary/base64 payloads.
 */
export async function uploadFileToBlob(
  fileOrBlob: File | Blob,
  folder: BlobFolder,
  familyId: number | string,
  filename?: string,
  onProgress?: (pct: number) => void
): Promise<UploadedBlobInfo> {
  const token = getStoredToken();
  if (!token) {
    throw new Error('Authentication required to upload files.');
  }

  const rawName = filename || (fileOrBlob instanceof File ? fileOrBlob.name : 'file');
  const contentType = fileOrBlob.type || 'application/octet-stream';
  const safeName = sanitizeFilename(rawName, 'file');
  const pathname = `${folder}/fam-${familyId || 0}/${safeName}`;

  const done = beginProgress();
  try {
    const blob = await upload(pathname, fileOrBlob, {
      access: 'public',
      handleUploadUrl: '/api/blob/upload',
      headers: {
        Authorization: `Bearer ${token}`
      },
      contentType,
      multipart: fileOrBlob.size > 4 * 1024 * 1024,
      onUploadProgress: (evt) => {
        if (onProgress) onProgress(Math.round(evt.percentage));
      }
    });

    return {
      url: blob.url,
      downloadUrl: blob.downloadUrl || `${blob.url}?download=1`,
      pathname: blob.pathname,
      contentType: blob.contentType || contentType,
      size: fileOrBlob.size
    };
  } catch (clientUploadErr) {
    // Fallback for environments where direct client upload cannot reach the token route
    if (fileOrBlob.size <= 3.2 * 1024 * 1024) {
      const dataUrl = await readBlobAsDataUrl(fileOrBlob);
      const res = await fetch('/api/blob/upload-base64', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          dataUrl,
          filename: safeName,
          folder,
          mimeType: contentType
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.url) {
        throw new Error(json.message || 'Fallback file upload failed.');
      }
      return {
        url: json.url,
        downloadUrl: `${json.url}?download=1`,
        pathname,
        contentType: json.mimeType || contentType,
        size: fileOrBlob.size
      };
    }
    throw clientUploadErr;
  } finally {
    done();
  }
}

/**
 * Triggers a reliable cross-origin file download from a Vercel Blob URL or Data URL.
 */
export async function downloadBlobOrDataUrl(url: string, filename: string): Promise<void> {
  if (!url) return;
  if (url.startsWith('data:')) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return;
  }

  try {
    const res = await fetch(url);
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(objUrl);
  } catch {
    window.open(url, '_blank');
  }
}
