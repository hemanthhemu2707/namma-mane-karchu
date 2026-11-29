import nodemailer from 'nodemailer';
import { query } from '../config/db';
import { sendDailyStatementWhatsApp } from './whatsappWebService';

export interface ExpenseNotificationParams {
  familyId: number;
  actorId: number;
  actorName: string;
  action: 'ADDED' | 'UPDATED';
  expense: {
    id: number | string;
    description: string;
    amount: number;
    categoryName?: string;
    date: string | Date;
    splits?: Array<{ userId: number; userName?: string; amount: number }>;
  };
}

export interface DailyDigestParams {
  familyId: number;
  slot: 'MORNING' | 'EVENING';
  targetEmail?: string;
}

// 1. Helper to fetch SMTP Transporter for household
export async function getHouseholdTransporter(familyId: number) {
  const configRes = await query(
    'SELECT * FROM expance.tbl_admin_email_config WHERE fam_id = $1',
    [familyId]
  );

  if (configRes.rows.length === 0 || !configRes.rows[0].smtp_host) {
    return null;
  }

  const cfg = configRes.rows[0];
  const cleanPass = cfg.smtp_pass ? String(cfg.smtp_pass).trim().replace(/\s+/g, '') : '';
  const isSecure = Number(cfg.smtp_port) === 465 || cfg.smtp_secure === true || cfg.smtp_secure === 1;

  if (!cleanPass || !cfg.smtp_user) {
    return null;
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

  return {
    transporter: nodemailer.createTransport(transportConfig),
    config: cfg
  };
}

// Format currency helper in INR
export function formatINR(val: number | string): string {
  const n = Number(val) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2
  }).format(n);
}

