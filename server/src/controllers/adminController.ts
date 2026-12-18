import { dispatchReminders, indiaDay } from '../services/reminders';
import { Request, Response } from 'express';
import nodemailer from 'nodemailer';
import { sendDailyStatementEmail } from '../services/emailService';
import {
  getWhatsAppStatus,
  requestWhatsAppPairingQr,
  streamWhatsAppPairing,
  disconnectWhatsAppSession,
  getWhatsAppGroups,
  saveWhatsAppConfig,
  sendDailyStatementWhatsApp
} from '../services/whatsappWebService';
import { query } from '../config/db';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { formatPhoto, resolveUserPhoto } from './authController';

// 1. Get Household Admin Settings
export const getHouseholdSettings = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;

    const [famRes, emailRes, membersRes] = await Promise.all([
      query(
        `SELECT fam_id as "famId", fam_name as "famName", fam_description as "description",
                fam_home_name as "homeName", fam_home_location as "homeLocation",
                fam_electric_bill_number as "electricBillNumber",
                fam_home_owner_name as "ownerName", fam_home_owner_mobile as "ownerMobile",
                fam_door_no as "doorNo", fam_floor_no as "floorNo",
                fam_ref_key as "refKey", bill_cycle_start_day as "billCycleStartDay",
                COALESCE(monthly_budget, 20000.00) as "monthlyBudget"
         FROM expance.tblfamily WHERE fam_id = $1`,
        [familyId]
      ),
      query(
        `SELECT config_id as "configId", smtp_host as "smtpHost", smtp_port as "smtpPort",
                smtp_user as "smtpUser", smtp_from_email as "smtpFromEmail",
                smtp_secure as "smtpSecure", reminder_day_of_month as "reminderDayOfMonth",
                auto_reminders_enabled as "autoRemindersEnabled",
                daily_digest_enabled as "dailyDigestEnabled",
                instant_expense_email_enabled as "instantExpenseEmailEnabled",
                morning_digest_time as "morningDigestTime",
                evening_digest_time as "eveningDigestTime",
                CASE WHEN smtp_pass IS NOT NULL AND length(trim(smtp_pass)) > 0 THEN true ELSE false END as "hasConfiguredPassword"
         FROM expance.tbl_admin_email_config WHERE fam_id = $1`,
        [familyId]
      ),
      query(
        `SELECT us_id as id, us_name as name, us_email_add as email,
                us_phone_number as "phoneNumber", us_is_admin as "isAdmin",
                us_approve_status as "approveStatus", us_isactive as "isActive",
                us_upi_id as "upiId", us_whatsapp_no as "whatsAppNo",
                us_photo_url as "photoUrl",
                CASE WHEN us_photo IS NOT NULL AND length(us_photo) > 0 THEN true ELSE false END as "hasPhoto"
         FROM expance.tbluser
         WHERE us_family_id = $1 AND us_approve_status = 1
         ORDER BY us_isactive DESC, us_name ASC`,
        [familyId]
      )
    ]);

    if (famRes.rows.length === 0) {
      res.status(404).json({ success: false, message: 'Household not found.' });
      return;
    }

    const members = membersRes.rows.map(m => ({
      ...m,
      isAdmin: m.isAdmin === 1 || m.isAdmin === true,
      isActive: m.isActive === 1 || m.isActive === true,
      photo: resolveUserPhoto(m.photoUrl, m.hasPhoto, m.id) || null
    }));

    res.json({
      success: true,
      household: famRes.rows[0],
      emailConfig: emailRes.rows[0] || null,
      members
    });
  } catch (error) {
    console.error('getHouseholdSettings error:', error);
    res.status(500).json({ success: false, message: 'Failed to load household settings.' });
  }
};

