import { Response } from 'express';
import { query, getClient } from '../config/db';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { calculateEqualSplits, roundCurrency } from '@family-expense-tracker/shared';
import { sendPushToFamily } from './pushController';
import { invalidateReportCache } from './settlementController';
import { sendExpenseNotificationEmail } from '../services/emailService';
import { sendExpenseNotificationWhatsApp } from '../services/whatsappWebService';

// High-speed In-Memory Cache for Dashboard Metrics (15s TTL)
const metricsCache = new Map<string, { timestamp: number; payload: any }>();
const METRICS_CACHE_TTL_MS = 15000;

export function invalidateMetricsCache(familyId?: number): void {
  if (!familyId) {
    metricsCache.clear();
  } else {
    for (const key of metricsCache.keys()) {
      if (key.startsWith(`fam_${familyId}_`)) {
        metricsCache.delete(key);
      }
    }
  }
}

const MAX_EXPENSE_AMOUNT = 99_999_999.99;

function isValidMoney(value: unknown, allowZero = false): value is number | string {
  const amount = Number(value);
  return Number.isFinite(amount) && amount <= MAX_EXPENSE_AMOUNT &&
    (allowZero ? amount >= 0 : amount > 0) && Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-7;
}

function validateExpenseFields(amount: unknown, categoryId: unknown, date: unknown, name: unknown): string | null {
  if (!isValidMoney(amount)) return 'Amount must be between ₹0.01 and ₹99,999,999.99 with at most two decimal places.';
  if (!Number.isInteger(Number(categoryId)) || Number(categoryId) <= 0) return 'A valid expense category is required.';
  if (date !== undefined && date !== null && date !== '' && !Number.isFinite(new Date(date as string).getTime())) return 'A valid expense date is required.';
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 255) return 'Expense title is required and must be 255 characters or fewer.';
  return null;
}

function validateSplits(splits: unknown, familyMemberIds: Set<number>, amount: number): string | null {
  if (!Array.isArray(splits) || splits.length === 0) return 'At least one expense participant is required.';
  const seen = new Set<number>();
  let totalCents = 0;
  for (const split of splits) {
    const userId = Number(split?.userId);
    if (!Number.isInteger(userId) || !familyMemberIds.has(userId) || seen.has(userId)) {
      return 'Every split participant must be a unique, active member of this household.';
    }
    if (!isValidMoney(split?.amount, true)) return 'Each split amount must be non-negative and have at most two decimal places.';
    seen.add(userId);
    totalCents += Math.round(Number(split.amount) * 100);
  }
  if (totalCents !== Math.round(amount * 100)) return 'Split amounts must add up exactly to the expense amount.';
  return null;
}

export const getCategories = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const result = await query(
      'SELECT exp_id as id, exp_name as name, exp_desc as description, COALESCE(budget_ceiling, 0) as "budgetCeiling" FROM expance.tblexpencecategory ORDER BY exp_name ASC'
    );
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.json({ success: true, categories: result.rows });
  } catch (error) {
    console.error('getCategories error:', error);
    res.status(500).json({ success: false, message: 'Failed to load categories.' });
  }
};

export const getExpenses = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const {
      startDate,
      endDate,
      categoryId,
      userId,
      forUserId,
      tripId,
      search,
      page = 1,
      limit = 50,
      sortBy
    } = req.query;

    const conditions: string[] = ['m.e_fam_id = $1', 'm.is_active = 1'];
    const params: any[] = [familyId];
    let pIdx = 2;

    if (tripId) {
      conditions.push(`m.trip_id = $${pIdx++}`);
      params.push(Number(tripId));
    }

    if (startDate) {
      conditions.push(`m.e_date >= $${pIdx++}`);
      const sStr = String(startDate);
      const sDate = sStr.includes('T') ? new Date(sStr) : new Date(`${sStr}T00:00:00.000Z`);
      params.push(sDate);
    }
    if (endDate) {
      conditions.push(`m.e_date <= $${pIdx++}`);
      const eStr = String(endDate);
      const eDate = eStr.includes('T') ? new Date(eStr) : new Date(`${eStr}T23:59:59.999Z`);
      params.push(eDate);
    }
    if (categoryId) {
      conditions.push(`m.e_catergory_id = $${pIdx++}`);
      params.push(Number(categoryId));
    }
    if (userId) {
      // User who paid
      conditions.push(`m.e_us_id = $${pIdx++}`);
      params.push(Number(userId));
    }
    if (forUserId) {
      // User who is part of the split
      conditions.push(`EXISTS (
        SELECT 1 FROM expance.tblexpence_details d
        JOIN expance.tbluser split_user ON split_user.us_id = d.e_us_id AND split_user.us_family_id = m.e_fam_id
        WHERE d.expd_expe_id = m.expense_id AND d.expd_fam_id = m.e_fam_id AND d.e_us_id = $${pIdx++}
      )`);
      params.push(Number(forUserId));
    }
    if (search) {
      conditions.push(`(m.exp_name ILIKE $${pIdx} OR m.e_desc ILIKE $${pIdx})`);
      params.push(`%${search}%`);
      pIdx++;
    }

    const pageNumber = Number(page);
    const pageLimit = Number(limit);
    if (!Number.isInteger(pageNumber) || pageNumber < 1 || !Number.isInteger(pageLimit) || pageLimit < 1 || pageLimit > 200) {
      res.status(400).json({ success: false, message: 'Page must be positive and limit must be between 1 and 200.' });
      return;
    }
    const offset = (pageNumber - 1) * pageLimit;

    // Get count and sum
    const countSql = `
      SELECT COUNT(*) as count, COALESCE(SUM(m.e_price), 0) as total_amount
      FROM expance.tblexpencemaster m
      WHERE ${conditions.join(' AND ')}
    `;
    const countRes = await query(countSql, params);
    const totalCount = parseInt(countRes.rows[0].count, 10);
    const totalAmount = parseFloat(countRes.rows[0].total_amount);

    const sortClause = (sortBy === 'created' || sortBy === 'createdAt' || sortBy === 'recent')
      ? 'ORDER BY COALESCE(m.e_entry_date, m.e_date) DESC, m.expense_id DESC'
      : (sortBy === 'oldest'
        ? 'ORDER BY m.e_date ASC, m.expense_id ASC'
        : 'ORDER BY m.e_date DESC, m.expense_id DESC');

    // Get paginated expenses
    const listSql = `
      SELECT m.expense_id as id, m.e_date as date, m.e_price as price,
             m.e_us_id as "userId", u.us_name as "userName",
             COALESCE(m.created_by_user_id, m.e_us_id) as "createdByUserId",
             m.e_catergory_id as "categoryId", c.exp_name as "categoryName",
             m.e_fam_id as "familyId", m.exp_name as name, m.e_desc as description,
             m.trip_id as "tripId", t.title as "tripTitle",
             m.e_entry_date as "entryDate"
      FROM expance.tblexpencemaster m
      JOIN expance.tbluser u ON m.e_us_id = u.us_id
      JOIN expance.tblexpencecategory c ON m.e_catergory_id = c.exp_id
      LEFT JOIN expance.tbl_trips_events t ON m.trip_id = t.id
      WHERE ${conditions.join(' AND ')}
      ${sortClause}
      LIMIT $${pIdx++} OFFSET $${pIdx++}
    `;
    params.push(pageLimit, offset);

    const listRes = await query(listSql, params);
    const expenses = listRes.rows;

    // Fetch splits for these expenses
    if (expenses.length > 0) {
      const expIds = expenses.map(e => e.id);
      const splitsRes = await query(
        `SELECT d.expd_id as id, d.expd_expe_id as "expenseId",
                d.e_us_id as "userId", u.us_name as "userName",
                d.expd_exp_price as amount, d.expd_to_user as "toUserId",
                tu.us_name as "toUserName"
         FROM expance.tblexpence_details d
         JOIN expance.tbluser u ON d.e_us_id = u.us_id AND u.us_family_id = d.expd_fam_id
         JOIN expance.tbluser tu ON d.expd_to_user = tu.us_id AND tu.us_family_id = d.expd_fam_id
         WHERE d.expd_expe_id = ANY($1) AND d.expd_fam_id = $2
         ORDER BY d.expd_id ASC`,
        [expIds, familyId]
      );

      const splitMap: Record<number, any[]> = {};
      splitsRes.rows.forEach(s => {
        if (!splitMap[s.expenseId]) splitMap[s.expenseId] = [];
        splitMap[s.expenseId].push(s);
      });

      expenses.forEach(e => {
        e.splits = splitMap[e.id] || [];
      });
    }

    res.json({
      success: true,
      expenses,
      pagination: {
        total: totalCount,
        totalAmount,
        page: Number(page),
        limit: pageLimit,
        pages: Math.ceil(totalCount / pageLimit)
      }
    });
  } catch (error) {
    console.error('getExpenses error:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve expenses.' });
  }
};

