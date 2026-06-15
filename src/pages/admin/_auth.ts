import db from '../../lib/db';
import type { AstroCookies } from 'astro';

export function getAdminSession(cookies: AstroCookies): boolean {
  return cookies.get('admin_session')?.value === 'ok';
}

export function requireAdmin(cookies: AstroCookies, redirect: () => Response): Response | null {
  if (!getAdminSession(cookies)) return redirect();
  return null;
}
