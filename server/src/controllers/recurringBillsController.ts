import { Response } from 'express';
import { query, getClient } from '../config/db';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { calculateEqualSplits, roundCurrency } from '@family-expense-tracker/shared';
import { invalidateMetricsCache } from './expenseController';
import { invalidateReportCache } from './settlementController';

export const getRecurringBills = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const todayDate = now.getDate();

    const result = await query(
      `SELECT r.id, r.fam_id as "famId", r.title, r.amount,
              r.category_id as "categoryId", c.exp_name as "categoryName",
              r.paid_by_user_id as "paidByUserId", u.us_name as "paidByUserName",
              r.day_of_month as "dayOfMonth", r.last_posted_month as "lastPostedMonth",
              r.is_active as "isActive", r.created_at as "createdAt"
       FROM expance.tbl_recurring_bills r
       LEFT JOIN expance.tblexpencecategory c ON r.category_id = c.exp_id
       LEFT JOIN expance.tbluser u ON r.paid_by_user_id = u.us_id
       WHERE r.fam_id = $1 AND r.is_active = TRUE
       ORDER BY r.day_of_month ASC`,
      [familyId]
    );

    const bills = result.rows.map((row: any) => {
      const isPostedThisMonth = row.lastPostedMonth === currentMonthStr;
      let status: 'POSTED' | 'DUE_TODAY' | 'UPCOMING' | 'OVERDUE' = 'UPCOMING';
      let daysUntilDue = row.dayOfMonth - todayDate;

      if (isPostedThisMonth) {
        status = 'POSTED';
      } else if (daysUntilDue === 0) {
        status = 'DUE_TODAY';
      } else if (daysUntilDue < 0) {
        status = 'OVERDUE';
      } else {
        status = 'UPCOMING';
      }

      return {
        ...row,
        amount: parseFloat(row.amount),
        isPostedThisMonth,
        daysUntilDue,
        status,
        currentMonthStr
      };
    });

    res.json({ success: true, bills, currentMonthStr });
  } catch (error) {
    console.error('getRecurringBills error:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve recurring bills.' });
  }
};

export const createRecurringBill = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const userId = req.user!.userId;
    const { title, amount, categoryId, paidByUserId, dayOfMonth } = req.body;

    if (!title || !title.trim()) {
      res.status(400).json({ success: false, message: 'Bill title is required (e.g. House Rent, Cook Salary).' });
      return;
    }

    const numAmount = parseFloat(String(amount));
    if (!numAmount || numAmount <= 0) {
      res.status(400).json({ success: false, message: 'Please enter a valid amount.' });
      return;
    }

    const day = parseInt(String(dayOfMonth), 10) || 1;
    const cleanDay = Math.min(Math.max(day, 1), 31);
    const payerId = paidByUserId ? Number(paidByUserId) : userId;

    const result = await query(
      `INSERT INTO expance.tbl_recurring_bills (
        fam_id, title, amount, category_id, paid_by_user_id, day_of_month
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, title, amount, day_of_month as "dayOfMonth"`,
      [familyId, title.trim(), numAmount, categoryId || null, payerId, cleanDay]
    );

    res.status(201).json({
      success: true,
      message: 'Recurring bill created successfully.',
      bill: result.rows[0]
    });
  } catch (error) {
    console.error('createRecurringBill error:', error);
    res.status(500).json({ success: false, message: 'Failed to create recurring bill.' });
  }
};

export const updateRecurringBill = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { id } = req.params;
    const { title, amount, categoryId, paidByUserId, dayOfMonth, isActive } = req.body;

    const numAmount = amount !== undefined ? parseFloat(String(amount)) : null;
    const day = dayOfMonth !== undefined ? Math.min(Math.max(parseInt(String(dayOfMonth), 10), 1), 31) : null;

    const result = await query(
      `UPDATE expance.tbl_recurring_bills SET
        title = COALESCE($1, title),
        amount = COALESCE($2, amount),
        category_id = COALESCE($3, category_id),
        paid_by_user_id = COALESCE($4, paid_by_user_id),
        day_of_month = COALESCE($5, day_of_month),
        is_active = COALESCE($6, is_active)
       WHERE id = $7 AND fam_id = $8
       RETURNING id, title, amount, day_of_month as "dayOfMonth"`,
      [title ? title.trim() : null, numAmount, categoryId, paidByUserId, day, isActive, Number(id), familyId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, message: 'Recurring bill not found.' });
      return;
    }

    res.json({ success: true, message: 'Recurring bill updated successfully.' });
  } catch (error) {
    console.error('updateRecurringBill error:', error);
    res.status(500).json({ success: false, message: 'Failed to update recurring bill.' });
  }
};