// 2. Update Household Profile & Bill Cycle
export const updateHouseholdSettings = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const {
      famName,
      homeName,
      homeLocation,
      electricBillNumber,
      ownerName,
      ownerMobile,
      doorNo,
      floorNo,
      billCycleStartDay,
      monthlyBudget
    } = req.body;

    await query(
      `UPDATE expance.tblfamily SET
        fam_name = COALESCE($1, fam_name),
        fam_home_name = COALESCE($2, fam_home_name),
        fam_home_location = COALESCE($3, fam_home_location),
        fam_electric_bill_number = COALESCE($4, fam_electric_bill_number),
        fam_home_owner_name = COALESCE($5, fam_home_owner_name),
        fam_home_owner_mobile = COALESCE($6, fam_home_owner_mobile),
        fam_door_no = COALESCE($7, fam_door_no),
        fam_floor_no = COALESCE($8, fam_floor_no),
        bill_cycle_start_day = COALESCE($9, bill_cycle_start_day),
        monthly_budget = COALESCE($10, monthly_budget)
       WHERE fam_id = $11`,
      [
        famName,
        homeName,
        homeLocation,
        electricBillNumber !== undefined ? Number(electricBillNumber) : null,
        ownerName,
        ownerMobile,
        doorNo !== undefined ? Number(doorNo) : null,
        floorNo !== undefined ? Number(floorNo) : null,
        billCycleStartDay !== undefined ? Number(billCycleStartDay) : null,
        monthlyBudget !== undefined ? Number(monthlyBudget) : null,
        familyId
      ]
    );

    res.json({ success: true, message: 'Household profile and bill cycle updated successfully.' });
  } catch (error) {
    console.error('updateHouseholdSettings error:', error);
    res.status(500).json({ success: false, message: 'Failed to update household settings.' });
  }
};

// 3. Member Approval Inbox
export const getPendingMembers = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const result = await query(
      `SELECT us_id as id, us_name as name, us_email_add as email,
              us_phone_number as "phoneNumber", us_photo as "photo", us_photo_url as "photoUrl", created_at as "createdAt"
       FROM expance.tbluser
       WHERE us_family_id = $1 AND us_approve_status = 0
       ORDER BY created_at DESC`,
      [familyId]
    );
    const pendingMembers = result.rows.map(m => ({
      ...m,
      photo: formatPhoto(m.photo, m.photoUrl)
    }));
    res.json({ success: true, pendingMembers });
  } catch (error) {
    console.error('getPendingMembers error:', error);
    res.status(500).json({ success: false, message: 'Failed to load pending member requests.' });
  }
};

export const approveMember = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { userId } = req.params;

    const result = await query(
      `UPDATE expance.tbluser
       SET us_approve_status = 1, us_isactive = 1
       WHERE us_id = $1 AND us_family_id = $2
       RETURNING us_id`,
      [Number(userId), familyId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, message: 'User not found in this household.' });
      return;
    }

    res.json({ success: true, message: 'Member request approved successfully.' });
  } catch (error) {
    console.error('approveMember error:', error);
    res.status(500).json({ success: false, message: 'Failed to approve member.' });
  }
};

export const rejectMember = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { userId } = req.params;

    const result = await query(
      `DELETE FROM expance.tbluser
       WHERE us_id = $1 AND us_family_id = $2 AND us_approve_status = 0
       RETURNING us_id`,
      [Number(userId), familyId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, message: 'Pending member not found.' });
      return;
    }

    res.json({ success: true, message: 'Member request rejected successfully.' });
  } catch (error) {
    console.error('rejectMember error:', error);
    res.status(500).json({ success: false, message: 'Failed to reject member.' });
  }
};

export const toggleMemberStatus = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { userId } = req.params;
    const { isActive, isAdmin } = req.body;

    if (isActive !== undefined) {
      await query(
        `UPDATE expance.tbluser
         SET us_isactive = $1
         WHERE us_id = $2 AND us_family_id = $3`,
        [isActive ? 1 : 0, Number(userId), familyId]
      );
    }

    if (isAdmin !== undefined) {
      await query(
        `UPDATE expance.tbluser
         SET us_is_admin = $1
         WHERE us_id = $2 AND us_family_id = $3`,
        [isAdmin ? 1 : 0, Number(userId), familyId]
      );
    }

    res.json({ success: true, message: 'Member updated successfully.' });
  } catch (error) {
    console.error('toggleMemberStatus error:', error);
    res.status(500).json({ success: false, message: 'Failed to update member status.' });
  }
};

