import { Response } from 'express';
import { query } from '../config/db';
import { AuthenticatedRequest } from '../middleware/authMiddleware';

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
             d.created_by as "createdBy", u.us_name as "createdByName",
             d.created_at as "createdAt", d.updated_at as "updatedAt"
      FROM expance.tbl_home_documents d
      LEFT JOIN expance.tbluser u ON d.created_by = u.us_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY d.updated_at DESC
    `;

    const result = await query(sql, params);
    res.json({ success: true, documents: result.rows });
  } catch (error) {
    console.error('getDocuments error:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve home documents.' });
  }
};

export const createDocument = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const userId = req.user!.userId;
    const { category, title, description, accountOrIdentifier, fileName, mimeType, fileData } = req.body;

    if (!category || !title) {
      res.status(400).json({ success: false, message: 'Document category and title are required.' });
      return;
    }

    const result = await query(
      `INSERT INTO expance.tbl_home_documents (
        fam_id, category, title, description, account_or_identifier,
        file_name, mime_type, file_data, created_by, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING doc_id`,
      [
        familyId,
        category,
        title.trim(),
        description || '',
        accountOrIdentifier || '',
        fileName || null,
        mimeType || null,
        fileData || null,
        userId
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Document saved to Home Vault successfully.',
      docId: result.rows[0].doc_id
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
    const { category, title, description, accountOrIdentifier, fileName, mimeType, fileData } = req.body;

    const checkRes = await query(
      'SELECT doc_id FROM expance.tbl_home_documents WHERE doc_id = $1 AND fam_id = $2',
      [Number(docId), familyId]
    );

    if (checkRes.rows.length === 0) {
      res.status(404).json({ success: false, message: 'Document not found or unauthorized.' });
      return;
    }

    await query(
      `UPDATE expance.tbl_home_documents SET
        category = COALESCE($1, category),
        title = COALESCE($2, title),
        description = COALESCE($3, description),
        account_or_identifier = COALESCE($4, account_or_identifier),
        file_name = CASE WHEN $5 IS NOT NULL THEN $5 ELSE file_name END,
        mime_type = CASE WHEN $6 IS NOT NULL THEN $6 ELSE mime_type END,
        file_data = CASE WHEN $7 IS NOT NULL THEN $7 ELSE file_data END,
        updated_at = CURRENT_TIMESTAMP
       WHERE doc_id = $8`,
      [category, title, description, accountOrIdentifier, fileName, mimeType, fileData, Number(docId)]
    );

    res.json({ success: true, message: 'Document updated successfully.' });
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
      'SELECT doc_id FROM expance.tbl_home_documents WHERE doc_id = $1 AND fam_id = $2',
      [Number(docId), familyId]
    );

    if (checkRes.rows.length === 0) {
      res.status(404).json({ success: false, message: 'Document not found or unauthorized.' });
      return;
    }

    await query('DELETE FROM expance.tbl_home_documents WHERE doc_id = $1', [Number(docId)]);
    res.json({ success: true, message: 'Document removed from Home Vault.' });
  } catch (error) {
    console.error('deleteDocument error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete document.' });
  }
};
