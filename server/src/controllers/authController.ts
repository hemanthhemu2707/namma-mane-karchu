import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { getClient, query } from '../config/db';
import { randomInt } from 'crypto';
import { generateToken, AuthenticatedRequest } from '../middleware/authMiddleware';
import { deleteBlobUrls, isVercelBlobUrl, uploadDataUrlToBlob } from '../services/blobService';

function generateRefKey(length = 5): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(randomInt(chars.length));
  }
  return result;
}

export function resolveUserPhoto(photoUrl: any, hasLegacyPhoto: boolean, userId: number): string {
  if (typeof photoUrl === 'string' && photoUrl.trim().length > 0) {
    return photoUrl.trim();
  }
  return hasLegacyPhoto ? `/api/users/${userId}/photo` : '';
}

export function formatPhoto(photoCol: any, photoUrl?: string | null): string {
  if (typeof photoUrl === 'string' && photoUrl.trim().length > 0) {
    return photoUrl.trim();
  }
  if (!photoCol) return '';
  if (Buffer.isBuffer(photoCol)) {
    return `data:image/jpeg;base64,${photoCol.toString('base64')}`;
  }
  if (typeof photoCol === 'string') {
    if (photoCol.startsWith('https://') || photoCol.startsWith('http://')) return photoCol;
    if (photoCol.startsWith('data:image')) return photoCol;
    if (photoCol.startsWith('\\x')) {
      const buf = Buffer.from(photoCol.slice(2), 'hex');
      return `data:image/jpeg;base64,${buf.toString('base64')}`;
    }
    return `data:image/jpeg;base64,${photoCol}`;
  }
  return '';
}

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { userNameOrEmail, password, roleType } = req.body;

    if (typeof userNameOrEmail !== 'string' || !userNameOrEmail.trim() || typeof password !== 'string' || !password) {
      res.status(400).json({ success: false, message: 'Username or email and password are required.' });
      return;
    }

    // Search by login_name, name or email
    const userResult = await query(
      `SELECT u.*, f.fam_name, f.fam_home_name, f.fam_home_location,
              f.fam_electric_bill_number, f.fam_home_owner_name, f.fam_home_owner_mobile,
              f.fam_door_no, f.fam_floor_no, f.fam_ref_key, f.bill_cycle_start_day
       FROM expance.tbluser u
       LEFT JOIN expance.tblfamily f ON u.us_family_id = f.fam_id
       WHERE LOWER(u.us_login_name) = LOWER($1) 
          OR LOWER(u.us_email_add) = LOWER($1)
          OR LOWER(u.us_name) = LOWER($1)
       LIMIT 1`,
      [userNameOrEmail.trim()]
    );

    if (userResult.rows.length === 0) {
      res.status(401).json({ success: false, message: 'Invalid username/email or password.' });
      return;
    }

    const u = userResult.rows[0];

    // Check password
    {
      let isMatch = false;
      if (u.us_pswd.startsWith('$2a$') || u.us_pswd.startsWith('$2b$')) {
        isMatch = await bcrypt.compare(password, u.us_pswd);
      } else {
        // Plain text check from legacy DB
        isMatch = u.us_pswd === password;
        if (isMatch) {
          // Upgrade to bcrypt
          const hashed = await bcrypt.hash(password, 10);
          await query('UPDATE expance.tbluser SET us_pswd = $1 WHERE us_id = $2', [hashed, u.us_id]);
        }
      }

      if (!isMatch) {
        res.status(401).json({ success: false, message: 'Invalid credentials. Please verify your password.' });
        return;
      }
    }

    if (u.us_isactive === 0) {
      res.status(403).json({ success: false, message: 'Your account has been deactivated. Please contact your household admin.' });
      return;
    }

    if (u.us_approve_status === 0) {
      res.status(403).json({ success: false, message: 'Your registration is pending approval by the household admin.' });
      return;
    }

    const isAdmin = u.us_is_admin === 1;

    // Optional role check
    if (roleType !== undefined && Number(roleType) === 1 && !isAdmin) {
      res.status(403).json({ success: false, message: 'You do not have Administrator permissions for this household.' });
      return;
    }

    const token = generateToken({
      userId: u.us_id,
      email: u.us_email_add,
      familyId: u.us_family_id,
      isAdmin,
      name: u.us_name
    });

    res.json({
      success: true,
      token,
      user: {
        id: u.us_id,
        name: u.us_name,
        loginName: u.us_login_name || u.us_name,
        email: u.us_email_add,
        phoneNumber: u.us_phone_number,
        isAdmin,
        approveStatus: u.us_approve_status,
        familyId: u.us_family_id,
        isActive: u.us_isactive === 1,
        upiId: u.us_upi_id || '',
        whatsAppNo: u.us_whatsapp_no || u.us_phone_number,
        photo: formatPhoto(u.us_photo, u.us_photo_url)
      },
      family: u.us_family_id ? {
        id: u.us_family_id,
        name: u.fam_name,
        homeName: u.fam_home_name,
        homeLocation: u.fam_home_location,
        electricBillNumber: u.fam_electric_bill_number,
        ownerName: u.fam_home_owner_name,
        ownerMobile: u.fam_home_owner_mobile,
        doorNo: u.fam_door_no,
        floorNo: u.fam_floor_no,
        refKey: u.fam_ref_key,
        billCycleStartDay: u.bill_cycle_start_day || 1
      } : null
    });
  } catch (error: any) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, message: error?.message || 'Internal server error during login.' });
  }
};

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      userName,
      email,
      phoneNumber,
      password,
      isAdmin = false,
      accessKey,
      familyName,
      upiId,
      whatsAppNo
    } = req.body;

    if (typeof userName !== 'string' || !userName.trim() || userName.trim().length > 100 ||
        typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email) || email.length > 255 ||
        typeof phoneNumber !== 'string' || !phoneNumber.trim() || phoneNumber.trim().length > 15 ||
        typeof password !== 'string' || password.length === 0) {
      res.status(400).json({ success: false, message: 'All required fields must be valid. Please enter a password.' });
      return;
    }

    // Check if email already exists
    const existing = await query(
      'SELECT us_id FROM expance.tbluser WHERE LOWER(us_email_add) = LOWER($1)',
      [email.trim()]
    );
    if (existing.rows.length > 0) {
      res.status(400).json({ success: false, message: 'An account with this email address already exists.' });
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    let assignedFamilyId: number | null = null;
    let approveStatus = 0;

    if (!isAdmin) {
      if (!accessKey || typeof accessKey !== 'string') {
        res.status(400).json({ success: false, message: '5-character household Access Key is required to join.' });
        return;
      }
      const famResult = await query(
        'SELECT fam_id FROM expance.tblfamily WHERE UPPER(fam_ref_key) = UPPER($1)',
        [accessKey.trim()]
      );
      if (famResult.rows.length === 0) {
        res.status(404).json({ success: false, message: 'Invalid household Access Key. Please check with your house admin.' });
        return;
      }
      assignedFamilyId = famResult.rows[0].fam_id;
    }

    const client = await getClient();
    let newUser: any;
    try {
      await client.query('BEGIN');

      if (isAdmin) {
        const refKey = generateRefKey(5);
        const famName = familyName || `${userName}'s Family`;
        const famResult = await client.query(
          `INSERT INTO expance.tblfamily (fam_name, fam_description, fam_ref_key, bill_cycle_start_day)
           VALUES ($1, $2, $3, 1) RETURNING fam_id`,
          [famName, `Created by ${userName}`, refKey]
        );
        assignedFamilyId = famResult.rows[0].fam_id;
        approveStatus = 1;
      } else {
        approveStatus = 0;
      }

      const userResult = await client.query(
        `INSERT INTO expance.tbluser (
          us_name, us_login_name, us_email_add, us_phone_number,
          us_pswd, us_is_admin, us_approve_status, us_family_id,
          us_isactive, us_upi_id, us_whatsapp_no
        ) VALUES ($1, $1, $2, $3, $4, $5, $6, $7, 1, $8, $9)
        RETURNING us_id, us_name, us_email_add, us_phone_number, us_is_admin, us_approve_status, us_family_id`,
        [
          userName.trim(),
          email.trim(),
          phoneNumber.trim(),
          hashedPassword,
          isAdmin ? 1 : 0,
          approveStatus,
          assignedFamilyId,
          upiId || 'NA',
          whatsAppNo || phoneNumber.trim()
        ]
      );

      newUser = userResult.rows[0];
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

    if (approveStatus === 1) {
      const token = generateToken({
        userId: newUser.us_id,
        email: newUser.us_email_add,
        familyId: newUser.us_family_id,
        isAdmin: newUser.us_is_admin === 1,
        name: newUser.us_name
      });

      res.status(201).json({
        success: true,
        message: 'Account created successfully!',
        token,
        user: {
          id: newUser.us_id,
          name: newUser.us_name,
          email: newUser.us_email_add,
          phoneNumber: newUser.us_phone_number,
          isAdmin: newUser.us_is_admin === 1,
          approveStatus: newUser.us_approve_status,
          familyId: newUser.us_family_id,
          isActive: true
        }
      });
    } else {
      res.status(201).json({
        success: true,
        message: 'Registration successful! Your request has been sent to the household admin for approval.'
      });
    }
  } catch (error) {
    if ((error as { code?: string })?.code === '23505') {
      res.status(409).json({ success: false, message: 'An account with this email address already exists.' });
      return;
    }
    console.error('Registration error:', error);
    res.status(500).json({ success: false, message: 'Failed to complete registration.' });
  }
};

