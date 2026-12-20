import {
  fotmobFetch,
  getPlayerPhotoUrl,
  getTeamLogoUrl,
  setCacheHeaders,
} from '../lib/fotmob.js';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Gunakan metode GET' });
  }

  const { teamId, flat = '0' } = req.query;

  if (!teamId || !/^\d+$/.test(String(teamId))) {
    return res.status(400).json({
      error: 'Parameter "teamId" wajib diisi dengan angka (contoh: ?teamId=8650)',
    });
  }

  try {
    const data = await fotmobFetch(`/teams?id=${encodeURIComponent(teamId)}`);

    const teamName = data?.details?.name || data?.overview?.name || null;
    // Struktur API FotMob kadang menaruh grup skuad di data.squad.squad atau data.squad
    const rawGroups = Array.isArray(data?.squad?.squad)
      ? data.squad.squad
      : Array.isArray(data?.squad)
        ? data.squad
        : [];

    if (!rawGroups.length) {
      return res.status(404).json({
        error: 'Data skuad tidak ditemukan untuk teamId tersebut',
        teamId: String(teamId),
      });
    }

    const groups = rawGroups.map((group) => {
      const title = group?.title || 'other';
      const members = (group?.members || []).map((p) => ({
        id: String(p.id),
        name: p.name,
        shirtNumber: p.shirtNumber ?? null,
        country: p.cname || p.ccode || null,
        role: p.role?.fallback || p.role?.key || title,
        height: p.height ?? null,
        age: p.age ?? null,
        photoUrl: getPlayerPhotoUrl(p.id),
      }));

      return { group: title, count: members.length, players: members };
    });

    // Cache 24 jam di Vercel Edge
    setCacheHeaders(res, 86400);

    if (flat === '1') {
      const players = groups.flatMap((g) => g.players);
      return res.status(200).json({
        teamId: String(teamId),
        teamName,
        logoUrl: getTeamLogoUrl(teamId),
        total: players.length,
        players,
      });
    }

    return res.status(200).json({
      teamId: String(teamId),
      teamName,
      logoUrl: getTeamLogoUrl(teamId),
      groups,
    });
  } catch (err) {
    const status = err.name === 'AbortError' ? 504 : err.status || 500;
    return res.status(status).json({
      error:
        err.name === 'AbortError'
          ? 'Permintaan ke FotMob timeout'
          : err.message || 'Gagal mengambil data skuad',
    });
  }
}