// 4. Category Management (Full CRUD: Create, Read, Update, Delete)
export const createCategory = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { name, description, budgetCeiling } = req.body;
    if (!name || !name.trim()) {
      res.status(400).json({ success: false, message: 'Category name is required.' });
      return;
    }

    const cleanBudget = parseFloat(String(budgetCeiling)) || 0;

    const result = await query(
      `INSERT INTO expance.tblexpencecategory (exp_name, exp_desc, budget_ceiling)
       VALUES ($1, $2, $3)
       RETURNING exp_id as id, exp_name as name, exp_desc as description, COALESCE(budget_ceiling, 0) as "budgetCeiling"`,
      [name.trim(), description ? description.trim() : '', cleanBudget]
    );

    res.status(201).json({ success: true, category: result.rows[0] });
  } catch (error) {
    console.error('createCategory error:', error);
    res.status(500).json({ success: false, message: 'Failed to create category.' });
  }
};

export const updateCategory = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { name, description, budgetCeiling } = req.body;
    if (!name || !name.trim()) {
      res.status(400).json({ success: false, message: 'Category name is required.' });
      return;
    }

    const cleanBudget = budgetCeiling !== undefined ? (parseFloat(String(budgetCeiling)) || 0) : null;

    const result = await query(
      `UPDATE expance.tblexpencecategory
       SET exp_name = $1,
           exp_desc = COALESCE($2, exp_desc),
           budget_ceiling = COALESCE($3, budget_ceiling)
       WHERE exp_id = $4
       RETURNING exp_id as id, exp_name as name, exp_desc as description, COALESCE(budget_ceiling, 0) as "budgetCeiling"`,
      [name.trim(), description !== undefined ? description.trim() : null, cleanBudget, id]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, message: 'Category not found.' });
      return;
    }

    res.json({ success: true, category: result.rows[0], message: 'Category updated successfully.' });
  } catch (error) {
    console.error('updateCategory error:', error);
    res.status(500).json({ success: false, message: 'Failed to update category.' });
  }
};

export const deleteCategory = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    // Safety check: is category used in any active expenses?
    const usageCheck = await query(
      'SELECT COUNT(*) as count FROM expance.tblexpencemaster WHERE e_catergory_id = $1 AND is_active = 1',
      [id]
    );

    const usageCount = parseInt(usageCheck.rows[0].count, 10);
    if (usageCount > 0) {
      res.status(400).json({
        success: false,
        message: `Cannot delete this category because ${usageCount} existing expense(s) are categorized under it. Please reassign those expenses before deleting.`
      });
      return;
    }

    const result = await query(
      'DELETE FROM expance.tblexpencecategory WHERE exp_id = $1 RETURNING exp_id as id',
      [id]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, message: 'Category not found.' });
      return;
    }

    res.json({ success: true, message: 'Category deleted successfully.' });
  } catch (error) {
    console.error('deleteCategory error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete category.' });
  }
};

