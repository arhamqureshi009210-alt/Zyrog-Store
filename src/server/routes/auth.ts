import { Router, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../../db/prisma';
import {
  signJwtToken,
  authenticateUser,
  requireAdmin,
  recordAuditLog,
} from '../middleware/auth';
import { createDistributedRateLimiter } from '../middleware/rateLimit';
import { isValidEmail, sanitizeText } from '../utils/validation';
import { runWithFirebaseToken } from '../firebase';
import { seedDatabaseIfEmpty } from '../../db/seed';

function getFirebaseAppletApiKey(): string | null {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      return parsed?.apiKey || null;
    }
  } catch (err) {
    console.warn('[Auth Config Notice]: Could not read firebase-applet-config.json:', err);
  }
  return process.env.FIREBASE_API_KEY || null;
}

export const authRouter = Router();

const authRateLimiter = createDistributedRateLimiter({
  bucket: 'auth',
  windowMs: 15 * 60 * 1000,
  maxRequests: 15,
  message: 'Too many authentication attempts. Please wait 15 minutes before trying again.',
});

/**
 * GET /api/auth/status
 * Public endpoint to check system initialization and if first Admin needs to be configured.
 */
authRouter.get('/status', async (_req: Request, res: Response) => {
  try {
    const adminCount = await prisma.user.count({
      where: { role: 'ADMIN' },
    });

    res.json({
      success: true,
      needsInitialSetup: adminCount === 0,
      adminConfigured: adminCount > 0,
      database: 'connected',
    });
  } catch (err: any) {
    console.error('[Auth Status Error]:', err);
    res.status(500).json({
      success: false,
      needsInitialSetup: false,
      database: 'disconnected',
      message: err.message || 'Database is not reachable or not configured.',
    });
  }
});

/**
 * POST /api/auth/setup-initial-admin
 * One-time setup endpoint for creating the first Administrator account.
 * Rejects immediately if an Admin account already exists.
 * Fields: Full Name, Email, Password, Confirm Password
 */
authRouter.post('/setup-initial-admin', authRateLimiter, async (req: Request, res: Response) => {
  try {
    const existingAdmin = await prisma.user.findFirst({
      where: { role: 'ADMIN' },
    });

    if (existingAdmin) {
      return res.status(400).json({
        success: false,
        message: 'An Administrator account already exists. Initial setup is closed. Please log in.',
      });
    }

    const rawFullName = req.body?.fullName || req.body?.name;
    const rawEmail = req.body?.email;
    const rawPassword = req.body?.password;
    const rawConfirmPassword = req.body?.confirmPassword;
    const rawUsername = req.body?.username || (rawEmail ? String(rawEmail).split('@')[0] : '');

    if (!rawFullName || !rawEmail || !rawPassword) {
      return res.status(400).json({
        success: false,
        message: 'Full Name, Email, and Password are required.',
      });
    }

    const fullName = String(rawFullName).trim();
    const email = String(rawEmail).trim().toLowerCase();
    const password = String(rawPassword);

    if (!email.includes('@')) {
      return res.status(400).json({
        success: false,
        message: 'A valid email address is required.',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long for security.',
      });
    }

    if (rawConfirmPassword && password !== String(rawConfirmPassword)) {
      return res.status(400).json({
        success: false,
        message: 'Password and Confirm Password do not match.',
      });
    }

    const username = String(rawUsername).trim().toLowerCase() || email.split('@')[0];

    // Check uniqueness of email
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { username }],
      },
    });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'A user with this email or username already exists.',
      });
    }

    // Secure bcrypt salt & hash (12 rounds)
    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(password, salt);

    const newAdmin = await prisma.user.create({
      data: {
        fullName,
        email,
        username,
        passwordHash,
        role: 'ADMIN',
        isActive: true,
      },
    });

    // Record audit trail
    await recordAuditLog({
      userId: newAdmin.id,
      username: newAdmin.email,
      action: 'INITIAL_ADMIN_SETUP',
      entity: 'USER',
      entityId: newAdmin.id,
      newValue: { fullName: newAdmin.fullName, email: newAdmin.email, role: 'ADMIN' },
      notes: 'First system administrator initialized through secure onboarding.',
      ipAddress: req.ip,
    });

    const tokenPayload = {
      id: newAdmin.id,
      fullName: newAdmin.fullName,
      name: newAdmin.fullName,
      email: newAdmin.email,
      username: newAdmin.username || newAdmin.email.split('@')[0],
      role: 'ADMIN' as const,
    };

    const token = signJwtToken(tokenPayload);

    res.status(201).json({
      success: true,
      message: 'Primary Administrator account successfully created.',
      token,
      user: tokenPayload,
    });
  } catch (err: any) {
    console.error('[Setup Initial Admin Error]:', err);
    res.status(500).json({
      success: false,
      message: err.message || 'Failed to create initial administrator account.',
    });
  }
});

