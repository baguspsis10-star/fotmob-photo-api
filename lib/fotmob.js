const FOTMOB_BASE = 'https://www.fotmob.com/api';

export const FOTMOB_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
  Accept: 'application/json, text/plain, */*',
  'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
  Referer: 'https://www.fotmob.com/',
};

export function getPlayerPhotoUrl(playerId) {
  if (!playerId) return null;
  return `https://images.fotmob.com/image_resources/playerimages/${String(playerId)}.png`;
}

export function getTeamLogoUrl(teamId) {
  if (!teamId) return null;
  return `https://images.fotmob.com/image_resources/logo/teamlogo/${String(teamId)}.png`;
}

export async function fotmobFetch(path, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${FOTMOB_BASE}${path}`, {
      headers: FOTMOB_HEADERS,
      signal: controller.signal,
    });

    if (!res.ok) {
      const error = new Error(`FotMob merespons status ${res.status}`);
      error.status = res.status;
      throw error;
    }

    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export function setCacheHeaders(res, maxAgeSec = 86400) {
  // Default cache 24 jam di Vercel Edge + stale-while-revalidate 12 jam
  res.setHeader(
    'Cache-Control',
    `s-maxage=${maxAgeSec}, stale-while-revalidate=${Math.floor(maxAgeSec / 2)}`
  );
}
