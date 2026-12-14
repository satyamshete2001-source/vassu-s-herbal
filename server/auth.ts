import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';

export const ALLOWED_ADMIN_EMAIL = (
  process.env.ADMIN_EMAIL || 'Vassundhara2001@gmail.com'
)
  .trim()
  .toLowerCase();

const SESSION_SECRET = process.env.AUTH_SESSION_SECRET?.trim()
  ? Buffer.from(process.env.AUTH_SESSION_SECRET.trim(), 'utf8')
  : crypto.randomBytes(32);

export interface SessionPayload {
  sub: string;
  email: string;
  role: 'admin' | 'customer';
  name: string;
  jti: string;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  auth?: SessionPayload;
}

// In-memory revocation list for explicit sign-outs and simple per-IP auth rate limiter
const revokedTokenJtis = new Map<string, number>();
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkAuthRateLimit(ip: string): boolean {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const maxAttempts = 20;
  const bucket = rateLimitBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    rateLimitBuckets.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxAttempts) {
    return false;
  }
  bucket.count += 1;
  return true;
}

export function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

export function verifyPasswordHash(
  password: string,
  salt: string,
  expectedHashHex: string
): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function verifyTimingSafeText(provided: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(provided, 'utf8').digest();
  const b = crypto.createHash('sha256').update(expected, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

export function signSessionToken(params: {
  sub: string;
  email: string;
  role: 'admin' | 'customer';
  name: string;
  ttlSeconds?: number;
}): { token: string; expiresAt: string } {
  const ttl = params.ttlSeconds ?? (params.role === 'admin' ? 60 * 60 * 4 : 60 * 60 * 24 * 7);
  const exp = Math.floor(Date.now() / 1000) + ttl;
  const payload: SessionPayload = {
    sub: params.sub,
    email: params.email.trim().toLowerCase(),
    role: params.role,
    name: params.name,
    jti: crypto.randomBytes(12).toString('hex'),
    exp,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return {
    token: `${encodedPayload}.${signature}`,
    expiresAt: new Date(exp * 1000).toISOString(),
  };
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as SessionPayload;
    if (!parsed?.jti || !parsed?.email || !parsed?.role || !parsed?.exp) {
      return null;
    }
    const nowSec = Math.floor(Date.now() / 1000);
    if (parsed.exp <= nowSec) {
      return null;
    }
    const revokedExp = revokedTokenJtis.get(parsed.jti);
    if (revokedExp !== undefined) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function revokeBearerToken(authHeader?: string): void {
  if (!authHeader?.startsWith('Bearer ')) return;
  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload) return;
  revokedTokenJtis.set(payload.jti, payload.exp);
  // Prune expired revocations
  const nowSec = Math.floor(Date.now() / 1000);
  for (const [jti, exp] of revokedTokenJtis.entries()) {
    if (exp <= nowSec) revokedTokenJtis.delete(jti);
  }
}

function extractBearer(req: Request): SessionPayload | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  if (!token) return null;
  return verifySessionToken(token);
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const session = extractBearer(req);
  if (!session) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  if (
    session.role !== 'admin' ||
    session.email.trim().toLowerCase() !== ALLOWED_ADMIN_EMAIL
  ) {
    res.status(403).json({
      error: `Admin access is strictly restricted to ${ALLOWED_ADMIN_EMAIL}.`,
    });
    return;
  }
  req.auth = session;
  next();
}

export function requireCustomer(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const session = extractBearer(req);
  if (!session || session.role !== 'customer') {
    res.status(401).json({ error: 'Please sign in with your customer account.' });
    return;
  }
  req.auth = session;
  next();
}
