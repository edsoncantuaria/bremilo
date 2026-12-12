import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { Db } from './db.js';
import type { User } from '../shared/types.js';

export const hashToken = (t: string): string => createHash('sha256').update(t).digest('hex');
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}
export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}
interface UserRow { id: number; name: string; email: string; role: string; provider_id: number | null; subscriber_id: number | null; pass_hash: string; }
export const toUser = (r: UserRow): User => ({ id: r.id, name: r.name, email: r.email, role: r.role === 'admin' ? 'admin' : 'subscriber', providerId: r.provider_id, subscriberId: r.subscriber_id });
export function userByEmail(db: Db, email: string): UserRow | undefined {
  return db.prepare('SELECT * FROM users WHERE email=?').get(email.toLowerCase()) as UserRow | undefined;
}
export function createSession(db: Db, userId: number): string {
  const token = randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)').run(hashToken(token), userId, Date.now() + 1000 * 60 * 60 * 24 * 14);
  return token;
}
export function sessionUser(db: Db, cookie: string | undefined): User | null {
  if (!cookie) return null;
  const match = /(?:^|;\s*)zelink_session=([^;]+)/.exec(cookie);
  if (!match) return null;
  const row = db.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?').get(hashToken(match[1]), Date.now()) as UserRow | undefined;
  return row ? toUser(row) : null;
}
export function destroySession(db: Db, cookie: string | undefined): void {
  const match = cookie ? /(?:^|;\s*)zelink_session=([^;]+)/.exec(cookie) : null;
  if (match) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(hashToken(match[1]));
}
export const sessionCookie = (token: string): string => `zelink_session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${60 * 60 * 24 * 14}${process.env.COOKIE_SECURE === '1' ? '; Secure' : ''}`;
const buckets = new Map<string, { count: number; reset: number }>();
export function rateLimited(key: string, limit = 12, windowMs = 60_000): boolean {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.reset < now) { buckets.set(key, { count: 1, reset: now + windowMs }); return false; }
  bucket.count += 1;
  return bucket.count > limit;
}
export function slugify(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'provedor';
}
export function validImage(dataUrl: string): boolean {
  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match || dataUrl.length > 2_800_000) return false;
  const bytes = Buffer.from(match[2], 'base64');
  if (match[1] === 'png') return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  if (match[1] === 'jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  return bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP';
}
