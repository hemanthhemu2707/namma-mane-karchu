import { Response } from 'express';
import { query } from '../config/db';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import {
  collectDocumentBlobUrls,
  deleteBlobUrls,
  isVercelBlobUrl,
  uploadDataUrlToBlob
} from '../services/blobService';

interface VaultStoredFile {
  name: string;
  mimeType: string;
  data: string;
  url?: string;
  downloadUrl?: string;
  size?: number;
}

/**
 * Ensures any base64 file payloads are uploaded to Vercel Blob so only CDN URLs
 * are persisted in PostgreSQL.
 */
async function normalizeVaultFilesToBlob(
  files: any,
  fileData: string | null | undefined,
  fileName: string | null | undefined,
  mimeType: string | null | undefined,
  familyId: number
): Promise<VaultStoredFile[]> {
  const rawItems: Array<{ name: string; mimeType: string; data: string; downloadUrl?: string; size?: number }> = [];

  if (Array.isArray(files) && files.length > 0) {
    files.forEach((f: any, idx: number) => {
      const src = f?.url || f?.data;
      if (f && src) {
        rawItems.push({
          name: f.name || `file_${idx + 1}`,
          mimeType:
            f.mimeType ||
            (String(src).startsWith('data:application/pdf') || String(src).toLowerCase().includes('.pdf')
              ? 'application/pdf'
              : 'image/jpeg'),
          data: src,
          downloadUrl: f.downloadUrl,
          size: f.size || undefined
        });
      }
    });
  } else if (fileData) {
    rawItems.push({
      name: fileName || 'document',
      mimeType:
        mimeType ||
        (String(fileData).startsWith('data:application/pdf') || String(fileData).toLowerCase().includes('.pdf')
          ? 'application/pdf'
          : 'image/jpeg'),
      data: fileData
    });
  }

  const normalized: VaultStoredFile[] = [];
  for (const item of rawItems) {
    if (isVercelBlobUrl(item.data) || /^https?:\/\//i.test(item.data)) {
      normalized.push({
        name: item.name,
        mimeType: item.mimeType,
        data: item.data,
        url: item.data,
        downloadUrl: item.downloadUrl || `${item.data}${item.data.includes('?') ? '&' : '?'}download=1`,
        size: item.size
      });
    } else {
      const uploaded = await uploadDataUrlToBlob(
        item.data,
        `vault/fam-${familyId}`,
        item.name,
        item.mimeType
      );
      normalized.push({
        name: item.name,
        mimeType: uploaded.mimeType || item.mimeType,
        data: uploaded.url,
        url: uploaded.url,
        downloadUrl: isVercelBlobUrl(uploaded.url) ? `${uploaded.url}?download=1` : undefined,
        size: item.size || uploaded.size
      });
    }
  }

  return normalized;
}

export const getDocuments = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { category, search } = req.query;

    const conditions: string[] = ['d.fam_id = $1'];
    const params: any[] = [familyId];
    let pIdx = 2;

    if (category && category !== 'ALL') {
      conditions.push(`d.category = $${pIdx++}`);
      params.push(category);
    }
    if (search) {
      conditions.push(`(d.title ILIKE $${pIdx} OR d.description ILIKE $${pIdx} OR d.account_or_identifier ILIKE $${pIdx})`);
      params.push(`%${search}%`);
      pIdx++;
    }

    const sql = `
      SELECT d.doc_id as "docId", d.fam_id as "famId", d.category,
             d.title, d.description, d.account_or_identifier as "accountOrIdentifier",
             d.file_name as "fileName", d.mime_type as "mimeType", d.file_data as "fileData",
             COALESCE(d.files, '[]'::jsonb) as files,
             d.warranty_expiry_date as "warrantyExpiryDate",
             d.amc_due_date as "amcDueDate",
             d.service_contact as "serviceContact",
             d.created_by as "createdBy", u.us_name as "createdByName",
             d.created_at as "createdAt", d.updated_at as "updatedAt"
      FROM expance.tbl_home_documents d
      LEFT JOIN expance.tbluser u ON d.created_by = u.us_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY d.updated_at DESC
    `;

    const result = await query(sql, params);

    const documents = result.rows.map((row: any) => {
      let files = Array.isArray(row.files) ? row.files : [];
      if (files.length === 0 && row.fileData) {
        files = [{
          name: row.fileName || 'document',
          mimeType: row.mimeType || (row.fileData.startsWith('data:application/pdf') ? 'application/pdf' : 'image/jpeg'),
          data: row.fileData,
          url: isVercelBlobUrl(row.fileData) ? row.fileData : undefined
        }];
      }
      return {
        ...row,
        files
      };
    });

    res.json({ success: true, documents });
  } catch (error) {
    console.error('getDocuments error:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve home documents.' });
  }
};