export const createExpense = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  let client: Awaited<ReturnType<typeof getClient>> | undefined;
  try {
    client = await getClient();
    const familyId = req.user!.familyId;
    const currentUserId = req.user!.userId;
    const { amount, categoryId, date, name, description, splits, paidByUserId, tripId } = req.body;

    const fieldsError = validateExpenseFields(amount, categoryId, date, name);
    if (fieldsError) {
      res.status(400).json({ success: false, message: fieldsError });
      return;
    }

    const payerId = paidByUserId ? Number(paidByUserId) : currentUserId;
    const expenseDate = date ? new Date(date) : new Date();
    const amountNumber = Number(amount);

    await client.query('BEGIN');

    const membersRes = await client.query(
      'SELECT us_id FROM expance.tbluser WHERE us_family_id = $1 AND us_isactive = 1 AND us_approve_status = 1',
      [familyId]
    );
    const memberIds = new Set<number>(membersRes.rows.map(m => Number(m.us_id)));
    if (!memberIds.has(payerId)) {
      await client.query('ROLLBACK');
      res.status(400).json({ success: false, message: 'The payer must be an active, approved member of this household.' });
      return;
    }
    const categoryRes = await client.query('SELECT exp_id, exp_name FROM expance.tblexpencecategory WHERE exp_id = $1', [Number(categoryId)]);
    if (categoryRes.rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(400).json({ success: false, message: 'Expense category was not found.' });
      return;
    }
    const categoryName = categoryRes.rows[0]?.exp_name || 'Household Expense';

    // 1. Insert Master Expense
    const masterRes = await client.query(
      `INSERT INTO expance.tblexpencemaster (
        e_date, e_price, e_us_id, e_catergory_id, e_fam_id, exp_name, e_desc, is_active, created_by_user_id, trip_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, 1, $8, $9) RETURNING expense_id`,
      [expenseDate, amountNumber, payerId, Number(categoryId), familyId, name.trim(), description || '', currentUserId, tripId ? Number(tripId) : null]
    );
    const expenseId = masterRes.rows[0].expense_id;

    // 2. Determine Splits
    let finalSplits: { userId: number; amount: number }[] = [];

    if (splits && Array.isArray(splits) && splits.length > 0) {
      finalSplits = splits;
    } else {
      // Auto equal split across active family members
      const membersRes = await client.query(
        'SELECT us_id FROM expance.tbluser WHERE us_family_id = $1 AND us_isactive = 1 AND us_approve_status = 1',
        [familyId]
      );
      finalSplits = calculateEqualSplits(amountNumber, membersRes.rows.map(m => Number(m.us_id)));
    }

    const splitError = validateSplits(finalSplits, memberIds, amountNumber);
    if (splitError) {
      await client.query('ROLLBACK');
      res.status(400).json({ success: false, message: splitError });
      return;
    }

    // 3. Insert Splits
    for (const s of finalSplits) {
      await client.query(
        `INSERT INTO expance.tblexpence_details (
          expd_expe_id, e_us_id, expd_exp_price, expd_fam_id, expd_entry_date, expd_to_user
        ) VALUES ($1, $2, $3, $4, $5, $6)`,
        [expenseId, s.userId, s.amount, familyId, expenseDate, payerId]
      );
    }

    await client.query('COMMIT');
    invalidateMetricsCache(familyId);
    invalidateReportCache(familyId);

    // Trigger instant web push notification to household roommates
    sendPushToFamily(familyId, payerId, {
      title: '💸 New Household Expense Added',
      body: `${req.user?.name || 'A roommate'} added ₹${amountNumber.toFixed(2)} for "${description || 'Household Expense'}"`,
      url: '/#ledger',
      tag: 'household-expense'
    }).catch(err => console.error('Push notification trigger error:', err));

    // Trigger instant email notification to all active roommates (except actor)
    sendExpenseNotificationEmail({
      familyId,
      actorId: payerId,
      actorName: req.user?.name || 'Roommate',
      action: 'ADDED',
      expense: {
        id: expenseId,
        description: description || 'Household Expense',
        amount: amountNumber,
        categoryName: categoryName || 'Household Expense',
        date: expenseDate,
        splits: finalSplits
      }
    }).catch(err => console.error('Expense notification email error:', err));

    // Trigger instant WhatsApp alert (to household group / roommates)
    sendExpenseNotificationWhatsApp({
      familyId,
      actorId: payerId,
      actorName: req.user?.name || 'Roommate',
      action: 'ADDED',
      expense: {
        id: expenseId,
        description: description || 'Household Expense',
        amount: amountNumber,
        categoryName: categoryName || 'Household Expense',
        date: expenseDate,
        splits: finalSplits
      }
    }).catch(err => console.error('Expense notification WhatsApp error:', err));

    res.status(201).json({ success: true, message: 'Expense saved successfully.', expenseId });
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch(() => undefined);
    console.error('createExpense error:', error);
    res.status(500).json({ success: false, message: 'Failed to record expense.' });
  } finally {
    client?.release();
  }
};

