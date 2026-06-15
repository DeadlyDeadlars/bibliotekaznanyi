import Database from 'better-sqlite3';
import { join } from 'path';

const db = new Database(join(process.cwd(), 'data.db'));

// Enable WAL for better performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Create tables on first run
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'child' CHECK(role IN ('child','parent','teacher')),
    session_token TEXT,
    session_expires TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS parent_accounts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    pin_code TEXT NOT NULL DEFAULT '0000',
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS children (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    parent_id INTEGER NOT NULL REFERENCES parent_accounts(id) ON DELETE CASCADE,
    child_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    age INTEGER NOT NULL,
    daily_limit_minutes INTEGER DEFAULT 60,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS favorites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    video_id INTEGER NOT NULL,
    added_at TEXT DEFAULT (datetime('now')),
    UNIQUE(user_id, video_id)
  );

  CREATE TABLE IF NOT EXISTS history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    video_id INTEGER NOT NULL,
    watched_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS watch_statistics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    video_id INTEGER NOT NULL,
    watch_duration INTEGER DEFAULT 0,
    watched_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS playlists (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    creator_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    is_public INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS playlist_videos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
    video_id INTEGER NOT NULL,
    position INTEGER DEFAULT 0,
    UNIQUE(playlist_id, video_id)
  );

  CREATE TABLE IF NOT EXISTS assigned_playlists (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assigned_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    due_date TEXT,
    completed INTEGER DEFAULT 0,
    assigned_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS achievements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    icon TEXT,
    requirement_type TEXT,
    requirement_value INTEGER,
    badge_color TEXT
  );

  CREATE TABLE IF NOT EXISTS user_achievements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    achievement_id INTEGER NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
    earned_at TEXT DEFAULT (datetime('now')),
    UNIQUE(user_id, achievement_id)
  );

  CREATE TABLE IF NOT EXISTS videos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    category_id INTEGER,
    rutube_url TEXT NOT NULL UNIQUE,
    preview_url TEXT DEFAULT '',
    duration INTEGER DEFAULT 0,
    age_group TEXT DEFAULT '6-10',
    is_active INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    is_active INTEGER DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS rutube_sources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL CHECK(type IN ('search','channel','playlist')),
    source_value TEXT NOT NULL,
    category_id INTEGER,
    is_active INTEGER DEFAULT 1,
    last_parsed_at TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS parser_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source_id INTEGER,
    message TEXT NOT NULL,
    type TEXT DEFAULT 'info',
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS admin_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL
  );

  INSERT OR IGNORE INTO categories (name) VALUES
    ('Математика'),('Русский язык'),('Окружающий мир'),
    ('Литературное чтение'),('Природоведение'),('Развивающие'),
    ('История'),('Английский язык');

  INSERT OR IGNORE INTO achievements (id, name, description, icon, requirement_type, requirement_value, badge_color) VALUES
    (1, 'Первые шаги',   'Посмотрел первое видео',          'star',       'videos_watched', 1,   '#f59e0b'),
    (2, 'Любознательный','Посмотрел 10 видео',               'book',       'videos_watched', 10,  '#6366f1'),
    (3, 'Эрудит',        'Посмотрел 50 видео',               'graduation', 'videos_watched', 50,  '#10b981'),
    (4, 'Профессор',     'Посмотрел 100 видео',              'trophy',     'videos_watched', 100, '#8b5cf6'),
    (5, 'Исследователь', 'Изучил 5 разных категорий',        'globe',      'categories_explored', 5, '#f59e0b'),
    (6, 'Усидчивый',     'Провёл 10 часов за обучением',     'clock',      'time_spent',     600, '#3b82f6');
`);

export default db;
