import {
  fotmobFetchUrl,
  getPlayerPhotoUrl,
  setCacheHeaders,
} from '../lib/fotmob.js';

async function searchSinglePlayer(name, teamLower) {
  try {
    const q = encodeURIComponent(name);
    const data = await fotmobFetchUrl(
      `https://apigw.fotmob.com/searchapi/suggest?term=${q}`
    );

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
      }));

    if (!players.length) return { query: name, id: null, photoUrl: null };

    const matched = teamLower
      ? players.find((p) => (p.team || '').toLowerCase().includes(teamLower)) || players[0]
      : players[0];

    return {
      query: name,
      id: matched.id,
      name: matched.name,
      team: matched.team,
      photoUrl: getPlayerPhotoUrl(matched.id),
    };
  } catch {
    return { query: name, id: null, photoUrl: null };
  }
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Gunakan metode GET' });
  }

  const { names = '', team = '' } = req.query;
  const nameList = String(names)
    .split(',')
    .map((n) => n.trim())
    .filter(Boolean)
    .slice(0, 35); // batas maksimal 35 pemain per request biar aman di Vercel

  if (!nameList.length) {
    return res.status(400).json({
      error: 'Parameter "names" wajib diisi (pisahkan dengan koma)',
      contoh: '/api/squad?team=Liverpool&names=Alisson Becker,Virgil van Dijk,Florian Wirtz',
    });
  }

  const teamLower = String(team).trim().toLowerCase();
  const players = await Promise.all(
    nameList.map((name) => searchSinglePlayer(name, teamLower))
  );

  setCacheHeaders(res, 604800); // cache 7 hari

  return res.status(200).json({
    team: team || null,
    total: players.length,
    players,
  });
}