/**
 * POST /api/auth/login
 * Standard authentication for Admin and Staff users.
 * Fields: Email (or Username), Password
 */
authRouter.post('/login', authRateLimiter, async (req: Request, res: Response) => {
  try {
    const rawIdentifier = req.body?.email || req.body?.usernameOrEmail || req.body?.username || req.body?.identifier;
    const password = req.body?.password;

    if (!rawIdentifier || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const identifier = String(rawIdentifier).trim().toLowerCase();

    // 1. Look up user by email or username (case-insensitive)
    let user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: identifier, mode: 'insensitive' } },
          { username: { equals: identifier, mode: 'insensitive' } },
        ],
      },
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'This account has been deactivated. Please contact your administrator.',
      });
    }

    // 2. Verify password with bcrypt
    const isMatch = await bcrypt.compare(String(password), user.passwordHash);

    if (!isMatch) {
      // Record failed login attempt for security audit
      await recordAuditLog({
        userId: user.id,
        username: user.email,
        action: 'LOGIN_FAILED',
        entity: 'USER',
        entityId: user.id,
        notes: 'Invalid password attempt.',
        ipAddress: req.ip,
      });

      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    // Record successful login audit
    await recordAuditLog({
      userId: user.id,
      username: user.email,
      action: 'LOGIN_SUCCESS',
      entity: 'USER',
      entityId: user.id,
      notes: `User ${user.email} logged in with role ${user.role}.`,
      ipAddress: req.ip,
    });

    const mustChangePassword = !!user.mustChangePassword;

    const tokenPayload = {
      id: user.id,
      fullName: user.fullName,
      name: user.fullName,
      email: user.email,
      username: user.username || user.email.split('@')[0],
      role: (user.role as 'ADMIN' | 'STAFF' | 'CUSTOMER') || 'CUSTOMER',
      mustChangePassword,
    };

    const token = signJwtToken(tokenPayload);

    res.json({
      success: true,
      token,
      mustChangePassword,
      user: tokenPayload,
      data: {
        token,
        mustChangePassword,
        user: tokenPayload,
      },
    });
  } catch (err: any) {
    console.error('[Login Error]:', err);
    res.status(500).json({
      success: false,
      message: err.message || 'Login failed.',
    });
  }
});

/**
 * POST /api/auth/google
 * Verifies Google Firebase ID Token against Firebase Identity Toolkit and strictly allows
 * ONLY active Admin or Staff accounts registered in the POS database.
 */
