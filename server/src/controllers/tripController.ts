import { Response } from 'express';
import { query, readReportSections, reportDate } from '../config/db';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { roundCurrency } from '@family-expense-tracker/shared';

export const getTrips = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;

    const sql = `
      SELECT t.id, t.fam_id as "famId", t.title, t.destination,
             t.start_date as "startDate", t.end_date as "endDate",
             t.budget, t.is_settled as "isSettled", t.created_at as "createdAt",
             COALESCE(SUM(m.e_price), 0) as "totalSpent",
             COUNT(m.expense_id) as "expenseCount"
      FROM expance.tbl_trips_events t
      LEFT JOIN expance.tblexpencemaster m ON t.id = m.trip_id AND m.is_active = 1
      WHERE t.fam_id = $1
      GROUP BY t.id
      ORDER BY t.is_settled ASC, t.created_at DESC
    `;

    const result = await query(sql, [familyId]);

    const trips = result.rows.map((r: any) => ({
      ...r,
      budget: parseFloat(r.budget) || 0,
      totalSpent: parseFloat(r.totalSpent) || 0,
      expenseCount: parseInt(r.expenseCount, 10) || 0
    }));

    res.json({ success: true, trips });
  } catch (error) {
    console.error('getTrips error:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve trips & events.' });
  }
};

export const createTrip = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { title, destination, startDate, endDate, budget } = req.body;

    if (!title || !title.trim()) {
      res.status(400).json({ success: false, message: 'Trip or event title is required (e.g. Coorg Trip, Diwali Feast).' });
      return;
    }

    const cleanBudget = parseFloat(String(budget)) || 0;

    const result = await query(
      `INSERT INTO expance.tbl_trips_events (
        fam_id, title, destination, start_date, end_date, budget
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, title, destination, start_date as "startDate", end_date as "endDate", budget`,
      [familyId, title.trim(), destination ? destination.trim() : '', startDate || null, endDate || null, cleanBudget]
    );

    res.status(201).json({
      success: true,
      message: `Trip "${title.trim()}" created successfully!`,
      trip: result.rows[0]
    });
  } catch (error) {
    console.error('createTrip error:', error);
    res.status(500).json({ success: false, message: 'Failed to create trip.' });
  }
};

export const getTripDetails = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { id } = req.params;

    const [tripRes, expRes] = await readReportSections([
      `SELECT t.id, t.fam_id as "famId", t.title, t.destination,
              t.start_date as "startDate", t.end_date as "endDate",
              t.budget, t.is_settled as "isSettled"
       FROM expance.tbl_trips_events t
       WHERE t.id = $1 AND t.fam_id = $2`,
      `SELECT m.expense_id as id, m.e_date as date, m.e_price as price,
              m.exp_name as name, m.e_desc as description,
              u.us_name as "paidByName", c.exp_name as "categoryName"
       FROM expance.tblexpencemaster m
       JOIN expance.tbluser u ON m.e_us_id = u.us_id
       LEFT JOIN expance.tblexpencecategory c ON m.e_catergory_id = c.exp_id
       WHERE m.trip_id = $1 AND m.e_fam_id = $2 AND m.is_active = 1
       ORDER BY m.e_date DESC, m.expense_id DESC`
    ], [Number(id), familyId]);

    if (tripRes.rows.length === 0) {
      res.status(404).json({ success: false, message: 'Trip not found.' });
      return;
    }

    const trip = tripRes.rows[0];

    const expenses = expRes.rows.map((e: any) => ({
      ...e,
      date: reportDate(e.date),
      price: parseFloat(e.price)
    }));

    const totalSpent = roundCurrency(expenses.reduce((sum, e) => sum + e.price, 0));

    res.json({
      success: true,
      trip: {
        ...trip,
        startDate: reportDate(trip.startDate),
        endDate: reportDate(trip.endDate),
        budget: parseFloat(trip.budget) || 0,
        totalSpent,
        expenses
      }
    });
  } catch (error) {
    console.error('getTripDetails error:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve trip details.' });
  }
};

export const settleTrip = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { id } = req.params;

    await query(
      `UPDATE expance.tbl_trips_events SET is_settled = TRUE WHERE id = $1 AND fam_id = $2`,
      [Number(id), familyId]
    );

    res.json({ success: true, message: 'Trip marked as fully settled!' });
  } catch (error) {
    console.error('settleTrip error:', error);
    res.status(500).json({ success: false, message: 'Failed to settle trip.' });
  }
};

export const deleteTrip = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { id } = req.params;

    // Unlink expenses first
    await query(`UPDATE expance.tblexpencemaster SET trip_id = NULL WHERE trip_id = $1 AND e_fam_id = $2`, [Number(id), familyId]);
    await query(`DELETE FROM expance.tbl_trips_events WHERE id = $1 AND fam_id = $2`, [Number(id), familyId]);

    res.json({ success: true, message: 'Trip deleted and expenses unlinked.' });
  } catch (error) {
    console.error('deleteTrip error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete trip.' });
  }
};