// 5. Save Admin Email SMTP & Reminder Settings
export const saveEmailConfig = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const {
      smtpHost,
      smtpPort = 587,
      smtpUser,
      smtpPass,
      smtpFromEmail,
      smtpSecure,
      reminderDayOfMonth = 1,
      autoRemindersEnabled = false,
      dailyDigestEnabled = true,
      instantExpenseEmailEnabled = true,
      morningDigestTime = '08:00',
      eveningDigestTime = '20:00'
    } = req.body;

    const portNum = Number(smtpPort) || 587;
    // Gmail or standard SSL port 465 requires secure: true. For port 587 it uses STARTTLS (secure: false).
    const isSecure = portNum === 465 || smtpSecure === true || smtpSecure === 'true';
    const cleanPass = smtpPass !== undefined && smtpPass !== null && String(smtpPass).trim().length > 0
      ? String(smtpPass).trim().replace(/\s+/g, '')
      : null;

    await query(
      `INSERT INTO expance.tbl_admin_email_config (
        fam_id, smtp_host, smtp_port, smtp_user, smtp_pass,
        smtp_from_email, smtp_secure, reminder_day_of_month, auto_reminders_enabled,
        daily_digest_enabled, instant_expense_email_enabled, morning_digest_time, evening_digest_time,
        updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, CURRENT_TIMESTAMP)
      ON CONFLICT (fam_id) DO UPDATE SET
        smtp_host = EXCLUDED.smtp_host,
        smtp_port = EXCLUDED.smtp_port,
        smtp_user = EXCLUDED.smtp_user,
        smtp_pass = CASE WHEN EXCLUDED.smtp_pass IS NOT NULL AND EXCLUDED.smtp_pass != '' THEN EXCLUDED.smtp_pass ELSE expance.tbl_admin_email_config.smtp_pass END,
        smtp_from_email = EXCLUDED.smtp_from_email,
        smtp_secure = EXCLUDED.smtp_secure,
        reminder_day_of_month = EXCLUDED.reminder_day_of_month,
        auto_reminders_enabled = EXCLUDED.auto_reminders_enabled,
        daily_digest_enabled = EXCLUDED.daily_digest_enabled,
        instant_expense_email_enabled = EXCLUDED.instant_expense_email_enabled,
        morning_digest_time = EXCLUDED.morning_digest_time,
        evening_digest_time = EXCLUDED.evening_digest_time,
        updated_at = CURRENT_TIMESTAMP`,
      [
        familyId,
        smtpHost ? String(smtpHost).trim() : 'smtp.gmail.com',
        portNum,
        smtpUser ? String(smtpUser).trim() : '',
        cleanPass,
        smtpFromEmail ? String(smtpFromEmail).trim() : (smtpUser ? String(smtpUser).trim() : ''),
        isSecure,
        Number(reminderDayOfMonth) || 1,
        Boolean(autoRemindersEnabled),
        Boolean(dailyDigestEnabled),
        Boolean(instantExpenseEmailEnabled),
        morningDigestTime ? String(morningDigestTime).trim() : '08:00',
        eveningDigestTime ? String(eveningDigestTime).trim() : '20:00'
      ]
    );

    res.json({
      success: true,
      message: 'Email configuration and reminder settings saved successfully.',
      hasConfiguredPassword: cleanPass !== null
    });
  } catch (error: any) {
    console.error('saveEmailConfig error:', error);
    res.status(500).json({ success: false, message: error?.message || 'Failed to save email configuration.' });
  }
};

// 5b. Dispatch Test Email to All Members
export const sendTestEmailToAll = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const result = await sendDailyStatementEmail({ familyId, slot: 'MORNING' });
    if (!result.success) {
      res.status(400).json({ success: false, message: result.message });
      return;
    }
    res.json({ success: true, message: `Test statement email dispatched to ${result.sentCount} household members!` });
  } catch (err: any) {
    console.error('sendTestEmailToAll error:', err);
    res.status(500).json({ success: false, message: err?.message || 'Failed to send test email.' });
  }
};

// 5c. Manual Trigger for Daily Statement Digest
export const triggerManualDailyDigest = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { slot = 'EVENING' } = req.body;
    const result = await sendDailyStatementEmail({
      familyId,
      slot: slot === 'MORNING' ? 'MORNING' : 'EVENING'
    });
    res.json(result);
  } catch (err: any) {
    console.error('triggerManualDailyDigest error:', err);
    res.status(500).json({ success: false, message: err?.message || 'Failed to trigger digest.' });
  }
};

