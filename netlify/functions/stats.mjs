// Public daily totals as plain text: /api/stats (add ?preview to see draft-deploy test hits)
import { getStore } from '@netlify/blobs';

export default async (req) => {
  const store = getStore({ name: 'visits', consistency: 'strong' });
  const preview = new URL(req.url).searchParams.has('preview');
  const { blobs } = await store.list();
  const keys = blobs.map((b) => b.key).filter((k) => k.startsWith('preview/') === preview);
  const days = {};
  const sources = {};
  const total = { views: 0, visitors: 0 };
  await Promise.all(
    keys.map(async (key) => {
      const v = await store.get(key, { type: 'json' });
      if (!v) return;
      const [site, day] = key.split('/');
      const row = (days[day] ??= { views: 0, visitors: 0, netlify: 0, github: 0 });
      row.views += v.views;
      row.visitors += v.visitors;
      row[site] = (row[site] || 0) + v.visitors;
      total.views += v.views;
      total.visitors += v.visitors;
      for (const [s, n] of Object.entries(v.sources)) sources[s] = (sources[s] || 0) + n;
    })
  );
  const line = (...c) => c.map((x) => String(x).padEnd(12)).join('').trimEnd();
  const text = [
    'Balance Croatia 2027 - visits (UTC days, no tracking)',
    '',
    line('day', 'visitors', 'views', 'netlify', 'github'),
    ...Object.keys(days).sort().reverse()
      .map((d) => line(d, days[d].visitors, days[d].views, days[d].netlify, days[d].github)),
    line('TOTAL', total.visitors, total.views),
    '',
    'visitors by source:',
    ...Object.entries(sources).sort((a, b) => b[1] - a[1]).map(([s, n]) => line(s, n)),
    '',
    'visitors = browsers per day; someone returning on another day counts again.',
  ].join('\n');
  return new Response(text, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
};

export const config = { path: '/api/stats' };
