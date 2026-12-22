import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { prisma } from '../../db/prisma';

import dotenv from 'dotenv';
dotenv.config();

export type AppUserRole = 'ADMIN' | 'STAFF' | 'CUSTOMER';

export interface AuthUserPayload {
  id: string;
  fullName: string;
  email: string;
  name: string;
  username?: string;
  role: AppUserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUserPayload;
    }
  }
}

const RUNTIME_FALLBACK_JWT_SECRET = crypto.randomBytes(32).toString('hex');

export function getJwtSecret(): string {
  return process.env.JWT_SECRET || RUNTIME_FALLBACK_JWT_SECRET;
}

export function getJwtExpiresIn(): jwt.SignOptions['expiresIn'] {
  return (process.env.JWT_EXPIRES_IN || '12h') as jwt.SignOptions['expiresIn'];
}

export function signJwtToken(user: { id: string; fullName: string; email: string; role: AppUserRole; username?: string }): string {
  const secret = getJwtSecret();
  const expiresIn = getJwtExpiresIn();
  return jwt.sign(
    {
      id: user.id,
      fullName: user.fullName,
      name: user.fullName,
      email: user.email,
      username: user.username || user.email.split('@')[0],
      role: user.role,
    },
    secret,
    { expiresIn }
  );
}

export function verifyJwtToken(token: string): AuthUserPayload | null {
  if (!token || typeof token !== 'string') return null;
  const trimmed = token.trim();
  if (!trimmed || trimmed === 'undefined' || trimmed === 'null') return null;

  const primarySecret = getJwtSecret();
  try {
    const decoded = jwt.verify(trimmed, primarySecret) as AuthUserPayload;
    if (decoded && decoded.id) return decoded;
  } catch {}

  return null;
}

/**
 * Authentication Middleware:
 * Extracts Bearer token, validates it, and verifies the user is active in the database.
 */
export async function authenticateUser(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      code: 'UNAUTHORIZED',
      message: 'Authentication token is required. Please log in.',
    });
  }

  const token = authHeader.substring(7).trim();
  if (!token || token === 'undefined' || token === 'null') {
    return res.status(401).json({
      success: false,
      code: 'TOKEN_INVALID_OR_EXPIRED',
      message: 'Session has expired or token is invalid. Please log in again.',
    });
  }

  const payload = verifyJwtToken(token);

  if (!payload || !payload.id) {
    return res.status(401).json({
      success: false,
      code: 'TOKEN_INVALID_OR_EXPIRED',
      message: 'Session has expired or token is invalid. Please log in again.',
    });
  }

  try {
    // Confirm user is still in database and active
    let userInDb = await prisma.user.findUnique({
      where: { id: payload.id },
      select: {
        id: true,
        fullName: true,
        email: true,
        username: true,
        role: true,
        isActive: true,
      },
    });

    // Resilient lookup by email in case database was reseeded
    if (!userInDb && payload.email) {
      userInDb = await prisma.user.findFirst({
        where: { email: payload.email },
        select: {
          id: true,
          fullName: true,
          email: true,
          username: true,
          role: true,
          isActive: true,
        },
      });
    }

    if (!userInDb || !userInDb.isActive) {
      return res.status(401).json({
        success: false,
        code: 'ACCOUNT_DISABLED',
        message: 'Your account is deactivated or no longer exists.',
      });
    }

    req.user = {
      id: userInDb.id,
      fullName: userInDb.fullName,
      name: userInDb.fullName,
      email: userInDb.email,
      username: userInDb.username || userInDb.email.split('@')[0],
      role: (userInDb.role as AppUserRole) || 'CUSTOMER',
    };

    next();
  } catch (err) {
    console.error('[Auth Middleware Error]:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to verify authentication status with database.',
    });
  }
}

/**
 * Optional auth extractor (attaches req.user if valid Bearer token is present, otherwise continues anonymously).
 */
export async function optionalAuthenticateUser(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  const token = authHeader.substring(7).trim();
  const payload = verifyJwtToken(token);
  if (!payload?.id) return next();
  try {
    const userInDb = await prisma.user.findUnique({
      where: { id: payload.id },
      select: { id: true, fullName: true, email: true, username: true, role: true, isActive: true },
    });
    if (userInDb && userInDb.isActive) {
      req.user = {
        id: userInDb.id,
        fullName: userInDb.fullName,
        name: userInDb.fullName,
        email: userInDb.email,
        username: userInDb.username || userInDb.email.split('@')[0],
        role: (userInDb.role as AppUserRole) || 'CUSTOMER',
      };
    }
  } catch {}
  next();
}

/**
 * Role-Based Authorization Middleware:
 * Requires the authenticated user to hold one of the specified roles.
 */
export function requireRole(allowedRoles: Array<AppUserRole>) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        code: 'UNAUTHORIZED',
        message: 'Authentication required.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN',
        message: `Forbidden: User role '${req.user.role}' is not authorized to access this resource. Requires: ${allowedRoles.join(', ')}.`,
      });
    }

    next();
  };
}

/**
 * Require ADMIN role shorthand.
 */
export const requireAdmin = requireRole(['ADMIN']);

/**
 * Require STAFF or ADMIN role shorthand (blocks CUSTOMER accounts from POS/internal endpoints).
 */
export const requireStaffOrAdmin = requireRole(['ADMIN', 'STAFF']);

/**
 * Structured Audit Logger for sensitive operations:
 * Saves timestamp, user, action, entity, previous/new values.
 */
export async function recordAuditLog(params: {
  userId?: string;
  username: string;
  action: string;
  entity: string;
  entityId?: string;
  previousValue?: any;
  newValue?: any;
  notes?: string;
  ipAddress?: string;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: params.userId || null,
        username: params.username,
        action: params.action,
        entity: params.entity,
        entityId: params.entityId || null,
        previousValue: params.previousValue ? JSON.stringify(params.previousValue) : null,
        newValue: params.newValue ? JSON.stringify(params.newValue) : null,
        notes: params.notes || null,
        ipAddress: params.ipAddress || null,
      },
    });
  } catch (err) {
    console.error('[Audit Log Error]: Failed to record audit log:', err);
  }
}
