import {
  fotmobFetchUrl,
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
    return res.status(400).json({ error: 'Parameter "teamId" wajib angka' });
  }

  try {
    const html = await fotmobFetchUrl(
      `https://www.fotmob.com/teams/${encodeURIComponent(teamId)}/squad`,
      { asText: true }
    );

    const match = html.match(
      /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/
    );
    if (!match) {
      const blocked = /turnstile|cloudflare/i.test(html);
      return res.status(blocked ? 403 : 502).json({
        error: blocked
          ? 'FotMob meminta verifikasi Cloudflare/Turnstile dari IP Vercel'
          : 'Data __NEXT_DATA__ tidak ditemukan di halaman skuad',
      });
    }

    const nextData = JSON.parse(match[1]);
    const pageProps = nextData?.props?.pageProps || {};
    const teamData = pageProps?.fallback?.[`team-${teamId}`] || pageProps;
    const teamName = teamData?.details?.name || teamData?.overview?.name || null;

    const rawGroups = Array.isArray(teamData?.squad?.squad)
      ? teamData.squad.squad
      : Array.isArray(teamData?.squad)
        ? teamData.squad
        : [];

    if (!rawGroups.length) {
      return res.status(404).json({ error: 'Data skuad kosong', teamId: String(teamId) });
    }

    const groups = rawGroups.map((group) => ({
      group: group?.title || 'other',
      players: (group?.members || []).map((p) => ({
        id: String(p.id),
        name: p.name,
        shirtNumber: p.shirtNumber ?? null,
        country: p.cname || p.ccode || null,
        role: p.role?.fallback || p.role?.key || group?.title || null,
        photoUrl: getPlayerPhotoUrl(p.id),
      })),
    }));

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
    return res.status(status).json({ error: err.message });
  }
}
