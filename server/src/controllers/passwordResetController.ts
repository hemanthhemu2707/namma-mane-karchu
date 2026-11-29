import { randomInt } from 'crypto';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import { Response, Request } from 'express';
import { getClient, query } from '../config/db';

const GENERIC_MESSAGE = 'If an active account exists for that email, a verification code has been sent.';
const escapeHtml = (value: string): string => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export const requestPasswordReset = async (req: Request, res: Response): Promise<void> => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email || email.length > 255 || !/^\S+@\S+\.\S+$/.test(email)) {
    res.status(400).json({ success: false, message: 'Enter a valid email address.' });
    return;
  }

  try {
    const userResult = await query(
      `SELECT us_id, us_name, us_email_add, us_family_id
       FROM expance.tbluser
       WHERE LOWER(us_email_add) = $1 AND us_isactive = 1 AND us_approve_status = 1`,
      [email]
    );
    const user = userResult.rows[0];
    if (!user) {
      res.json({ success: true, message: GENERIC_MESSAGE });
      return;
    }

    const recent = await query(
      `SELECT otp_id FROM expance.tbl_email_otp
       WHERE LOWER(email) = $1 AND last_sent_time > CURRENT_TIMESTAMP - INTERVAL '1 minute'
       ORDER BY last_sent_time DESC LIMIT 1`,
      [email]
    );
    if (recent.rows.length) {
      res.json({ success: true, message: GENERIC_MESSAGE });
      return;
    }

    const configResult = await query(
      'SELECT smtp_host, smtp_port, smtp_user, smtp_pass, smtp_from_email, smtp_secure FROM expance.tbl_admin_email_config WHERE fam_id = $1',
      [user.us_family_id]
    );
    const config = configResult.rows[0];
    const cleanPass = config?.smtp_pass ? String(config.smtp_pass).trim().replace(/\s+/g, '') : '';
    if (!config?.smtp_host || !config.smtp_user || !cleanPass) {
      console.error('Password reset email could not be sent: household SMTP settings are incomplete.');
      res.json({ success: true, message: GENERIC_MESSAGE });
      return;
    }

    const isSecure = Number(config.smtp_port) === 465 || config.smtp_secure === true || config.smtp_secure === 1;
    const otp = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const passwordHash = await bcrypt.hash(otp, 10);
    const transportConfig: any = {
      auth: { user: config.smtp_user, pass: cleanPass },
      tls: { rejectUnauthorized: false },
      connectionTimeout: 15000,
      greetingTimeout: 15000,
      socketTimeout: 20000
    };
    if (config.smtp_host && config.smtp_host.toLowerCase().includes('gmail')) {
      transportConfig.service = 'gmail';
    } else {
      transportConfig.host = config.smtp_host;
      transportConfig.port = Number(config.smtp_port) || 587;
      transportConfig.secure = isSecure;
    }
    const transporter = nodemailer.createTransport(transportConfig);
    await transporter.sendMail({
      from: `"${config.smtp_from_email || 'Namma Mane Karchu'}" <${config.smtp_user}>`,
      to: user.us_email_add,
      subject: 'Your Namma Mane Karchu password reset code',
      text: `Hello ${user.us_name}, your password reset code is ${otp}. It expires in 15 minutes. If you did not request this, ignore this email.`,
      html: `<p>Hello ${escapeHtml(String(user.us_name))},</p><p>Your password reset code is <strong>${otp}</strong>. It expires in 15 minutes.</p><p>If you did not request this, ignore this email.</p>`
    });

    await query('DELETE FROM expance.tbl_email_otp WHERE LOWER(email) = $1', [email]);
    await query(
      `INSERT INTO expance.tbl_email_otp (email, otp, last_sent_time, is_verified, expires_at, attempt_count)
       VALUES ($1, $2, CURRENT_TIMESTAMP, FALSE, CURRENT_TIMESTAMP + INTERVAL '15 minutes', 0)`,
      [email, passwordHash]
    );
    res.json({ success: true, message: GENERIC_MESSAGE });
  } catch (error) {
    console.error('Password reset request failed:', error);
    res.json({ success: true, message: GENERIC_MESSAGE });
  }
};

export const resetPassword = async (req: Request, res: Response): Promise<void> => {
  const { email: rawEmail, code, newPassword } = req.body || {};
  const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
  if (!email || typeof code !== 'string' || !/^\d{6}$/.test(code) || typeof newPassword !== 'string' || newPassword.length === 0) {
    res.status(400).json({ success: false, message: 'Provide your email, six-digit verification code, and a new password.' });
    return;
  }

  let client: Awaited<ReturnType<typeof getClient>> | undefined;
  try {
    client = await getClient();
    await client.query('BEGIN');
    const otpResult = await client.query(
      `SELECT otp_id, otp FROM expance.tbl_email_otp
       WHERE LOWER(email) = $1 AND is_verified = FALSE AND expires_at > CURRENT_TIMESTAMP AND attempt_count < 5
       ORDER BY last_sent_time DESC LIMIT 1 FOR UPDATE`,
      [email]
    );
    const otpRow = otpResult.rows[0];
    if (!otpRow) {
      await client.query('ROLLBACK');
      res.status(400).json({ success: false, message: 'The code is invalid or expired. Request a new code.' });
      return;
    }

    if (!(await bcrypt.compare(code, otpRow.otp))) {
      await client.query('UPDATE expance.tbl_email_otp SET attempt_count = attempt_count + 1 WHERE otp_id = $1', [otpRow.otp_id]);
      await client.query('COMMIT');
      res.status(400).json({ success: false, message: 'The code is invalid or expired. Request a new code.' });
      return;
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    const updateResult = await client.query(
      `UPDATE expance.tbluser SET us_pswd = $1
       WHERE LOWER(us_email_add) = $2 AND us_isactive = 1 AND us_approve_status = 1
       RETURNING us_id`,
      [passwordHash, email]
    );
    if (updateResult.rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(400).json({ success: false, message: 'The code is invalid or expired. Request a new code.' });
      return;
    }
    await client.query('UPDATE expance.tbl_email_otp SET is_verified = TRUE WHERE otp_id = $1', [otpRow.otp_id]);
    await client.query('COMMIT');
    res.json({ success: true, message: 'Password reset successfully. You can now sign in.' });
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch(() => undefined);
    console.error('Password reset failed:', error);
    res.status(500).json({ success: false, message: 'Unable to reset password right now.' });
  } finally {
    client?.release();
  }
};
