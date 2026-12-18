import { Response } from 'express';
import { query, readReportSections, reportDate } from '../config/db';
import { AuthenticatedRequest } from '../middleware/authMiddleware';

export const getSavingsPots = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;

    const sql = `
      SELECT p.id, p.fam_id as "famId", p.name, p.target_amount as "targetAmount",
             p.description, p.is_achieved as "isAchieved", p.created_at as "createdAt",
             u.us_name as "createdByName",
             COALESCE(SUM(c.amount), 0) as "collectedAmount",
             COUNT(c.id)::text as "contributionsCount"
      FROM expance.tbl_savings_pots p
      LEFT JOIN expance.tbluser u ON p.created_by = u.us_id
      LEFT JOIN expance.tbl_savings_contributions c ON p.id = c.pot_id
      WHERE p.fam_id = $1
      GROUP BY p.id, u.us_name
      ORDER BY p.is_achieved ASC, p.created_at DESC
    `;

    // Fetch contributions list for all pots
    const contSql = `
      SELECT c.id, c.pot_id as "potId", c.amount, c.notes, c.created_at as "createdAt",
             u.us_name as "userName",
             COALESCE(NULLIF(u.us_photo_url, ''), CASE WHEN u.us_photo IS NOT NULL AND length(u.us_photo) > 0 THEN '/api/users/' || u.us_id || '/photo' ELSE '' END) as "userPhoto"
      FROM expance.tbl_savings_contributions c
      JOIN expance.tbl_savings_pots p ON c.pot_id = p.id
      LEFT JOIN expance.tbluser u ON c.user_id = u.us_id
      WHERE p.fam_id = $1
      ORDER BY c.created_at DESC
      LIMIT 100
    `;
    const [result, contResult] = await readReportSections([sql, contSql], [familyId]);

    const contributionsByPot: Record<number, any[]> = {};
    contResult.rows.forEach((r: any) => {
      if (!contributionsByPot[r.potId]) contributionsByPot[r.potId] = [];
      contributionsByPot[r.potId].push({
        id: r.id,
        amount: parseFloat(r.amount),
        notes: r.notes,
        createdAt: reportDate(r.createdAt),
        userName: r.userName || 'Roommate'
      });
    });

    const pots = result.rows.map((row: any) => {
      const target = parseFloat(row.targetAmount) || 0;
      const collected = parseFloat(row.collectedAmount) || 0;
      const progress = target > 0 ? Math.min(100, Math.round((collected / target) * 100)) : 100;
      const isAchieved = row.isAchieved || (target > 0 && collected >= target);

      return {
        ...row,
        createdAt: reportDate(row.createdAt),
        targetAmount: target,
        collectedAmount: collected,
        remainingAmount: Math.max(0, target - collected),
        progressPercentage: progress,
        isAchieved,
        contributions: contributionsByPot[row.id] || []
      };
    });

    res.json({ success: true, pots });
  } catch (error) {
    console.error('getSavingsPots error:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve savings pots.' });
  }
};

export const createSavingsPot = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const userId = req.user!.userId;
    const { name, targetAmount, description } = req.body;

    if (!name || !name.trim()) {
      res.status(400).json({ success: false, message: 'Pot name is required (e.g. Deposit Fund, Washing Machine Pot).' });
      return;
    }

    const target = parseFloat(String(targetAmount));
    if (!target || target <= 0) {
      res.status(400).json({ success: false, message: 'Please specify a valid target amount.' });
      return;
    }

    const result = await query(
      `INSERT INTO expance.tbl_savings_pots (
        fam_id, name, target_amount, description, created_by
      ) VALUES ($1, $2, $3, $4, $5)
      RETURNING id, name, target_amount as "targetAmount"`,
      [familyId, name.trim(), target, description ? description.trim() : '', userId]
    );

    res.status(201).json({
      success: true,
      message: 'Household savings pot created successfully!',
      pot: result.rows[0]
    });
  } catch (error) {
    console.error('createSavingsPot error:', error);
    res.status(500).json({ success: false, message: 'Failed to create savings pot.' });
  }
};

export const contributeToPot = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const userId = req.user!.userId;
    const { id } = req.params;
    const { amount, notes } = req.body;

    const numAmount = parseFloat(String(amount));
    if (!numAmount || numAmount <= 0) {
      res.status(400).json({ success: false, message: 'Please enter a valid contribution amount.' });
      return;
    }

    // Verify pot belongs to family
    const checkRes = await query(
      `SELECT * FROM expance.tbl_savings_pots WHERE id = $1 AND fam_id = $2`,
      [Number(id), familyId]
    );

    if (checkRes.rows.length === 0) {
      res.status(404).json({ success: false, message: 'Savings pot not found.' });
      return;
    }

    const pot = checkRes.rows[0];

    // Insert contribution
    await query(
      `INSERT INTO expance.tbl_savings_contributions (
        pot_id, user_id, amount, notes
      ) VALUES ($1, $2, $3, $4)`,
      [Number(id), userId, numAmount, notes ? notes.trim() : null]
    );

    // Recompute collected sum
    const sumRes = await query(
      `SELECT COALESCE(SUM(amount), 0) as total FROM expance.tbl_savings_contributions WHERE pot_id = $1`,
      [Number(id)]
    );
    const newTotal = parseFloat(sumRes.rows[0].total);
    const target = parseFloat(pot.target_amount);

    if (newTotal >= target && !pot.is_achieved) {
      await query(`UPDATE expance.tbl_savings_pots SET is_achieved = TRUE WHERE id = $1`, [Number(id)]);
    }

    res.json({
      success: true,
      message: `Contributed ₹${numAmount} to "${pot.name}"!`,
      newTotal,
      targetAmount: target,
      isAchieved: newTotal >= target
    });
  } catch (error) {
    console.error('contributeToPot error:', error);
    res.status(500).json({ success: false, message: 'Failed to record contribution.' });
  }
};

export const deleteSavingsPot = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { id } = req.params;

    await query(
      `DELETE FROM expance.tbl_savings_pots WHERE id = $1 AND fam_id = $2`,
      [Number(id), familyId]
    );

    res.json({ success: true, message: 'Savings pot removed.' });
  } catch (error) {
    console.error('deleteSavingsPot error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete savings pot.' });
  }
};
