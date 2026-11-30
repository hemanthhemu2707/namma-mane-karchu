import { Response } from 'express';
import { query, getClient } from '../config/db';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { calculateEqualSplits } from '@family-expense-tracker/shared';
import { sendPushToFamily } from './pushController';

// 1. Get all household grocery items
export const getGroceryItems = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;

    const result = await query(
      `SELECT g.item_id as id,
              g.item_name as "name",
              COALESCE(g.quantity, '') as quantity,
              COALESCE(g.category, 'Groceries') as category,
              g.is_purchased as "isPurchased",
              COALESCE(g.estimated_cost, 0) as "estimatedCost",
              g.created_at as "createdAt",
              g.purchased_at as "purchasedAt",
              u1.us_name as "addedByName",
              u2.us_name as "purchasedByName"
       FROM expance.tbl_grocery_list g
       LEFT JOIN expance.tbluser u1 ON g.added_by = u1.us_id
       LEFT JOIN expance.tbluser u2 ON g.purchased_by = u2.us_id
       WHERE g.fam_id = $1
       ORDER BY g.is_purchased ASC, g.item_id DESC`,
      [familyId]
    );

    const pendingCount = result.rows.filter((r) => !r.isPurchased).length;
    const purchasedCount = result.rows.filter((r) => r.isPurchased).length;

    res.json({
      success: true,
      items: result.rows,
      pendingCount,
      purchasedCount
    });
  } catch (error) {
    console.error('getGroceryItems error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch grocery items.' });
  }
};

// 2. Add new grocery item
export const createGroceryItem = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const userId = (req.user && req.user.userId > 0) ? req.user.userId : null;
    const { name, quantity, category = 'Groceries', estimatedCost = 0 } = req.body;

    if (!name || !name.trim()) {
      res.status(400).json({ success: false, message: 'Item name is required.' });
      return;
    }

    const cleanCost = parseFloat(String(estimatedCost)) || 0;

    const result = await query(
      `INSERT INTO expance.tbl_grocery_list (
        fam_id, item_name, quantity, category, estimated_cost, added_by, is_purchased
      ) VALUES ($1, $2, $3, $4, $5, $6, false)
      RETURNING item_id as id, item_name as "name", quantity, category,
                is_purchased as "isPurchased", estimated_cost as "estimatedCost",
                created_at as "createdAt"`,
      [
        familyId,
        name.trim(),
        quantity ? quantity.trim() : '',
        category ? category.trim() : 'Groceries',
        cleanCost,
        userId
      ]
    );

    if (userId) {
      sendPushToFamily(familyId, userId, {
        title: '🛒 Pantry Need Added',
        body: `${req.user?.name || 'A roommate'} added "${name.trim()}" to the household pantry list`,
        url: '/#pantry',
        tag: 'pantry-added'
      }).catch(err => console.error('Push notification trigger error:', err));
    }

    res.status(201).json({
      success: true,
      message: `Added "${name.trim()}" to household pantry.`,
      item: result.rows[0]
    });
  } catch (error) {
    console.error('createGroceryItem error:', error);
    res.status(500).json({ success: false, message: 'Failed to add grocery item.' });
  }
};

// 3. Toggle purchased state
export const toggleGroceryPurchased = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const userId = req.user!.userId;
    const { id } = req.params;

    const result = await query(
      `UPDATE expance.tbl_grocery_list
       SET is_purchased = NOT is_purchased,
           purchased_by = CASE WHEN NOT is_purchased THEN $1 ELSE NULL END,
           purchased_at = CASE WHEN NOT is_purchased THEN CURRENT_TIMESTAMP ELSE NULL END
       WHERE item_id = $2 AND fam_id = $3
       RETURNING item_id as id, item_name as "name", is_purchased as "isPurchased",
                 purchased_at as "purchasedAt"`,
      [userId, Number(id), familyId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, message: 'Grocery item not found.' });
      return;
    }

    res.json({
      success: true,
      message: result.rows[0].isPurchased ? 'Marked as bought!' : 'Marked as pending.',
      item: result.rows[0]
    });
  } catch (error) {
    console.error('toggleGroceryPurchased error:', error);
    res.status(500).json({ success: false, message: 'Failed to update grocery item.' });
  }
};

// 4. Update grocery item
export const updateGroceryItem = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { id } = req.params;
    const { name, quantity, category, estimatedCost } = req.body;

    const result = await query(
      `UPDATE expance.tbl_grocery_list
       SET item_name = COALESCE($1, item_name),
           quantity = COALESCE($2, quantity),
           category = COALESCE($3, category),
           estimated_cost = COALESCE($4, estimated_cost)
       WHERE item_id = $5 AND fam_id = $6
       RETURNING item_id as id, item_name as "name", quantity, category,
                 is_purchased as "isPurchased", estimated_cost as "estimatedCost"`,
      [
        name ? name.trim() : null,
        quantity !== undefined ? quantity.trim() : null,
        category ? category.trim() : null,
        estimatedCost !== undefined ? Number(estimatedCost) : null,
        Number(id),
        familyId
      ]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, message: 'Item not found.' });
      return;
    }

    res.json({ success: true, item: result.rows[0], message: 'Item updated successfully.' });
  } catch (error) {
    console.error('updateGroceryItem error:', error);
    res.status(500).json({ success: false, message: 'Failed to update item.' });
  }
};