export const updateExpense = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  let client: Awaited<ReturnType<typeof getClient>> | undefined;
  try {
    client = await getClient();
    const familyId = req.user!.familyId;
    const currentUserId = req.user!.userId;
    const { id } = req.params;
    const { amount, categoryId, date, name, description, splits, paidByUserId } = req.body;

    const fieldsError = validateExpenseFields(amount, categoryId, date, name);
    if (fieldsError) {
      res.status(400).json({ success: false, message: fieldsError });
      return;
    }

    // Check ownership
    const checkRes = await client.query(
      'SELECT expense_id, e_us_id, COALESCE(created_by_user_id, e_us_id) as created_by_user_id FROM expance.tblexpencemaster WHERE expense_id = $1 AND e_fam_id = $2',
      [Number(id), familyId]
    );

    if (checkRes.rows.length === 0) {
      res.status(404).json({ success: false, message: 'Expense record not found.' });
      return;
    }

    const expenseRow = checkRes.rows[0];
    const isCreator = Number(expenseRow.created_by_user_id) === currentUserId;
    const isPayer = Number(expenseRow.e_us_id) === currentUserId;

    let isRecipient = false;
    if (!isCreator && !isPayer) {
      const splitCheck = await client.query(
        'SELECT expd_id FROM expance.tblexpence_details WHERE expd_expe_id = $1 AND expd_fam_id = $2 AND (e_us_id = $3 OR expd_to_user = $3)',
        [Number(id), familyId, currentUserId]
      );
      isRecipient = splitCheck.rows.length > 0;
    }

    const canModify = isCreator || isPayer || isRecipient;
    if (!canModify) {
      res.status(403).json({ success: false, message: 'Only the member who created this expense or the member it was added for can edit it.' });
      return;
    }

    const creatorId = expenseRow.e_us_id;

    const payerId = paidByUserId ? Number(paidByUserId) : creatorId;
    const expenseDate = date ? new Date(date) : new Date();
    const amountNumber = Number(amount);

    await client.query('BEGIN');

    const membersRes = await client.query(
      'SELECT us_id FROM expance.tbluser WHERE us_family_id = $1 AND us_isactive = 1 AND us_approve_status = 1',
      [familyId]
    );
    const memberIds = new Set<number>(membersRes.rows.map(m => Number(m.us_id)));

    // Allow historic participants already assigned to this expense to be retained
    const historicSplitsRes = await client.query(
      'SELECT e_us_id FROM expance.tblexpence_details WHERE expd_expe_id = $1',
      [Number(id)]
    );
    for (const hRow of historicSplitsRes.rows) {
      memberIds.add(Number(hRow.e_us_id));
    }

    if (!memberIds.has(payerId)) {
      await client.query('ROLLBACK');
      res.status(400).json({ success: false, message: 'The payer must be an active, approved member of this household.' });
      return;
    }
    const categoryRes = await client.query('SELECT exp_id, exp_name FROM expance.tblexpencecategory WHERE exp_id = $1', [Number(categoryId)]);
    if (categoryRes.rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(400).json({ success: false, message: 'Expense category was not found.' });
      return;
    }
    const categoryName = categoryRes.rows[0]?.exp_name || 'Household Expense';

    // 1. Update master table
    await client.query(
      `UPDATE expance.tblexpencemaster 
       SET e_price = $1, e_catergory_id = $2, e_date = $3, exp_name = $4, e_desc = $5, e_us_id = $6
       WHERE expense_id = $7`,
      [amountNumber, Number(categoryId), expenseDate, name.trim(), description || '', payerId, Number(id)]
    );

    // 2. Determine and update splits
    let finalSplits: { userId: number; amount: number }[] = [];
    if (splits && Array.isArray(splits) && splits.length > 0) {
      finalSplits = splits;
    } else {
      const membersRes = await client.query(
        'SELECT us_id FROM expance.tbluser WHERE us_family_id = $1 AND us_isactive = 1 AND us_approve_status = 1',
        [familyId]
      );
      finalSplits = calculateEqualSplits(amountNumber, membersRes.rows.map(m => Number(m.us_id)));
    }

    const splitError = validateSplits(finalSplits, memberIds, amountNumber);
    if (splitError) {
      await client.query('ROLLBACK');
      res.status(400).json({ success: false, message: splitError });
      return;
    }

    // Remove old splits
    await client.query('DELETE FROM expance.tblexpence_details WHERE expd_expe_id = $1', [Number(id)]);

    // Insert updated splits
    for (const s of finalSplits) {
      await client.query(
        `INSERT INTO expance.tblexpence_details (
          expd_expe_id, e_us_id, expd_exp_price, expd_fam_id, expd_entry_date, expd_to_user
        ) VALUES ($1, $2, $3, $4, $5, $6)`,
        [Number(id), s.userId, s.amount, familyId, expenseDate, payerId]
      );
    }

    await client.query('COMMIT');
    invalidateMetricsCache(familyId);
    invalidateReportCache(familyId);

    // Trigger instant web push notification to household roommates
    sendPushToFamily(familyId, currentUserId, {
      title: '✏️ Household Expense Updated',
      body: `${req.user?.name || 'A roommate'} updated expense for "${description || 'Household Expense'}" (₹${amountNumber.toFixed(2)})`,
      url: '/#ledger',
      tag: 'household-expense'
    }).catch(err => console.error('Push notification trigger error:', err));

    // Trigger instant email notification to all active roommates (except actor)
    sendExpenseNotificationEmail({
      familyId,
      actorId: currentUserId,
      actorName: req.user?.name || 'Roommate',
      action: 'UPDATED',
      expense: {
        id: Number(id),
        description: description || 'Household Expense',
        amount: amountNumber,
        categoryName: categoryName || 'Household Expense',
        date: expenseDate,
        splits: finalSplits
      }
    }).catch(err => console.error('Expense notification email error:', err));

    // Trigger instant WhatsApp alert (to household group / roommates)
    sendExpenseNotificationWhatsApp({
      familyId,
      actorId: currentUserId,
      actorName: req.user?.name || 'Roommate',
      action: 'UPDATED',
      expense: {
        id: Number(id),
        description: description || 'Household Expense',
        amount: amountNumber,
        categoryName: categoryName || 'Household Expense',
        date: expenseDate,
        splits: finalSplits
      }
    }).catch(err => console.error('Expense notification WhatsApp error:', err));

    res.json({ success: true, message: 'Expense updated successfully.' });
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch(() => undefined);
    console.error('updateExpense error:', error);
    res.status(500).json({ success: false, message: 'Failed to update expense.' });
  } finally {
    client?.release();
  }
};

