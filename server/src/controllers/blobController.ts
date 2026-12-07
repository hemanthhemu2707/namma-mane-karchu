import { Request, Response } from 'express';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { isBlobConfigured, uploadDataUrlToBlob } from '../services/blobService';

const ALLOWED_CONTENT_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
  'application/pdf'
];

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

/**
 * Handles `@vercel/blob/client` direct browser-to-Blob upload token issuance
 * and upload-completion webhook events.
 */
export const handleBlobUpload = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!isBlobConfigured()) {
    res.status(503).json({
      success: false,
      message: 'Vercel Blob storage is not configured (BLOB_READ_WRITE_TOKEN missing).'
    });
    return;
  }

  try {
    const body = req.body as HandleUploadBody;
    const familyId = req.user?.familyId || 0;
    const userId = req.user?.userId || 0;

    const jsonResponse = await handleUpload({
      body,
      request: req as unknown as Request,
      onBeforeGenerateToken: async (pathname: string) => {
        if (!req.user) {
          throw new Error('Authentication required to obtain a Blob upload token.');
        }

        // Scope uploads strictly to allowed household prefixes
        const allowedPrefixes = [
          `vault/fam-${familyId}/`,
          `avatars/fam-${familyId}/`,
          `receipts/fam-${familyId}/`
        ];
        if (!allowedPrefixes.some((prefix) => pathname.startsWith(prefix))) {
          throw new Error('Invalid upload target pathname for this household.');
        }

        return {
          allowedContentTypes: ALLOWED_CONTENT_TYPES,
          maximumSizeInBytes: MAX_UPLOAD_BYTES,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({ userId, familyId })
        };
      },
      onUploadCompleted: async () => {
        // DB persistence happens in the resource API call using the returned blob URL
      }
    });

    res.json(jsonResponse);
  } catch (error: any) {
    console.error('handleBlobUpload error:', error);
    const status = error?.message?.includes('Authentication') ? 401 : 400;
    res.status(status).json({ success: false, message: error?.message || 'Blob upload failed.' });
  }
};

/**
 * Fallback server-side upload endpoint for base64 data URLs.
 */
export const uploadBase64ToBlobEndpoint = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { dataUrl, filename = 'file', folder = 'vault', mimeType } = req.body;

    if (!dataUrl || typeof dataUrl !== 'string') {
      res.status(400).json({ success: false, message: 'dataUrl is required.' });
      return;
    }

    const safeFolder = ['vault', 'avatars', 'receipts'].includes(folder) ? folder : 'vault';
    const result = await uploadDataUrlToBlob(
      dataUrl,
      `${safeFolder}/fam-${familyId}`,
      filename,
      mimeType || 'application/octet-stream'
    );

    res.json({
      success: true,
      url: result.url,
      mimeType: result.mimeType,
      size: result.size
    });
  } catch (error: any) {
    console.error('uploadBase64ToBlobEndpoint error:', error);
    res.status(500).json({ success: false, message: error?.message || 'Failed to upload file.' });
  }
};