export const getMe = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const userRes = await query(
      `SELECT u.us_id, u.us_name, u.us_login_name, u.us_email_add, u.us_phone_number,
              u.us_is_admin, u.us_approve_status, u.us_family_id, u.us_isactive,
              u.us_upi_id, u.us_whatsapp_no, u.us_photo_url as "photoUrl",
              COALESCE(octet_length(u.us_photo) > 0, false) as "hasPhoto",
              f.fam_name, f.fam_ref_key, f.fam_home_name, f.fam_home_location,
              f.fam_electric_bill_number, f.fam_home_owner_name, f.fam_home_owner_mobile,
              f.fam_door_no, f.fam_floor_no, f.bill_cycle_start_day,
              (SELECT COALESCE(json_agg(member), '[]'::json) FROM (
               SELECT us_id as id, us_name as name, us_email_add as email,
                       us_phone_number as "phoneNumber", us_is_admin as "isAdmin",
                       us_approve_status as "approveStatus", us_isactive as "isActive",
                       us_upi_id as "upiId", us_whatsapp_no as "whatsAppNo",
                       us_photo_url as "photoUrl",
                       COALESCE(octet_length(us_photo) > 0, false) as "hasPhoto"
                FROM expance.tbluser
                WHERE us_family_id = u.us_family_id AND us_approve_status = 1
                ORDER BY us_isactive DESC, us_name ASC
              ) member) AS roster
       FROM expance.tbluser u
       LEFT JOIN expance.tblfamily f ON u.us_family_id = f.fam_id
       WHERE u.us_id = $1 AND u.us_family_id = $2`,
      [userId, req.user!.familyId]
    );

    if (userRes.rows.length === 0) {
      res.status(404).json({ success: false, message: 'User not found.' });
      return;
    }

    const u = userRes.rows[0];

    // Get family members (both active and inactive, as long as approved)
    let members: any[] = [];
    if (u.us_family_id) {
      members = (u.roster as any[]).map(m => ({
        id: m.id,
        name: m.name,
        email: m.email,
        phoneNumber: m.phoneNumber,
        isAdmin: m.isAdmin === 1 || m.isAdmin === true,
        approveStatus: m.approveStatus,
        isActive: m.isActive === 1 || m.isActive === true,
        upiId: m.upiId,
        whatsAppNo: m.whatsAppNo,
        photo: resolveUserPhoto(m.photoUrl, m.hasPhoto, m.id) || null
      }));
    }

    res.json({
      success: true,
      user: {
        id: u.us_id,
        name: u.us_name,
        loginName: u.us_login_name || u.us_name,
        email: u.us_email_add,
        phoneNumber: u.us_phone_number,
        isAdmin: u.us_is_admin === 1,
        approveStatus: u.us_approve_status,
        familyId: u.us_family_id,
        isActive: u.us_isactive === 1,
        upiId: u.us_upi_id || '',
        whatsAppNo: u.us_whatsapp_no || u.us_phone_number,
        photo: resolveUserPhoto(u.photoUrl, u.hasPhoto, u.us_id) || null
      },
      family: u.us_family_id ? {
        id: u.us_family_id,
        name: u.fam_name,
        homeName: u.fam_home_name,
        homeLocation: u.fam_home_location,
        electricBillNumber: u.fam_electric_bill_number,
        ownerName: u.fam_home_owner_name,
        ownerMobile: u.fam_home_owner_mobile,
        doorNo: u.fam_door_no,
        floorNo: u.fam_floor_no,
        refKey: u.fam_ref_key,
        billCycleStartDay: u.bill_cycle_start_day || 1,
        memberCount: members.length
      } : null,
      members
    });
  } catch (error) {
    console.error('getMe error:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve profile data.' });
  }
};