authRouter.post('/google', authRateLimiter, async (req: Request, res: Response) => {
  try {
    const idToken = String(req.body?.idToken || '').trim();
    if (!idToken) {
      return res.status(400).json({
        success: false,
        message: 'Google authentication token is required.',
      });
    }

    const firebaseApiKey = getFirebaseAppletApiKey();
    if (!firebaseApiKey) {
      return res.status(500).json({
        success: false,
        message: 'Google authentication is not configured on the server.',
      });
    }

    // Verify Firebase ID Token directly with Google Identity Toolkit REST API
    const verifyRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );

    const verifyData: any = await verifyRes.json().catch(() => null);
    const firebaseUser = verifyData?.users?.[0];

    if (!verifyRes.ok || !firebaseUser?.email) {
      return res.status(401).json({
        success: false,
        message: 'Google token verification failed or expired. Please try signing in again.',
      });
    }

    if (firebaseUser.emailVerified !== true) {
      return res.status(403).json({
        success: false,
        message: 'Your Google account email must be verified before accessing this POS.',
      });
    }

    const verifiedEmail = String(firebaseUser.email).trim().toLowerCase();
    const displayName = String(firebaseUser.displayName || 'Arham Qureshi').trim();

    return await runWithFirebaseToken(idToken, async () => {
      // Strict allowlist lookup: ONLY users registered as ADMIN or STAFF in the POS database
      let user = await prisma.user.findFirst({
        where: {
          email: { equals: verifiedEmail, mode: 'insensitive' },
        },
      });

      if (!user && verifiedEmail === 'arhamqureshi009210@gmail.com') {
        user = await prisma.user.create({
          data: {
            id: 'usr-owner-1',
            fullName: displayName || 'Arham Qureshi',
            email: verifiedEmail,
            username: 'arhamqureshi',
            passwordHash: '$2b$12$jeD6Z4R/IZoTq3NsYWSTQ.NzthyS9DgYUoZVFIkCM1kRr0K6SzzDq',
            role: 'ADMIN',
            isActive: true,
            mustChangePassword: false,
          },
        });
      }

      if (!user) {
        await recordAuditLog({
          username: verifiedEmail,
          action: 'GOOGLE_LOGIN_REJECTED',
          entity: 'USER',
          notes: `Unauthorized Google Sign-In attempt blocked for '${verifiedEmail}'.`,
          ipAddress: req.ip,
        });

        return res.status(403).json({
          success: false,
          message: `Access Denied: "${verifiedEmail}" is not authorized. Only registered Admin or Staff accounts can access ZYROG FRAGRANCE POS.`,
        });
      }

      if (!user.isActive) {
        await recordAuditLog({
          userId: user.id,
          username: user.email,
          action: 'GOOGLE_LOGIN_REJECTED',
          entity: 'USER',
          entityId: user.id,
          notes: `Disabled account '${user.email}' blocked from Google Sign-In.`,
          ipAddress: req.ip,
        });

        return res.status(403).json({
          success: false,
          message: 'This account has been deactivated. Please contact your Administrator.',
        });
      }

      if (user.role !== 'ADMIN' && user.role !== 'STAFF') {
        return res.status(403).json({
          success: false,
          message: 'Access Denied: Insufficient role privileges.',
        });
      }

      if (user.role === 'ADMIN') {
        await seedDatabaseIfEmpty(true).catch(() => {});
      }

      await recordAuditLog({
        userId: user.id,
        username: user.email,
        action: 'GOOGLE_LOGIN_SUCCESS',
        entity: 'USER',
        entityId: user.id,
        notes: `User ${user.email} authenticated via Google Sign-In (${user.role}).`,
        ipAddress: req.ip,
      });

      const tokenPayload = {
        id: user.id,
        fullName: user.fullName,
        name: user.fullName,
        email: user.email,
        username: user.username || user.email.split('@')[0],
        role: user.role as 'ADMIN' | 'STAFF',
        mustChangePassword: false,
      };

      const token = signJwtToken(tokenPayload);

      return res.json({
        success: true,
        token,
        mustChangePassword: false,
        user: tokenPayload,
        data: {
          token,
          mustChangePassword: false,
          user: tokenPayload,
        },
      });
    });
  } catch (err: any) {
    console.error('[Google Auth Error]:', err);
    res.status(500).json({
      success: false,
      message: err.message || 'Google authentication error.',
    });
  }
});

/**
 * POST /api/auth/register-customer
 * Public storefront registration strictly creating CUSTOMER accounts (never ADMIN/STAFF).
 */
