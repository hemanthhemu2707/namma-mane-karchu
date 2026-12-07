import { Response } from 'express';
import { getClient, query } from '../config/db';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { minimizeDebts, roundCurrency } from '@family-expense-tracker/shared';
import { resolveUserPhoto } from './authController';
import { uploadDataUrlToBlob, isVercelBlobUrl } from '../services/blobService';
import { sendPushToFamily } from './pushController';
import { invalidateMetricsCache } from './expenseController';

// High-speed In-Memory Cache for Settlement Reports (15s TTL)
const reportCache = new Map<string, { timestamp: number; payload: any }>();
const REPORT_CACHE_TTL_MS = 15000;

export function invalidateReportCache(familyId?: number): void {
  if (!familyId) {
    reportCache.clear();
  } else {
    for (const key of reportCache.keys()) {
      if (key.startsWith(`fam_${familyId}_`)) {
        reportCache.delete(key);
      }
    }
  }
}

export const getMonthlySettlementReport = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { month, year, startDate, endDate } = req.query;

    const cacheKey = `fam_${familyId}_${month || ''}_${year || ''}_${startDate || ''}_${endDate || ''}`;
    const cached = reportCache.get(cacheKey);
    if (cached && (Date.now() - cached.timestamp < REPORT_CACHE_TTL_MS)) {
      res.json(cached.payload);
      return;
    }

    // 1. Fetch family config & available cycles in parallel
    const [famRes, cyclesRes] = await Promise.all([
      query(
        'SELECT fam_name, bill_cycle_start_day FROM expance.tblfamily WHERE fam_id = $1',
        [familyId]
      ),
      query(
        `SELECT DISTINCT TO_CHAR(e_date, 'YYYY-MM') as cycle,
                COUNT(*) as "expenseCount",
                COALESCE(SUM(e_price), 0) as "cycleTotal"
         FROM expance.tblexpencemaster
         WHERE e_fam_id = $1 AND is_active = 1
         GROUP BY cycle
         ORDER BY cycle DESC`,
        [familyId]
      )
    ]);

    if (famRes.rows.length === 0) {
      res.status(404).json({ success: false, message: 'Family not found.' });
      return;
    }

    const { fam_name, bill_cycle_start_day = 1 } = famRes.rows[0];
    const startDay = Number(bill_cycle_start_day) || 1;

    const availableCycles = cyclesRes.rows.map(r => {
      const [y, m] = r.cycle.split('-').map(Number);
      const dateObj = new Date(y, m - 1, 1);
      const label = dateObj.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      return {
        cycle: r.cycle,
        year: y,
        month: m,
        label,
        expenseCount: Number(r.expenseCount),
        cycleTotal: parseFloat(r.cycleTotal)
      };
    });

    // Ensure the current active cycle is in availableCycles even if it has no expenses yet
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = (now.getDate() >= startDay) ? now.getMonth() + 1 : (now.getMonth() === 0 ? 12 : now.getMonth());
    const currentYearAdjusted = (now.getDate() < startDay && now.getMonth() === 0) ? currentYear - 1 : currentYear;
    const currentCycleStr = `${currentYearAdjusted}-${String(currentMonth).padStart(2, '0')}`;
    if (!availableCycles.some(c => c.cycle === currentCycleStr)) {
      const curDateObj = new Date(currentYearAdjusted, currentMonth - 1, 1);
      availableCycles.unshift({
        cycle: currentCycleStr,
        year: currentYearAdjusted,
        month: currentMonth,
        label: curDateObj.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        expenseCount: 0,
        cycleTotal: 0
      });
    }

    let fromDate: Date;
    let toDate: Date;
    let billMonthStr: string;
    let billMonthLabel: string;
    let isCustomRange = false;

    if (startDate && endDate) {
      fromDate = new Date(startDate as string);
      toDate = new Date(endDate as string);
      toDate.setHours(23, 59, 59, 999);
      billMonthStr = `${startDate}_${endDate}`;
      billMonthLabel = `${new Date(startDate as string).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – ${new Date(endDate as string).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
      isCustomRange = true;
    } else {
      const targetYear = year ? Number(year) : (now.getDate() >= startDay ? currentYear : (now.getMonth() === 0 ? currentYear - 1 : currentYear));
      const targetMonth = month ? Number(month) - 1 : (now.getDate() >= startDay ? now.getMonth() : (now.getMonth() === 0 ? 11 : now.getMonth() - 1));

      if (startDay === 1) {
        fromDate = new Date(targetYear, targetMonth, 1, 0, 0, 0, 0);
        toDate = new Date(targetYear, targetMonth + 1, 0, 23, 59, 59, 999);
      } else {
        fromDate = new Date(targetYear, targetMonth, startDay, 0, 0, 0, 0);
        toDate = new Date(targetYear, targetMonth + 1, startDay - 1, 23, 59, 59, 999);
      }
      billMonthStr = `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}`;
      billMonthLabel = new Date(targetYear, targetMonth, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }

    // 2-5. Fetch members, paid totals, owed totals, and confirmed settlements in parallel
    const [membersRes, paidRes, owedRes, settleRes] = await Promise.all([
      query(
        `SELECT us_id as id, us_name as name, us_email_add as email,
                us_phone_number as "phoneNumber", us_upi_id as "upiId",
                us_whatsapp_no as "whatsAppNo", us_isactive as "isActive",
                us_photo_url as "photoUrl",
                CASE WHEN us_photo IS NOT NULL AND length(us_photo) > 0 THEN true ELSE false END as "hasPhoto"
         FROM expance.tbluser
         WHERE us_family_id = $1 AND us_approve_status = 1
         ORDER BY us_isactive DESC, us_name ASC`,
        [familyId]
      ),
      query(
        `SELECT e_us_id as "userId", COALESCE(SUM(e_price), 0) as "amountPaid", COUNT(*) as "count"
         FROM expance.tblexpencemaster
         WHERE e_fam_id = $1 AND is_active = 1 AND e_date >= $2 AND e_date <= $3
         GROUP BY e_us_id`,
        [familyId, fromDate, toDate]
      ),
      query(
        `SELECT d.e_us_id as "userId", COALESCE(SUM(d.expd_exp_price), 0) as "amountOwed"
         FROM expance.tblexpence_details d
         JOIN expance.tblexpencemaster m ON d.expd_expe_id = m.expense_id
         WHERE m.e_fam_id = $1 AND m.is_active = 1 AND m.e_date >= $2 AND m.e_date <= $3
         GROUP BY d.e_us_id`,
        [familyId, fromDate, toDate]
      ),
      query(
        `SELECT from_user_id, to_user_id, COALESCE(SUM(amount), 0) as "settledAmount"
         FROM expance.tbl_settlement_history
         WHERE fam_id = $1 AND status = 'CONFIRMED' AND settled_at >= $2 AND settled_at <= $3
         GROUP BY from_user_id, to_user_id`,
        [familyId, fromDate, toDate]
      )
    ]);

    const members = membersRes.rows.map(m => ({
      ...m,
      photo: resolveUserPhoto(m.photoUrl, m.hasPhoto, m.id)
    }));
    const memberMap = new Map<number, any>(members.map(m => [m.id, m]));

    const paidMap: Record<number, number> = {};
    let totalFamilyExpense = 0;
    let totalExpenseCount = 0;
    paidRes.rows.forEach(r => {
      const val = parseFloat(r.amountPaid);
      paidMap[r.userId] = val;
      totalFamilyExpense += val;
      totalExpenseCount += parseInt(r.count, 10);
    });

    const owedMap: Record<number, number> = {};
    owedRes.rows.forEach(r => {
      owedMap[r.userId] = parseFloat(r.amountOwed);
    });

    const netBalances: Record<number, number> = {};
    const userRows = members.map(m => {
      const paid = roundCurrency(paidMap[m.id] || 0);
      const owed = roundCurrency(owedMap[m.id] || 0);

      // Add payments made in settlements (reduces what debtor owes)
      let settlementsPaid = 0;
      let settlementsReceived = 0;
      settleRes.rows.forEach(s => {
        if (s.from_user_id === m.id) settlementsPaid += parseFloat(s.settledAmount);
        if (s.to_user_id === m.id) settlementsReceived += parseFloat(s.settledAmount);
      });

      const net = roundCurrency((paid + settlementsPaid) - (owed + settlementsReceived));
      netBalances[m.id] = net;

      return {
        userId: m.id,
        userName: m.name,
        amountPaid: paid,
        amountOwed: owed,
        settlementsPaid,
        settlementsReceived,
        netBalance: net,
        upiId: m.upiId,
        phoneNumber: m.phoneNumber,
        whatsAppNo: m.whatsAppNo,
        photo: resolveUserPhoto(m.photoUrl, m.hasPhoto, m.id),
        isActive: m.isActive === 1
      };
    });

    // 6. Calculate minimal pairwise settlements
    const rawSettlements = minimizeDebts(userRows);

    // Enrich settlements with payment / contact info
    const settlements = rawSettlements.map(s => {
      const debtor = memberMap.get(s.debtorId);
      const creditor = memberMap.get(s.creditorId);
      return {
        ...s,
        debtorPhone: debtor?.phoneNumber || '',
        debtorWhatsApp: debtor?.whatsAppNo || debtor?.phoneNumber || '',
        debtorPhoto: debtor?.photo || '',
        creditorPhone: creditor?.phoneNumber || '',
        creditorWhatsApp: creditor?.whatsAppNo || creditor?.phoneNumber || '',
        creditorUpi: creditor?.upiId || '',
        creditorPhoto: creditor?.photo || ''
      };
    });

    const reportPayload = {
      success: true,
      report: {
        familyId,
        familyName: fam_name,
        billMonth: billMonthStr,
        billMonthLabel,
        fromDate: fromDate.toISOString(),
        toDate: toDate.toISOString(),
        isCustomRange,
        availableCycles,
        totalFamilyExpense: roundCurrency(totalFamilyExpense),
        totalExpensesCount: totalExpenseCount,
        users: userRows,
        settlements
      }
    };

    reportCache.set(cacheKey, { timestamp: Date.now(), payload: reportPayload });
    res.json(reportPayload);
  } catch (error) {
    console.error('getMonthlySettlementReport error:', error);
    res.status(500).json({ success: false, message: 'Failed to generate monthly settlement report.' });
  }
};

export const recordSettlement = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  let client: Awaited<ReturnType<typeof getClient>> | undefined;
  let transactionOpen = false;
  try {
    const familyId = req.user!.familyId;
    const currentUserId = req.user!.userId;
    const { toUserId, amount, paymentMode = 'UPI', transactionRef, notes, receiptData, receiptMimeType, settledAt, month, year } = req.body;

    const amountValue = Number(amount);
    const recipientId = Number(toUserId);
    if (!Number.isInteger(recipientId) || recipientId <= 0 || recipientId === currentUserId ||
        !Number.isFinite(amountValue) || amountValue <= 0 || amountValue > 99_999_999.99 ||
        Math.abs(amountValue * 100 - Math.round(amountValue * 100)) > 1e-7) {
      res.status(400).json({ success: false, message: 'Recipient and a valid settlement amount are required.' });
      return;
    }

    client = await getClient();
    await client.query('BEGIN');
    transactionOpen = true;
    await client.query('SELECT pg_advisory_xact_lock($1)', [familyId]);

    const memberRes = await client.query(
      `SELECT us_id FROM expance.tbluser
       WHERE us_id = $1 AND us_family_id = $2 AND us_approve_status = 1`,
      [recipientId, familyId]
    );
    if (memberRes.rows.length === 0) {
      res.status(400).json({ success: false, message: 'Recipient must be an approved member of this household.' });
      return;
    }

    const familyRes = await client.query('SELECT bill_cycle_start_day FROM expance.tblfamily WHERE fam_id = $1', [familyId]);
    const startDay = Number(familyRes.rows[0]?.bill_cycle_start_day || 1);

    let cycleStart: Date;
    let cycleEnd: Date;
    if (year && month) {
      const y = Number(year);
      const m = Number(month) - 1;
      if (startDay === 1) {
        cycleStart = new Date(y, m, 1, 0, 0, 0, 0);
        cycleEnd = new Date(y, m + 1, 0, 23, 59, 59, 999);
      } else {
        cycleStart = new Date(y, m, startDay, 0, 0, 0, 0);
        cycleEnd = new Date(y, m + 1, startDay - 1, 23, 59, 59, 999);
      }
    } else {
      const refDate = settledAt ? new Date(settledAt) : new Date();
      cycleStart = refDate.getDate() >= startDay
        ? new Date(refDate.getFullYear(), refDate.getMonth(), startDay, 0, 0, 0, 0)
        : new Date(refDate.getFullYear(), refDate.getMonth() - 1, startDay, 0, 0, 0, 0);
      cycleEnd = new Date(cycleStart.getFullYear(), cycleStart.getMonth() + 1, startDay - 1, 23, 59, 59, 999);
    }

    const [paidRes, owedRes, settlementRes, pendingOutgoingRes, pendingIncomingRes] = await Promise.all([
      client.query(
        `SELECT e_us_id AS user_id, COALESCE(SUM(e_price), 0) AS total
         FROM expance.tblexpencemaster
         WHERE e_fam_id = $1 AND is_active = 1 AND e_date >= $2 AND e_date <= $3
         GROUP BY e_us_id`,
        [familyId, cycleStart, cycleEnd]
      ),
      client.query(
        `SELECT d.e_us_id AS user_id, COALESCE(SUM(d.expd_exp_price), 0) AS total
         FROM expance.tblexpence_details d
         JOIN expance.tblexpencemaster m ON m.expense_id = d.expd_expe_id
         WHERE m.e_fam_id = $1 AND m.is_active = 1 AND m.e_date >= $2 AND m.e_date <= $3
         GROUP BY d.e_us_id`,
        [familyId, cycleStart, cycleEnd]
      ),
      client.query(
        `SELECT user_id, SUM(amount) AS total, direction FROM (
           SELECT from_user_id AS user_id, amount, 'PAID' AS direction
           FROM expance.tbl_settlement_history
           WHERE fam_id = $1 AND status = 'CONFIRMED' AND settled_at >= $2 AND settled_at <= $3
           UNION ALL
           SELECT to_user_id AS user_id, amount, 'RECEIVED' AS direction
           FROM expance.tbl_settlement_history
           WHERE fam_id = $1 AND status = 'CONFIRMED' AND settled_at >= $2 AND settled_at <= $3
         ) confirmed GROUP BY user_id, direction`,
        [familyId, cycleStart, cycleEnd]
      ),
      client.query(
        `SELECT COALESCE(SUM(amount), 0) AS total FROM expance.tbl_settlement_history
         WHERE fam_id = $1 AND from_user_id = $2
           AND status = 'PENDING' AND settled_at >= $3 AND settled_at <= $4`,
        [familyId, currentUserId, cycleStart, cycleEnd]
      ),
      client.query(
        `SELECT COALESCE(SUM(amount), 0) AS total FROM expance.tbl_settlement_history
         WHERE fam_id = $1 AND to_user_id = $2
           AND status = 'PENDING' AND settled_at >= $3 AND settled_at <= $4`,
        [familyId, recipientId, cycleStart, cycleEnd]
      )
    ]);

    const paid = new Map<number, number>(paidRes.rows.map(r => [Number(r.user_id), Number(r.total)] as [number, number]));
    const owed = new Map<number, number>(owedRes.rows.map(r => [Number(r.user_id), Number(r.total)] as [number, number]));
    const settledPaid = new Map<number, number>();
    const settledReceived = new Map<number, number>();
    for (const row of settlementRes.rows) {
      (row.direction === 'PAID' ? settledPaid : settledReceived).set(Number(row.user_id), Number(row.total));
    }
    const netBalance = (userId: number) =>
      (paid.get(userId) || 0) + (settledPaid.get(userId) || 0) -
      (owed.get(userId) || 0) - (settledReceived.get(userId) || 0);
    const debtorBalance = netBalance(currentUserId);
    const creditorBalance = netBalance(recipientId);
    const pendingFromDebtor = Number(pendingOutgoingRes.rows[0]?.total || 0);
    const pendingToCreditor = Number(pendingIncomingRes.rows[0]?.total || 0);
    const maximumPayable = Math.max(0, Math.min(-debtorBalance - pendingFromDebtor, creditorBalance - pendingToCreditor));
    if (maximumPayable > 0 && amountValue - maximumPayable > 0.005) {
      res.status(400).json({ success: false, message: `Settlement exceeds the remaining balance of ₹${maximumPayable.toFixed(2)} for this cycle.` });
      return;
    }

    const settlementTimestamp = settledAt ? new Date(settledAt) : new Date();

    let resolvedReceiptUrl = receiptData || null;
    let resolvedReceiptMime = receiptMimeType || null;
    if (resolvedReceiptUrl && typeof resolvedReceiptUrl === 'string' && !isVercelBlobUrl(resolvedReceiptUrl) && resolvedReceiptUrl.startsWith('data:')) {
      const uploaded = await uploadDataUrlToBlob(
        resolvedReceiptUrl,
        `receipts/fam-${familyId}`,
        `settlement_${currentUserId}_${Date.now()}`,
        resolvedReceiptMime || 'image/jpeg'
      );
      resolvedReceiptUrl = uploaded.url;
      resolvedReceiptMime = uploaded.mimeType || resolvedReceiptMime;
    }

    const result = await client.query(
      `INSERT INTO expance.tbl_settlement_history (
        fam_id, from_user_id, to_user_id, amount, payment_mode,
        transaction_ref, notes, status, receipt_data, receipt_mime_type, settled_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'PENDING', $8, $9, $10)
      RETURNING settle_id`,
      [
        familyId,
        currentUserId,
        recipientId,
        amountValue,
        paymentMode,
        transactionRef || null,
        notes || '',
        resolvedReceiptUrl,
        resolvedReceiptMime,
        settlementTimestamp
      ]
    );

    await client.query('COMMIT');
    transactionOpen = false;
    invalidateReportCache(familyId);
    invalidateMetricsCache(familyId);

    // Send push notification to roommates
    sendPushToFamily(familyId, currentUserId, {
      title: '🤝 Settlement Payment Submitted',
      body: `${req.user?.name || 'A roommate'} recorded a settlement of ₹${amountValue.toFixed(2)}`,
      url: '/#settlements',
      tag: 'settlement-submitted'
    }).catch(err => console.error('Push notification trigger error:', err));

    res.status(201).json({
      success: true,
      message: 'Settlement payment submitted! Recipient has been notified to verify.',
      settleId: result.rows[0].settle_id
    });
  } catch (error) {
    if (client && transactionOpen) {
      await client.query('ROLLBACK').catch(() => undefined);
      transactionOpen = false;
    }
    console.error('recordSettlement error:', error);
    res.status(500).json({ success: false, message: 'Failed to record settlement.' });
  } finally {
    if (client && transactionOpen) await client.query('ROLLBACK').catch(() => undefined);
    client?.release();
  }
};

export const confirmSettlement = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  let client: Awaited<ReturnType<typeof getClient>> | undefined;
  let transactionOpen = false;
  try {
    const currentUserId = req.user!.userId;
    const familyId = req.user!.familyId;
    const { settleId } = req.params;
    const { status } = req.body; // 'CONFIRMED' or 'REJECTED'

    if (!['CONFIRMED', 'REJECTED'].includes(status)) {
      res.status(400).json({ success: false, message: 'Status must be CONFIRMED or REJECTED.' });
      return;
    }

    client = await getClient();
    await client.query('BEGIN');
    transactionOpen = true;
    await client.query('SELECT pg_advisory_xact_lock($1)', [familyId]);

    // Recipient or admin can confirm
    const checkRes = await client.query(
      'SELECT * FROM expance.tbl_settlement_history WHERE settle_id = $1 AND fam_id = $2',
      [Number(settleId), familyId]
    );

    if (checkRes.rows.length === 0) {
      res.status(404).json({ success: false, message: 'Settlement record not found.' });
      return;
    }

    const row = checkRes.rows[0];
    if (row.to_user_id !== currentUserId && !req.user!.isAdmin) {
      res.status(403).json({ success: false, message: 'Only the payment recipient or admin can confirm this settlement.' });
      return;
    }

    if (row.status !== 'PENDING') {
      res.status(409).json({ success: false, message: 'Only pending settlements can be confirmed or rejected.' });
      return;
    }

    const updateRes = await client.query(
      `UPDATE expance.tbl_settlement_history
       SET status = $1, confirmed_by = $2, confirmed_at = CURRENT_TIMESTAMP
       WHERE settle_id = $3 AND fam_id = $4 AND status = 'PENDING'`,
      [status, currentUserId, Number(settleId), familyId]
    );

    if (updateRes.rowCount === 0) {
      res.status(409).json({ success: false, message: 'Settlement has already been updated.' });
      return;
    }

    await client.query('COMMIT');
    transactionOpen = false;
    invalidateReportCache(familyId);
    invalidateMetricsCache(familyId);

    // Send push notification to roommates
    sendPushToFamily(familyId, currentUserId, {
      title: '✅ Settlement Confirmed',
      body: `${req.user?.name || 'A roommate'} confirmed a settlement payment as ${status}`,
      url: '/#settlements',
      tag: 'settlement-confirmed'
    }).catch(err => console.error('Push notification trigger error:', err));

    res.json({ success: true, message: `Settlement successfully marked as ${status}.` });
  } catch (error) {
    if (client && transactionOpen) {
      await client.query('ROLLBACK').catch(() => undefined);
      transactionOpen = false;
    }
    console.error('confirmSettlement error:', error);
    res.status(500).json({ success: false, message: 'Failed to update settlement status.' });
  } finally {
    if (client && transactionOpen) await client.query('ROLLBACK').catch(() => undefined);
    client?.release();
  }
};

export const getSettlementHistory = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { startDate, endDate, status, userId, search, limit = '100', offset = '0' } = req.query;

    const conditions: string[] = ['s.fam_id = $1'];
    const params: any[] = [familyId];

    if (startDate) {
      const sDate = new Date(startDate as string);
      sDate.setHours(0, 0, 0, 0);
      params.push(sDate);
      conditions.push(`s.settled_at >= $${params.length}`);
    }

    if (endDate) {
      const eDate = new Date(endDate as string);
      eDate.setHours(23, 59, 59, 999);
      params.push(eDate);
      conditions.push(`s.settled_at <= $${params.length}`);
    }

    if (status && status !== 'ALL') {
      params.push(String(status).toUpperCase());
      conditions.push(`s.status = $${params.length}`);
    }

    if (userId && userId !== 'ALL') {
      const uid = Number(userId);
      if (!isNaN(uid)) {
        params.push(uid);
        conditions.push(`(s.from_user_id = $${params.length} OR s.to_user_id = $${params.length})`);
      }
    }

    if (search && String(search).trim()) {
      params.push(`%${String(search).trim()}%`);
      const pIdx = params.length;
      conditions.push(`(fu.us_name ILIKE $${pIdx} OR tu.us_name ILIKE $${pIdx} OR s.transaction_ref ILIKE $${pIdx} OR s.notes ILIKE $${pIdx})`);
    }

    const whereClause = conditions.join(' AND ');

    // 1. Query matching records
    const querySql = `
      SELECT s.settle_id as "settleId", s.fam_id as "famId",
             s.from_user_id as "fromUserId", fu.us_name as "fromUserName", fu.us_phone_number as "fromUserPhone",
             fu.us_upi_id as "fromUserUpi", fu.us_whatsapp_no as "fromUserWhatsApp",
             fu.us_photo_url as "fromPhotoUrl",
             CASE WHEN fu.us_photo IS NOT NULL AND length(fu.us_photo) > 0 THEN true ELSE false END as "fromHasPhoto",
             s.to_user_id as "toUserId", tu.us_name as "toUserName", tu.us_upi_id as "toUserUpi",
             tu.us_phone_number as "toUserPhone", tu.us_whatsapp_no as "toUserWhatsApp",
             tu.us_photo_url as "toPhotoUrl",
             CASE WHEN tu.us_photo IS NOT NULL AND length(tu.us_photo) > 0 THEN true ELSE false END as "toHasPhoto",
             s.amount, s.payment_mode as "paymentMode", s.transaction_ref as "transactionRef",
             s.notes, s.status, s.receipt_data as "receiptData", s.receipt_mime_type as "receiptMimeType",
             s.confirmed_by as "confirmedBy", cu.us_name as "confirmedByName",
             s.confirmed_at as "confirmedAt", s.settled_at as "settledAt"
      FROM expance.tbl_settlement_history s
      JOIN expance.tbluser fu ON s.from_user_id = fu.us_id AND fu.us_family_id = s.fam_id
      JOIN expance.tbluser tu ON s.to_user_id = tu.us_id AND tu.us_family_id = s.fam_id
      LEFT JOIN expance.tbluser cu ON s.confirmed_by = cu.us_id
      WHERE ${whereClause}
      ORDER BY s.settled_at DESC
      LIMIT ${Math.min(200, Math.max(1, Number(limit) || 100))}
      OFFSET ${Math.max(0, Number(offset) || 0)}
    `;

    const result = await query(querySql, params);
    const history = result.rows.map(h => ({
      ...h,
      fromUserPhoto: resolveUserPhoto(h.fromPhotoUrl, h.fromHasPhoto, h.fromUserId) || null,
      toUserPhoto: resolveUserPhoto(h.toPhotoUrl, h.toHasPhoto, h.toUserId) || null,
      amount: parseFloat(h.amount)
    }));

    // 2. Compute aggregate totals for this filter
    const statsSql = `
      SELECT 
        COUNT(*) as "totalCount",
        COALESCE(SUM(s.amount), 0) as "totalAmount",
        COALESCE(SUM(CASE WHEN s.status = 'CONFIRMED' THEN s.amount ELSE 0 END), 0) as "confirmedAmount",
        COALESCE(SUM(CASE WHEN s.status = 'PENDING' THEN s.amount ELSE 0 END), 0) as "pendingAmount",
        COALESCE(SUM(CASE WHEN s.status = 'REJECTED' THEN s.amount ELSE 0 END), 0) as "rejectedAmount"
      FROM expance.tbl_settlement_history s
      JOIN expance.tbluser fu ON s.from_user_id = fu.us_id AND fu.us_family_id = s.fam_id
      JOIN expance.tbluser tu ON s.to_user_id = tu.us_id AND tu.us_family_id = s.fam_id
      WHERE ${whereClause}
    `;
    const statsRes = await query(statsSql, params);
    const stats = statsRes.rows[0] ? {
      totalCount: parseInt(statsRes.rows[0].totalCount, 10),
      totalAmount: parseFloat(statsRes.rows[0].totalAmount),
      confirmedAmount: parseFloat(statsRes.rows[0].confirmedAmount),
      pendingAmount: parseFloat(statsRes.rows[0].pendingAmount),
      rejectedAmount: parseFloat(statsRes.rows[0].rejectedAmount)
    } : {
      totalCount: 0,
      totalAmount: 0,
      confirmedAmount: 0,
      pendingAmount: 0,
      rejectedAmount: 0
    };

    res.json({
      success: true,
      history,
      stats,
      filters: {
        startDate: startDate || null,
        endDate: endDate || null,
        status: status || 'ALL',
        userId: userId || 'ALL'
      }
    });
  } catch (error) {
    console.error('getSettlementHistory error:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve settlement history.' });
  }
};