export const deleteExpense = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const currentUserId = req.user!.userId;
    const { id } = req.params;

    // Ensure expense belongs to family
    const checkRes = await query(
      'SELECT expense_id, e_us_id, COALESCE(created_by_user_id, e_us_id) as created_by_user_id FROM expance.tblexpencemaster WHERE expense_id = $1 AND e_fam_id = $2',
      [Number(id), familyId]
    );

    if (checkRes.rows.length === 0) {
      res.status(404).json({ success: false, message: 'Expense record not found or unauthorized.' });
      return;
    }

    // Permission check: creator, payer, or recipient can delete (not other roommates or blanket admin)
    const expenseRow = checkRes.rows[0];
    const isCreator = Number(expenseRow.created_by_user_id) === currentUserId;
    const isPayer = Number(expenseRow.e_us_id) === currentUserId;

    let isRecipient = false;
    if (!isCreator && !isPayer) {
      const splitCheck = await query(
        'SELECT expd_id FROM expance.tblexpence_details WHERE expd_expe_id = $1 AND expd_fam_id = $2 AND (e_us_id = $3 OR expd_to_user = $3)',
        [Number(id), familyId, currentUserId]
      );
      isRecipient = splitCheck.rows.length > 0;
    }

    const canDelete = isCreator || isPayer || isRecipient;
    if (!canDelete) {
      res.status(403).json({ success: false, message: 'Only the member who created this expense or the member it was added for can delete it.' });
      return;
    }

    // Cascade delete splits and master
    await query('DELETE FROM expance.tblexpence_details WHERE expd_expe_id = $1', [Number(id)]);
    await query('DELETE FROM expance.tblexpencemaster WHERE expense_id = $1', [Number(id)]);

    invalidateMetricsCache(familyId);
    invalidateReportCache(familyId);

    res.json({ success: true, message: 'Expense deleted successfully.' });
  } catch (error) {
    console.error('deleteExpense error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete expense.' });
  }
};

