const FOTMOB_BASE = 'https://www.fotmob.com';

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
  const candidates = path.startsWith('/api/')
    ? [path]
    : [
        `/api/data${path}`,
        `/api${path}`,
      ];

  let lastError = null;

  for (const candidate of candidates) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const fullUrl = `${FOTMOB_BASE}${candidate}`;
      const res = await fetch(fullUrl, {
        headers: FOTMOB_HEADERS,
        signal: controller.signal,
      });

      if (res.ok) {
        return await res.json();
      }

      lastError = new Error(`FotMob status ${res.status} di ${candidate}`);
      lastError.status = res.status;

      // Jika bukan 404 (misal 403 Cloudflare), langsung berhenti
      if (res.status !== 404) throw lastError;
    } catch (err) {
      if (err.name === 'AbortError') throw err;
      lastError = err;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError || new Error('Semua endpoint FotMob gagal');
}

export function setCacheHeaders(res, maxAgeSec = 86400) {
  res.setHeader(
    'Cache-Control',
    `s-maxage=${maxAgeSec}, stale-while-revalidate=${Math.floor(maxAgeSec / 2)}`
  );
}