export const deleteRecurringBill = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { id } = req.params;

    await query(
      `DELETE FROM expance.tbl_recurring_bills WHERE id = $1 AND fam_id = $2`,
      [Number(id), familyId]
    );

    res.json({ success: true, message: 'Recurring bill removed.' });
  } catch (error) {
    console.error('deleteRecurringBill error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete recurring bill.' });
  }
};

export const postRecurringBillNow = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  let client;
  try {
    const familyId = req.user!.familyId;
    const currentUserId = req.user!.userId;
    const { id } = req.params;

    // 1. Fetch recurring bill
    const billRes = await query(
      `SELECT * FROM expance.tbl_recurring_bills WHERE id = $1 AND fam_id = $2`,
      [Number(id), familyId]
    );

    if (billRes.rows.length === 0) {
      res.status(404).json({ success: false, message: 'Recurring bill not found.' });
      return;
    }

    const bill = billRes.rows[0];
    const amount = parseFloat(bill.amount);
    const categoryId = bill.category_id || 1;
    const payerId = bill.paid_by_user_id || currentUserId;

    // 2. Fetch active family members for equal split
    const membersRes = await query(
      `SELECT us_id as "userId" FROM expance.tbluser WHERE us_family_id = $1 AND us_isactive = 1 AND us_approve_status = 1`,
      [familyId]
    );

    const activeMemberIds: number[] = membersRes.rows.map((r: any) => Number(r.userId));
    if (activeMemberIds.length === 0) {
      res.status(400).json({ success: false, message: 'No active roommates found in household.' });
      return;
    }

    const equalSplits = calculateEqualSplits(amount, activeMemberIds);

    client = await getClient();
    await client.query('BEGIN');

    const expenseDate = new Date();
    const currentMonthStr = `${expenseDate.getFullYear()}-${String(expenseDate.getMonth() + 1).padStart(2, '0')}`;

    // 3. Insert into tblexpencemaster
    const insertMasterRes = await client.query(
      `INSERT INTO expance.tblexpencemaster (
        e_date, e_price, e_us_id, e_catergory_id, e_fam_id,
        exp_name, e_desc, e_entry_date, is_active, created_by_user_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, 1, $8)
      RETURNING expense_id`,
      [
        expenseDate,
        amount,
        payerId,
        categoryId,
        familyId,
        bill.title,
        `Auto-posted recurring bill for ${currentMonthStr}`,
        currentUserId
      ]
    );

    const expenseId = insertMasterRes.rows[0].expense_id;

    // 4. Insert splits into tblexpence_details
    for (const split of equalSplits) {
      await client.query(
        `INSERT INTO expance.tblexpence_details (
          e_us_id, expd_fam_id, expd_expe_id, expd_exp_price, expd_to_user, expd_entry_date
        ) VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)`,
        [split.userId, familyId, expenseId, split.amount, payerId]
      );
    }

    // 5. Update last_posted_month
    await client.query(
      `UPDATE expance.tbl_recurring_bills SET last_posted_month = $1 WHERE id = $2`,
      [currentMonthStr, Number(id)]
    );

    await client.query('COMMIT');

    invalidateMetricsCache(familyId);
    invalidateReportCache(familyId);

    res.json({
      success: true,
      message: `"${bill.title}" (₹${amount}) posted to household ledger for ${currentMonthStr}!`,
      expenseId
    });
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch(() => undefined);
    console.error('postRecurringBillNow error:', error);
    res.status(500).json({ success: false, message: 'Failed to post recurring bill.' });
  } finally {
    client?.release();
  }
};