export const getDashboardMetrics = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const userId = req.user!.userId;
    const { startDate, endDate } = req.query;

    const cacheKey = `fam_${familyId}_u_${userId}_${startDate || ''}_${endDate || ''}`;
    const cached = metricsCache.get(cacheKey);
    if (cached && (Date.now() - cached.timestamp < METRICS_CACHE_TTL_MS)) {
      res.json(cached.payload);
      return;
    }

    // 1. Get family and user info
    const userRes = await query(
      `SELECT u.us_name, u.us_is_admin, f.fam_name, f.bill_cycle_start_day,
              COALESCE(f.monthly_budget, 20000.00) as "monthlyBudget"
       FROM expance.tbluser u
       JOIN expance.tblfamily f ON u.us_family_id = f.fam_id
       WHERE u.us_id = $1`,
      [userId]
    );

    if (userRes.rows.length === 0) {
      res.status(404).json({ success: false, message: 'User profile not found.' });
      return;
    }

    const { us_name, us_is_admin, fam_name, bill_cycle_start_day = 1 } = userRes.rows[0];

    // Compute bill cycle dates (current cycle or custom timeframe query)
    const now = new Date();
    let cycleStart: Date;
    let cycleEnd: Date;
    const startDay = bill_cycle_start_day || 1;

    if (startDate && endDate) {
      cycleStart = new Date(String(startDate));
      cycleEnd = new Date(String(endDate));
      cycleEnd.setHours(23, 59, 59, 999);
    } else if (now.getDate() >= startDay) {
      cycleStart = new Date(now.getFullYear(), now.getMonth(), startDay);
      cycleEnd = new Date(now.getFullYear(), now.getMonth() + 1, startDay - 1, 23, 59, 59);
    } else {
      cycleStart = new Date(now.getFullYear(), now.getMonth() - 1, startDay);
      cycleEnd = new Date(now.getFullYear(), now.getMonth(), startDay - 1, 23, 59, 59);
    }

    const cycleDurationMs = Math.max(cycleEnd.getTime() - cycleStart.getTime(), 1000 * 60 * 60 * 24);
    const prevCycleEnd = new Date(cycleStart.getTime() - 1000);
    const prevCycleStart = new Date(prevCycleEnd.getTime() - cycleDurationMs);

    // 2-9. Run consolidated database queries concurrently (reduced from 17 to 8 queries for serverless speed)
    const [
      summaryRes,
      monthlyTrendsRes,
      catDistRes,
      recentRes,
      memberPaidRes,
      memberOwedRes,
      largestRes,
      dailyHeatmapRes
    ] = await Promise.all([
      // Consolidated scalar aggregates (personal, family, prev cycle, net balance, member count)
      query(
        `WITH master_agg AS (
           SELECT
             COALESCE(SUM(CASE WHEN e_date >= $3 AND e_date <= $4 AND e_us_id = $2 THEN e_price ELSE 0 END), 0) as "personalSpent",
             COALESCE(SUM(CASE WHEN e_date >= $3 AND e_date <= $4 THEN e_price ELSE 0 END), 0) as "familySpent",
             COALESCE(SUM(CASE WHEN e_date >= $5 AND e_date <= $6 THEN e_price ELSE 0 END), 0) as "prevFamilySpent",
             COALESCE(SUM(CASE WHEN e_date >= $5 AND e_date <= $6 AND e_us_id = $2 THEN e_price ELSE 0 END), 0) as "prevPersonalSpent"
           FROM expance.tblexpencemaster
           WHERE e_fam_id = $1 AND is_active = 1 AND e_date >= LEAST($3, $5) AND e_date <= GREATEST($4, $6)
         ),
         details_agg AS (
           SELECT
             COALESCE(SUM(CASE WHEN expd_to_user = $2 AND e_us_id != $2 THEN expd_exp_price ELSE 0 END), 0) as "paidForOthers",
             COALESCE(SUM(CASE WHEN e_us_id = $2 AND expd_to_user != $2 THEN expd_exp_price ELSE 0 END), 0) as "owedToOthers"
           FROM expance.tblexpence_details
           WHERE expd_fam_id = $1 AND (expd_to_user = $2 OR e_us_id = $2)
         ),
         settle_agg AS (
           SELECT
             COALESCE(SUM(CASE WHEN to_user_id = $2 THEN amount ELSE 0 END), 0) as "receivedSettlements",
             COALESCE(SUM(CASE WHEN from_user_id = $2 THEN amount ELSE 0 END), 0) as "paidSettlements"
           FROM expance.tbl_settlement_history
           WHERE fam_id = $1 AND status = 'CONFIRMED' AND (to_user_id = $2 OR from_user_id = $2)
         ),
         member_agg AS (
           SELECT COUNT(*) as "memberCount"
           FROM expance.tbluser
           WHERE us_family_id = $1 AND us_isactive = 1 AND us_approve_status = 1
         )
         SELECT m.*, d.*, s.*, u.* FROM master_agg m, details_agg d, settle_agg s, member_agg u`,
        [familyId, userId, cycleStart, cycleEnd, prevCycleStart, prevCycleEnd]
      ),
      // Monthly Trend (last 6 months)
      query(
        `SELECT TO_CHAR(e_date, 'YYYY-MM') as month,
                COALESCE(SUM(CASE WHEN e_us_id = $2 THEN e_price ELSE 0 END), 0) as personal,
                COALESCE(SUM(e_price), 0) as family
         FROM expance.tblexpencemaster
         WHERE e_fam_id = $1 AND is_active = 1
           AND e_date >= CURRENT_DATE - INTERVAL '6 months'
         GROUP BY TO_CHAR(e_date, 'YYYY-MM')
         ORDER BY month ASC`,
        [familyId, userId]
      ),
      // Category Distribution
      query(
        `SELECT c.exp_id as "categoryId", c.exp_name as "categoryName",
                COALESCE(c.budget_ceiling, 0) as "budgetCeiling",
                COALESCE(SUM(m.e_price), 0) as "totalAmount",
                COUNT(m.expense_id) as count
         FROM expance.tblexpencemaster m
         JOIN expance.tblexpencecategory c ON m.e_catergory_id = c.exp_id
         WHERE m.e_fam_id = $1 AND m.is_active = 1 AND m.e_date >= $2 AND m.e_date <= $3
         GROUP BY c.exp_id, c.exp_name, c.budget_ceiling
         ORDER BY "totalAmount" DESC`,
        [familyId, cycleStart, cycleEnd]
      ),
      // Recent 5 Expenses (sorted by created date so newly entered expenses appear immediately)
      query(
        `SELECT m.expense_id as id, m.e_date as date, m.e_price as price,
                m.e_us_id as "userId", u.us_name as "userName",
                m.e_catergory_id as "categoryId", c.exp_name as "categoryName",
                m.exp_name as name, m.e_desc as description,
                m.e_entry_date as "entryDate"
         FROM expance.tblexpencemaster m
         JOIN expance.tbluser u ON m.e_us_id = u.us_id
         JOIN expance.tblexpencecategory c ON m.e_catergory_id = c.exp_id
         WHERE m.e_fam_id = $1 AND m.is_active = 1
         ORDER BY COALESCE(m.e_entry_date, m.e_date) DESC, m.expense_id DESC
         LIMIT 5`,
        [familyId]
      ),
      // Roommate Contributions (Current Cycle - member paid)
      query(
        `SELECT u.us_id as "userId", u.us_name as "userName",
                COALESCE(SUM(m.e_price), 0) as "paidAmount"
         FROM expance.tbluser u
         LEFT JOIN expance.tblexpencemaster m ON u.us_id = m.e_us_id AND m.e_fam_id = $1 AND m.is_active = 1 AND m.e_date >= $2 AND m.e_date <= $3
         WHERE u.us_family_id = $1 AND u.us_approve_status = 1
         GROUP BY u.us_id, u.us_name
         ORDER BY "paidAmount" DESC`,
        [familyId, cycleStart, cycleEnd]
      ),
      // Roommate Contributions (Current Cycle - member owed)
      query(
        `SELECT u.us_id as "userId",
                COALESCE(SUM(d.expd_exp_price), 0) as "owedAmount"
         FROM expance.tbluser u
         LEFT JOIN expance.tblexpence_details d ON u.us_id = d.e_us_id AND d.expd_fam_id = $1
         LEFT JOIN expance.tblexpencemaster m ON d.expd_expe_id = m.expense_id AND m.is_active = 1 AND m.e_date >= $2 AND m.e_date <= $3
         WHERE u.us_family_id = $1 AND u.us_approve_status = 1
         GROUP BY u.us_id`,
        [familyId, cycleStart, cycleEnd]
      ),
      // Single Largest Expenses in Current Cycle
      query(
        `SELECT m.expense_id as id, m.exp_name as name, m.e_price as price, m.e_date as date,
                u.us_name as "userName", c.exp_name as "categoryName"
         FROM expance.tblexpencemaster m
         JOIN expance.tbluser u ON m.e_us_id = u.us_id
         JOIN expance.tblexpencecategory c ON m.e_catergory_id = c.exp_id
         WHERE m.e_fam_id = $1 AND m.is_active = 1 AND m.e_date >= $2 AND m.e_date <= $3
         ORDER BY m.e_price DESC
         LIMIT 5`,
        [familyId, cycleStart, cycleEnd]
      ),
      // Daily Spending Heatmap + Day-of-Week (computed from same rows)
      query(
        `SELECT TO_CHAR(e_date, 'YYYY-MM-DD') as date_str,
                EXTRACT(DOW FROM e_date)::int as dow,
                COALESCE(SUM(e_price), 0) as total,
                COUNT(expense_id) as count
         FROM expance.tblexpencemaster
         WHERE e_fam_id = $1 AND is_active = 1 AND e_date >= $2 AND e_date <= $3
         GROUP BY TO_CHAR(e_date, 'YYYY-MM-DD'), EXTRACT(DOW FROM e_date)
         ORDER BY date_str ASC`,
        [familyId, cycleStart, cycleEnd]
      )
    ]);

    const summaryRow = summaryRes.rows[0] || {};
    const personalSpentThisMonth = parseFloat(summaryRow.personalSpent || '0');
    const familySpentThisMonth = parseFloat(summaryRow.familySpent || '0');

    const paidForOthers = parseFloat(summaryRow.paidForOthers || '0');
    const owedToOthers = parseFloat(summaryRow.owedToOthers || '0');
    const receivedSettlements = parseFloat(summaryRow.receivedSettlements || '0');
    const paidSettlements = parseFloat(summaryRow.paidSettlements || '0');

    const personalNetBalance = roundCurrency((paidForOthers - receivedSettlements) - (owedToOthers - paidSettlements));

    // Category Distribution
    const totalCatSpend = catDistRes.rows.reduce((acc, r) => acc + parseFloat(r.totalAmount), 0);
    const categoryDistribution = catDistRes.rows.map(r => {
      const budgetCeiling = parseFloat(r.budgetCeiling) || 0;
      const totalAmount = parseFloat(r.totalAmount);
      const isOverspent = budgetCeiling > 0 && totalAmount > budgetCeiling;
      const overspentAmount = isOverspent ? roundCurrency(totalAmount - budgetCeiling) : 0;
      const budgetPercentage = budgetCeiling > 0 ? Math.round((totalAmount / budgetCeiling) * 100) : 0;
      return {
        categoryId: r.categoryId,
        categoryName: r.categoryName,
        totalAmount,
        budgetCeiling,
        isOverspent,
        overspentAmount,
        budgetPercentage,
        percentage: totalCatSpend > 0 ? Math.round((totalAmount / totalCatSpend) * 100) : 0,
        count: parseInt(r.count, 10)
      };
    });

    // Roommate Contributions
    const owedMap: Record<number, number> = {};
    memberOwedRes.rows.forEach(r => {
      owedMap[r.userId] = parseFloat(r.owedAmount);
    });

    const memberContributions = memberPaidRes.rows.map(r => {
      const paid = parseFloat(r.paidAmount);
      const owed = owedMap[r.userId] || 0;
      return {
        userId: r.userId,
        userName: r.userName,
        paidAmount: roundCurrency(paid),
        owedAmount: roundCurrency(owed),
        netBalance: roundCurrency(paid - owed)
      };
    });

    // Day-of-Week Spending Heatmap (computed from dailyHeatmapRes)
    const dowNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dowMap: Record<number, number> = {};
    dailyHeatmapRes.rows.forEach(r => {
      dowMap[r.dow] = (dowMap[r.dow] || 0) + parseFloat(r.total);
    });
    const dayOfWeekTrends = dowNames.map((name, idx) => ({
      day: name,
      dayIndex: idx,
      total: dowMap[idx] || 0
    }));

    // Velocity & Budget
    const daysInCycle = Math.max(Math.round((cycleEnd.getTime() - cycleStart.getTime()) / (1000 * 60 * 60 * 24)), 28);
    const daysElapsed = Math.max(Math.min(Math.round((now.getTime() - cycleStart.getTime()) / (1000 * 60 * 60 * 24)), daysInCycle), 1);
    const dailyAverage = roundCurrency(familySpentThisMonth / daysElapsed);
    const projectedCycleSpend = roundCurrency(dailyAverage * daysInCycle);

    const cycleStats = {
      cycleStart: cycleStart.toISOString().split('T')[0],
      cycleEnd: cycleEnd.toISOString().split('T')[0],
      daysInCycle,
      daysElapsed,
      dailyAverage,
      projectedCycleSpend
    };

    const monthlyBudget = parseFloat(userRes.rows[0].monthlyBudget) || 20000;
    const budgetSpent = familySpentThisMonth;
    const budgetRemaining = Math.max(0, roundCurrency(monthlyBudget - budgetSpent));
    const budgetPercentage = monthlyBudget > 0 ? Math.min(200, Math.round((budgetSpent / monthlyBudget) * 100)) : 0;
    const isOverBudget = budgetSpent > monthlyBudget;
    const overBudgetAmount = isOverBudget ? roundCurrency(budgetSpent - monthlyBudget) : 0;
    const daysRemaining = Math.max(0, daysInCycle - daysElapsed);
    const dailyBudgetRemaining = daysRemaining > 0 ? roundCurrency(budgetRemaining / daysRemaining) : 0;

    const budgetInfo = {
      monthlyBudget,
      budgetSpent,
      budgetRemaining,
      budgetPercentage,
      isOverBudget,
      overBudgetAmount,
      daysRemaining,
      dailyBudgetRemaining
    };

    // MoM Growth Comparison
    const prevFamilySpent = parseFloat(summaryRow.prevFamilySpent || '0');
    const prevPersonalSpent = parseFloat(summaryRow.prevPersonalSpent || '0');

    const familyGrowthPct = prevFamilySpent > 0
      ? roundCurrency(((familySpentThisMonth - prevFamilySpent) / prevFamilySpent) * 100)
      : (familySpentThisMonth > 0 ? 100 : 0);
    const personalGrowthPct = prevPersonalSpent > 0
      ? roundCurrency(((personalSpentThisMonth - prevPersonalSpent) / prevPersonalSpent) * 100)
      : (personalSpentThisMonth > 0 ? 100 : 0);

    const comparison = {
      prevFamilySpent,
      prevPersonalSpent,
      familyGrowthPct,
      personalGrowthPct,
      prevCycleStart: prevCycleStart.toISOString().split('T')[0],
      prevCycleEnd: prevCycleEnd.toISOString().split('T')[0]
    };

    // Daily Spending Heatmap
    const dailySpending: Record<string, { total: number; count: number }> = {};
    dailyHeatmapRes.rows.forEach(r => {
      dailySpending[r.date_str] = {
        total: parseFloat(r.total),
        count: parseInt(r.count, 10)
      };
    });

    const metricsPayload = {
      success: true,
      metrics: {
        userId,
        userName: us_name,
        familyId,
        familyName: fam_name,
        isAdmin: us_is_admin === 1,
        familyMembersCount: parseInt(summaryRow.memberCount || '0', 10),
        personalSpentThisMonth,
        familySpentThisMonth,
        personalNetBalance,
        budgetInfo,
        comparison,
        dailySpending,
        monthlyExpenses: monthlyTrendsRes.rows.map(r => ({
          month: r.month,
          personal: parseFloat(r.personal),
          family: parseFloat(r.family)
        })),
        categoryDistribution,
        recentExpenses: recentRes.rows,
        memberContributions,
        dayOfWeekTrends,
        largestExpenses: largestRes.rows.map(r => ({
          id: r.id,
          name: r.name,
          price: parseFloat(r.price),
          date: r.date,
          userName: r.userName,
          categoryName: r.categoryName
        })),
        cycleStats,
        settlementAlerts: []
      }
    };

    metricsCache.set(cacheKey, { timestamp: Date.now(), payload: metricsPayload });
    res.json(metricsPayload);
  } catch (error) {
    console.error('getDashboardMetrics error:', error);
    res.status(500).json({ success: false, message: 'Failed to compute dashboard metrics.' });
  }
};

