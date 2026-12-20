import {
  fotmobFetch,
  getPlayerPhotoUrl,
  setCacheHeaders,
} from '../lib/fotmob.js';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Gunakan metode GET' });
  }

  const { name, team = '', redirect = '0' } = req.query;

  if (!name || !String(name).trim()) {
    return res.status(400).json({
      error: 'Parameter "name" wajib diisi (contoh: ?name=Alisson+Becker&team=Liverpool)',
    });
  }

  try {
    const query = encodeURIComponent(String(name).trim());
    const data = await fotmobFetch(`/search/suggest?term=${query}`);

    const groups = Array.isArray(data) ? data : [];
    const playerGroup = groups.find(
      (g) => g?.title?.key === 'players' || g?.type === 'player'
    );
    const suggestions = playerGroup?.suggestions || [];

    if (!suggestions.length) {
      return res.status(404).json({
        error: 'Pemain tidak ditemukan di FotMob',
        query: String(name).trim(),
      });
    }

    // Prioritaskan hasil yang cocok dengan nama tim (jika parameter team diisi)
    const teamLower = String(team).trim().toLowerCase();
    const matched = teamLower
      ? suggestions.find((p) =>
          (p.teamName || '').toLowerCase().includes(teamLower)
        ) || suggestions[0]
      : suggestions[0];

    const playerId = String(matched.id);
    const photoUrl = getPlayerPhotoUrl(playerId);

    // Cache 7 hari di Vercel Edge karena ID pemain hampir tidak pernah berubah
    setCacheHeaders(res, 604800);

    if (redirect === '1') {
      return res.redirect(302, photoUrl);
    }

    return res.status(200).json({
      id: playerId,
      name: matched.name,
      team: matched.teamName || null,
      photoUrl,
    });
  } catch (err) {
    const status = err.name === 'AbortError' ? 504 : err.status || 500;
    return res.status(status).json({
      error:
        err.name === 'AbortError'
          ? 'Permintaan ke FotMob timeout'
          : err.message || 'Gagal mengambil data pemain',
    });
  }
}
