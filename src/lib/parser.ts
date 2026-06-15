import db from './db';

interface VideoData {
  title: string;
  description: string;
  rutube_url: string;
  preview_url: string;
  duration: number;
}

async function fetchHtml(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      signal: AbortSignal.timeout(15000),
    });
    return res.ok ? await res.text() : null;
  } catch {
    return null;
  }
}

async function getVideoData(videoId: string): Promise<VideoData | null> {
  // Use Rutube API
  try {
    const res = await fetch(`https://rutube.ru/api/video/${videoId}/`, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      title: data.title ?? 'Без названия',
      description: data.description ?? '',
      rutube_url: `https://rutube.ru/play/embed/${videoId}/`,
      preview_url: data.thumbnail_url ?? `https://pic.rutube.ru/video/${videoId.slice(0,2)}/${videoId.slice(2,4)}/${videoId}.jpg`,
      duration: data.duration ?? 300,
    };
  } catch {
    return null;
  }
}

function detectCategory(text: string): number {
  const t = text.toLowerCase();
  const map: [string[], number][] = [
    [['математик', 'цифр', 'счёт', 'счет', 'числ', 'геометр'], 1],
    [['русский', 'алфавит', 'буква', 'слог', 'правопис'], 2],
    [['окружающий', 'природа', 'животн', 'растени', 'экология'], 3],
    [['литератур', 'чтение', 'сказк', 'стихи', 'рассказ'], 4],
    [['природоведен', 'биолог'], 5],
    [['развивающ', 'логик', 'внимани', 'память'], 6],
    [['истори', 'россия', 'страна'], 7],
    [['английск', 'english', 'abc'], 8],
  ];
  for (const [keywords, id] of map) {
    if (keywords.some(k => t.includes(k))) return id;
  }
  return 6; // default: развивающие
}

function detectAgeGroup(text: string): string {
  const t = text.toLowerCase();
  if (t.includes('1 класс') || t.includes('первый класс')) return '6-7';
  if (t.includes('2 класс') || t.includes('3 класс')) return '8-9';
  if (t.includes('4 класс') || t.includes('5 класс')) return '10-11';
  return '6-10';
}

function log(sourceId: number | null, message: string, type = 'info') {
  db.prepare('INSERT INTO parser_logs (source_id, message, type) VALUES (?,?,?)').run(sourceId, message, type);
}

async function saveVideo(video: VideoData, sourceId: number): Promise<boolean> {
  const exists = db.prepare('SELECT id FROM videos WHERE rutube_url = ?').get(video.rutube_url);
  if (exists) {
    log(sourceId, `Уже существует: ${video.title}`, 'info');
    return false;
  }
  const categoryId = detectCategory(video.title + ' ' + video.description);
  const ageGroup = detectAgeGroup(video.title + ' ' + video.description);
  db.prepare(
    'INSERT INTO videos (title, description, category_id, rutube_url, preview_url, duration, age_group, is_active) VALUES (?,?,?,?,?,?,?,0)'
  ).run(video.title, video.description, categoryId, video.rutube_url, video.preview_url, video.duration, ageGroup);
  log(sourceId, `Добавлено: ${video.title}`, 'success');
  return true;
}

export async function parseSource(source: { id: number; type: string; source_value: string }): Promise<number> {
  log(source.id, `Начало парсинга: ${source.source_value}`, 'info');
  let added = 0;

  try {
    if (source.type === 'search') {
      const query = encodeURIComponent(source.source_value);
      // Try Rutube search API
      const res = await fetch(`https://rutube.ru/api/search/video/?query=${query}&page=1&page_size=10`, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(15000),
      });
      if (res.ok) {
        const data = await res.json();
        const results = data.results ?? [];
        for (const item of results.slice(0, 8)) {
          const videoId = item.id ?? item.video_id;
          if (!videoId) continue;
          const video: VideoData = {
            title: item.title ?? 'Без названия',
            description: item.description ?? '',
            rutube_url: `https://rutube.ru/play/embed/${videoId}/`,
            preview_url: item.thumbnail_url ?? '',
            duration: item.duration ?? 300,
          };
          if (await saveVideo(video, source.id)) added++;
        }
      }
    }

    if (source.type === 'channel') {
      const res = await fetch(`https://rutube.ru/api/video/?author=${source.source_value}&page=1&page_size=10`, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(15000),
      });
      if (res.ok) {
        const data = await res.json();
        for (const item of (data.results ?? []).slice(0, 8)) {
          const video: VideoData = {
            title: item.title ?? 'Без названия',
            description: item.description ?? '',
            rutube_url: `https://rutube.ru/play/embed/${item.id}/`,
            preview_url: item.thumbnail_url ?? '',
            duration: item.duration ?? 300,
          };
          if (await saveVideo(video, source.id)) added++;
        }
      }
    }

    if (source.type === 'video') {
      // Try API first, fallback to search by ID
      let videoData = await getVideoData(source.source_value);
      if (!videoData) {
        // Fallback: search Rutube by video page URL or ID
        try {
          const res = await fetch(`https://rutube.ru/api/video/${source.source_value}/?format=json`, {
            headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json' },
            signal: AbortSignal.timeout(10000),
          });
          if (res.ok) {
            const d = await res.json();
            videoData = {
              title: d.title ?? 'Без названия',
              description: d.description ?? '',
              rutube_url: `https://rutube.ru/play/embed/${source.source_value}/`,
              preview_url: d.thumbnail_url ?? '',
              duration: d.duration ?? 300,
            };
          }
        } catch { /* ignore */ }
      }
      if (videoData && await saveVideo(videoData, source.id)) added++;
    }

    db.prepare('UPDATE rutube_sources SET last_parsed_at = datetime("now") WHERE id = ?').run(source.id);
    log(source.id, `Завершено. Добавлено: ${added}`, 'success');
  } catch (e: any) {
    log(source.id, `Ошибка: ${e.message}`, 'error');
  }

  return added;
}
