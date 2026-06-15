import type { AstroCookies } from 'astro';
import db from './db';
import { supabase } from './supabase';

export interface User {
  id: number;
  username: string;
  email: string;
  role: 'child' | 'parent' | 'teacher';
}

export function getSession(cookies: AstroCookies): User | null {
  const token = cookies.get('session')?.value;
  if (!token) return null;
  const row = db.prepare(
    `SELECT id, username, email, role FROM users
     WHERE session_token = ? AND session_expires > datetime('now')`
  ).get(token) as User | undefined;
  return row ?? null;
}

export function createSession(userId: number, cookies: AstroCookies) {
  const token = crypto.randomUUID();
  const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  db.prepare(
    `UPDATE users SET session_token = ?, session_expires = ? WHERE id = ?`
  ).run(token, expires.toISOString(), userId);
  cookies.set('session', token, {
    httpOnly: true, path: '/',
    expires, sameSite: 'lax',
  });
}

export function destroySession(cookies: AstroCookies) {
  const token = cookies.get('session')?.value;
  if (token) db.prepare(`UPDATE users SET session_token = NULL WHERE session_token = ?`).run(token);
  cookies.delete('session', { path: '/' });
}

export async function sendOTP(email: string): Promise<boolean> {
  try {
    const result = await Promise.race([
      supabase.auth.signInWithOtp({ email }),
      new Promise<{ error: Error }>(r => setTimeout(() => r({ error: new Error('timeout') }), 5000)),
    ]);
    return !(result as any).error;
  } catch {
    return false;
  }
}

export async function verifyOTP(email: string, token: string) {
  try {
    const result = await Promise.race([
      supabase.auth.verifyOtp({ email, token, type: 'email' }),
      new Promise<{ data: null; error: Error }>(r => setTimeout(() => r({ data: null, error: new Error('timeout') }), 5000)),
    ]) as any;
    return result.error ? null : result.data;
  } catch {
    return null;
  }
}