export const createDocument = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const userId = req.user!.userId;
    const { category, title, description, accountOrIdentifier, fileName, mimeType, fileData, files, warrantyExpiryDate, amcDueDate, serviceContact } = req.body;

    if (!category || !title) {
      res.status(400).json({ success: false, message: 'Document category and title are required.' });
      return;
    }

    const filesList = await normalizeVaultFilesToBlob(files, fileData, fileName, mimeType, familyId);
    const primaryFile = filesList[0] || null;

    const result = await query(
      `INSERT INTO expance.tbl_home_documents (
        fam_id, category, title, description, account_or_identifier,
        file_name, mime_type, file_data, files,
        warranty_expiry_date, amc_due_date, service_contact,
        created_by, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING doc_id`,
      [
        familyId,
        category,
        title.trim(),
        description || '',
        accountOrIdentifier || '',
        primaryFile ? primaryFile.name : (fileName || null),
        primaryFile ? primaryFile.mimeType : (mimeType || null),
        primaryFile ? primaryFile.data : null,
        JSON.stringify(filesList),
        warrantyExpiryDate || null,
        amcDueDate || null,
        serviceContact || null,
        userId
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Document saved to Home Vault successfully.',
      docId: result.rows[0].doc_id,
      filesCount: filesList.length,
      files: filesList
    });
  } catch (error) {
    console.error('createDocument error:', error);
    res.status(500).json({ success: false, message: 'Failed to save document.' });
  }
};

export const updateDocument = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { docId } = req.params;
    const { category, title, description, accountOrIdentifier, fileName, mimeType, fileData, files, warrantyExpiryDate, amcDueDate, serviceContact } = req.body;

    const checkRes = await query(
      'SELECT doc_id, file_data, files FROM expance.tbl_home_documents WHERE doc_id = $1 AND fam_id = $2',
      [Number(docId), familyId]
    );

    if (checkRes.rows.length === 0) {
      res.status(404).json({ success: false, message: 'Document not found or unauthorized.' });
      return;
    }

    const existingDoc = checkRes.rows[0];
    let filesList: VaultStoredFile[] | null = null;
    let primaryFile: VaultStoredFile | null = null;

    if (files !== undefined && Array.isArray(files)) {
      filesList = await normalizeVaultFilesToBlob(files, undefined, undefined, undefined, familyId);
      primaryFile = filesList[0] || null;
    } else if (fileData !== undefined && fileData !== null) {
      filesList = await normalizeVaultFilesToBlob(undefined, fileData, fileName, mimeType, familyId);
      primaryFile = filesList[0] || null;
    }

    const filesParam = filesList !== null ? JSON.stringify(filesList) : null;
    const primaryName = primaryFile ? primaryFile.name : (fileName !== undefined ? fileName : null);
    const primaryMime = primaryFile ? primaryFile.mimeType : (mimeType !== undefined ? mimeType : null);
    const primaryData = primaryFile ? primaryFile.data : (filesList !== null ? null : (fileData !== undefined ? fileData : null));

    await query(
      `UPDATE expance.tbl_home_documents SET
        category = COALESCE($1, category),
        title = COALESCE($2, title),
        description = COALESCE($3, description),
        account_or_identifier = COALESCE($4, account_or_identifier),
        file_name = CASE WHEN $5::text IS NOT NULL OR $8::jsonb IS NOT NULL THEN $5 ELSE file_name END,
        mime_type = CASE WHEN $6::text IS NOT NULL OR $8::jsonb IS NOT NULL THEN $6 ELSE mime_type END,
        file_data = CASE WHEN $7::text IS NOT NULL OR $8::jsonb IS NOT NULL THEN $7 ELSE file_data END,
        files = CASE WHEN $8::jsonb IS NOT NULL THEN $8::jsonb ELSE files END,
        warranty_expiry_date = CASE WHEN $9::text IS NOT NULL THEN $9::date ELSE warranty_expiry_date END,
        amc_due_date = CASE WHEN $10::text IS NOT NULL THEN $10::date ELSE amc_due_date END,
        service_contact = CASE WHEN $11::text IS NOT NULL THEN $11 ELSE service_contact END,
        updated_at = CURRENT_TIMESTAMP
       WHERE doc_id = $12`,
      [
        category,
        title,
        description,
        accountOrIdentifier,
        primaryName,
        primaryMime,
        primaryData,
        filesParam,
        warrantyExpiryDate !== undefined ? warrantyExpiryDate : null,
        amcDueDate !== undefined ? amcDueDate : null,
        serviceContact !== undefined ? serviceContact : null,
        Number(docId)
      ]
    );

    // Clean up any removed Vercel Blob objects
    if (filesList !== null) {
      const oldUrls = collectDocumentBlobUrls(existingDoc);
      const keepUrls = new Set(filesList.map((f) => f.url || f.data));
      const removedUrls = oldUrls.filter((u) => !keepUrls.has(u));
      if (removedUrls.length > 0) {
        await deleteBlobUrls(removedUrls);
      }
    }

    res.json({ success: true, message: 'Document updated successfully.', files: filesList || undefined });
  } catch (error) {
    console.error('updateDocument error:', error);
    res.status(500).json({ success: false, message: 'Failed to update document.' });
  }
};

export const deleteDocument = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { docId } = req.params;

    const checkRes = await query(
      'SELECT doc_id, file_data, files FROM expance.tbl_home_documents WHERE doc_id = $1 AND fam_id = $2',
      [Number(docId), familyId]
    );

    if (checkRes.rows.length === 0) {
      res.status(404).json({ success: false, message: 'Document not found or unauthorized.' });
      return;
    }

    const blobUrls = collectDocumentBlobUrls(checkRes.rows[0]);
    await query('DELETE FROM expance.tbl_home_documents WHERE doc_id = $1', [Number(docId)]);
    await deleteBlobUrls(blobUrls);

    res.json({ success: true, message: 'Document removed from Home Vault.' });
  } catch (error) {
    console.error('deleteDocument error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete document.' });
  }
};