// Vercel supplies the deployment secret to both existing daily jobs.
export const handleCronDailyDigest = async (req: Request, res: Response): Promise<void> => {
  try {
    const secret = process.env.CRON_SECRET?.trim();
    if (!secret || req.headers.authorization !== 'Bearer ' + secret) {
      res.status(401).json({success:false});
      return;
    }
    const slot = req.query.slot;
    if (slot !== 'MORNING' && slot !== 'EVENING') {
      res.status(400).json({success:false});
      return;
    }
    const todayDate = indiaDay(new Date());
    // Push does not depend on SMTP configuration. Failures are isolated per channel.
    const pushes = dispatchReminders(todayDate,slot).catch(() => {
      console.warn('Scheduled push dispatch failed');
      return {accepted:0,failed:1};
    });
    const dateCol = slot === 'MORNING' ? 'last_morning_digest_date' : 'last_evening_digest_date';

    const familiesRes = await query(
      `SELECT fam_id FROM expance.tbl_admin_email_config
       WHERE daily_digest_enabled=true AND ${dateCol} IS DISTINCT FROM $1`,
      [todayDate]
    );
    let totalSent = 0;
    for (const f of familiesRes.rows) {
      const claim = await query(
        `UPDATE expance.tbl_admin_email_config SET ${dateCol}=$1
         WHERE fam_id=$2 AND daily_digest_enabled=true AND ${dateCol} IS DISTINCT FROM $1 RETURNING fam_id`,
        [todayDate,f.fam_id]
      );
      if (!claim.rowCount) continue;
      const emailResult = await sendDailyStatementEmail({ familyId: f.fam_id, slot });
      totalSent += emailResult.sentCount || 0;
      // Also trigger WhatsApp daily digest if connected
      await sendDailyStatementWhatsApp({ familyId: f.fam_id, slot }).catch(e => console.error('WhatsApp cron failed:', e));
    }
    const reminders = await pushes;
    res.status(reminders.failed ? 502 : 200).json({ success: !reminders.failed, slot, totalSent, reminders });
  } catch (err: any) {
    console.error('handleCronDailyDigest error:', err);
    res.status(500).json({ success: false, message: err?.message });
  }
};

// 5e. WhatsApp Bot Controller Endpoints
export const getWhatsAppBotStatus = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const status = await getWhatsAppStatus(familyId);
    res.json({ success: true, ...status });
  } catch (err: any) {
    console.error('getWhatsAppBotStatus error:', err);
    res.status(500).json({ success: false, message: err?.message || 'Failed to get WhatsApp status.' });
  }
};

export const requestWhatsAppPairing = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { phoneNumber } = req.body || {};
    const result = await requestWhatsAppPairingQr(familyId, phoneNumber);
    res.json({ success: true, ...result });
  } catch (err: any) {
    console.error('requestWhatsAppPairing error:', err);
    res.status(500).json({ success: false, message: err?.message || 'Failed to generate QR code or pairing code.' });
  }
};

export const handleWhatsAppPairLive = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const phoneNumber = (req.query.phoneNumber as string) || (req.body?.phoneNumber as string);
    await streamWhatsAppPairing(familyId, { phoneNumber }, res);
  } catch (err: any) {
    console.error('handleWhatsAppPairLive error:', err);
    if (!res.writableEnded) {
      res.status(500).json({ success: false, message: err?.message || 'Failed to stream pairing session.' });
    }
  }
};

export const disconnectWhatsApp = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const result = await disconnectWhatsAppSession(familyId);
    res.json(result);
  } catch (err: any) {
    console.error('disconnectWhatsApp error:', err);
    res.status(500).json({ success: false, message: err?.message || 'Failed to disconnect WhatsApp.' });
  }
};

export const getWhatsAppBotGroups = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const groups = await getWhatsAppGroups(familyId);
    res.json({ success: true, groups });
  } catch (err: any) {
    console.error('getWhatsAppBotGroups error:', err);
    res.status(500).json({ success: false, groups: [] });
  }
};

export const saveWhatsAppBotConfig = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const result = await saveWhatsAppConfig(familyId, req.body);
    res.json(result);
  } catch (err: any) {
    console.error('saveWhatsAppBotConfig error:', err);
    res.status(500).json({ success: false, message: err?.message || 'Failed to save WhatsApp preferences.' });
  }
};

export const sendTestWhatsAppStatement = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const result = await sendDailyStatementWhatsApp({ familyId, slot: 'MORNING' });
    res.json(result);
  } catch (err: any) {
    console.error('sendTestWhatsAppStatement error:', err);
    res.status(500).json({ success: false, message: err?.message || 'Failed to dispatch test WhatsApp statement.' });
  }
};