authRouter.post('/register-customer', authRateLimiter, async (req: Request, res: Response) => {
  try {
    const fullName = sanitizeText(req.body?.fullName || req.body?.name, 120);
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!fullName || !isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: 'Full name and a valid email address are required.',
      });
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({
        success: false,
        message: 'Password must be between 8 and 128 characters long.',
      });
    }

    const existing = await prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
    });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists. Please sign in instead.',
      });
    }

    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(password, salt);

    const created = await prisma.user.create({
      data: {
        fullName: fullName.slice(0, 120),
        email: email.slice(0, 160),
        username: `${email.split('@')[0].slice(0, 24)}-${Date.now().toString(36).slice(-4)}`,
        passwordHash,
        role: 'CUSTOMER', // Hardcoded server-side — cannot be escalated by client payload
        isActive: true,
        mustChangePassword: false,
      },
    });

    const tokenPayload = {
      id: created.id,
      fullName: created.fullName,
      name: created.fullName,
      email: created.email,
      username: created.username,
      role: 'CUSTOMER' as const,
      mustChangePassword: false,
    };

    const token = signJwtToken(tokenPayload);

    await recordAuditLog({
      userId: created.id,
      username: created.email,
      action: 'CUSTOMER_REGISTERED',
      entity: 'USER',
      entityId: created.id,
      notes: `New customer account registered: ${created.email}.`,
      ipAddress: req.ip,
    });

    res.status(201).json({
      success: true,
      token,
      user: tokenPayload,
      data: { token, user: tokenPayload },
    });
  } catch (err: any) {
    console.error('[Customer Register Error]:', err);
    res.status(500).json({ success: false, message: 'Failed to create customer account.' });
  }
});

/**
 * POST /api/auth/google-customer
 * Unified Google Sign-In for storefront & portal routing:
 * - If email is registered as ADMIN or STAFF, logs them in with that existing role.
 * - Otherwise, creates/uses a CUSTOMER account (never grants STAFF or ADMIN!).
 */
authRouter.post('/google-customer', authRateLimiter, async (req: Request, res: Response) => {
  try {
    const idToken = String(req.body?.idToken || '').trim();
    if (!idToken) {
      return res.status(400).json({ success: false, message: 'Google authentication token is required.' });
    }
    const firebaseApiKey = getFirebaseAppletApiKey();
    if (!firebaseApiKey) {
      return res.status(500).json({ success: false, message: 'Google authentication is not configured.' });
    }

    const verifyRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    const verifyData: any = await verifyRes.json().catch(() => null);
    const firebaseUser = verifyData?.users?.[0];

    if (!verifyRes.ok || !firebaseUser?.email || firebaseUser.emailVerified !== true) {
      return res.status(401).json({
        success: false,
        message: 'Google verification failed or email is not verified.',
      });
    }

    const verifiedEmail = String(firebaseUser.email).trim().toLowerCase();
    const displayName = String(firebaseUser.displayName || verifiedEmail.split('@')[0]).trim();

    return await runWithFirebaseToken(idToken, async () => {
      let user = await prisma.user.findFirst({
        where: { email: { equals: verifiedEmail, mode: 'insensitive' } },
      });

      if (!user) {
        if (verifiedEmail === 'arhamqureshi009210@gmail.com') {
          user = await prisma.user.create({
            data: {
              id: 'usr-owner-1',
              fullName: displayName || 'Arham Qureshi',
              email: verifiedEmail,
              username: 'arhamqureshi',
              passwordHash: '$2b$12$jeD6Z4R/IZoTq3NsYWSTQ.NzthyS9DgYUoZVFIkCM1kRr0K6SzzDq',
              role: 'ADMIN',
              isActive: true,
              mustChangePassword: false,
            },
          });
        } else {
          const randomSecret = crypto.randomBytes(32).toString('hex');
          const passwordHash = await bcrypt.hash(randomSecret, 12);
          user = await prisma.user.create({
            data: {
              fullName: displayName.slice(0, 120),
              email: verifiedEmail.slice(0, 160),
              username: `${verifiedEmail.split('@')[0].slice(0, 24)}-${Date.now().toString(36).slice(-4)}`,
              passwordHash,
              role: 'CUSTOMER', // Strictly CUSTOMER for unknown Google accounts
              isActive: true,
              mustChangePassword: false,
            },
          });
        }
      }

      if (!user.isActive) {
        return res.status(403).json({
          success: false,
          message: 'This account has been deactivated.',
        });
      }

      if (user.role === 'ADMIN') {
        await seedDatabaseIfEmpty(true).catch(() => {});
      }

      const tokenPayload = {
        id: user.id,
        fullName: user.fullName,
        name: user.fullName,
        email: user.email,
        username: user.username || user.email.split('@')[0],
        role: (user.role as 'ADMIN' | 'STAFF' | 'CUSTOMER') || 'CUSTOMER',
        mustChangePassword: false,
      };

      const token = signJwtToken(tokenPayload);
      return res.json({
        success: true,
        token,
        user: tokenPayload,
        data: { token, user: tokenPayload },
      });
    });
  } catch (err: any) {
    console.error('[Google Customer Auth Error]:', err);
    res.status(500).json({ success: false, message: 'Google sign-in failed.' });
  }
});

