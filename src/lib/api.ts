import db from './db';

export interface Video {
  id: number;
  title: string;
  description: string;
  rutube_url: string;
  preview_url: string;
  duration: number;
  age_group: string;
  category_id: number;
  category_name?: string;
  view_count?: number;
}

export interface Category {
  id: number;
  name: string;
}

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function localVideos(where = '', params: any[] = []): Video[] {
  const sql = `SELECT v.*, c.name as category_name FROM videos v
    LEFT JOIN categories c ON v.category_id = c.id
    WHERE v.is_active = 1 ${where} ORDER BY v.created_at DESC LIMIT 50`;
  return db.prepare(sql).all(...params) as Video[];
}

export async function getCategories(): Promise<Category[]> {
  return db.prepare('SELECT * FROM categories WHERE is_active=1 ORDER BY name').all() as Category[];
}

export async function getVideos(params = ''): Promise<Video[]> {
  const p = new URLSearchParams(params);
  const catId = p.get('category_id');
  if (catId) return localVideos('AND v.category_id = ?', [catId]);
  return localVideos();
}

export async function getVideo(id: number): Promise<Video | null> {
  const row = db.prepare(`SELECT v.*, c.name as category_name FROM videos v
    LEFT JOIN categories c ON v.category_id = c.id
    WHERE v.id = ? AND v.is_active = 1`).get(id) as Video | undefined;
  return row ?? null;
}

export async function searchVideos(q: string): Promise<Video[]> {
  const like = `%${q}%`;
  return db.prepare(`SELECT v.*, c.name as category_name FROM videos v
    LEFT JOIN categories c ON v.category_id = c.id
    WHERE v.is_active=1 AND (v.title LIKE ? OR v.description LIKE ?)
    ORDER BY v.created_at DESC LIMIT 30`).all(like, like) as Video[];
}

export interface Achievement {
  id: number; name: string; description: string; icon: string; badge_color: string;
}

export function checkAchievements(userId: number): Achievement[] {
  const allAch = db.prepare('SELECT * FROM achievements').all() as any[];
  const earnedIds = new Set(
    (db.prepare('SELECT achievement_id FROM user_achievements WHERE user_id=?').all(userId) as any[])
      .map(r => r.achievement_id)
  );
  const progress = db.prepare(`
    SELECT COUNT(DISTINCT video_id) as videos_watched,
      COALESCE(SUM(watch_duration),0)/60.0 as minutes
    FROM watch_statistics WHERE user_id=?
  `).get(userId) as any;

  // count distinct categories watched
  const catsExplored = (db.prepare(`
    SELECT COUNT(DISTINCT v.category_id) as cnt
    FROM watch_statistics ws
    JOIN videos v ON v.id = ws.video_id
    WHERE ws.user_id=?
  `).get(userId) as any).cnt;

  const newlyEarned: Achievement[] = [];
  for (const ach of allAch) {
    if (earnedIds.has(ach.id)) continue;
    let earned = false;
    if (ach.requirement_type === 'videos_watched')     earned = progress.videos_watched >= ach.requirement_value;
    if (ach.requirement_type === 'time_spent')         earned = progress.minutes >= ach.requirement_value;
    if (ach.requirement_type === 'categories_explored') earned = catsExplored >= ach.requirement_value;
    if (earned) {
      db.prepare('INSERT OR IGNORE INTO user_achievements (user_id, achievement_id) VALUES (?,?)').run(userId, ach.id);
      newlyEarned.push(ach);
    }
  }
  return newlyEarned;
}