export const updateProfile = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const { name, email, phoneNumber, upiId, whatsAppNo, password, photo } = req.body;

    let updateFields = [];
    let values = [];
    let idx = 1;

    if (name) {
      updateFields.push(`us_name = $${idx++}`);
      values.push(name.trim());
    }
    if (email) {
      updateFields.push(`us_email_add = $${idx++}`);
      values.push(email.trim().toLowerCase());
    }
    if (phoneNumber) {
      updateFields.push(`us_phone_number = $${idx++}`);
      values.push(phoneNumber.trim());
    }
    if (upiId !== undefined) {
      updateFields.push(`us_upi_id = $${idx++}`);
      values.push(upiId.trim());
    }
    if (whatsAppNo !== undefined) {
      updateFields.push(`us_whatsapp_no = $${idx++}`);
      values.push(whatsAppNo.trim());
    }
    let oldPhotoUrlToDelete: string | null = null;
    if (photo !== undefined) {
      const existingRes = await query(
        'SELECT us_photo_url, us_family_id FROM expance.tbluser WHERE us_id = $1',
        [userId]
      );
      const existingPhotoUrl = existingRes.rows[0]?.us_photo_url || null;
      const famId = existingRes.rows[0]?.us_family_id || req.user!.familyId || 0;

      if (!photo || photo === '') {
        updateFields.push(`us_photo_url = $${idx++}`);
        values.push(null);
        updateFields.push(`us_photo = $${idx++}`);
        values.push(null);
        if (existingPhotoUrl) oldPhotoUrlToDelete = existingPhotoUrl;
      } else if (typeof photo === 'string' && photo.startsWith('/api/users/')) {
        // Unchanged relative fallback URL: keep existing DB photo untouched
      } else if (isVercelBlobUrl(photo) || (typeof photo === 'string' && /^https?:\/\//i.test(photo))) {
        const cleanUrl = photo.trim();
        updateFields.push(`us_photo_url = $${idx++}`);
        values.push(cleanUrl);
        updateFields.push(`us_photo = $${idx++}`);
        values.push(null);
        if (existingPhotoUrl && existingPhotoUrl !== cleanUrl) {
          oldPhotoUrlToDelete = existingPhotoUrl;
        }
      } else if (typeof photo === 'string') {
        const uploaded = await uploadDataUrlToBlob(
          photo,
          `avatars/fam-${famId}`,
          `avatar_${userId}.jpg`,
          'image/jpeg'
        );
        if (isVercelBlobUrl(uploaded.url)) {
          updateFields.push(`us_photo_url = $${idx++}`);
          values.push(uploaded.url);
          updateFields.push(`us_photo = $${idx++}`);
          values.push(null);
          if (existingPhotoUrl && existingPhotoUrl !== uploaded.url) {
            oldPhotoUrlToDelete = existingPhotoUrl;
          }
        } else {
          const base64Data = photo.replace(/^data:image\/\w+;base64,/, '');
          updateFields.push(`us_photo = $${idx++}`);
          values.push(Buffer.from(base64Data, 'base64'));
        }
      }
    }
    if (password) {
      if (typeof password !== 'string' || password.length === 0) {
        res.status(400).json({ success: false, message: 'Please provide a valid password.' });
        return;
      }
      const hash = await bcrypt.hash(password, 10);
      updateFields.push(`us_pswd = $${idx++}`);
      values.push(hash);
    }

    if (updateFields.length === 0) {
      res.status(400).json({ success: false, message: 'No fields provided for update.' });
      return;
    }

    values.push(userId);
    await query(
      `UPDATE expance.tbluser SET ${updateFields.join(', ')} WHERE us_id = $${idx}`,
      values
    );

    if (oldPhotoUrlToDelete) {
      await deleteBlobUrls([oldPhotoUrlToDelete]);
    }

    res.json({ success: true, message: 'Profile updated successfully.' });
  } catch (error) {
    console.error('updateProfile error:', error);
    res.status(500).json({ success: false, message: 'Failed to update profile.' });
  }
};

export const getUserPhoto = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = Number(req.params.id);
    if (!userId) {
      res.status(400).send('Invalid user ID');
      return;
    }
    const result = await query('SELECT us_photo_url, us_photo FROM expance.tbluser WHERE us_id = $1', [userId]);
    if (result.rows.length === 0) {
      res.status(404).send('Photo not found');
      return;
    }
    const { us_photo_url: photoUrl, us_photo: photo } = result.rows[0];
    if (photoUrl) {
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.redirect(302, photoUrl);
      return;
    }
    if (!photo) {
      res.status(404).send('Photo not found');
      return;
    }
    let buffer: Buffer;
    if (Buffer.isBuffer(photo)) {
      buffer = photo;
    } else if (typeof photo === 'string') {
      const base64 = photo.replace(/^data:image\/\w+;base64,/, '');
      buffer = Buffer.from(base64, 'base64');
    } else {
      res.status(404).send('Invalid photo format');
      return;
    }
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(buffer);
  } catch (err) {
    console.error('getUserPhoto error:', err);
    res.status(500).send('Error retrieving photo');
  }
};
