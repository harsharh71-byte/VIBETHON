import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { PermissionKey, UserProfile, UserRole } from '../../shared/types.ts';
import { db } from '../db/database.ts';
import { getPermissionsForRole, hasPermission, isWorkspaceRole } from '../utils/rbac.ts';

// Keep JWT signing secret in env or generate an ephemeral in-memory secret per server boot
const JWT_SECRET = process.env.JWT_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL = '12h';

export interface AuthTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  name: string;
}

export interface AuthenticatedRequest extends Request {
  user?: UserProfile;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signAuthToken(user: UserProfile): string {
  const payload: AuthTokenPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
  };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: TOKEN_TTL });
}

export function toPublicUser(user: UserProfile & { passwordHash?: string }): UserProfile {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    phone: user.phone,
    permissions: getPermissionsForRole(user.role),
    createdAt: user.createdAt,
  };
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthTokenPayload;
    const user = await db.findUserById(decoded.sub);
    if (!user || user.status !== 'active') {
      res.status(401).json({ error: 'Session is no longer valid. Please sign in again.' });
      return;
    }
    req.user = toPublicUser(user);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session token.' });
  }
}

export async function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) return next();
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthTokenPayload;
    const user = await db.findUserById(decoded.sub);
    if (user && user.status === 'active') {
      req.user = toPublicUser(user);
    }
  } catch {
    // Ignore invalid optional tokens
  }
  next();
}

export function requireWorkspaceRole(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (!isWorkspaceRole(req.user.role)) {
    res.status(403).json({ error: 'Workspace access required for this resource.' });
    return;
  }
  next();
}

export function requirePermission(permission: PermissionKey) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!hasPermission(req.user.role, permission)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator access required for this operation.' });
    return;
  }
  next();
}

export async function recordAudit(
  req: AuthenticatedRequest,
  action: string,
  entityType: string,
  summary: string,
  entityId?: string
): Promise<void> {
  if (!req.user) return;
  try {
    await db.addAuditLog({
      actorName: req.user.name,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      action,
      entityType,
      entityId,
      summary,
    });
  } catch {
    // Audit failure should never crash a committed business response
  }
}
