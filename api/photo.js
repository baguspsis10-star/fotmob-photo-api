import {
  fotmobFetchUrl,
  getPlayerPhotoUrl,
  setCacheHeaders,
} from '../lib/fotmob.js';

function extractPlayers(data) {
  const results = [];

  function walk(node) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }

    // Cek format suggestion FotMob (apigw / searchapi)
    const id = node.id ?? node.playerId ?? null;
    const name = node.name ?? node.title ?? null;
    const isPlayer =
      node.type === 'player' ||
      node.isCoach === false ||
      node.type === 'squadMember' ||
      (node.teamName && node.id && !node.ccode);

    if (id && name && isPlayer && typeof name === 'string') {
      results.push({
        id: String(id),
        name,
        teamName: node.teamName || node.team || null,
      });
    }

    // Format squadMemberSuggest: { options: [...] }
    if (Array.isArray(node.options)) {
      node.options.forEach((opt) => {
        const payload = opt?.payload || opt;
        if (payload?.id && payload?.name && (opt?.type === 'player' || payload?.teamName || node.key === 'squadMemberSuggest')) {
          results.push({
            id: String(payload.id),
            name: payload.name,
            teamName: payload.teamName || null,
          });
        }
      });
    }

    Object.values(node).forEach(walk);
  }

  walk(data);
  return results;
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Gunakan metode GET' });
  }

  const { name, team = '', redirect = '0', debug = '0' } = req.query;
  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'Parameter "name" wajib diisi' });
  }

  try {
    const q = encodeURIComponent(String(name).trim());
    const data = await fotmobFetchUrl(
      `https://apigw.fotmob.com/searchapi/suggest?term=${q}`
    );

    if (debug === '1') {
      return res.status(200).json(data);
    }

    const suggestions = extractPlayers(data);

    if (!suggestions.length) {
      return res.status(404).json({
        error: 'Pemain tidak ditemukan',
        query: name,
        tip: 'Tambahkan &debug=1 untuk melihat struktur JSON asli',
      });
    }

    const teamLower = String(team).trim().toLowerCase();
    const matched = teamLower
      ? suggestions.find((p) => (p.teamName || '').toLowerCase().includes(teamLower)) || suggestions[0]
      : suggestions[0];

    const photoUrl = getPlayerPhotoUrl(matched.id);

    setCacheHeaders(res, 604800);
    if (redirect === '1') return res.redirect(302, photoUrl);

    return res.status(200).json({
      id: matched.id,
      name: matched.name,
      team: matched.teamName,
      photoUrl,
    });
  } catch (err) {
    const status = err.name === 'AbortError' ? 504 : err.status || 500;
    return res.status(status).json({ error: err.message });
  }
}
