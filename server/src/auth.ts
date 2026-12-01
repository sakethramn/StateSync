import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type Database from 'better-sqlite3';
import { hasCapability, type Capability, type Role, type UserProfile } from '@statesync/shared';
import { config } from './config.js';

export interface AuthenticatedRequest extends Request {
  user?: UserProfile;
  sessionTokenHash?: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createSession(db: Database.Database, userId: string, deviceId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  const now = Date.now();
  const expiresAt = now + config.sessionTtlHours * 60 * 60 * 1000;
  db.prepare(
    `INSERT INTO sessions (token_hash, user_id, device_id, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(tokenHash, userId, deviceId, expiresAt, now);
  return token;
}

export function getUserFromToken(db: Database.Database, token: string): UserProfile | null {
  const tokenHash = hashToken(token);
  const now = Date.now();
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.name, u.role
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(tokenHash, now) as { id: string; email: string; name: string; role: Role } | undefined;
  return row ?? null;
}

export function createAuthMiddleware(db: Database.Database) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const authHeader = req.header('Authorization');
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (!token) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const user = getUserFromToken(db, token);
    if (!user) {
      res.status(401).json({ error: 'Session expired or invalid' });
      return;
    }
    req.user = user;
    req.sessionTokenHash = hashToken(token);
    next();
  };
}

export function requireCapability(capability: Capability) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!hasCapability(req.user.role, capability)) {
      res.status(403).json({
        error: `Permission denied: role "${req.user.role}" lacks capability "${capability}"`,
        role: req.user.role,
        requiredCapability: capability,
      });
      return;
    }
    next();
  };
}