// 5. Delete grocery item
export const deleteGroceryItem = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { id } = req.params;

    const result = await query(
      `DELETE FROM expance.tbl_grocery_list WHERE item_id = $1 AND fam_id = $2 RETURNING item_id`,
      [Number(id), familyId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, message: 'Item not found.' });
      return;
    }

    res.json({ success: true, message: 'Grocery item removed.' });
  } catch (error) {
    console.error('deleteGroceryItem error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete grocery item.' });
  }
};

// 6. Convert bought grocery items to an Expense in Ledger
export const convertGroceryToExpense = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  let client: Awaited<ReturnType<typeof getClient>> | undefined;
  try {
    client = await getClient();
    const familyId = req.user!.familyId;
    const currentUserId = req.user!.userId;
    const {
      itemIds = [],
      totalAmount,
      name = 'Household Groceries',
      paidByUserId,
      categoryId
    } = req.body;

    const amountNumber = Number(totalAmount);
    if (!amountNumber || amountNumber <= 0) {
      res.status(400).json({ success: false, message: 'A valid total amount greater than ₹0 is required.' });
      return;
    }

    const payerId = paidByUserId ? Number(paidByUserId) : currentUserId;
    await client.query('BEGIN');

    // Find category ID (fallback to Groceries if not provided)
    let finalCatId = categoryId ? Number(categoryId) : null;
    if (!finalCatId) {
      const catCheck = await client.query(
        `SELECT exp_id FROM expance.tblexpencecategory WHERE exp_name ILIKE '%grocer%' OR exp_name ILIKE '%food%' LIMIT 1`
      );
      if (catCheck.rows.length > 0) {
        finalCatId = catCheck.rows[0].exp_id;
      } else {
        const firstCat = await client.query(`SELECT exp_id FROM expance.tblexpencecategory LIMIT 1`);
        finalCatId = firstCat.rows[0]?.exp_id || 1;
      }
    }

    // Active members for split
    const membersRes = await client.query(
      'SELECT us_id FROM expance.tbluser WHERE us_family_id = $1 AND us_approve_status = 1',
      [familyId]
    );
    const memberIds = membersRes.rows.map((m) => Number(m.us_id));
    const splits = calculateEqualSplits(amountNumber, memberIds);

    // Insert master expense
    const masterRes = await client.query(
      `INSERT INTO expance.tblexpencemaster (
        e_date, e_price, e_us_id, e_catergory_id, e_fam_id, exp_name, e_desc, is_active, created_by_user_id
      ) VALUES (CURRENT_TIMESTAMP, $1, $2, $3, $4, $5, $6, 1, $7)
      RETURNING expense_id`,
      [
        amountNumber,
        payerId,
        finalCatId,
        familyId,
        name.trim(),
        'Converted from household grocery checklist',
        currentUserId
      ]
    );
    const expenseId = masterRes.rows[0].expense_id;

    // Insert split details
    for (const s of splits) {
      await client.query(
        `INSERT INTO expance.tblexpence_details (
          expd_expe_id, e_us_id, expd_exp_price, expd_fam_id, expd_entry_date, expd_to_user
        ) VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, $5)`,
        [expenseId, s.userId, s.amount, familyId, payerId]
      );
    }

    // Mark items as purchased if itemIds provided
    if (Array.isArray(itemIds) && itemIds.length > 0) {
      await client.query(
        `UPDATE expance.tbl_grocery_list
         SET is_purchased = true,
             purchased_by = $1,
             purchased_at = CURRENT_TIMESTAMP
         WHERE item_id = ANY($2::int[]) AND fam_id = $3`,
        [payerId, itemIds, familyId]
      );
    }

    await client.query('COMMIT');

    sendPushToFamily(familyId, payerId, {
      title: '🛒 Pantry Converted to Expense',
      body: `${req.user?.name || 'A roommate'} purchased pantry items and logged ₹${amountNumber.toFixed(2)} to expenses`,
      url: '/#pantry',
      tag: 'pantry-converted'
    }).catch(err => console.error('Push notification trigger error:', err));

    res.status(201).json({
      success: true,
      message: `Converted to household expense (${name}) of ₹${amountNumber.toFixed(2)} split among ${memberIds.length} members!`,
      expenseId
    });
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch(() => undefined);
    console.error('convertGroceryToExpense error:', error);
    res.status(500).json({ success: false, message: 'Failed to convert groceries to expense.' });
  } finally {
    client?.release();
  }
};