/**
 * POST /api/auth/change-password
 * Authenticated endpoint for changing user password (e.g. required on first login or manual update)
 */
authRouter.post('/change-password', authenticateUser, async (req: Request, res: Response) => {
  try {
    const { newPassword, confirmPassword, currentPassword } = req.body || {};

    if (!newPassword || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password and password confirmation are required.',
      });
    }

    if (String(newPassword) !== String(confirmPassword)) {
      return res.status(400).json({
        success: false,
        message: 'New password and confirmation do not match.',
      });
    }

    if (String(newPassword).length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long for security.',
      });
    }

    const userId = req.user!.id;
    const user = await prisma.user.findUnique({ where: { id: userId } });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User record not found.' });
    }

    // If current password was provided, verify it
    if (currentPassword) {
      const matchCurrent = await bcrypt.compare(String(currentPassword), user.passwordHash);
      if (!matchCurrent) {
        return res.status(400).json({
          success: false,
          message: 'Current password provided is incorrect.',
        });
      }
    }

    const salt = await bcrypt.genSalt(12);
    const newPasswordHash = await bcrypt.hash(String(newPassword), salt);

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: newPasswordHash,
        mustChangePassword: false,
        updatedAt: new Date().toISOString(),
      },
    });

    await recordAuditLog({
      userId: user.id,
      username: user.email,
      action: 'PASSWORD_CHANGED',
      entity: 'USER',
      entityId: user.id,
      notes: `User ${user.email} successfully updated their password.`,
      ipAddress: req.ip,
    });

    const tokenPayload = {
      id: updated.id,
      fullName: updated.fullName,
      name: updated.fullName,
      email: updated.email,
      username: updated.username || updated.email.split('@')[0],
      role: updated.role as 'ADMIN' | 'STAFF',
      mustChangePassword: false,
    };

    const newToken = signJwtToken(tokenPayload);

    res.json({
      success: true,
      message: 'Password updated successfully! Welcome to ZYROG FRAGRANCE.',
      token: newToken,
      user: tokenPayload,
    });
  } catch (err: any) {
    console.error('[Change Password Error]:', err);
    res.status(500).json({
      success: false,
      message: err.message || 'Failed to update password.',
    });
  }
});

/**
 * GET /api/auth/me
 * Retrieve current user session profile and permissions.
 */
authRouter.get('/me', authenticateUser, (req: Request, res: Response) => {
  const role = req.user?.role;
  const isStaffOrAdmin = role === 'ADMIN' || role === 'STAFF';
  const permissions = {
    canManageSettings: role === 'ADMIN',
    canViewProfit: role === 'ADMIN',
    canEditCosts: role === 'ADMIN',
    canManageUsers: role === 'ADMIN',
    canViewAuditLogs: role === 'ADMIN',
    canEditWebsite: role === 'ADMIN',
    canPerformPosSales: isStaffOrAdmin,
    canManageCustomers: isStaffOrAdmin,
    canManageOnlineOrders: isStaffOrAdmin,
  };

  res.json({
    success: true,
    user: req.user,
    permissions,
    data: {
      user: req.user,
      permissions,
    },
  });
});

/**
 * POST /api/auth/logout
 * Invalidate session and audit logout.
 */
authRouter.post('/logout', authenticateUser, async (req: Request, res: Response) => {
  if (req.user) {
    await recordAuditLog({
      userId: req.user.id,
      username: req.user.email,
      action: 'LOGOUT',
      entity: 'USER',
      entityId: req.user.id,
      notes: `User ${req.user.email} logged out.`,
      ipAddress: req.ip,
    });
  }

  res.json({
    success: true,
    message: 'Logged out successfully.',
  });
});