// 6. Send Reminders to Members
export const sendSettlementReminders = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { debtorId, message: customMessage } = req.body;

    // Fetch config
    const configRes = await query(
      'SELECT * FROM expance.tbl_admin_email_config WHERE fam_id = $1',
      [familyId]
    );

    if (configRes.rows.length === 0 || !configRes.rows[0].smtp_host) {
      res.status(400).json({
        success: false,
        message: 'SMTP settings not configured yet. Please configure your email provider in Admin Settings.'
      });
      return;
    }

    const cfg = configRes.rows[0];
    const cleanPass = cfg.smtp_pass ? String(cfg.smtp_pass).trim().replace(/\s+/g, '') : '';
    const isSecure = Number(cfg.smtp_port) === 465 || cfg.smtp_secure === true || cfg.smtp_secure === 1;

    if (!cleanPass) {
      res.status(400).json({
        success: false,
        message: 'No SMTP App Password is configured. Please enter your Gmail App Password in Admin Settings.'
      });
      return;
    }

    const transportConfig: any = {
      auth: {
        user: cfg.smtp_user,
        pass: cleanPass
      },
      tls: {
        rejectUnauthorized: false
      },
      connectionTimeout: 15000,
      greetingTimeout: 15000,
      socketTimeout: 20000
    };
    if (cfg.smtp_host && cfg.smtp_host.toLowerCase().includes('gmail')) {
      transportConfig.service = 'gmail';
    } else {
      transportConfig.host = cfg.smtp_host;
      transportConfig.port = Number(cfg.smtp_port) || 587;
      transportConfig.secure = isSecure;
    }
    const transporter = nodemailer.createTransport(transportConfig);

    // Fetch recipient
    const memberRes = await query(
      'SELECT us_name, us_email_add, us_phone_number FROM expance.tbluser WHERE us_id = $1 AND us_family_id = $2',
      [Number(debtorId), familyId]
    );

    if (memberRes.rows.length === 0) {
      res.status(404).json({ success: false, message: 'Member not found.' });
      return;
    }

    const m = memberRes.rows[0];

    if (!m.us_email_add || !m.us_email_add.includes('@')) {
      res.status(400).json({ success: false, message: `Member ${m.us_name} does not have a valid email address configured.` });
      return;
    }

    await transporter.sendMail({
      from: `"${cfg.smtp_from_email || 'Namma Mane Karchu'}" <${cfg.smtp_user}>`,
      to: m.us_email_add,
      subject: 'ನಮ್ಮ ಮನೆ ಖರ್ಚು: Monthly Expense Settlement Reminder',
      html: `
        <div style="font-family: Arial, sans-serif; background: #f6f8fc; padding: 24px; border-radius: 12px; max-width: 500px;">
          <h2 style="color: #5f259f; margin-top: 0;">ನಮ್ಮ ಮನೆ ಖರ್ಚು (Namma Mane Karchu)</h2>
          <p>Namaskara <strong>${m.us_name}</strong>,</p>
          <p>This is a friendly reminder regarding your pending household settlement for this bill cycle.</p>
          ${customMessage ? `<p style="padding: 12px; background: #fff; border-left: 4px solid #5f259f; border-radius: 4px;">${customMessage}</p>` : ''}
          <p>Please log in to your account to review the breakdown and settle your balance via UPI.</p>
          <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 20px 0;" />
          <p style="font-size: 12px; color: #888;">Namma Mane Karchu - Household Expense Tracker</p>
        </div>
      `
    });

    res.json({ success: true, message: `Reminder email successfully dispatched to ${m.us_email_add}!` });
  } catch (error: any) {
    console.error('sendSettlementReminders error:', error);
    const detail = error?.message || 'Please check SMTP settings.';
    res.status(500).json({ success: false, message: `Failed to send reminder email: ${detail}` });
  }
};

// 10. Household Info Items (Customizable Utilities, Todo & Details)
export const getHouseholdInfoItems = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { activeOnly } = req.query;

    let sql = `
      SELECT item_id as "itemId", fam_id as "famId", title, item_value as "itemValue",
             tag, icon_type as "iconType", has_copy_button as "hasCopyButton",
             action_type as "actionType", action_value as "actionValue",
             is_active as "isActive", display_order as "displayOrder", created_at as "createdAt"
      FROM expance.tbl_household_info_items
      WHERE fam_id = $1
    `;
    const params: any[] = [familyId];

    if (activeOnly === 'true') {
      sql += ' AND is_active = 1';
    }

    sql += ' ORDER BY display_order ASC, item_id ASC';

    const result = await query(sql, params);
    res.json({
      success: true,
      items: result.rows.map(r => ({
        ...r,
        hasCopyButton: r.hasCopyButton === true || r.hasCopyButton === 1,
        isActive: r.isActive === 1 || r.isActive === true
      }))
    });
  } catch (error) {
    console.error('getHouseholdInfoItems error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch household info items.' });
  }
};