export const getCustomBill = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { startDate, endDate, userId } = req.query;

    if (!startDate || !endDate) {
      res.status(400).json({ success: false, message: 'Start date and end date are required.' });
      return;
    }

    const start = new Date(String(startDate));
    const end = new Date(String(endDate));
    end.setHours(23, 59, 59, 999);

    // 1. Family Info
    const famRes = await query(
      `SELECT fam_name, fam_home_name, fam_home_location, fam_door_no, fam_floor_no,
              fam_electric_bill_number, fam_home_owner_name, fam_home_owner_mobile
       FROM expance.tblfamily WHERE fam_id = $1`,
      [familyId]
    );

    // 2. Total Spend & Transaction Count
    let totalParams: any[] = [familyId, start, end];
    let userFilterSql = '';
    if (userId) {
      userFilterSql = ' AND m.e_us_id = $4';
      totalParams.push(Number(userId));
    }

    const totalRes = await query(
      `SELECT COALESCE(SUM(m.e_price), 0) as total, COUNT(m.expense_id) as count
       FROM expance.tblexpencemaster m
       WHERE m.e_fam_id = $1 AND m.is_active = 1 AND m.e_date >= $2 AND m.e_date <= $3 ${userFilterSql}`,
      totalParams
    );
    const totalAmount = parseFloat(totalRes.rows[0].total);
    const expenseCount = parseInt(totalRes.rows[0].count, 10);

    // 3. Category Breakdown
    const catRes = await query(
      `SELECT c.exp_id as "categoryId", c.exp_name as "categoryName",
              COALESCE(SUM(m.e_price), 0) as "totalAmount",
              COUNT(m.expense_id) as count
       FROM expance.tblexpencemaster m
       JOIN expance.tblexpencecategory c ON m.e_catergory_id = c.exp_id
       WHERE m.e_fam_id = $1 AND m.is_active = 1 AND m.e_date >= $2 AND m.e_date <= $3 ${userFilterSql}
       GROUP BY c.exp_id, c.exp_name
       ORDER BY "totalAmount" DESC`,
      totalParams
    );

    const categories = catRes.rows.map(r => ({
      categoryId: r.categoryId,
      categoryName: r.categoryName,
      totalAmount: parseFloat(r.totalAmount),
      count: parseInt(r.count, 10),
      percentage: totalAmount > 0 ? Math.round((parseFloat(r.totalAmount) / totalAmount) * 100) : 0
    }));

    // 4. Member Contributions & Reconciliation for this window (include all approved members, active or inactive)
    const memberPaidRes = await query(
      `SELECT u.us_id as "userId", u.us_name as "userName", u.us_email_add as email,
              u.us_phone_number as "phoneNumber", u.us_upi_id as "upiId",
              COALESCE(SUM(m.e_price), 0) as "paidAmount"
       FROM expance.tbluser u
       LEFT JOIN expance.tblexpencemaster m ON u.us_id = m.e_us_id AND m.e_fam_id = $1 AND m.is_active = 1 AND m.e_date >= $2 AND m.e_date <= $3
       WHERE u.us_family_id = $1 AND u.us_approve_status = 1
       GROUP BY u.us_id, u.us_name, u.us_email_add, u.us_phone_number, u.us_upi_id
       ORDER BY "paidAmount" DESC`,
      [familyId, start, end]
    );

    const memberOwedRes = await query(
      `SELECT u.us_id as "userId",
              COALESCE(SUM(d.expd_exp_price), 0) as "owedAmount"
       FROM expance.tbluser u
       LEFT JOIN expance.tblexpence_details d ON u.us_id = d.e_us_id AND d.expd_fam_id = $1
       LEFT JOIN expance.tblexpencemaster m ON d.expd_expe_id = m.expense_id AND m.is_active = 1 AND m.e_date >= $2 AND m.e_date <= $3
       WHERE u.us_family_id = $1 AND u.us_approve_status = 1
       GROUP BY u.us_id`,
      [familyId, start, end]
    );

    const owedMap: Record<number, number> = {};
    memberOwedRes.rows.forEach(r => {
      owedMap[r.userId] = parseFloat(r.owedAmount);
    });

    const membersSummary = memberPaidRes.rows.map(r => {
      const paid = parseFloat(r.paidAmount);
      const owed = owedMap[r.userId] || 0;
      return {
        userId: r.userId,
        userName: r.userName,
        email: r.email,
        phoneNumber: r.phoneNumber,
        upiId: r.upiId,
        amountPaid: roundCurrency(paid),
        amountOwed: roundCurrency(owed),
        netBalance: roundCurrency(paid - owed)
      };
    });

    // 5. Compute Minimal Settlements for this window using debt simplification
    const debtors = membersSummary
      .filter(m => m.netBalance < -0.01)
      .map(m => ({ ...m, remainingDebt: Math.abs(m.netBalance) }))
      .sort((a, b) => b.remainingDebt - a.remainingDebt);

    const creditors = membersSummary
      .filter(m => m.netBalance > 0.01)
      .map(m => ({ ...m, remainingCredit: m.netBalance }))
      .sort((a, b) => b.remainingCredit - a.remainingCredit);

    const settlements: any[] = [];
    let dIdx = 0;
    let cIdx = 0;

    while (dIdx < debtors.length && cIdx < creditors.length) {
      const debtor = debtors[dIdx];
      const creditor = creditors[cIdx];
      const settleAmount = Math.min(debtor.remainingDebt, creditor.remainingCredit);

      if (settleAmount > 0.01) {
        settlements.push({
          debtorId: debtor.userId,
          debtorName: debtor.userName,
          debtorPhone: debtor.phoneNumber,
          creditorId: creditor.userId,
          creditorName: creditor.userName,
          creditorUpi: creditor.upiId,
          amount: roundCurrency(settleAmount),
          description: `${debtor.userName} pays ${creditor.userName}`
        });
      }

      debtor.remainingDebt = roundCurrency(debtor.remainingDebt - settleAmount);
      creditor.remainingCredit = roundCurrency(creditor.remainingCredit - settleAmount);

      if (debtor.remainingDebt <= 0.01) dIdx++;
      if (creditor.remainingCredit <= 0.01) cIdx++;
    }

    // 6. Itemized Expenses
    const expensesRes = await query(
      `SELECT m.expense_id as id, m.e_date as date, m.e_price as price,
              m.exp_name as name, m.e_desc as description,
              u.us_name as "userName", u.us_id as "userId",
              c.exp_name as "categoryName", c.exp_id as "categoryId"
       FROM expance.tblexpencemaster m
       JOIN expance.tbluser u ON m.e_us_id = u.us_id
       JOIN expance.tblexpencecategory c ON m.e_catergory_id = c.exp_id
       WHERE m.e_fam_id = $1 AND m.is_active = 1 AND m.e_date >= $2 AND m.e_date <= $3 ${userFilterSql}
       ORDER BY m.e_date DESC, m.expense_id DESC`,
      totalParams
    );

    res.json({
      success: true,
      bill: {
        family: famRes.rows[0] || {},
        period: {
          startDate: String(startDate),
          endDate: String(endDate),
          formattedPeriod: `${new Date(String(startDate)).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} to ${new Date(String(endDate)).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`
        },
        generatedAt: new Date().toISOString(),
        totalAmount: roundCurrency(totalAmount),
        expenseCount,
        members: membersSummary,
        settlements,
        categories,
        expenses: expensesRes.rows.map(r => ({
          id: r.id,
          date: r.date,
          name: r.name,
          description: r.description,
          price: parseFloat(r.price),
          userId: r.userId,
          userName: r.userName,
          categoryId: r.categoryId,
          categoryName: r.categoryName
        }))
      }
    });
  } catch (error) {
    console.error('getCustomBill error:', error);
    res.status(500).json({ success: false, message: 'Failed to generate custom bill.' });
  }
};