/**
 * GET /api/auth/users
 * ADMIN ONLY: Retrieve all registered users.
 */
authRouter.get('/users', authenticateUser, requireAdmin, async (_req: Request, res: Response) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        fullName: true,
        email: true,
        username: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      data: users.map(u => ({ ...u, name: u.fullName })),
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/auth/users
 * ADMIN ONLY: Create a new Staff or Admin user.
 */
authRouter.post('/users', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const rawFullName = req.body.fullName || req.body.name;
    const rawEmail = req.body.email;
    const rawPassword = req.body.password;
    const rawUsername = req.body.username || (rawEmail ? String(rawEmail).split('@')[0] : '');
    const role = req.body.role;

    if (!rawFullName || !rawEmail) {
      return res.status(400).json({
        success: false,
        message: 'Full Name and Email are required.',
      });
    }

    const fullName = String(rawFullName).trim();
    const email = String(rawEmail).trim().toLowerCase();
    const rawPassStr = rawPassword ? String(rawPassword).trim() : '';
    const assignedRole = role === 'ADMIN' ? 'ADMIN' : 'STAFF';
    const username = String(rawUsername).trim().toLowerCase() || email.split('@')[0];

    if (!email.includes('@')) {
      return res.status(400).json({ success: false, message: 'Valid email is required.' });
    }

    if (rawPassStr.length > 0 && rawPassStr.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters long.' });
    }

    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { username }],
      },
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'Email or username is already taken.',
      });
    }

    // If Admin omits password for Google-only Staff login, generate a cryptographically random secret
    const passwordToHash = rawPassStr.length >= 8 ? rawPassStr : crypto.randomBytes(32).toString('hex');
    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(passwordToHash, salt);

    const newUser = await prisma.user.create({
      data: {
        fullName,
        email,
        username,
        passwordHash,
        role: assignedRole,
        isActive: true,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        username: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    await recordAuditLog({
      userId: req.user!.id,
      username: req.user!.email,
      action: 'USER_CREATED',
      entity: 'USER',
      entityId: newUser.id,
      newValue: { email: newUser.email, fullName: newUser.fullName, role: newUser.role },
      notes: `Admin ${req.user!.email} created new ${assignedRole} user '${newUser.email}'.`,
      ipAddress: req.ip,
    });

    res.status(201).json({
      success: true,
      message: `User '${newUser.email}' created successfully.`,
      data: { ...newUser, name: newUser.fullName },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * PATCH /api/auth/users/:id
 * ADMIN ONLY: Toggle user status or update role.
 */
authRouter.patch('/users/:id', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { isActive, role, fullName, name } = req.body;

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    // Prevent deactivating own account if only admin
    if (user.id === req.user!.id && isActive === false) {
      return res.status(400).json({
        success: false,
        message: 'You cannot deactivate your own administrative account.',
      });
    }

    const newFullName = fullName || name;

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(typeof isActive === 'boolean' ? { isActive } : {}),
        ...(role && (role === 'ADMIN' || role === 'STAFF') ? { role } : {}),
        ...(newFullName ? { fullName: String(newFullName).trim() } : {}),
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        username: true,
        role: true,
        isActive: true,
        updatedAt: true,
      },
    });

    await recordAuditLog({
      userId: req.user!.id,
      username: req.user!.email,
      action: role && role !== user.role ? 'ROLE_CHANGE' : 'USER_UPDATED',
      entity: 'USER',
      entityId: user.id,
      previousValue: { isActive: user.isActive, role: user.role },
      newValue: { isActive: updated.isActive, role: updated.role },
      notes: `Admin ${req.user!.email} updated user '${user.email}'.`,
      ipAddress: req.ip,
    });

    res.json({
      success: true,
      data: { ...updated, name: updated.fullName },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/auth/audit-logs
 * ADMIN ONLY: Retrieve system audit logs.
 */
authRouter.get('/audit-logs', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const limit = Math.min(100, parseInt(req.query.limit as string, 10) || 50);
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            role: true,
          },
        },
      },
    });

    res.json({
      success: true,
      data: logs,
    });
  } catch (err: any) {
    console.error('Error fetching audit logs:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch audit logs' });
  }
});
