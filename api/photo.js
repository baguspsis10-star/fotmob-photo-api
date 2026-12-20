import {
  fotmobFetchUrl,
  getPlayerPhotoUrl,
  setCacheHeaders,
} from '../lib/fotmob.js';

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

    const suggestGroups = Array.isArray(data?.squadMemberSuggest)
      ? data.squadMemberSuggest
      : [];

    const players = suggestGroups
      .flatMap((group) => group?.options || [])
      .filter((opt) => opt?.payload?.id && opt?.payload?.isCoach === false)
      .map((opt) => ({
        id: String(opt.payload.id),
        name: String(opt.text || '').split('|')[0].trim(),
        teamId: opt.payload.teamId ?? null,
        team: opt.payload.teamName || null,
        score: opt.score ?? 0,
      }));

    if (!players.length) {
      return res.status(404).json({
        error: 'Pemain tidak ditemukan',
        query: String(name).trim(),
      });
    }

    const teamLower = String(team).trim().toLowerCase();
    const matched = teamLower
      ? players.find((p) => (p.team || '').toLowerCase().includes(teamLower)) || players[0]
      : players[0];

    const photoUrl = getPlayerPhotoUrl(matched.id);

    setCacheHeaders(res, 604800);
    if (redirect === '1') return res.redirect(302, photoUrl);

    return res.status(200).json({
      id: matched.id,
      name: matched.name,
      team: matched.team,
      teamId: matched.teamId,
      photoUrl,
    });
  } catch (err) {
    const status = err.name === 'AbortError' ? 504 : err.status || 500;
    return res.status(status).json({ error: err.message });
  }
}