// 2. Dispatch Instant Email to All Roommates when Transaction is Added or Updated
export async function sendExpenseNotificationEmail(params: ExpenseNotificationParams): Promise<{ sentCount: number }> {
  try {
    const { familyId, actorId, actorName, action, expense } = params;

    const smtpData = await getHouseholdTransporter(familyId);
    if (!smtpData) {
      console.log('Skipping expense email: SMTP not configured for family', familyId);
      return { sentCount: 0 };
    }

    const { transporter, config } = smtpData;
    if (config.instant_expense_email_enabled === false) {
      console.log('Instant expense email disabled for family', familyId);
      return { sentCount: 0 };
    }

    // Fetch family name
    const famRes = await query('SELECT fam_name FROM expance.tblfamily WHERE fam_id = $1', [familyId]);
    const familyName = famRes.rows[0]?.fam_name || 'Sri Raam Nilaya';

    // Fetch all active roommates EXCEPT the actor who added/updated
    const membersRes = await query(
      `SELECT us_id, us_name, us_email_add
       FROM expance.tbluser
       WHERE us_family_id = $1
         AND us_isactive = 1
         AND us_approve_status = 1
         AND us_id != $2
         AND us_email_add IS NOT NULL
         AND us_email_add ILIKE '%@%'`,
      [familyId, actorId]
    );

    const recipientEmails = Array.from(
      new Set(
        membersRes.rows
          .map(m => (m.us_email_add || '').trim().toLowerCase())
          .filter(e => e.includes('@'))
      )
    );
    if (recipientEmails.length === 0) {
      return { sentCount: 0 };
    }
    const actionLabel = action === 'ADDED' ? 'New Expense Added' : 'Expense Updated';
    const actionEmoji = action === 'ADDED' ? '💸' : '✏️';
    const formattedAmount = formatINR(expense.amount);
    const dateFormatted = new Date(expense.date).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });

    // Generate Split Details HTML if present
    let splitsHtml = '';
    if (expense.splits && expense.splits.length > 0) {
      const splitRows = expense.splits.map(s => `
        <tr style="border-bottom: 1px solid #E2E8F0;">
          <td style="padding: 8px 12px; font-size: 13px; color: #1E293B;">${s.userName || `Roommate #${s.userId}`}</td>
          <td style="padding: 8px 12px; font-size: 13px; font-weight: 700; color: #5F259F; text-align: right;">${formatINR(s.amount)}</td>
        </tr>
      `).join('');

      splitsHtml = `
        <div style="margin-top: 16px; background: #FFFFFF; border-radius: 12px; border: 1px solid #E2E8F0; overflow: hidden;">
          <div style="background: #F8FAFC; padding: 8px 12px; font-size: 12px; font-weight: 700; color: #64748B; text-transform: uppercase; letter-spacing: 0.5px;">
            Split Breakdown (${expense.splits.length} Roommates)
          </div>
          <table style="width: 100%; border-collapse: collapse;">
            <tbody>
              ${splitRows}
            </tbody>
          </table>
        </div>
      `;
    }

    const emailSubject = `${actionEmoji} ${actionLabel}: ${formattedAmount} for "${expense.description}" by ${actorName}`;
    const emailHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${emailSubject}</title>
      </head>
      <body style="margin: 0; padding: 0; background-color: #F8FAFC; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #F8FAFC; padding: 24px 12px;">
          <tr>
            <td align="center">
              <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 520px; background-color: #FFFFFF; border-radius: 20px; overflow: hidden; box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08); border: 1px solid #E2E8F0;">
                <!-- Header Banner -->
                <tr>
                  <td style="background: linear-gradient(135deg, #4C1D95 0%, #6D28D9 50%, #5F259F 100%); padding: 24px; text-align: center; color: #FFFFFF;">
                    <div style="font-size: 12px; font-weight: 700; letter-spacing: 1px; color: #DDD6FE; text-transform: uppercase;">
                      ನಮ್ಮ ಮನೆ ಖರ್ಚು • ${familyName}
                    </div>
                    <h1 style="margin: 8px 0 0; font-size: 20px; font-weight: 800; color: #FFFFFF;">
                      ${actionEmoji} ${actionLabel}
                    </h1>
                  </td>
                </tr>

                <!-- Content Area -->
                <tr>
                  <td style="padding: 24px;">
                    <!-- Highlight Card -->
                    <div style="background: #FAF5FF; border: 1.5px solid #E9D5FF; border-radius: 16px; padding: 18px; text-align: center;">
                      <div style="font-size: 12px; font-weight: 700; color: #7C3AED; text-transform: uppercase; letter-spacing: 0.5px;">
                        ${expense.categoryName || 'Household Spend'}
                      </div>
                      <div style="font-size: 32px; font-weight: 900; color: #1E1B4B; margin: 6px 0;">
                        ${formattedAmount}
                      </div>
                      <div style="font-size: 15px; font-weight: 700; color: #334155;">
                        ${expense.description}
                      </div>
                      <div style="font-size: 12px; color: #64748B; margin-top: 6px;">
                        Paid by <strong>${actorName}</strong> • ${dateFormatted}
                      </div>
                    </div>

                    ${splitsHtml}

                    <!-- Action Button with Deep Link -->
                    <div style="margin-top: 24px; text-align: center;">
                      <a href="https://namma-mane-karchu.vercel.app/?tab=ledger"
                         target="_blank"
                         style="display: inline-block; background: linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%); color: #FFFFFF; text-decoration: none; font-size: 14px; font-weight: 700; padding: 14px 28px; border-radius: 12px; box-shadow: 0 4px 12px rgba(124, 58, 237, 0.35);">
                        Open in Namma Mane App ➔
                      </a>
                      <p style="font-size: 11px; color: #94A3B8; margin-top: 10px; margin-bottom: 0;">
                        📱 If installed on your mobile device, tapping will open directly in the App.
                      </p>
                    </div>
                  </td>
                </tr>

                <!-- Footer -->
                <tr>
                  <td style="background-color: #F8FAFC; padding: 16px; text-align: center; border-top: 1px solid #E2E8F0; font-size: 11.5px; color: #64748B;">
                    Automated notification sent to household roommates of <strong>${familyName}</strong>.<br/>
                    <a href="https://namma-mane-karchu.vercel.app" style="color: #7C3AED; text-decoration: none;">https://namma-mane-karchu.vercel.app</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;

    // Send emails
    await transporter.sendMail({
      from: `"${config.smtp_from_email || 'Namma Mane Karchu'}" <${config.smtp_user}>`,
      to: recipientEmails.join(', '),
      subject: emailSubject,
      html: emailHtml
    });

    console.log(`✓ Expense notification email sent to ${recipientEmails.length} roommates:`, recipientEmails);
    return { sentCount: recipientEmails.length };
  } catch (err) {
    console.error('Failed to send expense notification email:', err);
    return { sentCount: 0 };
  }
}

// 3. Dispatch Daily Statement & Analytics Report Card (Morning 8 AM & Evening 8 PM)
export async function sendDailyStatementEmail(params: DailyDigestParams): Promise<{ success: boolean; sentCount: number; message: string }> {
  try {
    const { familyId, slot, targetEmail } = params;

    const smtpData = await getHouseholdTransporter(familyId);
    if (!smtpData) {
      return { success: false, sentCount: 0, message: 'SMTP settings not configured for this household.' };
    }

    const { transporter, config } = smtpData;

    // Fetch family details
    const famRes = await query('SELECT fam_name, bill_cycle_start_day, monthly_budget FROM expance.tblfamily WHERE fam_id = $1', [familyId]);
    if (famRes.rows.length === 0) {
      return { success: false, sentCount: 0, message: 'Family not found.' };
    }
    const family = famRes.rows[0];
    const familyName = family.fam_name || 'Sri Raam Nilaya';
    const startDay = Number(family.bill_cycle_start_day) || 10;

    // Determine current active cycle date range
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = (now.getDate() >= startDay) ? now.getMonth() + 1 : (now.getMonth() === 0 ? 12 : now.getMonth());
    const currentYearAdjusted = (now.getDate() < startDay && now.getMonth() === 0) ? currentYear - 1 : currentYear;

    let cycleFromDate: Date;
    let cycleToDate: Date;
    if (startDay === 1) {
      cycleFromDate = new Date(currentYearAdjusted, currentMonth - 1, 1, 0, 0, 0, 0);
      cycleToDate = new Date(currentYearAdjusted, currentMonth, 0, 23, 59, 59, 999);
    } else {
      cycleFromDate = new Date(currentYearAdjusted, currentMonth - 1, startDay, 0, 0, 0, 0);
      cycleToDate = new Date(currentYearAdjusted, currentMonth, startDay - 1, 23, 59, 59, 999);
    }

    const cycleLabel = `${cycleFromDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – ${cycleToDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;

    // 1. Fetch Cycle Spend Total & Category Breakdown
    const [totalRes, catRes, recentExpRes, membersRes] = await Promise.all([
      query(
        `SELECT COALESCE(SUM(e_price), 0) as "totalSpent", COUNT(*) as "expenseCount"
         FROM expance.tblexpencemaster
         WHERE e_fam_id = $1 AND is_active = 1
           AND e_date >= $2 AND e_date <= $3`,
        [familyId, cycleFromDate, cycleToDate]
      ),
      query(
        `SELECT c.exp_name as "categoryName", SUM(m.e_price) as "categoryTotal"
         FROM expance.tblexpencemaster m
         LEFT JOIN expance.tblexpencecategory c ON m.e_catergory_id = c.exp_id
         WHERE m.e_fam_id = $1 AND m.is_active = 1
           AND m.e_date >= $2 AND m.e_date <= $3
         GROUP BY c.exp_name
         ORDER BY "categoryTotal" DESC
         LIMIT 4`,
        [familyId, cycleFromDate, cycleToDate]
      ),
      query(
        `SELECT m.expense_id, m.e_price as amount, COALESCE(m.exp_name, m.e_desc, 'Household Expense') as description,
                m.e_date as date, u.us_name as payer_name, c.exp_name as category_name
         FROM expance.tblexpencemaster m
         LEFT JOIN expance.tbluser u ON m.e_us_id = u.us_id
         LEFT JOIN expance.tblexpencecategory c ON m.e_catergory_id = c.exp_id
         WHERE m.e_fam_id = $1 AND m.is_active = 1
         ORDER BY COALESCE(m.e_entry_date, m.e_date) DESC, m.expense_id DESC
         LIMIT 5`,
        [familyId]
      ),
      query(
        `SELECT u.us_id as "userId", u.us_name as "userName", u.us_email_add as "email",
                COALESCE(paid_tbl.total_paid, 0) as "totalPaid",
                COALESCE(share_tbl.total_share, 0) as "totalShare"
         FROM expance.tbluser u
         LEFT JOIN (
           SELECT e_us_id, SUM(e_price) as total_paid
           FROM expance.tblexpencemaster
           WHERE e_fam_id = $1 AND is_active = 1 AND e_date >= $2 AND e_date <= $3
           GROUP BY e_us_id
         ) paid_tbl ON u.us_id = paid_tbl.e_us_id
         LEFT JOIN (
           SELECT e_us_id, SUM(expd_exp_price) as total_share
           FROM expance.tblexpence_details
           WHERE expd_fam_id = $1 AND expd_entry_date >= $2 AND expd_entry_date <= $3
           GROUP BY e_us_id
         ) share_tbl ON u.us_id = share_tbl.e_us_id
         WHERE u.us_family_id = $1 AND u.us_isactive = 1 AND u.us_approve_status = 1
         ORDER BY u.us_id`,
        [familyId, cycleFromDate, cycleToDate]
      )
    ]);

    const totalSpent = parseFloat(totalRes.rows[0]?.totalSpent || '0');
    const expenseCount = parseInt(totalRes.rows[0]?.expenseCount || '0', 10);

    // Build Category distribution rows
    const topCategories = catRes.rows.map(c => {
      const amt = parseFloat(c.categoryTotal || '0');
      const pct = totalSpent > 0 ? Math.round((amt / totalSpent) * 100) : 0;
      return {
        name: c.categoryName || 'Other',
        amount: amt,
        pct
      };
    });

    const categoryHtmlRows = topCategories.map(cat => `
      <div style="margin-bottom: 10px;">
        <div style="display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 4px;">
          <span style="color: rgba(255, 255, 255, 0.9); font-weight: 600;">${cat.name}</span>
          <span style="color: #A78BFA; font-weight: 700;">${formatINR(cat.amount)} (${cat.pct}%)</span>
        </div>
        <div style="background: rgba(255, 255, 255, 0.12); height: 6px; border-radius: 3px; overflow: hidden;">
          <div style="background: linear-gradient(90deg, #8B5CF6 0%, #EC4899 100%); width: ${Math.min(cat.pct, 100)}%; height: 100%; border-radius: 3px;"></div>
        </div>
      </div>
    `).join('');

    // Build Roommate standings & Personal vs Team Breakdown
    const memberCount = membersRes.rows.length || 1;
    const avgPersonalShare = totalSpent / memberCount;

    const roommateStandings = membersRes.rows.map(m => {
      const paid = parseFloat(m.totalPaid);
      const share = parseFloat(m.totalShare);
      const net = paid - share;
      const paidPct = totalSpent > 0 ? Math.round((paid / totalSpent) * 100) : 0;
      const sharePct = totalSpent > 0 ? Math.round((share / totalSpent) * 100) : 0;
      return {
        id: m.userId,
        name: m.userName,
        email: m.email,
        paid,
        share,
        net,
        paidPct,
        sharePct
      };
    });

    // Build Personal Spending vs Team Spending Table Rows
    const personalVsTeamRows = roommateStandings.map(m => {
      const isPositive = m.net >= 0.01;
      const isSettled = Math.abs(m.net) < 0.01;
      const badgeBg = isSettled
        ? 'rgba(255, 255, 255, 0.12)'
        : isPositive
        ? 'rgba(16, 185, 129, 0.2)'
        : 'rgba(239, 68, 68, 0.2)';
      const textColor = isSettled
        ? '#94A3B8'
        : isPositive
        ? '#34D399'
        : '#F87171';
      const netLabel = isSettled
        ? 'Settled ₹0'
        : isPositive
        ? `Receives +${formatINR(m.net)}`
        : `Owes -${formatINR(Math.abs(m.net))}`;

      return `
        <tr style="border-bottom: 1px solid rgba(255, 255, 255, 0.08);">
          <td style="padding: 10px 8px; vertical-align: middle;">
            <div style="font-weight: 700; color: #FFFFFF; font-size: 13px;">${m.name}</div>
            <div style="font-size: 10.5px; color: rgba(255, 255, 255, 0.6);">
              Share: ${m.sharePct}% of team
            </div>
          </td>
          <td style="padding: 10px 8px; text-align: right; vertical-align: middle;">
            <div style="font-weight: 700; color: #34D399; font-size: 13px;">${formatINR(m.paid)}</div>
            <div style="font-size: 10.5px; color: rgba(255, 255, 255, 0.6);">${m.paidPct}% of team</div>
          </td>
          <td style="padding: 10px 8px; text-align: right; vertical-align: middle;">
            <div style="font-weight: 700; color: #DDD6FE; font-size: 13px;">${formatINR(m.share)}</div>
            <div style="font-size: 10.5px; color: rgba(255, 255, 255, 0.6);">consumption</div>
          </td>
          <td style="padding: 10px 8px; text-align: right; vertical-align: middle;">
            <span style="display: inline-block; padding: 4px 8px; border-radius: 8px; background: ${badgeBg}; color: ${textColor}; font-weight: 800; font-size: 11px; white-space: nowrap;">
              ${netLabel}
            </span>
          </td>
        </tr>
      `;
    }).join('');

    const standingsHtmlPills = roommateStandings.map(m => {
      const isPositive = m.net >= 0.01;
      const isSettled = Math.abs(m.net) < 0.01;
      const badgeBg = isSettled
        ? 'rgba(255, 255, 255, 0.12)'
        : isPositive
        ? 'rgba(16, 185, 129, 0.2)'
        : 'rgba(239, 68, 68, 0.2)';
      const textColor = isSettled
        ? '#94A3B8'
        : isPositive
        ? '#34D399'
        : '#F87171';
      const label = isSettled
        ? 'Settled'
        : isPositive
        ? `Receives +${formatINR(m.net)}`
        : `Owes -${formatINR(Math.abs(m.net))}`;

      return `
        <div style="display: inline-block; margin: 4px; padding: 6px 12px; background: ${badgeBg}; border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 10px; font-size: 12px;">
          <span style="font-weight: 700; color: #FFFFFF;">${m.name}:</span>
          <span style="font-weight: 800; color: ${textColor}; margin-left: 4px;">${label}</span>
        </div>
      `;
    }).join('');

    // Build Recent day-wise transactions table
    const recentTxRows = recentExpRes.rows.map(tx => {
      const dt = new Date(tx.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      return `
        <tr style="border-bottom: 1px solid #E2E8F0;">
          <td style="padding: 10px 12px; font-size: 12.5px; color: #64748B;">${dt}</td>
          <td style="padding: 10px 12px; font-size: 13px; font-weight: 600; color: #1E293B;">
            ${tx.description}
            <div style="font-size: 11px; color: #94A3B8;">Paid by ${tx.payer_name} • ${tx.category_name}</div>
          </td>
          <td style="padding: 10px 12px; font-size: 13.5px; font-weight: 800; color: #1E1B4B; text-align: right;">
            ${formatINR(tx.amount)}
          </td>
        </tr>
      `;
    }).join('');

    // Determine recipients (strictly deduplicated by lowercase email)
    let rawRecipients: string[] = [];
    if (targetEmail) {
      rawRecipients = [targetEmail];
    } else {
      rawRecipients = roommateStandings
        .map(m => m.email)
        .filter(e => e && e.includes('@'));
    }

    const recipients = Array.from(
      new Set(
        rawRecipients.map(e => e.trim().toLowerCase()).filter(e => e.includes('@'))
      )
    );

    if (recipients.length === 0) {
      return { success: false, sentCount: 0, message: 'No valid recipient email addresses found.' };
    }

    const slotTitle = slot === 'MORNING' ? '🌅 Daily Morning Statement' : '🌙 Daily Evening Statement';
    const emailSubject = `${slotTitle} • ${familyName} (Total: ${formatINR(totalSpent)})`;

    const emailHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${emailSubject}</title>
      </head>
      <body style="margin: 0; padding: 0; background-color: #F1F5F9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #F1F5F9; padding: 24px 12px;">
          <tr>
            <td align="center">
              <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 560px; background-color: #FFFFFF; border-radius: 24px; overflow: hidden; box-shadow: 0 6px 28px rgba(0, 0, 0, 0.08); border: 1px solid #E2E8F0;">
                
                <!-- Main Header -->
                <tr>
                  <td style="background: linear-gradient(135deg, #4C1D95 0%, #6D28D9 50%, #5F259F 100%); padding: 26px 24px; text-align: center; color: #FFFFFF;">
                    <div style="font-size: 11px; font-weight: 700; letter-spacing: 1.2px; color: #DDD6FE; text-transform: uppercase;">
                      ನಮ್ಮ ಮನೆ ಖರ್ಚು • HOUSEHOLD REPORT
                    </div>
                    <h1 style="margin: 8px 0 4px; font-size: 22px; font-weight: 800; color: #FFFFFF;">
                      ${slotTitle}
                    </h1>
                    <div style="font-size: 13px; color: rgba(255, 255, 255, 0.85); font-weight: 500;">
                      ${familyName} • Active Cycle (${cycleLabel})
                    </div>
                  </td>
                </tr>

                <!-- Content Area -->
                <tr>
                  <td style="padding: 24px;">

                    <!-- High-Definition Financial Report Card (Matching Analytics Share Card) -->
                    <div style="background: linear-gradient(135deg, #1E173D 0%, #0F0B21 100%); border-radius: 20px; padding: 22px; color: #FFFFFF; box-shadow: 0 10px 24px rgba(15, 11, 33, 0.35); border: 1.5px solid rgba(167, 139, 250, 0.35);">
                      
                      <!-- Header tag row -->
                      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">
                        <span style="font-size: 11px; font-weight: 800; color: #C084FC; letter-spacing: 0.8px;">
                          FINANCIAL REPORT
                        </span>
                        <span style="font-size: 11px; background: rgba(255, 255, 255, 0.14); padding: 3px 10px; border-radius: 20px; color: #FFFFFF; font-weight: 600;">
                          ${expenseCount} Transactions
                        </span>
                      </div>

                      <!-- Dual Metrics: Team Spending vs Avg Personal Share -->
                      <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom: 16px; border-collapse: separate;">
                        <tr>
                          <td width="48%" style="background: rgba(255, 255, 255, 0.08); border: 1.5px solid rgba(167, 139, 250, 0.3); border-radius: 14px; padding: 14px 16px; vertical-align: top;">
                            <div style="font-size: 10.5px; font-weight: 800; color: #C084FC; text-transform: uppercase; letter-spacing: 0.8px;">
                              👥 TEAM SPEND (CYCLE)
                            </div>
                            <div style="font-size: 24px; font-weight: 900; color: #FFFFFF; letter-spacing: -0.5px; margin: 4px 0;">
                              ${formatINR(totalSpent)}
                            </div>
                            <div style="font-size: 11px; color: #34D399; font-weight: 600;">
                              ${expenseCount} household bills
                            </div>
                          </td>
                          <td width="4%"></td>
                          <td width="48%" style="background: rgba(124, 58, 237, 0.22); border: 1.5px solid rgba(167, 139, 250, 0.45); border-radius: 14px; padding: 14px 16px; vertical-align: top;">
                            <div style="font-size: 10.5px; font-weight: 800; color: #A7F3D0; text-transform: uppercase; letter-spacing: 0.8px;">
                              👤 AVG PERSONAL SHARE
                            </div>
                            <div style="font-size: 24px; font-weight: 900; color: #FFFFFF; letter-spacing: -0.5px; margin: 4px 0;">
                              ${formatINR(avgPersonalShare)}
                            </div>
                            <div style="font-size: 11px; color: #DDD6FE; font-weight: 600;">
                              Across ${memberCount} roommates
                            </div>
                          </td>
                        </tr>
                      </table>

                      <!-- Personal Spending vs Team Spending Breakdown Table -->
                      <div style="background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.12); border-radius: 14px; padding: 14px 16px; margin-bottom: 18px;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                          <div style="font-size: 11.5px; font-weight: 800; color: #DDD6FE; text-transform: uppercase; letter-spacing: 0.6px;">
                            📊 Personal Spending vs Team Spending
                          </div>
                          <span style="font-size: 10px; color: rgba(255, 255, 255, 0.6); font-weight: 600;">
                            Cycle Contribution
                          </span>
                        </div>

                        <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse;">
                          <thead>
                            <tr style="border-bottom: 1px solid rgba(255, 255, 255, 0.12); font-size: 10px; color: rgba(255, 255, 255, 0.6); text-transform: uppercase; letter-spacing: 0.5px;">
                              <th style="padding: 6px 8px; text-align: left; font-weight: 700;">Roommate</th>
                              <th style="padding: 6px 8px; text-align: right; font-weight: 700;">Personal Paid</th>
                              <th style="padding: 6px 8px; text-align: right; font-weight: 700;">Personal Share</th>
                              <th style="padding: 6px 8px; text-align: right; font-weight: 700;">Net Balance</th>
                            </tr>
                          </thead>
                          <tbody>
                            ${personalVsTeamRows}
                          </tbody>
                        </table>
                      </div>

                      <!-- Top Categories with visual progress bars -->
                      <div style="margin-bottom: 16px;">
                        <div style="font-size: 12px; font-weight: 700; color: rgba(255, 255, 255, 0.8); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px;">
                          Top Spending Categories
                        </div>
                        ${categoryHtmlRows || '<div style="font-size: 12px; color: rgba(255,255,255,0.6);">No expenses recorded in this cycle yet.</div>'}
                      </div>

                      <!-- Roommate Standings Pills -->
                      <div>
                        <div style="font-size: 12px; font-weight: 700; color: rgba(255, 255, 255, 0.8); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px;">
                          Roommate Standings
                        </div>
                        <div style="margin-left: -4px; margin-right: -4px;">
                          ${standingsHtmlPills}
                        </div>
                      </div>
                    </div>

                    <!-- Day-Wise / Recent Ledger Section -->
                    <div style="margin-top: 24px;">
                      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                        <h3 style="margin: 0; font-size: 15px; font-weight: 700; color: #1E293B;">
                          Recent Transactions
                        </h3>
                        <a href="https://namma-mane-karchu.vercel.app/?tab=ledger" style="font-size: 12px; font-weight: 700; color: #7C3AED; text-decoration: none;">
                          View Full Ledger ➔
                        </a>
                      </div>

                      <div style="background: #FFFFFF; border-radius: 14px; border: 1px solid #E2E8F0; overflow: hidden;">
                        <table style="width: 100%; border-collapse: collapse;">
                          <tbody>
                            ${recentTxRows}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <!-- Call to action button with direct deep link -->
                    <div style="margin-top: 26px; text-align: center;">
                      <a href="https://namma-mane-karchu.vercel.app/?tab=dashboard"
                         target="_blank"
                         style="display: inline-block; background: linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%); color: #FFFFFF; text-decoration: none; font-size: 14px; font-weight: 700; padding: 14px 28px; border-radius: 12px; box-shadow: 0 4px 14px rgba(124, 58, 237, 0.35);">
                        Open Namma Mane App ➔
                      </a>
                      <p style="font-size: 11px; color: #94A3B8; margin-top: 10px; margin-bottom: 0;">
                        📱 If installed on your mobile phone, tapping this button directly opens the App.
                      </p>
                    </div>

                  </td>
                </tr>

                <!-- Footer -->
                <tr>
                  <td style="background-color: #F8FAFC; padding: 18px 24px; text-align: center; border-top: 1px solid #E2E8F0; font-size: 11.5px; color: #64748B;">
                    Automated daily digest sent to members of <strong>${familyName}</strong>.<br/>
                    Managed via Admin Console • <a href="https://namma-mane-karchu.vercel.app" style="color: #7C3AED; text-decoration: none;">https://namma-mane-karchu.vercel.app</a>
                  </td>
                </tr>

              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;

    // Dispatch emails to all recipients
    await transporter.sendMail({
      from: `"${config.smtp_from_email || 'Namma Mane Karchu'}" <${config.smtp_user}>`,
      to: recipients.join(', '),
      subject: emailSubject,
      html: emailHtml
    });

    console.log(`✓ Daily ${slot} statement email dispatched to ${recipients.length} members:`, recipients);
    return { success: true, sentCount: recipients.length, message: `Dispatched ${slot} statement to ${recipients.length} members.` };
  } catch (err: any) {
    console.error('Failed to send daily statement email:', err);
    return { success: false, sentCount: 0, message: err?.message || 'Failed to dispatch daily statement.' };
  }
}

// 4. Background Scheduler Daemon for Daily Morning (08:00) & Evening (20:00) Digest
let schedulerTimer: NodeJS.Timeout | null = null;

export function initEmailDigestScheduler() {
  if (schedulerTimer) return;

  console.log('⏰ Starting Household Daily Email Digest Scheduler (runs every 60s)...');

  schedulerTimer = setInterval(async () => {
    try {
      // Get current time in Indian Standard Time (IST)
      const now = new Date();
      const istString = now.toLocaleTimeString('en-US', {
        timeZone: 'Asia/Kolkata',
        hour12: false,
        hour: '2-digit',
        minute: '2-digit'
      });
      const todayDate = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); // YYYY-MM-DD

      // Query all households with active daily digest enabled
      const configsRes = await query(`
        SELECT fam_id, morning_digest_time, evening_digest_time,
               last_morning_digest_date, last_evening_digest_date, daily_digest_enabled
        FROM expance.tbl_admin_email_config
        WHERE daily_digest_enabled = true
      `);

      for (const row of configsRes.rows) {
        const morningTarget = (row.morning_digest_time || '08:00').trim();
        const eveningTarget = (row.evening_digest_time || '20:00').trim();

        // Check Morning trigger
        if (istString === morningTarget && row.last_morning_digest_date !== todayDate) {
          console.log(`⏰ Triggering morning email digest for family ${row.fam_id} at ${istString} IST...`);
          await query(
            'UPDATE expance.tbl_admin_email_config SET last_morning_digest_date = $1 WHERE fam_id = $2',
            [todayDate, row.fam_id]
          );
          sendDailyStatementEmail({ familyId: row.fam_id, slot: 'MORNING' }).catch(err => {
            console.error('Error sending morning digest:', err);
          });
          sendDailyStatementWhatsApp({ familyId: row.fam_id, slot: 'MORNING' }).catch(err => {
            console.error('Error sending morning WhatsApp statement:', err);
          });
        }

        // Check Evening trigger
        if (istString === eveningTarget && row.last_evening_digest_date !== todayDate) {
          console.log(`⏰ Triggering evening email digest for family ${row.fam_id} at ${istString} IST...`);
          await query(
            'UPDATE expance.tbl_admin_email_config SET last_evening_digest_date = $1 WHERE fam_id = $2',
            [todayDate, row.fam_id]
          );
          sendDailyStatementEmail({ familyId: row.fam_id, slot: 'EVENING' }).catch(err => {
            console.error('Error sending evening digest:', err);
          });
          sendDailyStatementWhatsApp({ familyId: row.fam_id, slot: 'EVENING' }).catch(err => {
            console.error('Error sending evening WhatsApp statement:', err);
          });
        }
      }
    } catch (err) {
      console.error('Email scheduler error:', err);
    }
  }, 60000);
}