// 12. Expense Trends Comparison (Personal vs Household with Year Selector and Quarter/Month Aggregation)
export const getExpenseTrends = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const userId = req.user!.userId;
    const currentYear = new Date().getFullYear();
    const targetYear = parseInt(req.query.year as string, 10) || currentYear;

    // 1. Get all available years in household records
    const yearsRes = await query(
      `SELECT DISTINCT EXTRACT(YEAR FROM e_date)::int as yr
       FROM expance.tblexpencemaster
       WHERE e_fam_id = $1 AND is_active = 1
       ORDER BY yr DESC`,
      [familyId]
    );

    const availableYears: number[] = yearsRes.rows.map(r => r.yr);
    if (!availableYears.includes(currentYear)) {
      availableYears.unshift(currentYear);
    }
    availableYears.sort((a, b) => b - a);

    // 2. Query all 12 months for targetYear
    const trendsRes = await query(
      `SELECT EXTRACT(MONTH FROM e_date)::int as month_num,
              COALESCE(SUM(CASE WHEN e_us_id = $2 THEN e_price ELSE 0 END), 0) as personal,
              COALESCE(SUM(e_price), 0) as family
       FROM expance.tblexpencemaster
       WHERE e_fam_id = $1 AND is_active = 1
         AND EXTRACT(YEAR FROM e_date) = $3
       GROUP BY EXTRACT(MONTH FROM e_date)
       ORDER BY month_num ASC`,
      [familyId, userId, targetYear]
    );

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthDataMap: Record<number, { personal: number; family: number }> = {};
    trendsRes.rows.forEach(r => {
      monthDataMap[r.month_num] = {
        personal: parseFloat(r.personal),
        family: parseFloat(r.family)
      };
    });

    const monthlyTrends = monthNames.map((name, idx) => {
      const monthNum = idx + 1;
      const data = monthDataMap[monthNum] || { personal: 0, family: 0 };
      return {
        monthIndex: idx,
        monthNumber: monthNum,
        monthName: name,
        monthKey: `${targetYear}-${String(monthNum).padStart(2, '0')}`,
        personal: roundCurrency(data.personal),
        family: roundCurrency(data.family)
      };
    });

    // 3. Quarterly Aggregation (Q1: Jan-Mar, Q2: Apr-Jun, Q3: Jul-Sep, Q4: Oct-Dec)
    const quarterlyDefs = [
      { quarter: 'Q1', name: 'Q1 (Jan–Mar)', months: [0, 1, 2] },
      { quarter: 'Q2', name: 'Q2 (Apr–Jun)', months: [3, 4, 5] },
      { quarter: 'Q3', name: 'Q3 (Jul–Sep)', months: [6, 7, 8] },
      { quarter: 'Q4', name: 'Q4 (Oct–Dec)', months: [9, 10, 11] },
    ];

    const quarterlyTrends = quarterlyDefs.map(q => {
      const pTotal = q.months.reduce((sum, mIdx) => sum + monthlyTrends[mIdx].personal, 0);
      const fTotal = q.months.reduce((sum, mIdx) => sum + monthlyTrends[mIdx].family, 0);
      return {
        quarter: q.quarter,
        name: q.name,
        personal: roundCurrency(pTotal),
        family: roundCurrency(fTotal)
      };
    });

    const yearPersonalTotal = roundCurrency(monthlyTrends.reduce((sum, m) => sum + m.personal, 0));
    const yearFamilyTotal = roundCurrency(monthlyTrends.reduce((sum, m) => sum + m.family, 0));
    const personalSharePercentage = yearFamilyTotal > 0
      ? Math.round((yearPersonalTotal / yearFamilyTotal) * 100)
      : 0;

    res.json({
      success: true,
      year: targetYear,
      availableYears,
      totals: {
        personal: yearPersonalTotal,
        family: yearFamilyTotal,
        personalSharePercentage
      },
      monthlyTrends,
      quarterlyTrends
    });
  } catch (error) {
    console.error('getExpenseTrends error:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve expense trends comparison.' });
  }
};
