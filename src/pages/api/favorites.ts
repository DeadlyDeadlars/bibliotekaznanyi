import type { APIRoute } from 'astro';
import db from '../../lib/db';
import { getSession } from '../../lib/auth';

export const POST: APIRoute = ({ request, cookies }) => {
  const user = getSession(cookies);
  if (!user) return new Response('Unauthorized', { status: 401 });
  request.json().then(({ videoId }) => {
    db.prepare('INSERT OR IGNORE INTO favorites (user_id, video_id) VALUES (?, ?)').run(user.id, videoId);
  });
  return new Response('ok');
};

export const DELETE: APIRoute = ({ request, cookies }) => {
  const user = getSession(cookies);
  if (!user) return new Response('Unauthorized', { status: 401 });
  request.json().then(({ videoId }) => {
    db.prepare('DELETE FROM favorites WHERE user_id = ? AND video_id = ?').run(user.id, videoId);
  });
  return new Response('ok');
};
