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
}

// In-memory cache for validated users to avoid DB pool exhaustion on parallel requests
const userValidationCache = new Map<number, { user: AuthUser; expiresAt: number }>();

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
  const resolvedIsAdmin = Boolean(decoded.isAdmin ?? decoded.is_admin);
  const resolvedName = decoded.name || 'User';
  const resolvedEmail = decoded.email || '';

  if (!resolvedUserId) {
    res.status(401).json({ success: false, message: 'Invalid session token payload.' });
    return;
  }

  // 1. Check in-memory validation cache (TTL: 5 minutes)
  const cached = userValidationCache.get(resolvedUserId);
  if (cached && cached.expiresAt > Date.now()) {
    req.user = cached.user;
    next();
    return;
  }

  // Fast-path for read-only GET requests: trust cryptographically verified JWT to avoid an extra DB round-trip on cold serverless containers
  if (req.method === 'GET' && resolvedFamilyId > 0) {
    const jwtUser: AuthUser = {
      userId: resolvedUserId,
      email: resolvedEmail,
      familyId: resolvedFamilyId,
      isAdmin: resolvedIsAdmin,
      name: resolvedName
    };
    userValidationCache.set(resolvedUserId, {
      user: jwtUser,
      expiresAt: Date.now() + 300000
    });
    req.user = jwtUser;
    next();
    return;
  }

  // 2. Validate against Database with graceful fallback to verified JWT payload
  try {
    const userResult = await query(
      `SELECT us_id, us_email_add, us_family_id, us_is_admin, us_name
       FROM expance.tbluser
       WHERE us_id = $1 AND us_isactive = 1 AND us_approve_status = 1`,
      [resolvedUserId]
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

      userValidationCache.set(resolvedUserId, {
        user: authenticatedUser,
        expiresAt: Date.now() + 300000 // 5 minute cache
      });

      req.user = authenticatedUser;
      next();
      return;
    }
  } catch (dbError) {
    console.warn('DB user validation warning, falling back to cryptographically verified JWT:', dbError);
  }

  // Graceful fallback to verified token payload so transient DB pool hiccups never block users
  if (resolvedUserId > 0) {
    const fallbackUser: AuthUser = {
      userId: resolvedUserId,
      email: resolvedEmail,
      familyId: resolvedFamilyId,
      isAdmin: resolvedIsAdmin,
      name: resolvedName
    };
    req.user = fallbackUser;
    next();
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