export const createHouseholdInfoItem = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const {
      title,
      itemValue,
      tag = 'GENERAL',
      iconType = 'zap',
      hasCopyButton = true,
      actionType = 'NONE',
      actionValue = null,
      isActive = 1,
      displayOrder = 0
    } = req.body;

    if (!title || !itemValue) {
      res.status(400).json({ success: false, message: 'Title and value are required.' });
      return;
    }

    const result = await query(
      `INSERT INTO expance.tbl_household_info_items (
        fam_id, title, item_value, tag, icon_type, has_copy_button, action_type, action_value, is_active, display_order
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING item_id as "itemId"`,
      [
        familyId,
        title.trim(),
        itemValue.trim(),
        tag || 'GENERAL',
        iconType || 'zap',
        hasCopyButton ? true : false,
        actionType || 'NONE',
        actionValue ? String(actionValue).trim() : null,
        isActive === 1 || isActive === true ? 1 : 0,
        Number(displayOrder) || 0
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Household detail added successfully!',
      itemId: result.rows[0].itemId
    });
  } catch (error) {
    console.error('createHouseholdInfoItem error:', error);
    res.status(500).json({ success: false, message: 'Failed to create household detail.' });
  }
};

export const updateHouseholdInfoItem = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { id } = req.params;
    const {
      title,
      itemValue,
      tag,
      iconType,
      hasCopyButton,
      actionType,
      actionValue,
      isActive,
      displayOrder
    } = req.body;

    const existing = await query(
      'SELECT item_id FROM expance.tbl_household_info_items WHERE item_id = $1 AND fam_id = $2',
      [Number(id), familyId]
    );

    if (existing.rows.length === 0) {
      res.status(404).json({ success: false, message: 'Household detail not found.' });
      return;
    }

    await query(
      `UPDATE expance.tbl_household_info_items SET
        title = COALESCE($1, title),
        item_value = COALESCE($2, item_value),
        tag = COALESCE($3, tag),
        icon_type = COALESCE($4, icon_type),
        has_copy_button = COALESCE($5, has_copy_button),
        action_type = COALESCE($6, action_type),
        action_value = $7,
        is_active = COALESCE($8, is_active),
        display_order = COALESCE($9, display_order)
      WHERE item_id = $10 AND fam_id = $11`,
      [
        title ? title.trim() : null,
        itemValue ? itemValue.trim() : null,
        tag || null,
        iconType || null,
        hasCopyButton !== undefined ? (hasCopyButton ? true : false) : null,
        actionType || null,
        actionValue !== undefined ? (actionValue ? String(actionValue).trim() : null) : null,
        isActive !== undefined ? (isActive === 1 || isActive === true ? 1 : 0) : null,
        displayOrder !== undefined ? Number(displayOrder) : null,
        Number(id),
        familyId
      ]
    );

    res.json({ success: true, message: 'Household detail updated successfully!' });
  } catch (error) {
    console.error('updateHouseholdInfoItem error:', error);
    res.status(500).json({ success: false, message: 'Failed to update household detail.' });
  }
};

export const deleteHouseholdInfoItem = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const familyId = req.user!.familyId;
    const { id } = req.params;

    const result = await query(
      'DELETE FROM expance.tbl_household_info_items WHERE item_id = $1 AND fam_id = $2',
      [Number(id), familyId]
    );

    if (result.rowCount === 0) {
      res.status(404).json({ success: false, message: 'Household detail not found.' });
      return;
    }

    res.json({ success: true, message: 'Household detail deleted successfully!' });
  } catch (error) {
    console.error('deleteHouseholdInfoItem error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete household detail.' });
  }
};
