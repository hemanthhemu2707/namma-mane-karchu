import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import { query } from '../config/db';

dotenv.config();
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be configured with at least 32 characters before the API starts.');
}

export interface AuthUser {
  userId: number;
  email: string;
  familyId: number;
  isAdmin: boolean;
  name: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
  reportConfig?: { fam_name: string; bill_cycle_start_day: number; monthlyBudget: string; us_name: string; us_is_admin: number };
}

export const requireAuth = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  let token = '';
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  } else if (req.query?.token && typeof req.query.token === 'string') {
    token = req.query.token;
  }

  if (!token) {
    res.status(401).json({ success: false, message: 'Authentication required. No token provided.' });
    return;
  }
  let decoded: any;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch (jwtError) {
    res.status(401).json({ success: false, message: 'Invalid or expired authentication token.' });
    return;
  }

  const resolvedUserId = Number(decoded.userId || decoded.id || decoded.sub || 0);
  const resolvedFamilyId = Number(decoded.familyId || decoded.family_id || decoded.fam_id || 0);
  if (!resolvedUserId || !resolvedFamilyId) {
    res.status(401).json({success:false,message:'Invalid session.'});
    return;
  }
  // Restrict every request to the current approved membership and role.
  try {
    const report = ['/expenses/metrics', '/settlements/report'].includes(req.route?.path);
    const userResult = await query(
      `SELECT us_id, us_email_add, us_family_id, us_is_admin, us_name
              ${report ? ', fam_name, bill_cycle_start_day, COALESCE(monthly_budget, 20000.00) AS "monthlyBudget"' : ''}
       FROM expance.tbluser
       ${report ? 'JOIN expance.tblfamily ON fam_id = us_family_id' : ''}
       WHERE us_id = $1 AND us_family_id = $2 AND us_isactive = 1 AND us_approve_status = 1`,
      [resolvedUserId, resolvedFamilyId]
    );

    if (userResult.rows.length > 0) {
      const current = userResult.rows[0];
      const authenticatedUser: AuthUser = {
        userId: current.us_id,
        email: current.us_email_add,
        familyId: current.us_family_id || resolvedFamilyId,
        isAdmin: current.us_is_admin === 1,
        name: current.us_name
      };

      if (report) req.reportConfig = current;
      req.user = authenticatedUser;
      next();
      return;
    }
  } catch (dbError) {
    res.status(503).json({success:false,message:'Unable to verify membership. Try again.'});
    return;
  }

  res.status(401).json({ success: false, message: 'Account is inactive, unapproved, or no longer available.' });
};

export const requireAdmin = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  if (!req.user || !req.user.isAdmin) {
    res.status(403).json({ success: false, message: 'Access denied. Administrator privileges required.' });
    return;
  }
  next();
};

export const generateToken = (user: AuthUser): string => {
  return jwt.sign(user, JWT_SECRET, { expiresIn: '30d' });
};
